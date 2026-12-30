import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadUitslagen } from '$lib/server/uitslagen';

export const load: PageServerLoad = async ({ params }) => {
	const uitslag = (await laadUitslagen(createAdminClient())).find((u) => u.id === params.id);
	if (!uitslag) error(404, 'Van dit spel is geen uitslag bewaard');
	return { uitslag };
};
