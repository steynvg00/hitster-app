import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import type { TvStand } from '$lib/console/tv';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';

/** Wat er op de tv kan staan. Verborgen scores gaan niet mee, want de tv-pagina is openbaar. */
export async function laadTv(
	db: SupabaseClient<Database>,
	s: Database['public']['Tables']['game_sets']['Row']
): Promise<TvStand> {
	const [{ data: teams }, { data: spelers }, { data: rijen }] = await Promise.all([
		db
			.from('teams')
			.select('id, color, display_name, score')
			.in('color', TEAM_COLOR_ORDER.slice(0, s.team_count)),
		db.from('players').select('id, display_name, photo_url').eq('set_id', s.id).order('created_at'),
		db.from('set_challenges').select('challenge_id').eq('set_id', s.id)
	]);
	const ids = (rijen ?? []).map((r) => r.challenge_id);
	const { data: beurten } = ids.length
		? await db.from('challenge_attempts').select('team_id, ended_at').in('challenge_id', ids)
		: { data: [] };
	const loopt = s.status === 'active' && s.play_state === 'playing';
	// voor de start staan hier nog de punten van het vorige spel
	const telt = s.status === 'active' && s.play_state !== 'joining';
	const verborgen = !!s.scores_hidden;
	const alle = teams ?? [];
	return {
		set: {
			id: s.id,
			name: s.name,
			status: s.status,
			play_state: s.play_state,
			tv_scherm: s.tv_scherm
		},
		joinVia: s.join_via === 'nfc' ? 'nfc' : 'qr',
		speeltijd: s.total_timer_seconds,
		eind:
			loopt && s.total_timer_seconds && s.started_at
				? Date.parse(s.started_at) + s.total_timer_seconds * 1000
				: null,
		challenges: ids.length,
		verwacht: s.expected_player_count,
		teams: alle
			.toSorted((a, b) => TEAM_COLOR_ORDER.indexOf(a.color) - TEAM_COLOR_ORDER.indexOf(b.color))
			.map((t) => ({
				id: t.id,
				naam: t.display_name,
				kleur: t.color,
				af: telt ? (beurten ?? []).filter((b) => b.team_id === t.id && b.ended_at).length : 0,
				punten: verborgen ? null : telt ? t.score : 0,
				plek: verborgen || !telt ? 1 : alle.filter((x) => x.score > t.score).length + 1
			})),
		spelers: (spelers ?? []).map((p) => ({
			id: p.id,
			naam: p.display_name,
			foto: p.photo_url
		})),
		verborgen,
		nu: Date.now()
	};
}
