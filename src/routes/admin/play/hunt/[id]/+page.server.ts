import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { huntActies } from '$lib/server/winterberg/acties';
import { laadHunt } from '$lib/server/winterberg/opslag';
import { bordSleutel } from '$lib/server/winterberg/sleutel';

export const load: PageServerLoad = async ({ params, locals, url, depends }) => {
	depends('live:hunt');
	const spel =
		locals.user && isUuid(params.id)
			? await laadHunt(builderAdmin(), locals.user.id, params.id)
			: null;
	if (!spel) error(404, 'Dit spel bestaat niet');
	return {
		spel,
		bordLink: `${url.origin}/spel/${spel.id}/bord?sleutel=${bordSleutel(spel.id)}`
	};
};

export const actions: Actions = huntActies;
