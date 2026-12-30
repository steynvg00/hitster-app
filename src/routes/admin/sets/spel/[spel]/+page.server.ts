import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { isSpel } from '$lib/console/spellen';
import { laadSets } from '$lib/server/sets-lijst';
import { createAdminClient } from '$lib/server/supabase';

export const load: PageServerLoad = async ({ params }) => {
	const { spel } = params;
	if (!isSpel(spel)) error(404, 'Dit spel bestaat niet');
	return { spel, sets: spel === 'mixter' ? await laadSets(createAdminClient()) : [] };
};
