<script lang="ts">
	// Wat er bij Winterberg op de tv staat.
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import {
		huntScherm,
		SCHERMEN,
		schermNaam,
		type HuntScherm,
		type HuntTv
	} from '$lib/winterberg/tv';
	import SchermKaart from '../play/SchermKaart.svelte';
	import HuntBeeld from '../tv/HuntBeeld.svelte';
	import HuntIntro from '../tv/HuntIntro.svelte';
	import Vlucht from '../tv/Vlucht.svelte';

	let { tv, bewaar }: { tv: HuntTv; bewaar: Bewaar } = $props();

	const VERLOOP: [HuntScherm, string][] = [
		['welkom', 'Nu, zodra de tv aan staat'],
		['intro', 'Als je het spel opent'],
		['mee', 'Meteen na de intro'],
		['vlucht', 'Als je het spel start'],
		['bord', 'Meteen na de invlucht']
	];
</script>

<SchermKaart
	scherm={huntScherm(tv)}
	naam={(k) => schermNaam(k, tv.fase)}
	verloop={VERLOOP}
	plek={tv.fase === 'open' ? 2 : 0}
	voor={tv.fase === 'klaar' || tv.fase === 'open'}
	keuzes={SCHERMEN[tv.fase]}
	actie="?/tv"
	duur={{ intro: 13_000, vlucht: 16_500 }}
	{bewaar}
>
	{#snippet beeld(k, stil)}<HuntBeeld {tv} scherm={k} {stil} />{/snippet}
	{#snippet film(k, klaar)}
		{#if k === 'vlucht'}<Vlucht {klaar} />{:else}<HuntIntro {klaar} />{/if}
	{/snippet}
</SchermKaart>
