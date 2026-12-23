/**
 * Game builder · het intakeformulier, server-side (migratie 0087).
 *
 * Toegang UITSLUITEND via het token uit de link (64 hex), zoals in 0085.
 *
 *   openIntake     wie ben ik, open of dicht, MIJN antwoorden (media als
 *                  ondertekende URL), waar was ik, de namen in het spel
 *   saveAnswer     één vraag opslaan (autosave bij Volgende): de server
 *                  controleert het antwoord opnieuw met het veldregister,
 *                  verwerkt foto's (sharp, zonder metadata) en opnames, en
 *                  ruimt een vervangen bestand op
 *   submitIntake   versturen; weigert als er een verplicht antwoord mist
 *   intakeProgress spelleider: per persoon alleen hoeveel en verstuurd ja/nee
 *
 * Er wordt nooit een antwoord gelogd.
 *
 * Geen $env-imports: database, opslag en geheim komen als parameter binnen,
 * zodat tests/bots/verify-builder-intake.ts deze code direct kan draaien.
 */
import {
	factOf,
	isEmpty,
	isMedia,
	requiredIds,
	validateField,
	type Ctx
} from '../../builder/intake/fields.ts';
import type { Field, IntakeConfig, IntakeView } from '../../builder/intake/types.ts';
import type { TeamSlug } from '../../familie/types.ts';
import {
	newObjectName,
	objectNameOf,
	photoSrc,
	processPhoto,
	storedValue,
	type PhotoStore
} from '../familie/photos.ts';
import type { RpcClient } from '../familie/turns.ts';
import {
	AUDIO_TYPES,
	audioNameOf,
	audioValue,
	newAudioName,
	signMediaUrl,
	sniffAudio,
	type AudioExt,
	type MediaStore
} from './media.ts';

const TOKEN = /^[0-9a-f]{64}$/;
export const isIntakeToken = (v: string) => TOKEN.test(v);

export type Stores = { photos: PhotoStore; audio: MediaStore };

type OpenRow = {
	person_id: string;
	name: string;
	game_name: string;
	open: boolean;
	position: number;
	submitted_at: string | null;
	answers: Record<string, Stored>;
	people: { id: string; name: string }[];
};

/** Zoals een antwoord in builder_intake_answers.answer staat. */
type Stored = { v?: unknown; media?: string; seconds?: number };

async function open(db: RpcClient, token: string, formId: string): Promise<OpenRow | null> {
	if (!isIntakeToken(token)) return null;
	const { data, error } = await db.rpc('builder_intake_open', {
		p_token: token,
		p_form_id: formId
	});
	if (error) throw new Error(`builder_intake_open: ${error.message}`);
	return (data as OpenRow | null) ?? null;
}

export function isLocked(config: IntakeConfig, now = Date.now()): boolean {
	return !!config.lockAt && now >= Date.parse(config.lockAt);
}

/** Opgeslagen antwoord → wat de browser ziet. Bestanden alleen ondertekend. */
export function viewOf(f: Field, s: Stored | undefined, secret: string, now = Date.now()): unknown {
	if (!s) return undefined;
	const m = isMedia(f);
	if (m === 'image') {
		const name = typeof s.media === 'string' ? objectNameOf(s.media) : null;
		return name ? { src: photoSrc(s.media!, secret, now) } : undefined;
	}
	if (m === 'audio') {
		const name = audioNameOf(s.media);
		return name ? { src: signMediaUrl(name, secret, now), seconds: s.seconds ?? 0 } : undefined;
	}
	return s.v;
}

export async function openIntake(
	db: RpcClient,
	token: string,
	config: IntakeConfig,
	secret: string,
	now = Date.now()
): Promise<IntakeView | null> {
	const row = await open(db, token, config.id);
	if (!row) return null;
	const answers: Record<string, unknown> = {};
	for (const f of config.fields) {
		const v = viewOf(f, row.answers?.[f.id], secret, now);
		if (v !== undefined) answers[f.id] = v;
	}
	return {
		name: row.name,
		gameName: row.game_name,
		open: row.open && !isLocked(config, now),
		submitted: row.submitted_at !== null,
		position: Math.min(Math.max(0, row.position ?? 0), config.fields.length),
		answers,
		people: row.people ?? [],
		selfId: row.person_id
	};
}

export type SaveReason =
	| 'not_found'
	| 'forms_closed'
	| 'bad_input'
	| 'bad_photo'
	| 'bad_audio'
	| 'missing'
	| 'db_error';

export type SaveInput = {
	fieldId: string;
	mode: 'set' | 'clear' | 'keep';
	/** de waarde (al uit JSON gehaald); bij media alleen de extra's (seconden) */
	value?: unknown;
	/** het bestand bij foto, oude foto, tekening en opname */
	file?: Uint8Array | null;
	/** waar de persoon nu is (scherm-index) */
	position: number;
};

export type SaveResult =
	| { ok: true; answer: unknown }
	| { ok: false; reason: SaveReason; message?: string };

export async function saveAnswer(
	db: RpcClient,
	stores: Stores,
	token: string,
	config: IntakeConfig,
	input: SaveInput,
	secret: string,
	now = Date.now()
): Promise<SaveResult> {
	// Eerst het token en de status: een vreemd token uploadt niets.
	const row = await open(db, token, config.id).catch(() => undefined);
	if (row === undefined) return { ok: false, reason: 'db_error' };
	if (!row) return { ok: false, reason: 'not_found' };
	if (!row.open || isLocked(config, now)) return { ok: false, reason: 'forms_closed' };

	const field = config.fields.find((f) => f.id === input.fieldId);
	if (!field || !['set', 'clear', 'keep'].includes(input.mode))
		return { ok: false, reason: 'bad_input' };
	const position = Number.isInteger(input.position)
		? Math.min(Math.max(0, input.position), config.fields.length + 1)
		: 0;
	if (input.mode === 'clear' && field.required) return { ok: false, reason: 'missing' };

	const ctx: Ctx = { people: row.people ?? [], selfId: row.person_id };
	let stored: Stored | null = null;
	let fact: { kind: string; value: string } | null = null;
	const uploaded: { kind: 'photo' | 'audio'; name: string }[] = [];
	const undo = async () => {
		for (const u of uploaded)
			await (u.kind === 'photo' ? stores.photos : stores.audio).remove([u.name]).catch(() => {});
	};

	if (input.mode === 'set') {
		const media = isMedia(field);
		if (media === 'image') {
			if (!input.file?.byteLength) return { ok: false, reason: 'bad_photo' };
			const photo = await processPhoto(input.file);
			if (!photo) return { ok: false, reason: 'bad_photo' };
			const name = newObjectName();
			try {
				await stores.photos.put(name, photo.bytes);
			} catch {
				return { ok: false, reason: 'db_error' };
			}
			uploaded.push({ kind: 'photo', name });
			stored = { media: storedValue(name) };
			fact = factOf(field, stored);
		} else if (media === 'audio') {
			const v = validateField(field, input.value, ctx);
			if (!v.ok) return { ok: false, reason: 'bad_input', message: v.message };
			const ext = input.file ? sniffAudio(input.file) : null;
			if (!input.file || !ext) return { ok: false, reason: 'bad_audio' };
			const name = newAudioName(ext as AudioExt);
			try {
				await stores.audio.put(name, input.file, AUDIO_TYPES[ext]);
			} catch {
				return { ok: false, reason: 'db_error' };
			}
			uploaded.push({ kind: 'audio', name });
			stored = { media: audioValue(name), seconds: v.value as number };
		} else {
			const v = validateField(field, input.value, ctx);
			if (!v.ok) return { ok: false, reason: 'bad_input', message: v.message };
			if (isEmpty(v.value)) return { ok: false, reason: 'bad_input' };
			stored = { v: v.value };
			fact = factOf(field, v.value);
		}
	}

	const { data, error } = await db.rpc('builder_intake_save', {
		p_token: token,
		p_form_id: config.id,
		p_field_id: field.id,
		p_mode: input.mode,
		p_answer: stored,
		p_position: position,
		p_fact: fact,
		p_required: requiredIds(config)
	});
	const r = data as { ok: boolean; reason?: SaveReason; previous?: Stored | null } | null;
	if (error || !r || !r.ok) {
		await undo();
		return { ok: false, reason: error || !r ? 'db_error' : (r.reason ?? 'db_error') };
	}

	// Vervangen of weggehaald bestand opruimen.
	if (input.mode !== 'keep' && r.previous?.media && r.previous.media !== stored?.media) {
		const photo = objectNameOf(r.previous.media);
		const audio = audioNameOf(r.previous.media);
		if (photo) await stores.photos.remove([photo]).catch(() => {});
		if (audio) await stores.audio.remove([audio]).catch(() => {});
	}

	const answer =
		input.mode === 'set'
			? viewOf(field, stored ?? undefined, secret, now)
			: input.mode === 'keep'
				? viewOf(field, row.answers?.[field.id], secret, now)
				: undefined;
	return { ok: true, answer };
}

export type SubmitResult = { ok: true } | { ok: false; reason: SaveReason; missing?: string[] };

export async function submitIntake(
	db: RpcClient,
	token: string,
	config: IntakeConfig,
	now = Date.now()
): Promise<SubmitResult> {
	if (!isIntakeToken(token)) return { ok: false, reason: 'not_found' };
	if (isLocked(config, now)) return { ok: false, reason: 'forms_closed' };
	const { data, error } = await db.rpc('builder_intake_submit', {
		p_token: token,
		p_form_id: config.id,
		p_required: requiredIds(config)
	});
	const r = data as { ok: boolean; reason?: SaveReason; missing?: string[] } | null;
	if (error || !r) return { ok: false, reason: 'db_error' };
	if (!r.ok) return { ok: false, reason: r.reason ?? 'db_error', missing: r.missing };
	return { ok: true };
}

export type IntakeProgress = {
	name: string;
	team_slug: TeamSlug | null;
	token: string | null;
	answered: number;
	submitted: boolean;
};

/** Spelleider: per persoon alleen naam, team, link, hoeveel beantwoord en verstuurd. */
export async function intakeProgress(
	db: RpcClient,
	gameId: string,
	formId: string
): Promise<IntakeProgress[]> {
	const { data, error } = await db.rpc('builder_intake_progress', {
		p_game_id: gameId,
		p_form_id: formId
	});
	if (error) throw new Error(`builder_intake_progress: ${error.message}`);
	// Veld voor veld overnemen: wat de functie ooit extra teruggeeft, gaat niet mee.
	return ((data as IntakeProgress[] | null) ?? []).map((r) => ({
		name: r.name,
		team_slug: r.team_slug ?? null,
		token: r.token ?? null,
		answered: Number(r.answered) || 0,
		submitted: r.submitted === true
	}));
}
