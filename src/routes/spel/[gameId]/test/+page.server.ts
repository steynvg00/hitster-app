import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { laadInstellingen, laadLocaties } from '$lib/server/winterberg/opslag';
import { magBord } from '$lib/server/winterberg/sleutel';

/** Elk onderdeel van Winterberg los proberen. Er wordt niets bewaard. */
export const load: PageServerLoad = async ({ params, cookies, locals }) => {
	const { gameId } = params;
	if (!(await magBord(cookies, locals, gameId)))
		error(403, 'Log in als host van dit spel om te testen.');
	const db = builderAdmin();
	const { bord } = await laadInstellingen(db, gameId);
	return { gameId, locaties: await laadLocaties(db, gameId, bord) };
};
