import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';
import { parseBattleConfig } from '$lib/battle-ranking';
import { loadTimeBonuses } from '$lib/server/attempt-deadline';

type BattleRankEntry = {
	team_id: string;
	rank: number;
	score: number;
	awarded: number;
};
export type BattleStatus = {
	resolved: boolean;
	ranking: BattleRankEntry[] | null;
	outstandingTeamIds: string[];
	hasSubmission: boolean;
};

/** Genoeg om bij het bijsturen een powerup te kiezen en vooraf te zeggen wat hij doet. */
export type PowerupTypeOption = {
	id: string;
	name: string;
	icon: string | null;
	category: string | null;
	immediate_use: boolean;
	holdable: boolean;
};

/** De stand van een lopend spel: teams, beurten, antwoorden, powerups en het logboek. */
export async function laadSpelLive(
	db: SupabaseClient<Database>,
	set: { id: string; team_count: number }
) {
	// Load teams scoped to this set's team_count
	const scopedColors = TEAM_COLOR_ORDER.slice(0, set.team_count);

	const [{ data: teamRows }, { data: playerRows }, { data: setChallengeRows }] = await Promise.all([
		db.from('teams').select('id, color, display_name, score').in('color', scopedColors),
		db.from('players').select('id, display_name, photo_url, team_id').eq('set_id', set.id),
		db
			.from('set_challenges')
			.select('id, challenge_id, position, battle_resolved_at, battle_ranking')
			.eq('set_id', set.id)
			.order('position')
	]);

	const teams = (teamRows ?? []).sort(
		(a, b) =>
			TEAM_COLOR_ORDER.indexOf(a.color as (typeof TEAM_COLOR_ORDER)[number]) -
			TEAM_COLOR_ORDER.indexOf(b.color as (typeof TEAM_COLOR_ORDER)[number])
	);

	const challengeIds = (setChallengeRows ?? []).map((sc) => sc.challenge_id);
	const positionMap = new Map((setChallengeRows ?? []).map((sc) => [sc.challenge_id, sc.position]));

	const [challengeResult, attemptsResult, subsResult, activityResult, teamPowerupsResult] =
		await Promise.all([
			challengeIds.length
				? db
						.from('challenges')
						.select('id, title, variant, timer_seconds, stage_label, status, points_config')
						.in('id', challengeIds)
				: { data: [] as never[] },
			challengeIds.length
				? db.from('challenge_attempts').select('*').in('challenge_id', challengeIds)
				: { data: [] as never[] },
			challengeIds.length
				? db
						.from('submissions')
						.select('id, team_id, challenge_id, score, status, is_final, answers')
						.in('challenge_id', challengeIds)
				: { data: [] as never[] },
			teams.length
				? db
						.from('activity_log')
						.select('*')
						.in(
							'team_id',
							teams.map((t) => t.id)
						)
						.order('created_at', { ascending: false })
						.limit(30)
				: { data: [] as never[] },
			teams.length
				? db
						.from('team_powerups')
						.select('id, team_id, status, powerup_types(id, name, icon)')
						.in(
							'team_id',
							teams.map((t) => t.id)
						)
						.eq('set_id', set.id)
						// 'active' isn't in this branch's team_powerups status CHECK yet
						// (P3b activation, migration 0047, not merged here) — the hand-
						// maintained database.ts type reflects that. Query forward-
						// compatibly for when it lands; cast past the stale union.
						.in('status', ['held', 'active'] as unknown as ('pending' | 'held' | 'used' | 'lost')[])
				: { data: [] as never[] }
		]);

	// Extra tijd, Freeze en Time Drain per lopende beurt, zodat de klok hier gelijk
	// loopt met die op de telefoon.
	const timeBonuses = Object.fromEntries(
		await loadTimeBonuses(
			db,
			(attemptsResult.data ?? []).filter((a) => !a.ended_at)
		).catch(() => new Map<string, number>())
	);

	// Powerup catalog for the host-tools sheet. coming_soon types are excluded:
	// granting one would write a row that no activation branch can act on.
	const { data: powerupTypeRows } = await db
		.from('powerup_types')
		.select('id, name, icon, category, immediate_use, holdable, coming_soon')
		.eq('coming_soon', false)
		.order('sort_order');
	const powerupTypes: PowerupTypeOption[] = (powerupTypeRows ?? []).map((t) => ({
		id: t.id,
		name: t.name,
		icon: t.icon,
		category: t.category,
		immediate_use: t.immediate_use,
		holdable: t.holdable
	}));

	// Sort challenges by their position in the set
	const challenges = (challengeResult.data ?? []).sort(
		(a, b) => (positionMap.get(a.id) ?? 0) - (positionMap.get(b.id) ?? 0)
	);

	const teamPowerups = (
		(teamPowerupsResult.data ?? []) as unknown as Array<{
			id: string;
			team_id: string;
			status: 'pending' | 'held' | 'used' | 'lost' | 'active' | 'consumed';
			powerup_types: { id: string; name: string; icon: string | null } | null;
		}>
	).map((row) => ({
		id: row.id,
		team_id: row.team_id,
		status: row.status,
		powerup_types: row.powerup_types
	}));

	// Battle mode (stuk 2): per-battle-challenge turnout, for the "Resolve now"
	// host fallback (absentee teams block the auto-hook in scoreAndPersistSubmission
	// on purpose — this is where the host steps in). Same parseBattleConfig the
	// editor + resolveBattle read, so this can never drift from what's configured.
	const setChallengeByChallenge = new Map(
		(setChallengeRows ?? []).map((sc) => [sc.challenge_id, sc])
	);
	const teamIds = teams.map((t) => t.id);
	const battleStatus: Record<string, BattleStatus> = {};
	for (const ch of challenges) {
		const { enabled } = parseBattleConfig((ch as { points_config?: unknown }).points_config);
		if (!enabled) continue;
		const sc = setChallengeByChallenge.get(ch.id) as
			| { battle_resolved_at?: string | null; battle_ranking?: unknown }
			| undefined;
		const finishedTeamIds = new Set(
			(attemptsResult.data ?? [])
				.filter((a) => a.challenge_id === ch.id && a.ended_at != null)
				.map((a) => a.team_id)
		);
		battleStatus[ch.id] = {
			resolved: sc?.battle_resolved_at != null,
			ranking: (sc?.battle_ranking as BattleRankEntry[] | null) ?? null,
			outstandingTeamIds: teamIds.filter((id) => !finishedTeamIds.has(id)),
			hasSubmission: (subsResult.data ?? []).some((s) => s.challenge_id === ch.id)
		};
	}

	return {
		teams,
		players: playerRows ?? [],
		challenges,
		attempts: attemptsResult.data ?? [],
		timeBonuses,
		submissions: subsResult.data ?? [],
		activity: activityResult.data ?? [],
		teamPowerups,
		powerupTypes,
		battleStatus
	};
}

/** Wat de host zelf heeft bijgestuurd, nieuwste eerst. */
export async function laadIngrepen(db: SupabaseClient<Database>, teamCount: number) {
	const { data: teams } = await db
		.from('teams')
		.select('id')
		.in('color', TEAM_COLOR_ORDER.slice(0, teamCount));
	const { data } = await db
		.from('activity_log')
		.select('*')
		.in(
			'team_id',
			(teams ?? []).map((t) => t.id)
		)
		.eq('payload->>source', 'host_console')
		.gte('created_at', new Date(Date.now() - 12 * 3600_000).toISOString())
		.order('created_at', { ascending: false })
		.limit(20);
	return data ?? [];
}
