import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { laadInstellingen, laadLocaties } from '$lib/server/winterberg/opslag';
import { laadTv } from '$lib/server/winterberg/regie';
import { magBord } from '$lib/server/winterberg/sleutel';
import { minigame } from '$lib/winterberg/gegevens';

/** Preview van alles wat er op de tv komt. Leest alleen de naam en de instellingen. */
export const load: PageServerLoad = async ({ params, cookies, locals }) => {
	const { gameId } = params;
	if (!(await magBord(cookies, locals, gameId)))
		error(403, 'Log in als host van dit spel om de preview te zien.');
	const db = builderAdmin();
	const [tv, { bord }] = await Promise.all([laadTv(db, gameId), laadInstellingen(db, gameId)]);
	if (!tv) error(404, 'Dit spel bestaat niet');
	const locaties = await laadLocaties(db, gameId, bord);
	return {
		tv,
		tegels: locaties.map((l) => l.id),
		minis: [...new Set(locaties.map((l) => l.spel))].filter((id) => minigame(id)?.beeld)
	};
};
