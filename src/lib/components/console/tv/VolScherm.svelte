<script lang="ts">
	// Knop voor het hele scherm. Hij verschijnt als de muis beweegt en gaat vanzelf weer weg.
	import { onMount } from 'svelte';
	let toon = $state(false);
	onMount(() => {
		if (!document.fullscreenEnabled) return;
		let weg: ReturnType<typeof setTimeout>;
		const beweegt = () => {
			toon = !document.fullscreenElement;
			clearTimeout(weg);
			weg = setTimeout(() => (toon = false), 4000);
		};
		beweegt();
		window.addEventListener('pointermove', beweegt);
		document.addEventListener('fullscreenchange', beweegt);
		return () => {
			clearTimeout(weg);
			window.removeEventListener('pointermove', beweegt);
			document.removeEventListener('fullscreenchange', beweegt);
		};
	});
</script>

{#if toon}
	<button
		type="button"
		onclick={() => document.documentElement.requestFullscreen().catch(() => (toon = false))}
		>Volledig scherm</button
	>
{/if}

<style>
	button {
		position: fixed;
		top: 18px;
		right: 18px;
		z-index: 70;
		min-height: 48px;
		padding: 0 20px;
		border-radius: 14px;
		background: rgba(15, 12, 41, 0.88);
		color: #fff;
		font: 600 17px/1 var(--font-ui);
		cursor: pointer;
	}
	button:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 2px;
	}
</style>
