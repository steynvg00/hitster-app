/** Een rij uit builder_spins (realtime of RPC) → Spin. Gedeeld door server en browser. */
import type { Spin } from './types.ts';

export type SpinRowLike = {
	id: string;
	game_id: string;
	wheel_id: string;
	team_id: string | null;
	team_label: string | null;
	segment_id: string;
	start_angle: number | string;
	end_angle: number | string;
	duration_ms: number | string;
	started_at: string;
	applied_at: string | null;
};

export function toClientSpin(r: SpinRowLike): Spin {
	return {
		id: r.id,
		gameId: r.game_id,
		wheelId: r.wheel_id,
		teamId: r.team_id ?? null,
		teamLabel: r.team_label ?? null,
		segmentId: r.segment_id,
		startAngle: Number(r.start_angle),
		endAngle: Number(r.end_angle),
		durationMs: Number(r.duration_ms),
		startedAt: r.started_at,
		appliedAt: r.applied_at ?? null
	};
}
