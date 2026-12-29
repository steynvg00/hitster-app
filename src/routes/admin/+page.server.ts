import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { generateAssignmentSlots } from '$lib/server/randomize';

/** Zoveel eerder gespeelde sets staan er op Start. */
const AANTAL_GESPEELD = 8;

export const load: PageServerLoad = async ({ locals }) => {
	const db = createAdminClient();

	const [
		{ count: trackCount },
		{ count: challengeCount },
		{ count: setCount },
		{ count: nfcCount },
		{ data: activeSets },
		{ data: lastInactive },
		{ data: recentActivity },
		{ data: teams },
		{ data: gespeeld }
	] = await Promise.all([
		db.from('tracks').select('*', { count: 'exact', head: true }),
		db.from('challenges').select('*', { count: 'exact', head: true }),
		db.from('game_sets').select('*', { count: 'exact', head: true }),
		db.from('nfc_tags').select('*', { count: 'exact', head: true }),
		db
			.from('game_sets')
			.select('id, name, team_count, play_state, total_timer_seconds, started_at')
			.eq('status', 'active')
			.limit(1),
		db
			.from('game_sets')
			.select('id, name')
			.eq('status', 'inactive')
			.order('created_at', { ascending: false })
			.limit(1),
		db.from('activity_log').select('*').order('created_at', { ascending: false }).limit(10),
		db.from('teams').select('id, display_name, color'),
		db
			.from('game_sets')
			.select('id, name, team_count, started_at, ended_at, recap_ranking')
			.eq('status', 'inactive')
			.not('started_at', 'is', null)
			.order('started_at', { ascending: false })
			.limit(AANTAL_GESPEELD)
	]);

	const teamNaam = new Map((teams ?? []).map((t) => [t.id, t.display_name]));

	const activeSet = activeSets?.[0] ?? null;

	// Count players currently in the active set
	let activeSetPlayerCount = 0;
	if (activeSet) {
		const { count } = await db
			.from('players')
			.select('*', { count: 'exact', head: true })
			.eq('set_id', activeSet.id);
		activeSetPlayerCount = count ?? 0;
	}

	return {
		stats: {
			tracks: trackCount ?? 0,
			challenges: challengeCount ?? 0,
			sets: setCount ?? 0,
			nfcTags: nfcCount ?? 0
		},
		activeSet: activeSet
			? {
					id: activeSet.id,
					name: activeSet.name,
					team_count: activeSet.team_count,
					play_state: (activeSet.play_state ?? 'joining') as 'joining' | 'playing' | 'recap',
					player_count: activeSetPlayerCount,
					total_timer_seconds: activeSet.total_timer_seconds ?? null,
					started_at: activeSet.started_at ?? null
				}
			: null,
		lastInactiveSet: lastInactive?.[0] ?? null,
		// recap_ranking staat van laatste naar eerste; leeg als de recap niet is gespeeld of daarna is gewist
		gespeeld: (gespeeld ?? []).map((g) => ({
			id: g.id,
			name: g.name,
			team_count: g.team_count,
			gespeeld_op: g.ended_at ?? g.started_at!,
			afgelopen: g.ended_at !== null,
			top: ((g.recap_ranking as string[] | null) ?? [])
				.toReversed()
				.map((id) => teamNaam.get(id))
				.filter((n) => n !== undefined)
				.slice(0, 3)
		})),
		recentActivity: recentActivity ?? [],
		teams: teams ?? [],
		user: {
			email: locals.user?.email ?? null,
			avatarUrl: (locals.user?.user_metadata?.avatar_url as string | undefined) ?? null,
			displayName:
				(locals.user?.user_metadata?.full_name as string | undefined) ??
				locals.user?.email?.split('@')[0] ??
				'Host'
		}
	};
};

export const actions: Actions = {
	// Zonder set_id: de set die het laatst is gemaakt (zo deed het oude dashboard het).
	runLastSet: async ({ request }) => {
		const db = createAdminClient();
		const setId = (await request.formData()).get('set_id');

		// Er kan er maar één tegelijk open staan: spelers en scores horen bij de actieve set.
		const { data: alActief } = await db
			.from('game_sets')
			.select('name')
			.eq('status', 'active')
			.limit(1);
		if (alActief?.[0])
			return fail(409, { error: `${alActief[0].name} staat nog open. Sluit die set eerst.` });

		let zoek = db
			.from('game_sets')
			.select('id, team_count, expected_player_count')
			.eq('status', 'inactive');
		if (typeof setId === 'string' && setId) zoek = zoek.eq('id', setId);
		const { data: sets } = await zoek.order('created_at', { ascending: false }).limit(1);

		const gameSet = sets?.[0];
		if (!gameSet) return fail(404, { error: 'No inactive set found' });

		let assignment_slots: string[] = [];
		if (gameSet.expected_player_count && gameSet.expected_player_count > 0) {
			assignment_slots = await generateAssignmentSlots(
				db,
				gameSet.expected_player_count,
				gameSet.team_count
			);
		}

		const { error } = await db
			.from('game_sets')
			.update({
				status: 'active',
				play_state: 'joining',
				started_at: new Date().toISOString(),
				ended_at: null,
				recap_state: 'pending',
				recap_ranking: [] as never,
				recap_reveal_index: 0,
				battle_reveal_index: 0,
				assignment_slots: assignment_slots as never,
				assignment_index: 0
			})
			.eq('id', gameSet.id);

		if (error) return fail(500, { error: 'Could not activate set' });
		return { activated: true };
	},

	startGame: async () => {
		const db = createAdminClient();

		const { data: sets } = await db
			.from('game_sets')
			.select('id, play_state')
			.eq('status', 'active')
			.limit(1);

		const gameSet = sets?.[0];
		if (!gameSet) return fail(404, { error: 'No active set found' });
		if (gameSet.play_state !== 'joining') return fail(400, { error: 'Game already started' });

		const { error } = await db
			.from('game_sets')
			.update({ play_state: 'playing', started_at: new Date().toISOString() })
			.eq('id', gameSet.id);

		if (error) return fail(500, { error: 'Could not start game' });
		return { gameStarted: true };
	},

	endGame: async () => {
		const db = createAdminClient();

		const { data: sets } = await db
			.from('game_sets')
			.select('id, play_state')
			.eq('status', 'active')
			.limit(1);

		const gameSet = sets?.[0];
		if (!gameSet) return fail(404, { error: 'No active set found' });
		if (gameSet.play_state !== 'playing')
			return fail(400, { error: 'Game is not in playing state' });

		const { error } = await db
			.from('game_sets')
			.update({ play_state: 'recap', ended_at: new Date().toISOString() })
			.eq('id', gameSet.id);

		if (error) return fail(500, { error: 'Could not end game' });
		return { gameEnded: true };
	}
};
