import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadGespeeld } from '$lib/server/gespeeld';
import { openSet } from '$lib/server/set-openen';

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
		{ data: teams }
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
		db.from('teams').select('id, display_name, color')
	]);
	const gespeeld = await laadGespeeld(db, teams ?? []);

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
		gespeeld,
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

		let id = typeof setId === 'string' ? setId : '';
		if (!id) {
			const { data: sets } = await db
				.from('game_sets')
				.select('id')
				.eq('status', 'inactive')
				.order('created_at', { ascending: false })
				.limit(1);
			id = sets?.[0]?.id ?? '';
		}
		if (!id) return fail(404, { error: 'Er is nog geen set om te openen.' });

		const fout = await openSet(db, id);
		if (fout) return fail(500, { error: `De set openen lukte niet: ${fout}` });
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
