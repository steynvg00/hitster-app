/**
 * Game builder · een draai afspelen (browser). iPad en TV gebruiken dezelfde
 * afspeler met dezelfde getallen, dus dezelfde beweging en dezelfde uitslag.
 *
 * `from` is optioneel: de iPad begint vanaf waar de vinger het rad losliet;
 * de eindhoek blijft dan exact die van de server (eventueel hele slagen verder).
 */
import { ease } from './spin';
import type { Spin } from './types';

export type PlayHandle = { stop(): void };

export function reducedMotion(): boolean {
	return (
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
	);
}

export function playSpin(
	spin: Pick<Spin, 'startAngle' | 'endAngle' | 'durationMs'>,
	onAngle: (deg: number) => void,
	onDone?: () => void,
	opts: { from?: number; elapsedMs?: number } = {}
): PlayHandle {
	let from = opts.from ?? spin.startAngle;
	let to = spin.endAngle;
	// Altijd vooruit, en minstens twee slagen als de vinger het rad al verdraaide.
	if (opts.from !== undefined) while (to < from + 720) to += 360;
	let duration = spin.durationMs;
	if (reducedMotion()) {
		duration = Math.min(duration, 600);
		from = to - 360;
	}
	const t0 = performance.now() - (opts.elapsedMs ?? 0);
	let raf = 0;
	let stopped = false;
	const frame = () => {
		if (stopped) return;
		const p = duration > 0 ? (performance.now() - t0) / duration : 1;
		onAngle(from + (to - from) * ease(p));
		if (p < 1) raf = requestAnimationFrame(frame);
		else onDone?.();
	};
	frame();
	return {
		stop() {
			stopped = true;
			cancelAnimationFrame(raf);
		}
	};
}

/** Korte tik bij elk vak (iPad). Stil als het geluid niet mag. */
let ctx: AudioContext | null = null;
export function unlockAudio(): void {
	try {
		ctx ??= new AudioContext();
		void ctx.resume();
	} catch {
		ctx = null;
	}
}
export function tick(): void {
	if (!ctx) return;
	try {
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		o.type = 'triangle';
		o.frequency.value = 1400;
		g.gain.setValueAtTime(0.05, ctx.currentTime);
		g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
		o.connect(g).connect(ctx.destination);
		o.start();
		o.stop(ctx.currentTime + 0.06);
	} catch {
		/* geen geluid */
	}
}
