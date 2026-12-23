/**
 * Game builder · het rad: de wiskunde, gedeeld door server, iPad, TV en bots.
 *
 * Conventies
 *   - hoeken in graden, met de klok mee; de wijzer staat bovenaan
 *   - het rad staat op hoek θ: wieldraaiing met de klok mee
 *   - vak i beslaat [from_i, to_i) in wielcoördinaten, vanaf boven met de klok mee
 *   - onder de wijzer staat wielcoördinaat (−θ mod 360)
 *
 * De SERVER kiest het vak (pickIndex, met een cryptografisch toevalsgetal) en
 * berekent de eindhoek (planSpin). De veegsnelheid bepaalt alleen hoeveel
 * slagen en hoe lang; nooit de uitslag.
 */
import type { RadConfig, Spin } from './types.ts';

export const MIN_TURNS = 4;
export const MAX_EXTRA_TURNS = 4;
export const MIN_DURATION_MS = 3500;
export const MAX_DURATION_MS = 7000;
/** Hoe ver van de vakrand de wijzer mag eindigen (fractie van de vakbreedte). */
export const EDGE_MARGIN = 0.15;

const mod = (a: number, n: number) => ((a % n) + n) % n;

export function weightOf(w: number | undefined): number {
	return typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 1;
}

/** Vakgrenzen in graden; som = 360. Breedte ∝ gewicht. */
export function segmentArcs(cfg: RadConfig): { from: number; to: number }[] {
	const total = cfg.segments.reduce((s, g) => s + weightOf(g.weight), 0);
	let at = 0;
	return cfg.segments.map((g) => {
		const from = at;
		at += (weightOf(g.weight) / total) * 360;
		return { from, to: at };
	});
}

/** Welk vak staat onder de wijzer bij hoek θ. */
export function segmentIndexAt(cfg: RadConfig, angle: number): number {
	const p = mod(-angle, 360);
	const arcs = segmentArcs(cfg);
	for (let i = 0; i < arcs.length; i++) if (p >= arcs[i].from && p < arcs[i].to) return i;
	return arcs.length - 1;
}

/** Gewogen keuze. `r` in [0, 1). */
export function pickIndex(cfg: RadConfig, r: number): number {
	const total = cfg.segments.reduce((s, g) => s + weightOf(g.weight), 0);
	let x = Math.min(Math.max(r, 0), 0.999999999) * total;
	for (let i = 0; i < cfg.segments.length; i++) {
		x -= weightOf(cfg.segments[i].weight);
		if (x < 0) return i;
	}
	return cfg.segments.length - 1;
}

/** Veegsnelheid → 0..1 (0 = net genoeg, 1 = hard). Een tik op Draai = 0.5. */
export function clampPower(p: unknown): number {
	const n = typeof p === 'number' && Number.isFinite(p) ? p : 0.5;
	return Math.min(1, Math.max(0, n));
}

/**
 * Eindhoek en duur voor een draai naar vak `index`, vanaf `startAngle`.
 * `r` in [0,1) kiest de plek binnen het vak (niet op de rand).
 */
export function planSpin(
	cfg: RadConfig,
	index: number,
	startAngle: number,
	power: number,
	r: number
): { endAngle: number; durationMs: number } {
	const arcs = segmentArcs(cfg);
	const arc = arcs[index];
	const u = EDGE_MARGIN + Math.min(Math.max(r, 0), 0.999) * (1 - 2 * EDGE_MARGIN);
	const target = arc.from + (arc.to - arc.from) * u; // wielcoördinaat onder de wijzer
	const p = clampPower(power);
	const turns = MIN_TURNS + Math.round(p * MAX_EXTRA_TURNS);
	// eind ≡ −target (mod 360), minstens `turns` hele slagen verder
	const rest = mod(-target - startAngle, 360);
	const endAngle = startAngle + turns * 360 + rest;
	const durationMs = Math.round(MIN_DURATION_MS + p * (MAX_DURATION_MS - MIN_DURATION_MS));
	return { endAngle, durationMs };
}

/** Easing: snel weg, rustig uitlopen. iPad en TV gebruiken dezelfde. */
export function ease(p: number): number {
	const q = Math.min(1, Math.max(0, p));
	return 1 - Math.pow(1 - q, 4);
}

/** Hoek op `elapsedMs` na de start van de draai. */
export function angleAt(
	spin: Pick<Spin, 'startAngle' | 'endAngle' | 'durationMs'>,
	elapsedMs: number
) {
	const p = spin.durationMs > 0 ? elapsedMs / spin.durationMs : 1;
	return spin.startAngle + (spin.endAngle - spin.startAngle) * ease(p);
}

/** Rusthoek na een draai, teruggebracht naar [0, 360). */
export function restAngle(spin: Pick<Spin, 'endAngle'> | null): number {
	return spin ? mod(spin.endAngle, 360) : 0;
}

/** Kans per uitslag-titel (vakken met dezelfde titel samen), voor de kansentabel. */
export function odds(cfg: RadConfig): { title: string; count: number; chance: number }[] {
	const total = cfg.segments.reduce((s, g) => s + weightOf(g.weight), 0);
	const m = new Map<string, { title: string; count: number; w: number }>();
	for (const g of cfg.segments) {
		const e = m.get(g.title) ?? { title: g.title, count: 0, w: 0 };
		e.count++;
		e.w += weightOf(g.weight);
		m.set(g.title, e);
	}
	return [...m.values()].map((e) => ({ title: e.title, count: e.count, chance: e.w / total }));
}

/** Config controleren (ook voor configs die later uit de database komen). */
export function validateRad(cfg: RadConfig): string | null {
	if (!cfg.id || !/^[a-z0-9-]{1,40}$/.test(cfg.id)) return 'ongeldige rad-id';
	if (cfg.segments.length < 2 || cfg.segments.length > 24) return 'een rad heeft 2–24 vakken';
	const ids = new Set<string>();
	for (const s of cfg.segments) {
		if (!/^[a-z0-9-]{1,40}$/.test(s.id)) return `ongeldige vak-id ${s.id}`;
		if (ids.has(s.id)) return `dubbele vak-id ${s.id}`;
		ids.add(s.id);
		if (!s.effect || typeof s.effect.kind !== 'string') return `vak ${s.id} heeft geen effect`;
		if (s.weight !== undefined && !(s.weight > 0)) return `vak ${s.id}: gewicht moet > 0 zijn`;
	}
	if (!cfg.palette.length) return 'palet is leeg';
	return null;
}
