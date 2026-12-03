/**
 * Familie-editie · beurtmechanisme IN HET GEHEUGEN, voor de lokale demo op
 * /familie/voorbeeld. Geen Supabase, geen server.
 *
 * Dit is een spiegel van de echte keten, niet een eigen variant:
 *
 *   echte route   src/lib/server/familie/turns.ts   (verbinding, kosten)
 *                 → familie_*-functies in migratie 0083 (beurt, volgorde, geld)
 *   demo          deze functies, met dezelfde controles in DEZELFDE volgorde
 *                 en dezelfde redencodes (FamilieReason)
 *
 * De regels zelf komen uit dezelfde bronnen: config.ts (startmunten, kosten,
 * bijverdienen) en graph.json via graph.ts (resolveMove). Dat de demo en de
 * database zich hetzelfde gedragen wordt bewaakt door sectie H van
 * tests/bots/verify-familie-beurten.ts: dezelfde reeks acties (ook ongeldige)
 * door beide, en na elke stap dezelfde uitkomst en dezelfde stand.
 *
 * Elke functie geeft een NIEUWE staat terug (de oude blijft ongemoeid), zodat
 * de pagina gewoon `state = r.state` kan doen.
 */
import { FAMILIE_CONFIG, type FamilieConfig } from './config.ts';
import { CONNECTION_LABEL, GRAPH, nodeLabel, resolveMove, type Graph } from './graph.ts';
import {
	TEAM_NAMES,
	TEAM_SLUGS,
	type FamilieReason,
	type TeamSlug,
	type TvState
} from './types.ts';

export type DemoTeam = {
	id: string;
	slug: TeamSlug;
	name: string;
	captain_name: string;
	position_node: string;
	coins: number;
	turn_index: number;
	hints_found: number;
};

export type DemoLogEntry = { turn: number; round: number; team: TeamSlug | null; text: string };

export type DemoState = {
	status: 'running';
	round: number;
	turn_number: number;
	current_team_id: string;
	turn_claimed: boolean;
	turn_moved: boolean;
	turn_earned: boolean;
	/** Op beurtvolgorde (turn_index 0..n-1). */
	teams: DemoTeam[];
	/** Nieuwste eerst. */
	log: DemoLogEntry[];
};

export type DemoRef = { teamId: string; expectedTurn: number };
export type DemoResult =
	| { ok: true; state: DemoState }
	| { ok: false; reason: FamilieReason; state: DemoState };

const LOG_MAX = 60;

export function demoTeamId(slug: TeamSlug): string {
	return `demo-${slug}`;
}

/** Fisher-Yates over de vier teams. */
export function shuffledOrder(rand: () => number = Math.random): TeamSlug[] {
	const order = [...TEAM_SLUGS];
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	return order;
}

/**
 * Nieuw spel, meteen gestart: zoals familie_start_game — één keer een
 * willekeurige volgorde, iedereen op de start met startmunten, ronde 1,
 * beurt 1, eerste team aan de beurt maar nog niet geclaimd.
 */
export function newDemo(
	opts: {
		order?: TeamSlug[];
		captains?: Partial<Record<TeamSlug, string>>;
		rand?: () => number;
		config?: FamilieConfig;
	} = {}
): DemoState {
	const config = opts.config ?? FAMILIE_CONFIG;
	const order = opts.order ?? shuffledOrder(opts.rand);
	if (order.length < 2) throw new Error('newDemo: minstens twee teams');
	const teams: DemoTeam[] = order.map((slug, i) => ({
		id: demoTeamId(slug),
		slug,
		name: TEAM_NAMES[slug],
		captain_name: opts.captains?.[slug] ?? '',
		position_node: config.startNode,
		coins: config.startCoins,
		turn_index: i,
		hints_found: 0
	}));
	return {
		status: 'running',
		round: 1,
		turn_number: 1,
		current_team_id: teams[0].id,
		turn_claimed: false,
		turn_moved: false,
		turn_earned: false,
		teams,
		log: [
			{
				turn: 1,
				round: 1,
				team: null,
				text: `Volgorde: ${teams.map((t) => t.name).join(' → ')}`
			}
		]
	};
}

export function currentTeam(s: DemoState): DemoTeam {
	return s.teams.find((t) => t.id === s.current_team_id)!;
}

// ── poorten (spiegel van familie__turn_guard) ─────────────────────────────────

function guard(s: DemoState, ref: DemoRef): FamilieReason | null {
	if (s.status !== 'running') return 'not_running';
	if (s.turn_number !== ref.expectedTurn) return 'stale';
	if (s.current_team_id !== ref.teamId) return 'not_your_turn';
	return null;
}

function no(s: DemoState, reason: FamilieReason): DemoResult {
	return { ok: false, reason, state: s };
}

function withLog(s: DemoState, team: TeamSlug | null, text: string): DemoLogEntry[] {
	return [{ turn: s.turn_number, round: s.round, team, text }, ...s.log].slice(0, LOG_MAX);
}

// ── acties ────────────────────────────────────────────────────────────────────

/** "Wij zijn het team". Idempotent, zoals familie_claim_turn. */
export function demoClaim(s: DemoState, ref: DemoRef): DemoResult {
	const g = guard(s, ref);
	if (g) return no(s, g);
	if (s.turn_claimed) return { ok: true, state: s };
	return { ok: true, state: { ...s, turn_claimed: true } };
}

/**
 * Eén verplaatsing. Volgorde van controles = makeMove (TS) gevolgd door
 * familie_move (database): eerst verbinding en saldo, dan beurt en status.
 */
export function demoMove(
	s: DemoState,
	ref: DemoRef & { edgeId: string },
	graph: Graph = GRAPH,
	config: FamilieConfig = FAMILIE_CONFIG
): DemoResult {
	const team = s.teams.find((t) => t.id === ref.teamId);
	if (!team) return no(s, 'not_your_turn');
	const move = resolveMove(team.position_node, ref.edgeId, graph, config);
	if (!move) return no(s, 'no_connection');
	if (team.coins < move.cost) return no(s, 'insufficient_coins');

	const g = guard(s, ref);
	if (g) return no(s, g);
	if (!s.turn_claimed) return no(s, 'not_claimed');
	if (s.turn_moved) return no(s, 'already_moved');

	const coins = team.coins - move.cost;
	const how = CONNECTION_LABEL[move.type].toLowerCase();
	const price = move.cost === 0 ? 'gratis' : `−${move.cost}`;
	return {
		ok: true,
		state: {
			...s,
			turn_moved: true,
			teams: s.teams.map((t) => (t.id === team.id ? { ...t, position_node: move.to, coins } : t)),
			log: withLog(s, team.slug, `${how} naar ${nodeLabel(move.to, graph)} (${price})`)
		}
	};
}

/** Bijverdienen, één keer per beurt. PLACEHOLDER-bedrag uit config.ts. */
export function demoEarn(
	s: DemoState,
	ref: DemoRef,
	config: FamilieConfig = FAMILIE_CONFIG
): DemoResult {
	const g = guard(s, ref);
	if (g) return no(s, g);
	if (!s.turn_claimed) return no(s, 'not_claimed');
	if (s.turn_earned) return no(s, 'already_earned');
	if (config.bijverdienen <= 0) return no(s, 'bad_amount');

	const team = currentTeam(s);
	return {
		ok: true,
		state: {
			...s,
			turn_earned: true,
			teams: s.teams.map((t) =>
				t.id === team.id ? { ...t, coins: t.coins + config.bijverdienen } : t
			),
			log: withLog(s, team.slug, `bijverdiend (+${config.bijverdienen})`)
		}
	};
}

/** Beurt afronden: volgende team, beurt +1, na het laatste team ronde +1. */
export function demoEndTurn(s: DemoState, ref: DemoRef): DemoResult {
	const g = guard(s, ref);
	if (g) return no(s, g);
	if (!s.turn_claimed) return no(s, 'not_claimed');

	const team = currentTeam(s);
	const nextIndex = (team.turn_index + 1) % s.teams.length;
	const next = s.teams.find((t) => t.turn_index === nextIndex)!;
	const round = s.round + (nextIndex === 0 ? 1 : 0);

	let log = withLog(s, team.slug, `beurt afgerond, ${next.name} is aan de beurt`);
	if (round !== s.round) {
		log = [
			{ turn: s.turn_number + 1, round, team: null, text: `Ronde ${round} begint` },
			...log
		].slice(0, LOG_MAX);
	}
	return {
		ok: true,
		state: {
			...s,
			current_team_id: next.id,
			turn_number: s.turn_number + 1,
			round,
			turn_claimed: false,
			turn_moved: false,
			turn_earned: false,
			log
		}
	};
}

/**
 * Wat de TV te zien krijgt: precies de velden van familie_tv_state(), niets
 * meer. Zo test de demo ook dat de TV-weergave met die lijst uitkomt.
 */
export function demoTvState(s: DemoState): TvState {
	return {
		game_id: 'demo',
		name: 'Lokale demo',
		status: s.status,
		round: s.round,
		turn_number: s.turn_number,
		teams: s.teams.map((t) => ({
			slug: t.slug,
			name: t.name,
			position_node: t.position_node,
			coins: t.coins,
			hints_found: t.hints_found,
			turn_index: t.turn_index,
			is_current: t.id === s.current_team_id
		}))
	};
}
