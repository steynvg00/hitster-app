import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadUitslagen } from '$lib/server/uitslagen';

export const load: PageServerLoad = async () => ({
	uitslagen: await laadUitslagen(createAdminClient())
});
