import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '$lib/types/database';
import type { LastResultEntry } from '$lib/server/reset';

type AdminClient = SupabaseClient<Database>;

export type GespeeldeSet = {
	id: string;
	name: string;
	team_count: number;
	gespeeld_op: string | null;
	afgelopen: boolean;
	/** Beste drie; `score` is null als alleen de volgorde bewaard is. */
	top: { naam: string; score: number | null }[];
};

type Rij = Pick<
	Database['public']['Tables']['game_sets']['Row'],
	| 'id'
	| 'name'
	| 'team_count'
	| 'started_at'
	| 'ended_at'
	| 'player_epoch'
	| 'recap_ranking'
	| 'last_results'
>;

function uitslag(last: Json | null): LastResultEntry[] {
	const l = Array.isArray(last) ? (last as unknown as LastResultEntry[]) : [];
	// een reset van een set die nooit is gespeeld, bewaart alleen nullen
	return l.some((t) => t.score > 0) ? l.toSorted((a, b) => a.rank - b.rank) : [];
}

/**
 * Van een rij uit game_sets naar "wanneer gespeeld en wie won".
 *
 * Na een recap zonder reset staat de stand in recap_ranking (laatste eerst) en de tijd in started_at.
 * "End & reset" wist die allebei en zet de stand in last_results; het moment van de reset staat dan
 * in player_epoch, en dat is dezelfde avond.
 */
export function naarGespeeld(g: Rij, teamNaam: Map<string, string>): GespeeldeSet | null {
	const volgorde = ((g.recap_ranking as string[] | null) ?? []).toReversed();
	const bewaard = uitslag(g.last_results);
	if (!g.started_at && !bewaard.length) return null;
	const top = volgorde.length
		? volgorde.flatMap((id) => {
				const naam = teamNaam.get(id);
				return naam ? [{ naam, score: null }] : [];
			})
		: g.started_at
			? []
			: bewaard.map((t) => ({ naam: t.team_name, score: t.score }));
	return {
		id: g.id,
		name: g.name,
		team_count: g.team_count,
		gespeeld_op: g.ended_at ?? g.started_at ?? g.player_epoch,
		afgelopen: g.ended_at !== null || top.length > 0,
		top: top.slice(0, 3)
	};
}

/** Eerder gespeelde sets, nieuwste eerst. De set die nu open staat hoort er niet bij. */
export async function laadGespeeld(
	db: AdminClient,
	teams: { id: string; display_name: string }[],
	aantal = 8
): Promise<GespeeldeSet[]> {
	const { data } = await db
		.from('game_sets')
		.select('id, name, team_count, started_at, ended_at, player_epoch, recap_ranking, last_results')
		.eq('status', 'inactive')
		.or('started_at.not.is.null,last_results.not.is.null');
	const naam = new Map(teams.map((t) => [t.id, t.display_name]));
	return (data ?? [])
		.flatMap((g) => naarGespeeld(g, naam) ?? [])
		.sort((a, b) => (b.gespeeld_op ?? '').localeCompare(a.gespeeld_op ?? ''))
		.slice(0, aantal);
}
