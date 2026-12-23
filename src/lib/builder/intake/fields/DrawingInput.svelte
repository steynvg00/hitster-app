<script lang="ts">
	/**
	 * drawing: tekenen met de vinger. Witte achtergrond (wordt JPEG op de
	 * server), een paar kleuren, Opnieuw. Bij Volgende gaat de tekening als PNG.
	 */
	import { onMount } from 'svelte';
	import { Eraser } from 'lucide-svelte';
	import type { Field } from '../types';
	import { mediaSrc, type MediaDraft } from './media';

	let { value = $bindable() }: { field: Field; value: unknown } = $props();

	const COLORS = ['#1b1b1b', '#c0392b', '#2471a3', '#1e8449', '#d68910'];
	let color = $state(COLORS[0]);
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let drawing = false;
	let dirty = $state(false);
	let last: [number, number] | null = null;
	const existing = $derived(!dirty ? mediaSrc(value) : null);
	const W = 900;
	const H = 900;

	function clear() {
		if (!ctx) return;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, W, H);
	}

	onMount(() => {
		ctx = canvas.getContext('2d');
		clear();
		if (existing) {
			const img = new Image();
			img.onload = () => ctx?.drawImage(img, 0, 0, W, H);
			img.src = existing;
		}
	});

	function point(e: PointerEvent): [number, number] {
		const r = canvas.getBoundingClientRect();
		return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
	}

	function down(e: PointerEvent) {
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		drawing = true;
		last = point(e);
		line(last, last);
	}
	function move(e: PointerEvent) {
		if (!drawing || !last) return;
		const p = point(e);
		line(last, p);
		last = p;
	}
	function up() {
		if (!drawing) return;
		drawing = false;
		last = null;
		commit();
	}
	function line(a: [number, number], b: [number, number]) {
		if (!ctx) return;
		ctx.strokeStyle = color;
		ctx.lineWidth = 14;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.stroke();
		dirty = true;
	}

	function commit() {
		canvas.toBlob((blob) => {
			if (!blob) return;
			const prev = value as MediaDraft | undefined;
			if (prev?.kind === 'new') URL.revokeObjectURL(prev.url);
			value = { kind: 'new', blob, url: URL.createObjectURL(blob) } satisfies MediaDraft;
		}, 'image/png');
	}

	function restart() {
		clear();
		dirty = false;
		const prev = value as MediaDraft | undefined;
		if (prev?.kind === 'new') URL.revokeObjectURL(prev.url);
		value = undefined;
	}
</script>

<div class="bi-stack">
	<canvas
		bind:this={canvas}
		width={W}
		height={H}
		class="bi-canvas"
		aria-label="Tekenvel"
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
	></canvas>
	<div class="bi-row" role="radiogroup" aria-label="Kleur">
		{#each COLORS as c (c)}
			<button
				type="button"
				role="radio"
				aria-checked={color === c}
				aria-label="Kleur {c}"
				class="bi-pen"
				style="background: {c}"
				onclick={() => (color = c)}
			></button>
		{/each}
		<button type="button" class="bi-btn bi-btn--secondary" onclick={restart}
			><Eraser size={24} /> Opnieuw</button
		>
	</div>
</div>

<style>
	.bi-canvas {
		display: block;
		width: min(100%, 52svh);
		aspect-ratio: 1;
		margin: 0 auto;
		border: 3px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 0.75);
		background: #fff;
		touch-action: none;
		cursor: crosshair;
	}
	.bi-pen {
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: 50%;
		border: 3px solid var(--b-input-border);
		cursor: pointer;
	}
	.bi-pen[aria-checked='true'] {
		box-shadow:
			0 0 0 3px var(--b-panel),
			0 0 0 6px var(--b-accent);
	}
</style>
