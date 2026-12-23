<script lang="ts">
	/**
	 * Game builder · het rad op de iPad. Vegen (het rad volgt de vinger;
	 * loslaten met vaart = draaien) of op Draai tikken. De uitslag komt van
	 * de server (`requestSpin`); de veegsnelheid gaat alleen mee als "power".
	 * Na de animatie: uitslagkaart, en `finished` laat het spel het effect
	 * toepassen (precies één keer, server-side).
	 */
	import Wheel from './Wheel.svelte';
	import SpinOutcome from './SpinOutcome.svelte';
	import { playSpin, tick, unlockAudio, type PlayHandle } from './player';
	import type { RadConfig, Spin } from './types';

	type SpinAnswer = { ok: true; spin: Spin } | { ok: false; message: string };

	let {
		wheels,
		wheelId = $bindable(),
		teamLabel = null,
		rest = {},
		allowPick = false,
		requestSpin,
		finished
	}: {
		wheels: RadConfig[];
		wheelId: string;
		teamLabel?: string | null;
		/** rusthoek per rad */
		rest?: Record<string, number>;
		/** tabs om een ander rad te kiezen (testen); in het spel kiest het bord */
		allowPick?: boolean;
		requestSpin: (wheelId: string, power: number) => Promise<SpinAnswer>;
		finished?: (spin: Spin) => Promise<void> | void;
	} = $props();

	const wheel = $derived(wheels.find((w) => w.id === wheelId) ?? wheels[0]);

	// svelte-ignore state_referenced_locally
	let angle = $state(rest[wheelId] ?? 0);
	let phase = $state<'idle' | 'asking' | 'spinning' | 'done'>('idle');
	let outcome = $state<Spin | null>(null);
	let message = $state<string | null>(null);
	let player: PlayHandle | null = null;

	const segment = $derived(
		outcome ? (wheel.segments.find((s) => s.id === outcome!.segmentId) ?? null) : null
	);

	function pick(id: string) {
		if (phase === 'asking' || phase === 'spinning') return;
		wheelId = id;
		angle = rest[id] ?? 0;
		outcome = null;
		phase = 'idle';
	}

	async function spin(power: number) {
		if (phase === 'asking' || phase === 'spinning') return;
		unlockAudio();
		message = null;
		outcome = null;
		phase = 'asking';
		const from = angle;
		const r = await requestSpin(wheel.id, power);
		if (!r.ok) {
			message = r.message;
			phase = 'idle';
			angle = rest[wheel.id] ?? 0;
			return;
		}
		phase = 'spinning';
		player?.stop();
		player = playSpin(
			r.spin,
			(a) => (angle = a),
			async () => {
				outcome = r.spin;
				rest = { ...rest, [wheel.id]: ((r.spin.endAngle % 360) + 360) % 360 };
				phase = 'done';
				await finished?.(r.spin);
			},
			{ from }
		);
	}

	// ── vegen ──────────────────────────────────────────────────────────────────
	let box: HTMLDivElement;
	let drag: { a: number; h: [number, number][] } | null = null;

	function pointerAngle(e: PointerEvent): number {
		const r = box.getBoundingClientRect();
		const x = e.clientX - r.left - r.width / 2;
		const y = e.clientY - r.top - r.height / 2;
		return (Math.atan2(x, -y) * 180) / Math.PI; // 0 = boven, met de klok mee
	}
	function down(e: PointerEvent) {
		if (phase === 'asking' || phase === 'spinning') return;
		box.setPointerCapture(e.pointerId);
		drag = { a: pointerAngle(e), h: [[performance.now(), angle]] };
	}
	function move(e: PointerEvent) {
		if (!drag) return;
		const a = pointerAngle(e);
		let d = a - drag.a;
		d = ((d + 540) % 360) - 180;
		drag.a = a;
		angle += d;
		drag.h.push([performance.now(), angle]);
		if (drag.h.length > 6) drag.h.shift();
	}
	function up() {
		if (!drag) return;
		const h = drag.h;
		drag = null;
		const [t1, a1] = h[h.length - 1];
		const [t0, a0] = h[0];
		const v = ((a1 - a0) / Math.max(16, t1 - t0)) * 1000; // graden per seconde
		if (v > 150) spin(Math.min(1, (v - 150) / 1200));
		else if (v < -150) spin(Math.min(1, (-v - 150) / 1200));
	}
</script>

<section class="rad">
	<header class="rad__bar">
		<span class="rad__team">{teamLabel ?? 'Draai aan het rad'}</span>
		<span class="rad__name">{wheel.name}</span>
	</header>

	<div class="rad__body">
		<div
			class="rad__wheel"
			bind:this={box}
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
			role="presentation"
		>
			<Wheel config={wheel} {angle} size="100%" ticked={() => tick()} />
		</div>

		<aside class="rad__side">
			{#if allowPick && wheels.length > 1}
				<div class="rad__tabs" role="tablist">
					{#each wheels as w (w.id)}
						<button
							role="tab"
							aria-selected={w.id === wheel.id}
							disabled={phase === 'asking' || phase === 'spinning'}
							onclick={() => pick(w.id)}>{w.name}</button
						>
					{/each}
				</div>
			{/if}
			{#if wheel.sub}<p class="rad__sub">{wheel.sub}</p>{/if}

			{#if phase === 'done' && segment}
				<SpinOutcome {segment} />
			{:else}
				<p class="rad__hint">
					{phase === 'spinning' ? 'Het rad draait…' : 'Veeg het rad rond, of tik op Draai.'}
				</p>
			{/if}

			{#if message}<p class="rad__err" role="alert">{message}</p>{/if}

			<button
				class="rad__spin"
				onclick={() => spin(0.5)}
				disabled={phase === 'asking' || phase === 'spinning'}
			>
				{phase === 'done' ? 'Nog een keer' : phase === 'idle' ? 'Draai' : 'Draait…'}
			</button>
		</aside>
	</div>
</section>

<style>
	.rad {
		position: relative;
		width: 100%;
		height: 100%;
		display: grid;
		grid-template-rows: auto 1fr;
		background: var(--b-bg) var(--b-bg-image-landscape) center / cover no-repeat;
		color: var(--b-text);
		font-family: var(--b-font-body);
		overflow: hidden;
	}
	.rad__bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		padding: 18px 28px;
		background: linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0));
	}
	.rad__team {
		font: 800 30px/1.1 var(--b-font-heading);
		color: var(--b-accent);
		text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
	}
	.rad__name {
		font: 700 20px/1 var(--b-font-heading);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--b-text);
		text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
	}
	.rad__body {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(300px, 1fr);
		gap: 24px;
		align-items: center;
		padding: 0 28px 24px;
		min-height: 0;
	}
	.rad__wheel {
		aspect-ratio: 1;
		width: 100%;
		max-height: 100%;
		justify-self: center;
		cursor: grab;
		filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.6));
	}
	.rad__side {
		display: flex;
		flex-direction: column;
		gap: 16px;
		background: var(--b-panel);
		border: 2px solid var(--b-panel-border);
		outline: 1px solid var(--b-panel-inner);
		outline-offset: -7px;
		border-radius: var(--b-radius);
		padding: 22px;
		box-shadow: var(--b-shadow);
	}
	.rad__tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.rad__tabs button {
		min-height: 48px;
		padding: 8px 14px;
		border-radius: 10px;
		border: 2px solid var(--b-panel-border);
		background: transparent;
		color: var(--b-text);
		font: 700 17px var(--b-font-heading);
		cursor: pointer;
	}
	.rad__tabs button[aria-selected='true'] {
		background: var(--b-input);
		color: var(--b-input-text);
	}
	.rad__sub,
	.rad__hint {
		margin: 0;
		font-size: 20px;
		line-height: 1.4;
		color: var(--b-muted);
	}
	.rad__err {
		margin: 0;
		color: var(--b-danger);
		font-size: 19px;
	}
	.rad__spin {
		min-height: 72px;
		border-radius: 14px;
		border: 2px solid var(--b-panel-border);
		outline: 1px solid rgba(255, 255, 255, 0.25);
		outline-offset: -6px;
		background: linear-gradient(var(--b-primary-top), var(--b-primary-bottom));
		color: var(--b-on-primary);
		font: 800 30px var(--b-font-heading);
		letter-spacing: 0.04em;
		cursor: pointer;
		box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease;
	}
	.rad__spin:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.55);
	}
	.rad__spin:disabled {
		opacity: 0.6;
		cursor: default;
	}
	@media (max-width: 820px) {
		.rad__body {
			grid-template-columns: 1fr;
			align-content: start;
		}
		.rad__wheel {
			max-width: 520px;
		}
	}
</style>
