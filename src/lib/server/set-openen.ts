import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import { generateAssignmentSlots, TEAM_COLOR_ORDER } from '$lib/server/randomize';
import type { LastResultEntry } from '$lib/server/reset';

type AdminClient = SupabaseClient<Database>;

/**
 * Zet een set open voor spelers. Er kan er maar een tegelijk open staan. Geeft een foutmelding terug,
 * of null.
 *
 * Standaard met een schone lei: scores op nul en oude pogingen en inzendingen van de challenges weg.
 * Stond er nog een eindstand die niet via "End & reset" was bewaard, dan gaat die eerst naar
 * last_results. Met `verder` blijven scores en antwoorden staan, voor een set die per ongeluk dicht ging.
 */
export async function openSet(
	db: AdminClient,
	id: string,
	{ verder = false }: { verder?: boolean } = {}
): Promise<string | null> {
	const { data: open } = await db.from('game_sets').select('name').eq('status', 'active').limit(1);
	if (open?.[0]) return `${open[0].name} staat nog open. Sluit die set eerst.`;

	const { data: set } = await db
		.from('game_sets')
		.select('team_count, expected_player_count, started_at, recap_ranking')
		.eq('id', id)
		.maybeSingle();
	if (!set) return 'Deze set bestaat niet meer.';

	const [{ data: rijen }, { data: teams }, { data: nieuwste }] = await Promise.all([
		db.from('set_challenges').select('challenge_id').eq('set_id', id),
		db.from('teams').select('id, display_name, score'),
		db
			.from('game_sets')
			.select('id')
			.not('started_at', 'is', null)
			.order('started_at', { ascending: false })
			.limit(1)
	]);
	const challengeIds = (rijen ?? []).map((r) => r.challenge_id);

	// teams.score is van het laatst gestarte spel, dus alleen dan horen die punten bij deze set
	const stand = ((set.recap_ranking as string[] | null) ?? []).toReversed();
	const vorige: LastResultEntry[] =
		nieuwste?.[0]?.id === id
			? stand.flatMap((teamId, i) => {
					const t = teams?.find((x) => x.id === teamId);
					return t
						? [
								{
									rank: i + 1,
									team_id: t.id,
									team_name: t.display_name,
									score: t.score,
									photo_url: null
								}
							]
						: [];
				})
			: [];

	const slots = set.expected_player_count
		? await generateAssignmentSlots(db, set.expected_player_count, set.team_count)
		: [];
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
			assignment_slots: slots as never,
			assignment_index: 0,
			...(vorige.length ? { last_results: vorige as never } : {})
		})
		.eq('id', id);
	if (error) return `De set openen lukte niet: ${error.message}`;
	if (verder) return null;

	const uitkomsten = await Promise.all([
		db.from('teams').update({ score: 0 }).in('color', TEAM_COLOR_ORDER.slice(0, set.team_count)),
		...(challengeIds.length
			? [
					db.from('challenge_attempts').delete().in('challenge_id', challengeIds),
					db.from('submissions').delete().in('challenge_id', challengeIds)
				]
			: [])
	]);
	const mis = uitkomsten.find((u) => u.error)?.error;
	return mis ? `De set staat open, maar de oude stand wissen lukte niet: ${mis.message}` : null;
}
