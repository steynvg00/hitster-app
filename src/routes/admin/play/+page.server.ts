import type { PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';

export const load: PageServerLoad = async () => {
	const db = createAdminClient();
	const [{ data: actief }, { count: nakijken }] = await Promise.all([
		db.from('game_sets').select('id, name, play_state').eq('status', 'active').limit(1),
		db.from('review_requests').select('id', { count: 'exact', head: true }).eq('resolved', false)
	]);
	return { actief: actief?.[0] ?? null, nakijken: nakijken ?? 0 };
};
