<script lang="ts">
	/**
	 * Eenvoudige TV: teams met score en spelers, en het rad eroverheen zodra er
	 * gedraaid wordt. Ververst bij elk tv-signaal (realtime), bij terugkomen in
	 * beeld en elke 20 seconden, zodat hij ook zonder realtime bijblijft.
	 * Het echte TV-ontwerp komt met de schermen.
	 */
	import { onMount } from 'svelte';
	import type { PageData } from './$types';
	import { invalidate } from '$app/navigation';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import RadTvOverlay from '$lib/builder/rad/RadTvOverlay.svelte';
	import { setupFor } from '$lib/builder/registry';
	import { THEMES, WINTERBERG } from '$lib/builder/themes/winterberg';

	let { data }: { data: PageData } = $props();

	const setup = $derived(
		data.tv ? setupFor({ type: data.tv.type, setup: { opzet: data.tv.opzet ?? undefined } }) : null
	);
	const theme = $derived(
		(data.tv?.theme && THEMES[data.tv.theme]) || (setup && THEMES[setup.themeId]) || WINTERBERG
	);

	onMount(() => {
		const refresh = () => invalidate('builder:tv');
		const channel = supabaseBrowser
			.channel(`builder-tv-${data.gameId}`)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'builder_tv_signal',
					filter: `game_id=eq.${data.gameId}`
				},
				refresh
			)
			.subscribe();
		const poll = setInterval(refresh, 20_000);
		const wake = () => document.visibilityState === 'visible' && refresh();
		document.addEventListener('visibilitychange', wake);
		return () => {
			clearInterval(poll);
			document.removeEventListener('visibilitychange', wake);
			supabaseBrowser.removeChannel(channel);
		};
	});
</script>

<svelte:head><title>{data.tv?.name ?? 'Spel'} · TV</title></svelte:head>

<main class="tv">
	{#if !data.tv}
		<p class="tv__leeg">Dit spel staat nog niet open.</p>
	{:else}
		<h1>{data.tv.name}</h1>
		<ul class="tv__teams">
			{#each data.tv.teams as t (t.id)}
				<li style:border-color={t.color ?? '#00e5ff'} class:tv__beurt={data.tv.beurt === t.id}>
					<span class="tv__naam">{t.name}</span>
					<span class="tv__score">{t.score}</span>
					<span class="tv__spelers">{t.players.join(', ')}</span>
				</li>
			{/each}
		</ul>
		{#if data.tv.waiting.length}
			<p class="tv__wacht">Nog geen team: {data.tv.waiting.join(', ')}</p>
		{/if}
	{/if}
</main>

{#if setup}
	<RadTvOverlay gameId={data.gameId} raderen={setup.raderen} {theme} initial={data.spin} />
{/if}

<style>
	.tv {
		min-height: 100svh;
		padding: 48px;
		background: #0b0b1f;
		color: #e5f2ff;
		font-size: 28px;
	}
	h1 {
		font-size: 56px;
		margin: 0 0 32px;
	}
	.tv__teams {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 24px;
	}
	.tv__teams li {
		border: 4px solid;
		border-radius: 20px;
		padding: 24px;
		display: grid;
		gap: 8px;
	}
	.tv__beurt {
		box-shadow: 0 0 32px #ffe600;
	}
	.tv__naam {
		font-weight: 800;
	}
	.tv__score {
		font-size: 64px;
		font-weight: 900;
		color: #ffe600;
	}
	.tv__spelers,
	.tv__wacht,
	.tv__leeg {
		font-size: 22px;
		opacity: 0.8;
	}
</style>
