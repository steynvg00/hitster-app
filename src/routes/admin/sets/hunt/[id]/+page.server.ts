import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { huntActies } from '$lib/server/winterberg/acties';
import { laadHunt } from '$lib/server/winterberg/opslag';

export const load: PageServerLoad = async ({ params, locals }) => {
	const spel =
		locals.user && isUuid(params.id)
			? await laadHunt(builderAdmin(), locals.user.id, params.id)
			: null;
	if (!spel) error(404, 'Dit spel bestaat niet');
	return { spel };
};

export const actions: Actions = huntActies;
