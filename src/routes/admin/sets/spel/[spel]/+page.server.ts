import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isSpel } from '$lib/console/spellen';
import { builderAdmin } from '$lib/server/builder/db';
import { laadSets } from '$lib/server/sets-lijst';
import { createAdminClient } from '$lib/server/supabase';
import { laadHunts, maakSpel } from '$lib/server/winterberg/opslag';

export const load: PageServerLoad = async ({ params, locals }) => {
	const { spel } = params;
	if (!isSpel(spel)) error(404, 'Dit spel bestaat niet');
	return {
		spel,
		sets: spel === 'mixter' ? await laadSets(createAdminClient()) : [],
		hunts: spel === 'hunt' && locals.user ? await laadHunts(builderAdmin(), locals.user.id) : []
	};
};

export const actions: Actions = {
	maakHunt: async ({ locals }) => {
		if (!locals.user) redirect(303, '/admin/login');
		const r = await maakSpel(builderAdmin(), locals.user.id, 'De verloren schat van Winterberg');
		if (!r.ok || !('game_id' in r)) return fail(500, { error: 'Het spel maken lukte niet.' });
		redirect(303, `/admin/sets/hunt/${r.game_id}`);
	}
};
