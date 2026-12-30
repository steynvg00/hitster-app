import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';

// Oude link: naar het spel dat nu open staat.
export const load: PageServerLoad = async () => {
	const { data } = await createAdminClient()
		.from('game_sets')
		.select('id')
		.eq('status', 'active')
		.limit(1);
	redirect(302, data?.[0] ? `/admin/play/${data[0].id}` : '/admin/play');
};
