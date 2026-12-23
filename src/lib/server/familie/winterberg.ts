/**
 * Winterberg · de spelmotor aan de database (migratie 0088).
 *
 *   startWinterberg   nieuw spel: beurtvolgorde, kaarten, schattegel
 *   loadWinterberg    stand + versie (alleen de server; bevat geheimen)
 *   act               één actie: laden, uitrekenen, bewaren met versiecontrole
 *   wheelHandlers     koppeling met het rad (applySpin, migratie 0086):
 *                     het gedraaide vak wordt een 'wheel'-actie
 *
 * Toeval: crypto, op de server. Geen $env-imports (bots draaien dit direct).
 */
import { randomInt } from 'node:crypto';
import {
	apply,
	newGame,
	publicView,
	type Action,
	type Ctx,
	type Event,
	type GameState,
	type NewTeam
} from '../../familie/winterberg/engine.ts';
import type { Board, Regels } from '../../familie/winterberg/regels.ts';
import type { RpcClient } from './turns.ts';
import type { EffectHandler, EffectHandlers } from '../builder/spins.ts';

export const serverCtx: Ctx = { rng: () => randomInt(0, 2 ** 47) / 2 ** 47 };

export type Loaded = { version: number; state: GameState };

export async function loadWinterberg(db: RpcClient, gameId: string): Promise<Loaded | null> {
	const { data, error } = await db.rpc('winterberg_load', { p_game_id: gameId });
	if (error) throw new Error(`winterberg_load: ${error.message}`);
	return (data as Loaded | null) ?? null;
}

type SaveReason = 'conflict' | 'not_found' | 'bad_input' | 'db_error';

async function save(
	db: RpcClient,
	gameId: string,
	version: number,
	state: GameState,
	action: unknown,
	events: Event[]
): Promise<{ ok: true; version: number } | { ok: false; reason: SaveReason }> {
	const { data, error } = await db.rpc('winterberg_save', {
		p_game_id: gameId,
		p_version: version,
		p_state: state,
		p_view: publicView(state),
		p_action: action,
		p_events: events
	});
	const r = data as { ok: boolean; version?: number; reason?: SaveReason } | null;
	if (error || !r) return { ok: false, reason: 'db_error' };
	return r.ok ? { ok: true, version: r.version! } : { ok: false, reason: r.reason ?? 'db_error' };
}

export async function startWinterberg(
	db: RpcClient,
	gameId: string,
	board: Board,
	teams: NewTeam[],
	regels: Partial<Regels> = {},
	ctx: Ctx = serverCtx
) {
	const state = newGame(board, teams, ctx, regels);
	const r = await save(db, gameId, 0, state, { t: 'new_game' }, []);
	return r.ok ? { ok: true as const, version: r.version, state } : r;
}

export type ActResult =
	| { ok: true; version: number; state: GameState; events: Event[] }
	| { ok: false; reason: SaveReason | 'no_game' | 'rule'; error?: string };

/**
 * Eén actie. `version` is de versie die het apparaat zag: was er intussen
 * een andere zet, dan conflict (het apparaat laadt opnieuw en ziet de nieuwe
 * stand; er wordt niets dubbel gedaan).
 */
export async function act(
	db: RpcClient,
	gameId: string,
	version: number,
	action: Action,
	ctx: Ctx = serverCtx
): Promise<ActResult> {
	const cur = await loadWinterberg(db, gameId);
	if (!cur) return { ok: false, reason: 'no_game' };
	if (cur.version !== version) return { ok: false, reason: 'conflict' };
	const r = apply(cur.state, action, ctx);
	if (!r.ok) return { ok: false, reason: 'rule', error: r.error };
	const s = await save(db, gameId, cur.version, r.state, action, r.events);
	if (!s.ok) return s;
	return { ok: true, version: s.version, state: r.state, events: r.events };
}

/**
 * Voor applySpin (src/lib/server/builder/spins.ts): elk vak van een
 * Winterberg-rad wordt een 'wheel'-actie op de laatste stand. applySpin
 * roept dit precies één keer per draai aan.
 */
export function wheelHandlers(db: RpcClient, gameId: string, ctx: Ctx = serverCtx): EffectHandlers {
	const handler: EffectHandler = async (segment, spin) => {
		const cur = await loadWinterberg(db, gameId);
		if (!cur) throw new Error('geen Winterberg-spel');
		const wheel = spin.wheelId as 'start' | 'gewoon' | 'groen' | 'goud';
		const r = await act(
			db,
			gameId,
			cur.version,
			{ t: 'wheel', wheel, effect: segment.effect },
			ctx
		);
		if (!r.ok) throw new Error(`rad toepassen: ${r.reason}${r.error ? ` (${r.error})` : ''}`);
	};
	return { '*': handler };
}
