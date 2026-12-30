<script lang="ts">
	// Wat er bij M!XTER op de tv staat.
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import {
		faseVan,
		SCHERMEN_VAN,
		TV_NAAM,
		tvScherm,
		type TvScherm,
		type TvStand
	} from '$lib/console/tv';
	import Intro from '../tv/Intro.svelte';
	import TvBeeld from '../tv/TvBeeld.svelte';
	import SchermKaart from './SchermKaart.svelte';

	let { tv, nu, bewaar }: { tv: TvStand; nu: number; bewaar: Bewaar } = $props();

	const fase = $derived(faseVan(tv.set));
	const voor = $derived(fase === 'dicht' || fase === 'joining');
	const scherm = $derived(tvScherm(tv.set));
	const ceremonie = $derived(fase === 'recap' && scherm === 'podium');

	const VERLOOP: [TvScherm, string][] = [
		['titel', 'Nu, zodra de tv aan staat'],
		['intro', 'Als je het spel opent'],
		['mee', 'Meteen na de intro'],
		['klok', 'Als je het spel start']
	];
	let breed = $state(0);
</script>

{#snippet podium()}
	<!-- de ceremonie is een eigen pagina; zo staat hier precies wat er op de tv staat -->
	<div class="mini" bind:clientWidth={breed}>
		<iframe
			src="/sets/{tv.set.id}/podium"
			title="Het podium op de tv"
			tabindex="-1"
			style:transform="scale({breed / 1280})"
		></iframe>
	</div>
{/snippet}

<SchermKaart
	{scherm}
	naam={(k) => (k === 'klok' && !voor && k !== scherm ? 'Klok' : TV_NAAM[k])}
	live={ceremonie ? podium : undefined}
	verloop={VERLOOP}
	plek={fase === 'joining' ? 2 : 0}
	{voor}
	keuzes={SCHERMEN_VAN[fase]}
	actie="?/zetTv"
	duur={{ intro: 9500 }}
	{bewaar}
>
	{#snippet beeld(k, stil)}<TvBeeld {tv} scherm={k} {nu} {stil} />{/snippet}
	{#snippet film(_, klaar)}<Intro {klaar} />{/snippet}
</SchermKaart>

<style>
	.mini {
		position: relative;
		overflow: hidden;
		aspect-ratio: 16/9;
		background: #05040f;
	}
	iframe {
		position: absolute;
		inset: 0 auto auto 0;
		width: 1280px;
		height: 720px;
		border: 0;
		transform-origin: 0 0;
		pointer-events: none;
	}
</style>
