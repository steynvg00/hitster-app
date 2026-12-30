<script lang="ts">
	// De tv van een Winterberg-spel: titelscherm, intro, wachtkamer, invlucht en het bord volgen elkaar vanzelf op.
	import { onMount, untrack } from 'svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { huntLoopt } from '$lib/console/hunt';
	import { huntScherm, type HuntTv } from '$lib/winterberg/tv';
	import Toneel from './Toneel.svelte';
	import VolScherm from './VolScherm.svelte';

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
	<Toneel {tv} {film} filmKlaar={() => (film = null)} />
	<VolScherm />
</main>

<style>
	main {
		position: fixed;
		inset: 0;
	}
</style>
