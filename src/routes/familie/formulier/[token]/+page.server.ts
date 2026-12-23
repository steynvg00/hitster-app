import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	familieAdmin,
	familieMediaStore,
	familiePhotoSecret,
	familiePhotoStore
} from '$lib/server/familie/db';
import {
	isIntakeToken,
	openIntake,
	saveAnswer,
	submitIntake,
	type SaveReason
} from '$lib/server/builder/intake';
import { FAMILIE_INTAKE } from '$lib/builder/intake/winterberg';

/**
 * Het invulformulier van één familielid, gebouwd op het builder-intake-
 * component (src/lib/builder/intake, migratie 0087). Geen login: het token in
 * de link is de enige sleutel, en geeft alleen de antwoorden van die persoon.
 *
 * Het token staat in de URL, dus: niet cachen, niet indexeren en geen
 * Referer naar andere sites. Antwoorden komen nooit in een log.
 */
const PRIVATE_HEADERS = {
	'cache-control': 'private, no-store',
	'referrer-policy': 'no-referrer',
	'x-robots-tag': 'noindex, nofollow'
};

const CONFIG = FAMILIE_INTAKE;
const NOT_FOUND = 'Deze link werkt niet. Vraag de spelleider om je persoonlijke link.';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	setHeaders(PRIVATE_HEADERS);
	if (!isIntakeToken(params.token)) error(404, NOT_FOUND);
	let view;
	try {
		view = await openIntake(familieAdmin(), params.token, CONFIG, familiePhotoSecret());
	} catch (e) {
		console.error('[familie] formulier openen mislukt', e instanceof Error ? e.message : '');
		error(503, 'Het formulier is even niet bereikbaar. Probeer het straks nog eens.');
	}
	if (!view) error(404, NOT_FOUND);
	return { view, formId: CONFIG.id };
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
		let r;
		try {
			r = await saveAnswer(
				familieAdmin(),
				{ photos: familiePhotoStore(), audio: familieMediaStore() },
				params.token,
				CONFIG,
				{
					fieldId: String(fd.get('field') ?? ''),
					mode: mode as 'set' | 'clear' | 'keep',
					value,
					file,
					position: Number(fd.get('position'))
				},
				familiePhotoSecret()
			);
		} catch (e) {
			console.error('[familie] formulier opslaan mislukt', e instanceof Error ? e.message : '');
			return failWith('db_error');
		}
		if (!r.ok) return failWith(r.reason, r.message);
		return { answer: r.answer ?? null };
	},

	submit: async ({ params, setHeaders }) => {
		setHeaders(PRIVATE_HEADERS);
		if (!isIntakeToken(params.token)) return failWith('not_found');
		let r;
		try {
			r = await submitIntake(familieAdmin(), params.token, CONFIG);
		} catch (e) {
			console.error('[familie] formulier versturen mislukt', e instanceof Error ? e.message : '');
			return failWith('db_error');
		}
		if (!r.ok) return failWith(r.reason, undefined, { missing: r.missing ?? [] });
		return { sent: true };
	}
};
