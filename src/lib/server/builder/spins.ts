/**
 * Game builder · het rad, server-side (migratie 0084).
 *
 *   spinWheel    kiest het vak (cryptografisch toeval, naar gewicht), rekent
 *                de eindhoek uit vanaf de rusthoek en legt de draai vast. De
 *                rij in builder_spins is het realtime-bericht naar de TV.
 *   latestSpin   laatste draai van een spel (TV die later aanhaakt)
 *   applySpin    effect precies één keer toepassen, met de handler van het spel
 *
 * Geen $env-imports: de database-client komt als parameter binnen, zodat
 * tests/bots/verify-builder-rad.ts deze code direct kan draaien.
 */
import { randomInt } from 'node:crypto';
import { pickIndex, planSpin, clampPower } from '../../builder/rad/spin.ts';
import type { RadConfig, Segment, Spin } from '../../builder/rad/types.ts';
import { toClientSpin, type SpinRowLike } from '../../builder/rad/rows.ts';
import type { RpcClient } from './rpc.ts';

export type SpinReason = 'busy' | 'stale' | 'not_found' | 'bad_input' | 'db_error';
export type SpinResult = { ok: true; spin: Spin } | { ok: false; reason: SpinReason };

/** Gelijkverdeeld in [0, 1), uit de cryptografische bron van Node. */
export function secureRandom(): number {
	return randomInt(0, 2 ** 47) / 2 ** 47;
}

type SpinRow = SpinRowLike;

export const toSpin = toClientSpin;

export async function restAngleOf(db: RpcClient, gameId: string, wheelId: string): Promise<number> {
	const { data, error } = await db.rpc('builder_spin_rest', {
		p_game_id: gameId,
		p_wheel_id: wheelId
	});
	if (error) throw new Error(`builder_spin_rest: ${error.message}`);
	return Number(data ?? 0);
}

export async function spinWheel(
	db: RpcClient,
	args: {
		gameId: string;
		wheel: RadConfig;
		teamId?: string | null;
		teamLabel?: string | null;
		power?: unknown;
		rand?: () => number;
	}
): Promise<SpinResult> {
	const rand = args.rand ?? secureRandom;
	const power = clampPower(args.power);
	// Twee pogingen: bij 'stale' (er draaide net iemand tussendoor) opnieuw rekenen.
	for (let attempt = 0; attempt < 2; attempt++) {
		let start: number;
		try {
			start = await restAngleOf(db, args.gameId, args.wheel.id);
		} catch {
			return { ok: false, reason: 'db_error' };
		}
		const index = pickIndex(args.wheel, rand());
		const plan = planSpin(args.wheel, index, start, power, rand());
		const { data, error } = await db.rpc('builder_spin_record', {
			p: {
				game_id: args.gameId,
				wheel_id: args.wheel.id,
				team_id: args.teamId ?? null,
				team_label: args.teamLabel ?? null,
				segment_id: args.wheel.segments[index].id,
				start_angle: start,
				end_angle: plan.endAngle,
				duration_ms: plan.durationMs
			}
		});
		const r = data as { ok: boolean; reason?: SpinReason; spin?: SpinRow } | null;
		if (error || !r) return { ok: false, reason: 'db_error' };
		if (r.ok && r.spin) return { ok: true, spin: toSpin(r.spin) };
		if (r.reason !== 'stale') return { ok: false, reason: r.reason ?? 'db_error' };
	}
	return { ok: false, reason: 'stale' };
}

export async function latestSpin(db: RpcClient, gameId: string): Promise<Spin | null> {
	const { data, error } = await db.rpc('builder_spin_latest', { p_game_id: gameId });
	if (error) throw new Error(`builder_spin_latest: ${error.message}`);
	return data ? toSpin(data as SpinRow) : null;
}

/**
 * Wat een spel met een uitslag doet. Krijgt het vak en de draai; wordt
 * precies één keer per draai aangeroepen (ook bij dubbelklik of twee iPads).
 */
export type EffectHandler = (segment: Segment, spin: Spin) => Promise<void>;
export type EffectHandlers = Record<string, EffectHandler>;

export type ApplyResult =
	| { ok: true; first: boolean; spin: Spin; segment: Segment }
	| { ok: false; reason: 'not_found' | 'unknown_wheel' | 'db_error' };

export async function applySpin(
	db: RpcClient,
	spinId: string,
	wheels: Record<string, RadConfig>,
	handlers: EffectHandlers,
	/** de draai moet bij dit spel horen */
	gameId: string | null = null
): Promise<ApplyResult> {
	const { data, error } = await db.rpc('builder_spin_apply', {
		p_spin_id: spinId,
		p_game_id: gameId
	});
	const r = data as { ok: boolean; first?: boolean; reason?: string; spin?: SpinRow } | null;
	if (error || !r) return { ok: false, reason: 'db_error' };
	if (!r.ok || !r.spin) return { ok: false, reason: 'not_found' };
	const spin = toSpin(r.spin);
	const wheel = wheels[spin.wheelId];
	const segment = wheel?.segments.find((s) => s.id === spin.segmentId);
	if (!wheel || !segment) return { ok: false, reason: 'unknown_wheel' };
	if (r.first) {
		const h = handlers[segment.effect.kind] ?? handlers['*'];
		if (h) await h(segment, spin);
	}
	return { ok: true, first: r.first === true, spin, segment };
}
