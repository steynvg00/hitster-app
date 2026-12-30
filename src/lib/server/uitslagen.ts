import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '$lib/types/database';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';

type AdminClient = SupabaseClient<Database>;
type SetRij = Database['public']['Tables']['game_sets']['Row'];

/** Een regel van game_sets.last_results. Wat optioneel is, ontbreekt bij uitslagen van voor 2027. */
export type LastResultEntry = {
	rank: number;
	team_id: string;
	team_name: string;
	score: number;
	photo_url: null;
	spelers?: string[];
	delen?: { naam: string; punten: number }[];
	op?: string;
	minuten?: number;
};

export type UitslagTeam = {
	id: string;
	naam: string;
	score: number;
	plek: number;
	spelers: string[];
};
export type Uitslag = {
	/** Id van de set. Van elke set is de laatste keer bewaard. */
	id: string;
	naam: string;
	stand: 'bezig' | 'gepauzeerd' | 'afgelopen';
	op: string | null;
	minuten: number | null;
	teams: UitslagTeam[];
	/** Punten per onderdeel, in de volgorde van `teams`. Leeg als dat niet bewaard is. */
	delen: { naam: string; punten: number[] }[];
	/** De scores staan er nog, dus het spel kan verder waar het gebleven was. */
	kanVerder: boolean;
};

const EXTRA = 'Bonus en bijsturen';

function metPlek(teams: Omit<UitslagTeam, 'plek'>[]): UitslagTeam[] {
	const l = teams.toSorted((a, b) => b.score - a.score);
	return l.map((t) => ({ ...t, plek: l.findIndex((x) => x.score === t.score) + 1 }));
}

function uitBewaard(last: Json | null) {
	const l = Array.isArray(last) ? (last as unknown as LastResultEntry[]) : [];
	// een reset van een set die nooit is gespeeld, bewaart alleen nullen
	if (!l.some((t) => t.score > 0)) return null;
	const teams = metPlek(
		l
			.toSorted((a, b) => a.rank - b.rank)
			.map((t) => ({ id: t.team_id, naam: t.team_name, score: t.score, spelers: t.spelers ?? [] }))
	);
	const van = (id: string) => l.find((t) => t.team_id === id)?.delen;
	return {
		teams,
		delen: (l[0].delen ?? []).map((d, i) => ({
			naam: d.naam,
			punten: teams.map((t) => van(t.id)?.[i]?.punten ?? 0)
		})),
		op: l[0].op ?? null,
		minuten: l[0].minuten ?? null
	};
}

const SPELREGELS =
	'id, name, status, play_state, team_count, started_at, ended_at, player_epoch, recap_ranking, last_results' as const;
type Set = Pick<
	SetRij,
	| 'id'
	| 'name'
	| 'status'
	| 'play_state'
	| 'team_count'
	| 'started_at'
	| 'ended_at'
	| 'player_epoch'
	| 'recap_ranking'
	| 'last_results'
>;

/**
 * De stand zoals die nu in de tabellen staat. teams.score telt (met bonussen en bijsturen), maar die
 * hoort bij het laatst gestarte spel; van een ouder spel zijn alleen de punten van de challenges over.
 */
async function reken(db: AdminClient, sets: Set[], nieuwste: string | null) {
	const ids = sets.map((s) => s.id);
	const [{ data: teams }, { data: rijen }, { data: spelers }] = await Promise.all([
		db.from('teams').select('id, color, display_name, score'),
		db.from('set_challenges').select('set_id, challenge_id, position').in('set_id', ids),
		db.from('players').select('display_name, team_id, set_id').in('set_id', ids)
	]);
	const chIds = [...new Set((rijen ?? []).map((r) => r.challenge_id))];
	const [{ data: titels }, { data: subs }] = chIds.length
		? await Promise.all([
				db.from('challenges').select('id, title').in('id', chIds),
				db
					.from('submissions')
					.select('challenge_id, team_id, score, submitted_at')
					.in('challenge_id', chIds)
					.eq('is_final', true)
			])
		: [{ data: [] }, { data: [] }];

	return new Map(
		sets.map((s) => {
			const mee = (teams ?? []).filter((t) =>
				TEAM_COLOR_ORDER.slice(0, s.team_count).includes(t.color)
			);
			const mijn = (rijen ?? [])
				.filter((r) => r.set_id === s.id)
				.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
			// een challenge kan later ook in een andere set gespeeld zijn
			const van = s.started_at ? Date.parse(s.started_at) : 0;
			const tot = s.ended_at && s.status !== 'active' ? Date.parse(s.ended_at) + 60_000 : Infinity;
			const punten = (ch: string, team: string) =>
				(subs ?? [])
					.filter((x) => {
						const t = Date.parse(x.submitted_at);
						// de nieuwste set kan na sluiten verder gespeeld zijn, en dan is started_at opnieuw gezet
						return (
							x.challenge_id === ch &&
							x.team_id === team &&
							(s.id === nieuwste || t >= van) &&
							t <= tot
						);
					})
					.reduce((n, x) => n + (x.score ?? 0), 0);
			const delen = mijn.map((r) => ({
				naam: titels?.find((c) => c.id === r.challenge_id)?.title ?? 'Challenge',
				per: new Map(mee.map((t) => [t.id, punten(r.challenge_id, t.id)]))
			}));
			const som = new Map(
				mee.map((t) => [t.id, delen.reduce((n, d) => n + (d.per.get(t.id) ?? 0), 0)])
			);
			const totaal = (t: (typeof mee)[number]) =>
				s.id === nieuwste ? t.score : (som.get(t.id) ?? 0);
			const extra = new Map(mee.map((t) => [t.id, totaal(t) - (som.get(t.id) ?? 0)]));
			if (delen.length && [...extra.values()].some(Boolean))
				delen.push({ naam: EXTRA, per: extra });

			const uit = metPlek(
				mee.map((t) => ({
					id: t.id,
					naam: t.display_name,
					score: totaal(t),
					spelers: (spelers ?? [])
						.filter((p) => p.set_id === s.id && p.team_id === t.id)
						.map((p) => p.display_name)
				}))
			);
			const einde = s.ended_at ?? (s.status === 'active' ? new Date().toISOString() : null);
			return [
				s.id,
				{
					teams: uit,
					delen: delen.map((d) => ({
						naam: d.naam,
						punten: uit.map((t) => d.per.get(t.id) ?? 0)
					})),
					op: s.ended_at ?? s.started_at,
					minuten:
						s.started_at && einde
							? Math.max(1, Math.round((Date.parse(einde) - Date.parse(s.started_at)) / 60_000))
							: null
				}
			] as const;
		})
	);
}

async function nieuwsteGestart(db: AdminClient): Promise<string | null> {
	const { data } = await db
		.from('game_sets')
		.select('id')
		.not('started_at', 'is', null)
		.order('started_at', { ascending: false })
		.limit(1);
	return data?.[0]?.id ?? null;
}

/**
 * De eindscore per team voor podium, wachtscherm en bedankpagina: dezelfde stand als tijdens het spel,
 * dus met bonussen en bijsturen. null als alleen de punten van de challenges er nog zijn.
 */
export async function eindScores(db: AdminClient, id: string): Promise<Map<string, number> | null> {
	const [{ data: set }, nieuwste] = await Promise.all([
		db.from('game_sets').select('last_results').eq('id', id).maybeSingle(),
		nieuwsteGestart(db)
	]);
	if (nieuwste === id) {
		const { data } = await db.from('teams').select('id, score');
		return new Map((data ?? []).map((t) => [t.id, t.score]));
	}
	const oud = uitBewaard(set?.last_results ?? null);
	return oud && new Map(oud.teams.map((t) => [t.id, t.score]));
}

/** De laatste keer dat elke set is gespeeld, nieuwste eerst. */
export async function laadUitslagen(db: AdminClient): Promise<Uitslag[]> {
	const [{ data }, nieuwste] = await Promise.all([
		db.from('game_sets').select(SPELREGELS).or('started_at.not.is.null,last_results.not.is.null'),
		nieuwsteGestart(db)
	]);
	const sets = (data ?? []) as Set[];
	// een set die open staat maar nog niet begonnen is, heeft alleen de uitslag van de vorige keer
	const nu = sets.filter(
		(s) => s.started_at && !(s.status === 'active' && s.play_state === 'joining')
	);
	const berekend = nu.length ? await reken(db, nu, nieuwste) : null;

	return sets
		.flatMap((s): Uitslag[] => {
			const vers = berekend?.get(s.id);
			if (vers?.teams.some((t) => t.score > 0) || (vers && s.status === 'active')) {
				const klaar = !!s.ended_at || !!(s.recap_ranking as string[] | null)?.length;
				return [
					{
						id: s.id,
						naam: s.name,
						stand: s.status === 'active' ? 'bezig' : klaar ? 'afgelopen' : 'gepauzeerd',
						kanVerder: s.status !== 'active' && !klaar && s.id === nieuwste,
						...vers
					}
				];
			}
			const oud = uitBewaard(s.last_results);
			if (oud)
				return [
					{
						id: s.id,
						naam: s.name,
						stand: 'afgelopen',
						kanVerder: false,
						...oud,
						op: oud.op ?? s.player_epoch
					}
				];
			// wel gestart, maar er is niets gescoord
			return vers
				? [
						{
							id: s.id,
							naam: s.name,
							stand: s.ended_at ? 'afgelopen' : 'gepauzeerd',
							kanVerder: !s.ended_at && s.id === nieuwste,
							...vers
						}
					]
				: [];
		})
		.sort((a, b) => (b.op ?? '').localeCompare(a.op ?? ''));
}

/** De stand van een set in de vorm van last_results, om te bewaren voordat de tabellen leeg gaan. */
export async function standOmTeBewaren(db: AdminClient, id: string): Promise<LastResultEntry[]> {
	const [{ data }, nieuwste] = await Promise.all([
		db.from('game_sets').select(SPELREGELS).eq('id', id).maybeSingle(),
		nieuwsteGestart(db)
	]);
	if (!data?.started_at) return [];
	const u = (await reken(db, [data as Set], nieuwste)).get(id)!;
	if (!u.teams.some((t) => t.score > 0)) return [];
	return u.teams.map((t, i) => ({
		rank: t.plek,
		team_id: t.id,
		team_name: t.naam,
		score: t.score,
		photo_url: null,
		spelers: t.spelers,
		delen: u.delen.map((d) => ({ naam: d.naam, punten: d.punten[i] })),
		...(u.op ? { op: u.op } : {}),
		...(u.minuten ? { minuten: u.minuten } : {})
	}));
}
