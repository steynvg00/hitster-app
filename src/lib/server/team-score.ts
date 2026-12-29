import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';

type AdminClient = SupabaseClient<Database>;

/** Een teamscore zakt in dit spel nergens onder nul. */
export const SCORE_ONDERGRENS = 0;

const POGINGEN = 12;

export type ScoreUitkomst =
	| { ok: true; oldScore: number; newScore: number; clamped: boolean }
	| { ok: false; error: string };

/**
 * Punten bij een teamscore optellen zonder een gelijktijdige wijziging te wissen.
 *
 * Elk pad dat de score verplaatst las hem eerst en schreef daarna een vast getal
 * terug. Komt er tussen dat lezen en schrijven iets anders binnen (een
 * inlevering, een host-correctie, de kroonbonus), dan was die wijziging weg.
 * Hier geldt de schrijfactie alleen als de score nog is wat er gelezen werd; zo
 * niet, dan wordt er opnieuw gelezen en geteld.
 */
export async function addToTeamScore(
	db: AdminClient,
	teamId: string,
	delta: number,
	extra: { current_streak?: number } = {}
): Promise<ScoreUitkomst> {
	for (let poging = 0; poging < POGINGEN; poging++) {
		const { data: team, error: leesFout } = await db
			.from('teams')
			.select('score')
			.eq('id', teamId)
			.maybeSingle();
		if (leesFout) return { ok: false, error: leesFout.message };
		if (!team) return { ok: false, error: 'Team niet gevonden.' };

		const oldScore = team.score ?? 0;
		const newScore = Math.max(SCORE_ONDERGRENS, oldScore + delta);
		const { data: geraakt, error } = await db
			.from('teams')
			.update({ score: newScore, ...extra })
			.eq('id', teamId)
			.eq('score', oldScore)
			.select('id');
		if (error) return { ok: false, error: error.message };
		if (geraakt && geraakt.length === 0) {
			await new Promise((r) => setTimeout(r, 10 + Math.random() * 40));
			continue;
		}
		return { ok: true, oldScore, newScore, clamped: oldScore + delta < SCORE_ONDERGRENS };
	}
	return { ok: false, error: 'De score veranderde steeds tegelijk. Probeer het nog een keer.' };
}
