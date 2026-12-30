<script lang="ts">
	// Het echte 3D-bord op de tv, met de pionnen op hun plek. Zolang het bouwt, of als 3D niet lukt, staat de foto er.
	import type { HuntTv } from '$lib/winterberg/tv';
	let { tv, toon }: { tv: HuntTv; toon: boolean } = $props();
	let kader = $state<HTMLIFrameElement>();
	let klaar = $state(false);

	const stand = $derived(
		tv.stand && {
			beurt: tv.stand.beurt,
			teams: tv.stand.teams.map(({ naam, tegel }) => ({ naam, tegel }))
		}
	);
	$effect(() => {
		if (klaar && stand)
			kader?.contentWindow?.postMessage({ wbStand: $state.snapshot(stand) }, location.origin);
	});
</script>

<svelte:window
	onmessage={(e) => {
		if (e.origin === location.origin && e.source === kader?.contentWindow && e.data?.wbKlaar)
			klaar = true;
	}}
/>

<div class="bord" class:weg={!toon}>
	{#if !klaar}<img src="/console/winterberg/bord.jpg" alt="" />{/if}
	<iframe
		bind:this={kader}
		src="/winterberg/leeft/{tv.id}?tv"
		title="Het spelbord"
		tabindex="-1"
		class:klaar
	></iframe>
</div>

<style>
	.bord,
	img,
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	/* uit beeld staat het bord stil, zodat de tv niet voor niets rekent */
	.weg {
		display: none;
	}
	img {
		object-fit: cover;
		object-position: 50% 40%;
	}
	iframe {
		border: 0;
		opacity: 0;
		pointer-events: none;
		transition: opacity 1.2s;
	}
	.klaar {
		opacity: 1;
	}
</style>
