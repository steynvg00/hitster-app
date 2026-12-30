<script lang="ts">
	// Alles wat er op de tv van Winterberg te zien is. De tv zelf en de preview gebruiken dit allebei,
	// zodat de preview altijd hetzelfde laat zien. Vult het vak waar het in staat.
	import { fade } from 'svelte/transition';
	import { huntLoopt } from '$lib/console/hunt';
	import { miniLink } from '$lib/winterberg/gegevens';
	import { huntScherm, isFilm, vanMini, vanzelf, type HuntTv } from '$lib/winterberg/tv';
	import HuntBeeld from './HuntBeeld.svelte';
	import HuntIntro from './HuntIntro.svelte';
	import LiveBord from './LiveBord.svelte';
	import Vlucht from './Vlucht.svelte';

	let {
		tv,
		film,
		filmKlaar,
		test = false
	}: {
		tv: HuntTv;
		film: 'intro' | 'vlucht' | null;
		filmKlaar: () => void;
		/** Een preview: minigames openen los van het echte spel. */
		test?: boolean;
	} = $props();

	const loopt = $derived(huntLoopt(tv.fase));
	const gekozen = $derived(huntScherm(tv));
	const scherm = $derived(isFilm(gekozen) ? vanzelf(tv) : gekozen);

	// De minigame draait in de tv-pagina zelf; kiest de host een ander scherm, dan is hij weer weg.
	const mini = $derived(vanMini(scherm));
	let speelt = $state<string | null>(null);
	$effect(() => {
		if (speelt !== mini?.id) speelt = null;
	});
</script>

<div class="toneel">
	{#if loopt && !(film === 'intro')}<LiveBord {tv} toon={scherm === 'bord'} />{/if}
	<div class="beeld" class:vol={scherm === 'bord' && loopt}>
		{#key scherm}<HuntBeeld {tv} {scherm} kaal={loopt} />{/key}
	</div>
	{#if mini?.beeld}
		{#if speelt === mini.id}
			<iframe
				class="mini"
				src={miniLink(tv.id, mini.id, test)}
				title={mini.naam}
				allow="camera; microphone; gamepad; autoplay; fullscreen; screen-wake-lock; clipboard-write"
				onload={(e) => (e.currentTarget as HTMLIFrameElement).contentWindow?.focus()}
			></iframe>
		{:else}
			<button class="speel" onclick={() => (speelt = mini.id)}>Speel {mini.naam}</button>
		{/if}
	{/if}
	{#if film}
		<div class="over" out:fade={{ duration: 700 }}>
			{#key film}
				{#if film === 'intro'}<HuntIntro klaar={filmKlaar} />
				{:else}<Vlucht klaar={filmKlaar} />{/if}
			{/key}
		</div>
	{/if}
	{#if tv.fase === 'open'}
		<!-- alvast laden, dan begint de invlucht meteen -->
		<video src="/console/winterberg/vlucht.mp4" preload="auto" muted hidden></video>
	{/if}
</div>

<style>
	.toneel {
		position: absolute;
		inset: 0;
		overflow: hidden;
		container-type: size;
		background: #05040f;
	}
	.beeld {
		position: absolute;
		inset: 0;
		margin: auto;
		width: min(100cqw, 177.78cqh);
		aspect-ratio: 16/9;
	}
	.vol {
		pointer-events: none;
	}
	.mini {
		position: absolute;
		inset: 0;
		z-index: 50;
		width: 100%;
		height: 100%;
		border: 0;
		background: #0b1430;
	}
	.speel {
		position: absolute;
		right: 3cqw;
		bottom: 3cqw;
		z-index: 40;
		min-height: 56px;
		padding: 0.9cqw 2.2cqw;
		border-radius: 16px;
		background: #ffb865;
		color: #1a1230;
		font: 800 max(20px, 1.9cqw) / 1.1 var(--font-display);
		cursor: pointer;
	}
	.speel:focus-visible {
		outline: 4px solid #fff;
		outline-offset: 3px;
	}
	.over {
		position: absolute;
		inset: 0;
		z-index: 60;
	}
</style>
