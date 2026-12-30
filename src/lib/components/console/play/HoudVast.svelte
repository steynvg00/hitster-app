<script lang="ts">
	// Knop die je even vast moet houden. Met het toetsenbord vraagt hij het na.
	import type { Snippet } from 'svelte';
	let {
		vraag,
		uit = false,
		children
	}: { vraag: string; uit?: boolean; children: Snippet } = $props();
	const DUUR = 1000;
	let knop: HTMLButtonElement;
	let vast = $state(false);
	let klok: ReturnType<typeof setTimeout> | undefined;

	function begin(e: PointerEvent) {
		if (e.button) return;
		vast = true;
		clearTimeout(klok);
		klok = setTimeout(() => {
			vast = false;
			knop.form?.requestSubmit();
		}, DUUR);
	}
	function los() {
		vast = false;
		clearTimeout(klok);
	}
	$effect(() => los);
</script>

<button
	type="button"
	class="con-btn2 gevaar"
	class:vast
	disabled={uit}
	style:--duur="{DUUR}ms"
	bind:this={knop}
	onpointerdown={begin}
	onpointerup={los}
	onpointerleave={los}
	onpointercancel={los}
	oncontextmenu={(e) => e.preventDefault()}
	onclick={(e) => {
		// detail 0: Enter, spatie of een schermlezer
		if (e.detail === 0 && confirm(vraag)) knop.form?.requestSubmit();
	}}
>
	{@render children()}
</button>

<style>
	button {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		touch-action: manipulation;
	}
	button::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: color-mix(in srgb, var(--color-con-danger) 38%, transparent);
		transform: scaleX(0);
		transform-origin: 0 50%;
		transition: transform 0.18s;
	}
	.vast::before {
		transform: none;
		transition: transform var(--duur) linear;
	}
</style>
