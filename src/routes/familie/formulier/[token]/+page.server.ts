import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { familieAdmin, familiePhotoSecret, familiePhotoStore } from '$lib/server/familie/db';
import { isFormToken, openForm, saveForm, type SaveReason } from '$lib/server/familie/forms';
import { FORM_FIELDS } from '$lib/familie/form-fields';

/**
 * Het invulformulier van één familielid. Geen login: het token in de link is
 * de enige sleutel, en geeft alleen de antwoorden van die ene persoon
 * (src/lib/server/familie/forms.ts, migratie 0085).
 *
 * Het token staat in de URL, dus: niet cachen, niet indexeren en geen
 * Referer naar andere sites.
 */
const PRIVATE_HEADERS = {
	'cache-control': 'private, no-store',
	'referrer-policy': 'no-referrer',
	'x-robots-tag': 'noindex, nofollow'
};

const NOT_FOUND = 'Deze link werkt niet. Vraag de spelleider om je persoonlijke link.';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	setHeaders(PRIVATE_HEADERS);
	if (!isFormToken(params.token)) error(404, NOT_FOUND);
	let form;
	try {
		form = await openForm(familieAdmin(), params.token, familiePhotoSecret());
	} catch (e) {
		console.error('[familie] formulier', e);
		error(503, 'Het formulier is even niet bereikbaar. Probeer het straks nog eens.');
	}
	if (!form) error(404, NOT_FOUND);
	return { form };
};

const MESSAGE: Record<SaveReason, string> = {
	not_found: NOT_FOUND,
	forms_closed: 'Het spel is al begonnen; je antwoorden staan vast.',
	bad_input: 'Er klopt iets niet aan je antwoord. Is je zin misschien te lang?',
	bad_photo: 'Deze foto kunnen we niet lezen. Probeer een andere (JPG of PNG).',
	missing: 'Vul alles in voordat je opslaat.',
	db_error: 'Opslaan lukte niet. Probeer het nog een keer.'
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		if (!isFormToken(params.token)) return fail(404, { message: NOT_FOUND, field: null });
		let fd: FormData;
		try {
			fd = await request.formData();
		} catch {
			return fail(413, { message: 'Deze foto is te groot. Kies een kleinere.', field: null });
		}
		const text: Record<string, string | null> = {};
		const photos: Record<string, Uint8Array | null> = {};
		for (const f of FORM_FIELDS) {
			const v = fd.get(f.key);
			if (f.type === 'text') text[f.key] = typeof v === 'string' ? v : null;
			else
				photos[f.key] =
					v instanceof File && v.size > 0 ? new Uint8Array(await v.arrayBuffer()) : null;
		}
		let r;
		try {
			r = await saveForm(familieAdmin(), familiePhotoStore(), params.token, { text, photos });
		} catch (e) {
			console.error('[familie] formulier opslaan', e);
			return fail(503, { message: MESSAGE.db_error, field: null });
		}
		if (!r.ok) {
			const status = r.reason === 'not_found' ? 404 : r.reason === 'forms_closed' ? 409 : 400;
			return fail(status, { message: MESSAGE[r.reason], field: r.field ?? null });
		}
		return { saved: true, complete: r.complete };
	}
};
