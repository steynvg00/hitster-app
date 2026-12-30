import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import { eindScores } from '$lib/server/uitslagen';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';
import { getRevealableBattles } from '$lib/server/battle';

/** Alles wat de host in de recap ziet: de eindstand van laag naar hoog, de battles en de snelste antwoorden. */
export async function laadRecap(
	db: SupabaseClient<Database>,
	set: { id: string; team_count: number }
) {
	const scopedColors = TEAM_COLOR_ORDER.slice(0, set.team_count);

	// Load teams, set challenges, submissions, players, and the reveal-order
	// battle list (stuk 3b — host phase indicator) in parallel
	const [{ data: teams }, { data: setChallenges }, { data: players }, battles] = await Promise.all([
		db.from('teams').select('id, color, display_name, score').in('color', scopedColors),
		db.from('set_challenges').select('challenge_id').eq('set_id', set.id),
		db.from('players').select('id, display_name, photo_url, team_id').eq('set_id', set.id),
		getRevealableBattles(db, set.id)
	]);

	const challengeIds = (setChallenges ?? []).map((sc) => sc.challenge_id);

	// Per-set scores + fastest-answer data — load in parallel
	const teamSetScores = new Map<string, number>();
	type FastestAnswer = {
		challenge_id: string;
		challenge_name: string;
		team_id: string;
		team_color: string;
		team_display_name: string;
		elapsed_seconds: number;
	};
	const fastestAnswers: FastestAnswer[] = [];

	if (challengeIds.length > 0) {
		const [{ data: subs }, { data: challenges }, { data: attempts }] = await Promise.all([
			db
				.from('submissions')
				.select('team_id, score, challenge_id, created_at')
				.in('challenge_id', challengeIds)
				.eq('is_final', true),
			db.from('challenges').select('id, title').in('id', challengeIds),
			db
				.from('challenge_attempts')
				.select('challenge_id, team_id, started_at')
				.in('challenge_id', challengeIds)
		]);

		for (const sub of subs ?? []) {
			if (sub.team_id) {
				teamSetScores.set(sub.team_id, (teamSetScores.get(sub.team_id) ?? 0) + (sub.score ?? 0));
			}
		}

		// Compute fastest correct submission per challenge
		const teamMap = new Map((teams ?? []).map((t) => [t.id, t]));
		const attemptMap = new Map((attempts ?? []).map((a) => [`${a.challenge_id}:${a.team_id}`, a]));

		for (const ch of challenges ?? []) {
			const correctSubs = (subs ?? []).filter(
				(s) => s.challenge_id === ch.id && (s.score ?? 0) > 0 && s.team_id
			);

			let fastest: FastestAnswer | null = null;
			for (const sub of correctSubs) {
				const attempt = attemptMap.get(`${ch.id}:${sub.team_id}`);
				if (!attempt) continue;
				const elapsed =
					(new Date(sub.created_at).getTime() - new Date(attempt.started_at).getTime()) / 1000;
				const team = teamMap.get(sub.team_id!);
				if (!team) continue;
				if (!fastest || elapsed < fastest.elapsed_seconds) {
					fastest = {
						challenge_id: ch.id,
						challenge_name: ch.title,
						team_id: team.id,
						team_color: team.color,
						team_display_name: team.display_name,
						elapsed_seconds: Math.max(0, elapsed)
					};
				}
			}

			if (fastest) fastestAnswers.push(fastest);
		}

		// Sort by elapsed ascending for display
		fastestAnswers.sort((a, b) => a.elapsed_seconds - b.elapsed_seconds);
	}

	for (const [team, score] of (await eindScores(db, set.id)) ?? []) teamSetScores.set(team, score);

	// Rank teams by per-set score (ascending = last place first for bottom-up reveal)
	const rankedTeams = (teams ?? [])
		.map((t) => ({ ...t, setScore: teamSetScores.get(t.id) ?? 0 }))
		.sort((a, b) => a.setScore - b.setScore);

	// Group players by team
	const playersByTeam: Record<
		string,
		{ id: string; display_name: string; photo_url: string | null }[]
	> = {};
	for (const t of rankedTeams) playersByTeam[t.id] = [];
	for (const p of players ?? []) {
		if (p.team_id && playersByTeam[p.team_id]) {
			playersByTeam[p.team_id]!.push(p);
		}
	}

	return {
		rankedTeams, // index 0 = last place, index N-1 = first place
		playersByTeam,
		fastestAnswers,
		// Reveal-order battle list (stuk 3b). Host-side only: this pass drives the
		// phase indicator and the reveal counter; the player/TV battle surfaces
		// are stuk 3c.
		battles: battles.map((b) => ({ challenge_id: b.challenge_id, title: b.title }))
	};
}
