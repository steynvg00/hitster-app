import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';

/** Alle sets van M!XTER, nieuwste eerst, met hoeveel challenges en spelers erin zitten. */
export async function laadSets(db: SupabaseClient<Database>) {
	const [{ data: sets }, { data: challenges }, { data: spelers }] = await Promise.all([
		db
			.from('game_sets')
			.select('id, name, description, status, play_state, team_count, preset_slug, created_at')
			.order('created_at', { ascending: false }),
		db.from('set_challenges').select('set_id'),
		db.from('players').select('set_id').not('set_id', 'is', null)
	]);
	const tel = (rijen: { set_id: string | null }[] | null) => {
		const n: Record<string, number> = {};
		for (const r of rijen ?? []) if (r.set_id) n[r.set_id] = (n[r.set_id] ?? 0) + 1;
		return n;
	};
	const nChallenges = tel(challenges);
	const nSpelers = tel(spelers);
	return (sets ?? []).map((s) => ({
		...s,
		challenge_count: nChallenges[s.id] ?? 0,
		player_count: nSpelers[s.id] ?? 0
	}));
}
export type SetRegel = Awaited<ReturnType<typeof laadSets>>[number];
