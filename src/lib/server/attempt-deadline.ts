import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';

type AdminClient = SupabaseClient<Database>;

type Attempt = {
	id: string;
	team_id: string;
	challenge_id: string;
	started_at: string;
	timer_override_seconds?: number | null;
};

/** started_at komt van de app-server, activated_at van de database. */
const KLOKVERSCHIL_MS = 2_000;

/**
 * Hoeveel seconden er per beurt bij (of af) zijn gekomen: extra tijd van de host,
 * Time Boost, Freeze en Time Drain.
 *
 * De ENIGE plek die dat uitrekent. De telefoon, het host-scherm en
 * /api/auto-submit deden dit eerder elk op hun eigen manier, en daardoor liep de
 * klok per scherm anders.
 *
 * Alleen effecten van na de start van deze beurt tellen. Na het terugzetten van
 * een challenge begint een nieuwe beurt, en die hoort de tijd van de vorige niet
 * te erven.
 */
export async function loadTimeBonuses(
	db: AdminClient,
	attempts: Attempt[]
): Promise<Map<string, number>> {
	const bonus = new Map<string, number>();
	if (attempts.length === 0) return bonus;

	const { data: effects, error } = await db
		.from('team_effects')
		.select('team_id, payload, activated_at')
		.in('effect_type', ['time_boost', 'freeze', 'time_drain'])
		.in('team_id', [...new Set(attempts.map((a) => a.team_id))]);

	// Niet stilletjes op nul uitkomen: dan zou een beurt te vroeg gesloten worden.
	if (error) throw new Error(error.message);

	for (const a of attempts) {
		const vanaf = new Date(a.started_at).getTime() - KLOKVERSCHIL_MS;
		let som = 0;
		for (const e of effects ?? []) {
			const p = (e.payload ?? {}) as { added_seconds?: number; challenge_id?: string };
			if (e.team_id !== a.team_id || p.challenge_id !== a.challenge_id) continue;
			if (e.activated_at && new Date(e.activated_at).getTime() < vanaf) continue;
			som += p.added_seconds ?? 0;
		}
		if (som !== 0) bonus.set(a.id, som);
	}
	return bonus;
}

/** Eindtijd in ms, of null als deze beurt geen klok heeft. */
export function attemptEndsAt(
	attempt: Attempt,
	challengeSeconds: number | null | undefined,
	bonusSeconds: number
): number | null {
	const seconds = attempt.timer_override_seconds ?? challengeSeconds ?? 0;
	if (seconds <= 0) return null;
	return new Date(attempt.started_at).getTime() + (seconds + bonusSeconds) * 1000;
}
