/**
 * Familie-editie · het invulformulier, server-side.
 *
 * Toegang loopt UITSLUITEND via het token uit de link (64 hex). Er is geen
 * login: wie de link heeft, ziet en wijzigt de antwoorden van die ene persoon,
 * en van niemand anders. De database-functies (0085) zoeken de persoon bij het
 * token op en raken alleen diens feiten.
 *
 *   openForm      naam, open of dicht, en de EIGEN antwoorden (foto's als
 *                 ondertekende URL)
 *   saveForm      tekst opschonen, foto verwerken (photos.ts) en bewaren onder
 *                 een willekeurige naam, dan opslaan. Lukt het opslaan niet,
 *                 dan gaat de net geüploade foto weer weg; een vervangen foto
 *                 ook
 *   formOverview  voor de spelleider: naam, team, link, ingevuld ja/nee. Nooit
 *                 een antwoord
 *
 * Geen $env-imports (zie photos.ts).
 */
import {
	FORM_FIELDS,
	REQUIRED_FIELDS,
	type FormAnswer,
	type FormView
} from '../../familie/form-fields.ts';

export type { FormAnswer, FormView };
import type { TeamSlug } from '../../familie/types.ts';
import {
	newObjectName,
	objectNameOf,
	photoSrc,
	processPhoto,
	storedValue,
	type PhotoStore
} from './photos.ts';
import type { RpcClient } from './turns.ts';

const TOKEN = /^[0-9a-f]{64}$/;

export function isFormToken(v: string): boolean {
	return TOKEN.test(v);
}

type InviteRow = {
	name: string;
	game_name: string;
	open: boolean;
	ingevuld_op: string | null;
	answers: Record<string, string>;
};

async function invite(db: RpcClient, token: string): Promise<InviteRow | null> {
	if (!isFormToken(token)) return null;
	const { data, error } = await db.rpc('familie_invite_open', { p_token: token });
	if (error) throw new Error(`familie_invite_open: ${error.message}`);
	return (data as InviteRow | null) ?? null;
}

/** Het formulier bij dit token, of null (onbekend of ongeldig token). */
export async function openForm(
	db: RpcClient,
	token: string,
	secret: string,
	now = Date.now()
): Promise<FormView | null> {
	const row = await invite(db, token);
	if (!row) return null;
	const answers: Record<string, FormAnswer> = {};
	for (const f of FORM_FIELDS) {
		const v = row.answers?.[f.key];
		if (typeof v !== 'string' || !v) continue;
		answers[f.key] =
			f.type === 'photo'
				? { type: 'photo', src: photoSrc(v, secret, now) }
				: { type: 'text', value: v };
	}
	return {
		name: row.name,
		gameName: row.game_name,
		open: row.open,
		complete: row.ingevuld_op !== null,
		answers
	};
}

export type FormInput = {
	/** veld → tekst (tekstvelden) */
	text: Record<string, string | null | undefined>;
	/** veld → bestand (fotovelden); leeg = niet wijzigen */
	photos: Record<string, Uint8Array | null | undefined>;
};

export type SaveReason =
	| 'not_found'
	| 'forms_closed'
	| 'bad_input'
	| 'bad_photo'
	| 'missing'
	| 'db_error';

export type SaveResult =
	| { ok: true; complete: boolean }
	| { ok: false; reason: SaveReason; field?: string };

/** Spaties opschonen; leeg → null. */
export function cleanText(v: unknown, max: number): string | null | false {
	if (typeof v !== 'string') return null;
	const s = v.replace(/\s+/g, ' ').trim();
	if (!s) return null;
	return s.length > max ? false : s;
}

export async function saveForm(
	db: RpcClient,
	store: PhotoStore,
	token: string,
	input: FormInput
): Promise<SaveResult> {
	// Eerst het token en de status: een vreemd token uploadt niets.
	const row = await invite(db, token);
	if (!row) return { ok: false, reason: 'not_found' };
	if (!row.open) return { ok: false, reason: 'forms_closed' };

	const answers: { field: string; kind: string; value: string }[] = [];
	const uploaded: string[] = [];
	const undo = () => store.remove(uploaded).catch(() => {});

	const had = (key: string) => typeof row.answers?.[key] === 'string';

	// 1. Alles controleren wat niets kost: tekst, en of er een foto is.
	for (const f of FORM_FIELDS) {
		if (f.type === 'text') {
			const v = cleanText(input.text[f.key], f.maxLength);
			if (v === false) return { ok: false, reason: 'bad_input', field: f.key };
			if (v) answers.push({ field: f.key, kind: f.factKind, value: v });
			else if (f.required && !had(f.key)) return { ok: false, reason: 'missing', field: f.key };
		} else {
			const file = input.photos[f.key];
			if ((!file || file.byteLength === 0) && f.required && !had(f.key))
				return { ok: false, reason: 'missing', field: f.key };
		}
	}

	// 2. Dan pas foto's verwerken en uploaden. Mislukt er daarna iets, dan
	//    gaan de net geüploade foto's weer weg.
	for (const f of FORM_FIELDS) {
		if (f.type !== 'photo') continue;
		const file = input.photos[f.key];
		if (!file || file.byteLength === 0) continue;
		const photo = await processPhoto(file);
		if (!photo) {
			await undo();
			return { ok: false, reason: 'bad_photo', field: f.key };
		}
		const name = newObjectName();
		try {
			await store.put(name, photo.bytes);
		} catch {
			await undo();
			return { ok: false, reason: 'db_error', field: f.key };
		}
		uploaded.push(name);
		answers.push({ field: f.key, kind: f.factKind, value: storedValue(name) });
	}

	const { data, error } = await db.rpc('familie_invite_save', {
		p_token: token,
		p_answers: answers,
		p_required: REQUIRED_FIELDS
	});
	const p = data as {
		ok: boolean;
		reason?: SaveReason;
		complete?: boolean;
		replaced?: Record<string, string>;
	} | null;
	if (error || !p || !p.ok) {
		await undo();
		return { ok: false, reason: error || !p ? 'db_error' : (p.reason ?? 'db_error') };
	}
	// Vervangen foto's uit de bucket halen.
	const old = Object.values(p.replaced ?? {})
		.map(objectNameOf)
		.filter((n): n is string => !!n);
	if (old.length) await store.remove(old).catch(() => {});
	return { ok: true, complete: p.complete === true };
}

export type FormStatus = {
	name: string;
	team_slug: TeamSlug | null;
	token: string | null;
	ingevuld: boolean;
};

/** Spelleider: per persoon alleen naam, team, link-token en ingevuld ja/nee. */
export async function formOverview(db: RpcClient, gameId: string): Promise<FormStatus[]> {
	const { data, error } = await db.rpc('familie_form_overview', { p_game_id: gameId });
	if (error) throw new Error(`familie_form_overview: ${error.message}`);
	// Veld voor veld overnemen: wat de functie ooit extra teruggeeft, gaat niet mee.
	return ((data as FormStatus[] | null) ?? []).map((r) => ({
		name: r.name,
		team_slug: r.team_slug ?? null,
		token: r.token ?? null,
		ingevuld: r.ingevuld === true
	}));
}

export function formLink(origin: string, token: string): string {
	return `${origin}/familie/formulier/${token}`;
}
