import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	builderAdmin,
	builderMediaStore,
	builderPhotoStore,
	builderSecret
} from '$lib/server/builder/db';
import { openInvite } from '$lib/server/builder/kern';
import {
	isIntakeToken,
	openIntake,
	saveAnswer,
	submitIntake,
	type SaveReason
} from '$lib/server/builder/intake';
import { INTAKES } from '$lib/builder/intake/winterberg';
import type { IntakeConfig } from '$lib/builder/intake/types';
import type { RpcClient } from '$lib/server/builder/rpc';

/**
 * Het intakeformulier van één uitgenodigde vriend (src/lib/builder/intake,
 * migratie 0085). Geen login: het token van de uitnodiging (0083) is de enige
 * sleutel, en geeft alleen de antwoorden van die uitnodiging. Welk formulier
 * het is, staat in de opzet van het spel (setup.intake.form).
 *
 * Het token staat in de URL, dus: niet cachen, niet indexeren en geen
 * Referer naar andere sites. Antwoorden komen nooit in een log.
 */
const PRIVATE_HEADERS = {
	'cache-control': 'private, no-store',
	'referrer-policy': 'no-referrer',
	'x-robots-tag': 'noindex, nofollow'
};

const NOT_FOUND = 'Deze link werkt niet. Vraag de host om je persoonlijke link.';

/** Het formulier bij deze uitnodiging. Opent de uitnodiging ook (status gezien). */
async function formOf(
	db: RpcClient,
	token: string
): Promise<{ config: IntakeConfig; theme: string | null } | null> {
	const inv = await openInvite(db, token);
	const config = inv?.intake_form ? INTAKES[inv.intake_form] : undefined;
	return config && inv ? { config, theme: inv.theme } : null;
}

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	setHeaders(PRIVATE_HEADERS);
	if (!isIntakeToken(params.token)) error(404, NOT_FOUND);
	const db = builderAdmin();
	let view, form;
	try {
		form = await formOf(db, params.token);
		view = form && (await openIntake(db, params.token, form.config, builderSecret()));
	} catch (e) {
		console.error('[builder] formulier openen mislukt', e instanceof Error ? e.message : '');
		error(503, 'Het formulier is even niet bereikbaar. Probeer het straks nog eens.');
	}
	if (!form || !view) error(404, NOT_FOUND);
	return { view, formId: form.config.id, themeId: form.theme };
};

const MESSAGE: Record<SaveReason, string> = {
	not_found: NOT_FOUND,
	forms_closed: 'Het spel is al begonnen; je antwoorden staan vast.',
	bad_input: 'er klopt iets niet aan je antwoord.',
	bad_photo: 'deze foto kunnen we niet lezen. Probeer een andere.',
	bad_audio: 'deze opname kunnen we niet lezen. Neem hem opnieuw op.',
	missing: 'deze vraag moet ingevuld worden.',
	db_error: ''
};

const STATUS: Partial<Record<SaveReason, number>> = {
	not_found: 404,
	forms_closed: 409,
	db_error: 503
};

function failWith(reason: SaveReason, message?: string, extra: Record<string, unknown> = {}) {
	return fail(STATUS[reason] ?? 400, {
		message: message ?? (MESSAGE[reason] || undefined),
		closed: reason === 'forms_closed',
		...extra
	});
}

export const actions: Actions = {
	save: async ({ request, params, setHeaders }) => {
		setHeaders(PRIVATE_HEADERS);
		if (!isIntakeToken(params.token)) return failWith('not_found');
		let fd: FormData;
		try {
			fd = await request.formData();
		} catch {
			return failWith(
				'bad_photo',
				'dit bestand is te groot. Kies een kleinere foto of maak de opname korter.'
			);
		}
		const mode = String(fd.get('mode') ?? '');
		let value: unknown;
		try {
			const raw = fd.get('value');
			value = typeof raw === 'string' && raw !== '' ? JSON.parse(raw) : undefined;
		} catch {
			return failWith('bad_input');
		}
		const f = fd.get('file');
		const file = f instanceof File && f.size > 0 ? new Uint8Array(await f.arrayBuffer()) : null;
		const db = builderAdmin();
		let r;
		try {
			const form = await formOf(db, params.token);
			if (!form) return failWith('not_found');
			r = await saveAnswer(
				db,
				{ photos: builderPhotoStore(), audio: builderMediaStore() },
				params.token,
				form.config,
				{
					fieldId: String(fd.get('field') ?? ''),
					mode: mode as 'set' | 'clear' | 'keep',
					value,
					file,
					position: Number(fd.get('position'))
				},
				builderSecret()
			);
		} catch (e) {
			console.error('[builder] formulier opslaan mislukt', e instanceof Error ? e.message : '');
			return failWith('db_error');
		}
		if (!r.ok) return failWith(r.reason, r.message);
		return { answer: r.answer ?? null };
	},

	submit: async ({ params, setHeaders }) => {
		setHeaders(PRIVATE_HEADERS);
		if (!isIntakeToken(params.token)) return failWith('not_found');
		const db = builderAdmin();
		let r;
		try {
			const form = await formOf(db, params.token);
			if (!form) return failWith('not_found');
			r = await submitIntake(db, params.token, form.config);
		} catch (e) {
			console.error('[builder] formulier versturen mislukt', e instanceof Error ? e.message : '');
			return failWith('db_error');
		}
		if (!r.ok) return failWith(r.reason, undefined, { missing: r.missing ?? [] });
		return { sent: true };
	}
};
