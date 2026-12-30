import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadUitslagen } from '$lib/server/uitslagen';
import { vrienden, zelfde } from '$lib/console/uitslag';

export const load: PageServerLoad = async ({ params }) => {
	const vriend = vrienden(await laadUitslagen(createAdminClient())).find((v) =>
		zelfde(v.naam, params.naam)
	);
	if (!vriend) error(404, 'Van deze vriend is niets bewaard');
	return { vriend };
};
