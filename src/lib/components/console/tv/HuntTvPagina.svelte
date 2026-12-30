<script lang="ts">
	// De tv van een Winterberg-spel: titelscherm, intro, wachtkamer, invlucht en het bord volgen elkaar vanzelf op.
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { huntLoopt } from '$lib/console/hunt';
	import { huntScherm, isFilm, vanzelf, type HuntTv } from '$lib/winterberg/tv';
	import HuntBeeld from './HuntBeeld.svelte';
	import HuntIntro from './HuntIntro.svelte';
	import LiveBord from './LiveBord.svelte';
	import Vlucht from './Vlucht.svelte';

	let { begin }: { begin: HuntTv } = $props();
	// svelte-ignore state_referenced_locally
	let tv = $state.raw(begin);
	/** Lukt het even niet, dan blijft staan wat er stond. */
	async function ververs() {
		const r = await fetch(`/spel/${tv.id}/tv/stand`).catch(() => null);
		const nieuw: HuntTv | null = r?.ok ? await r.json().catch(() => null) : null;
		if (nieuw) tv = nieuw;
	}
	const loopt = $derived(huntLoopt(tv.fase));
	const gekozen = $derived(huntScherm(tv));
	const scherm = $derived(isFilm(gekozen) ? vanzelf(tv) : gekozen);

	// Een film speelt als het moment verandert terwijl de tv al aanstaat, en als de host erom vraagt.
	type Film = 'intro' | 'vlucht' | null;
	const filmVan = (s: string): Film => (s === 'intro' || s === 'vlucht' ? s : null);
	let film = $state<Film>(untrack(() => filmVan(gekozen)));
	let vorige = untrack(() => ({ loopt, fase: tv.fase, gekozen }));
	$effect.pre(() => {
		const nu = { loopt, fase: tv.fase, gekozen };
		untrack(() => {
			if (nu.gekozen !== vorige.gekozen && filmVan(nu.gekozen)) film = filmVan(nu.gekozen);
			if (vorige.fase === 'klaar' && nu.fase === 'open') film = 'intro';
			if (!vorige.loopt && nu.loopt) film = 'vlucht';
			if (nu.fase !== vorige.fase && !nu.loopt && nu.fase !== 'open') film = null;
		});
		vorige = nu;
	});

	onMount(() => {
		const id = tv.id;
		let wacht: ReturnType<typeof setTimeout> | undefined;
		const haal = () => {
			clearTimeout(wacht);
			wacht = setTimeout(ververs, 200);
		};
		const kanaal = supabaseBrowser
			.channel(`hunt-tv-${id}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'builder_tv_signal', filter: `game_id=eq.${id}` },
				haal
			)
			.subscribe();
		// een tv die even geen verbinding had, mist berichten
		const vangnet = setInterval(haal, 15_000);
		const wakker = () => document.visibilityState === 'visible' && haal();
		document.addEventListener('visibilitychange', wakker);
		return () => {
			supabaseBrowser.removeChannel(kanaal);
			clearInterval(vangnet);
			clearTimeout(wacht);
			document.removeEventListener('visibilitychange', wakker);
		};
	});
</script>

<main>
	{#if loopt && !(film === 'intro')}<LiveBord {tv} toon={scherm === 'bord'} />{/if}
	<div class="beeld" class:vol={scherm === 'bord' && loopt}>
		{#key scherm}<HuntBeeld {tv} {scherm} kaal={loopt} />{/key}
	</div>
	{#if film}
		<div class="over" out:fade={{ duration: 700 }}>
			{#key film}
				{#if film === 'intro'}<HuntIntro klaar={() => (film = null)} />
				{:else}<Vlucht klaar={() => (film = null)} />{/if}
			{/key}
		</div>
	{/if}
	{#if tv.fase === 'open'}
		<!-- alvast laden, dan begint de invlucht meteen -->
		<video src="/console/winterberg/vlucht.mp4" preload="auto" muted hidden></video>
	{/if}
</main>

<style>
	main {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #05040f;
	}
	.beeld {
		position: absolute;
		inset: 0;
		margin: auto;
		width: min(100vw, 177.78vh);
		aspect-ratio: 16/9;
	}
	.vol {
		pointer-events: none;
	}
	.over {
		position: absolute;
		inset: 0;
		z-index: 60;
	}
</style>
