<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { faseVan, naIntro, tvScherm } from '$lib/console/tv';
	import Intro from '$lib/components/console/tv/Intro.svelte';
	import TvBeeld from '$lib/components/console/tv/TvBeeld.svelte';
	import Podium from '../podium/+page.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const tv = $derived(data.tv);
	const fase = $derived(faseVan(tv.set));
	const gekozen = $derived(tvScherm(tv.set));
	const scherm = $derived(gekozen === 'intro' ? naIntro(tv.set) : gekozen);

	// De intro speelt als het spel opengaat terwijl de tv al aanstaat, en als de host erom vraagt.
	let speelt = $state(untrack(() => gekozen === 'intro'));
	let vorige = untrack(() => ({ fase, gekozen }));
	$effect.pre(() => {
		const nieuw = { fase, gekozen };
		if (nieuw.gekozen === 'intro' && vorige.gekozen !== 'intro') speelt = true;
		if (vorige.fase === 'dicht' && nieuw.fase === 'joining') speelt = true;
		if (nieuw.fase !== vorige.fase && nieuw.fase !== 'joining') speelt = false;
		vorige = nieuw;
	});

	let hier = $state(Date.now());
	const verschil = $derived(tv.nu - untrack(() => Date.now()));
	const nu = $derived(hier + verschil);

	onMount(() => {
		const id = tv.set.id;
		let wacht: ReturnType<typeof setTimeout> | undefined;
		const haal = () => {
			clearTimeout(wacht);
			wacht = setTimeout(() => invalidate('tv:stand'), 200);
		};
		const kanaal = supabaseBrowser.channel(`tv-${id}`);
		kanaal.on(
			'postgres_changes',
			{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${id}` },
			haal
		);
		for (const table of ['players', 'teams', 'challenge_attempts'])
			kanaal.on('postgres_changes', { event: '*', schema: 'public', table }, haal);
		kanaal.subscribe();
		const klok = setInterval(() => (hier = Date.now()), 500);
		// een tv die even geen verbinding had, mist berichten
		const vangnet = setInterval(haal, 15_000);
		return () => {
			supabaseBrowser.removeChannel(kanaal);
			clearInterval(klok);
			clearInterval(vangnet);
			clearTimeout(wacht);
		};
	});
</script>

<svelte:head>
	<title>{tv.set.name} op de tv | M!XUP</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main>
	{#if scherm === 'podium' && data.ceremonie}
		<Podium data={data.ceremonie} />
	{:else}
		<div class="beeld">
			{#key scherm}<TvBeeld {tv} {scherm} {nu} />{/key}
		</div>
	{/if}
	{#if speelt}<div class="over"><Intro klaar={() => (speelt = false)} /></div>{/if}
</main>

<style>
	main {
		min-height: 100dvh;
		background: #05040f;
	}
	.beeld {
		position: fixed;
		inset: 0;
		margin: auto;
		width: min(100vw, 177.78vh);
		aspect-ratio: 16/9;
	}
	.over {
		position: fixed;
		inset: 0;
		z-index: 60;
	}
</style>
