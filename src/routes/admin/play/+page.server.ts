import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadSets } from '$lib/server/sets-lijst';
import { builderAdmin } from '$lib/server/builder/db';
import { laadHunts } from '$lib/server/winterberg/opslag';
import { laadUitslagen } from '$lib/server/uitslagen';

export const load: PageServerLoad = async ({ locals }) => {
	const db = createAdminClient();
	const [sets, uitslagen, { data: activiteit }, { data: teams }, { count: nakijken }, hunts] =
		await Promise.all([
			laadSets(db),
			laadUitslagen(db),
			db.from('activity_log').select('*').order('created_at', { ascending: false }).limit(8),
			db.from('teams').select('id, display_name'),
			db.from('review_requests').select('id', { count: 'exact', head: true }).eq('resolved', false),
			locals.user ? laadHunts(builderAdmin(), locals.user.id) : []
		]);
	return {
		sets,
		hunts: hunts.filter((h) => h.fase !== 'afgelopen'),
		uitslagen: uitslagen.filter((u) => u.stand !== 'bezig').slice(0, 10),
		activiteit: activiteit ?? [],
		teams: Object.fromEntries((teams ?? []).map((t) => [t.id, t.display_name])),
		nakijken: nakijken ?? 0
	};
};
