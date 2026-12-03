/**
 * Familie-editie · beurtmechanisme, server-side.
 *
 * Twee lagen, elk met een eigen taak:
 *
 *   hier (TypeScript)   de spelregels die op DATA rusten: bestaat de gekozen
 *                       verbinding vanaf de huidige positie (graph.json), wat
 *                       kost hij (config.ts), hoeveel levert bijverdienen op.
 *   database (0083)     wat alleen de database betrouwbaar kan: is dit team
 *                       aan de beurt, klopt de verwachte turn_number nog, is
 *                       er deze beurt al gereisd/bijverdiend, genoeg munten —
 *                       allemaal onder een rij-lock op het spel.
 *
 * Elke actie neemt de turn_number mee die de console liet zien. Een tweede
 * "Beurt afronden" met hetzelfde nummer komt terug als reason 'stale' en
 * verandert niets.
 *
 * De client is een smalle interface (alleen .rpc), zodat
 * tests/bots/verify-familie-beurten.ts precies deze code tegen een echte
 * Postgres kan draaien. Geen $env-imports in dit bestand.
 */
import { FAMILIE_CONFIG, type FamilieConfig } from '../../familie/config.ts';
import { GRAPH, resolveMove, type Graph } from '../../familie/graph.ts';
import {
	TEAM_NAMES,
	TEAM_SLUGS,
	type ConsoleState,
	type FamilieReason,
	type TeamSlug
} from '../../familie/types.ts';

export type RpcClient = {
	rpc(
		fn: string,
		args?: Record<string, unknown>
	): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export type ActionResult =
	| { ok: true; state: ConsoleState; nextTeamId?: string }
	| { ok: false; reason: FamilieReason; state?: ConsoleState; detail?: string };

type RpcPayload = {
	ok: boolean;
	reason?: FamilieReason;
	state?: ConsoleState | null;
	next_team_id?: string;
	game_id?: string;
};

async function call(
	db: RpcClient,
	fn: string,
	args: Record<string, unknown>
): Promise<ActionResult & { gameId?: string }> {
	const { data, error } = await db.rpc(fn, args);
	if (error) return { ok: false, reason: 'db_error', detail: error.message };
	const p = data as RpcPayload | null;
	if (!p || typeof p !== 'object')
		return { ok: false, reason: 'db_error', detail: 'leeg antwoord' };
	if (!p.ok) return { ok: false, reason: p.reason ?? 'db_error', state: p.state ?? undefined };
	return {
		ok: true,
		state: p.state as ConsoleState,
		nextTeamId: p.next_team_id,
		gameId: p.game_id
	};
}

// ── Lezen ─────────────────────────────────────────────────────────────────────

export async function loadConsoleState(
	db: RpcClient,
	gameId: string
): Promise<ConsoleState | null> {
	const { data, error } = await db.rpc('familie_console_state', { p_game_id: gameId });
	if (error) throw new Error(`familie_console_state: ${error.message}`);
	return (data as ConsoleState | null) ?? null;
}

export async function listGames(db: RpcClient): Promise<ConsoleState[]> {
	const { data, error } = await db.rpc('familie_list_games', {});
	if (error) throw new Error(`familie_list_games: ${error.message}`);
	return (data as ConsoleState[] | null) ?? [];
}

// ── Spelleider ────────────────────────────────────────────────────────────────

export async function createGame(
	db: RpcClient,
	input: { name: string; captains: Partial<Record<TeamSlug, string>>; createdBy: string | null }
): Promise<ActionResult & { gameId?: string }> {
	const teams = TEAM_SLUGS.map((slug) => ({
		slug,
		name: TEAM_NAMES[slug],
		captain_name: (input.captains[slug] ?? '').trim().slice(0, 40)
	}));
	return call(db, 'familie_create_game', {
		p_name: input.name.trim().slice(0, 60),
		p_teams: teams,
		p_created_by: input.createdBy
	});
}

/** Eén keer: de database schudt de beurtvolgorde en zet iedereen op de start. */
export async function startGame(
	db: RpcClient,
	gameId: string,
	config: FamilieConfig = FAMILIE_CONFIG
): Promise<ActionResult> {
	return call(db, 'familie_start_game', {
		p_game_id: gameId,
		p_start_coins: config.startCoins,
		p_start_node: config.startNode
	});
}

// ── Beurt ─────────────────────────────────────────────────────────────────────

export type TurnRef = { gameId: string; teamId: string; expectedTurn: number };

function validRef(ref: TurnRef): boolean {
	return (
		typeof ref.gameId === 'string' &&
		ref.gameId.length > 0 &&
		typeof ref.teamId === 'string' &&
		ref.teamId.length > 0 &&
		Number.isInteger(ref.expectedTurn) &&
		ref.expectedTurn >= 0
	);
}

function refArgs(ref: TurnRef) {
	return { p_game_id: ref.gameId, p_team_id: ref.teamId, p_expected_turn: ref.expectedTurn };
}

export async function claimTurn(db: RpcClient, ref: TurnRef): Promise<ActionResult> {
	if (!validRef(ref)) return { ok: false, reason: 'bad_input' };
	return call(db, 'familie_claim_turn', refArgs(ref));
}

/**
 * Eén verplaatsing. `edgeId` is de verbinding die de console toonde; de server
 * bepaalt zelf de bestemming (vanaf de ACTUELE positie) en de kosten.
 */
export async function makeMove(
	db: RpcClient,
	ref: TurnRef & { edgeId: string },
	graph: Graph = GRAPH,
	config: FamilieConfig = FAMILIE_CONFIG
): Promise<ActionResult> {
	if (!validRef(ref) || typeof ref.edgeId !== 'string') return { ok: false, reason: 'bad_input' };

	const state = await loadConsoleState(db, ref.gameId);
	if (!state) return { ok: false, reason: 'not_found' };
	const team = state.teams.find((t) => t.id === ref.teamId);
	if (!team) return { ok: false, reason: 'not_your_turn', state };

	const move = resolveMove(team.position_node, ref.edgeId, graph, config);
	if (!move) return { ok: false, reason: 'no_connection', state };
	// Voorcontrole voor een nette melding; de database controleert opnieuw
	// onder lock (het saldo kan intussen veranderd zijn).
	if (team.coins < move.cost) return { ok: false, reason: 'insufficient_coins', state };

	return call(db, 'familie_move', {
		...refArgs(ref),
		p_from: team.position_node,
		p_to: move.to,
		p_via: ref.edgeId,
		p_cost: move.cost
	});
}

/** Bijverdienen. PLACEHOLDER: levert direct het bedrag uit config.ts op. */
export async function earnCoins(
	db: RpcClient,
	ref: TurnRef,
	config: FamilieConfig = FAMILIE_CONFIG
): Promise<ActionResult> {
	if (!validRef(ref)) return { ok: false, reason: 'bad_input' };
	return call(db, 'familie_earn', {
		...refArgs(ref),
		p_amount: config.bijverdienen,
		p_source: 'placeholder'
	});
}

/** Beurt afronden. Met een oude turn_number: niets, reason 'stale'. */
export async function endTurn(db: RpcClient, ref: TurnRef): Promise<ActionResult> {
	if (!validRef(ref)) return { ok: false, reason: 'bad_input' };
	return call(db, 'familie_end_turn', refArgs(ref));
}
