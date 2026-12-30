<script lang="ts">
	import { onMount } from 'svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import type { PageData } from './$types';
	import type { ActivityLogRow } from '$lib/types/database';
	import type { SetRegel } from '$lib/server/sets-lijst';
	import { ververs } from '$lib/console/ververs';
	import { setPil, setTekst } from '$lib/console/set-tekst';
	import { HUNT_PIL, huntLoopt } from '$lib/console/hunt';
	import type { HuntRegel } from '$lib/server/winterberg/opslag';
	import { SPELLEN, type SpelNaam } from '$lib/console/spellen';
	import Achter from '$lib/components/console/Achter.svelte';
	import Activiteit from '$lib/components/console/play/Activiteit.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Posters from '$lib/components/console/Posters.svelte';
	import WinterbergKlaar from '$lib/components/console/hunt/WinterbergKlaar.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data }: { data: PageData } = $props();

	const loopt = $derived(data.sets.filter((s) => s.status === 'active'));
	const stil = $derived(data.sets.filter((s) => s.status !== 'active'));
	let log = $derived<ActivityLogRow[]>([...data.activiteit]);
	const huntsBezig = $derived(data.hunts.filter((h) => huntLoopt(h.fase)));
	const huntsStil = $derived(data.hunts.filter((h) => !huntLoopt(h.fase)));
	const LATER: SpelNaam[] = ['matrix'];

	onMount(() => {
		const kanaal = supabaseBrowser
			.channel('play-overzicht')
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'activity_log' },
				(p) => (log = [p.new as ActivityLogRow, ...log].slice(0, 8))
			)
			.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'game_sets' }, () =>
				ververs()
			)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(kanaal);
		};
	});
</script>

<svelte:head><title>Play | M!XUP</title></svelte:head>

{#snippet code()}<Achter spel="mixter" />{/snippet}
{#snippet tegel(s: SetRegel, i: number)}
	{@const [tekst, kleur] = setPil(s)}
	<div class="con-spel" style:--acc={SPELLEN.mixter.kleur}>
		<Tegel href="/admin/play/{s.id}" kantel {i} achter={code}>
			{#if s.status === 'active'}<span class="con-pil {kleur}">{tekst}</span>{/if}
			<b>{s.name}</b>
			<span class="uitleg">{setTekst(s)}</span>
		</Tegel>
	</div>
{/snippet}
{#snippet lucht()}<Achter spel="hunt" />{/snippet}
{#snippet huntTegel(s: HuntRegel, i: number)}
	{@const [tekst, kleur] = HUNT_PIL[s.fase]}
	<div class="con-spel" style:--acc={SPELLEN.hunt.kleur}>
		<Tegel href="/admin/play/hunt/{s.id}" kantel {i} achter={lucht}>
			{#if s.fase !== 'klaar'}<span class="con-pil {kleur}">{tekst}</span>{/if}
			<b>{s.naam}</b>
			<span class="uitleg">{s.uitleg}</span>
		</Tegel>
	</div>
{/snippet}

<div class="con-pg">
	<h1 class="sr-only">Play</h1>

	{#if loopt.length || huntsBezig.length}
		<h2>Nu bezig</h2>
		<div class="con-rij" style:--c="1">
			{#each loopt as s, i (s.id)}{@render tegel(s, i)}{/each}
			{#each huntsBezig as s, i (s.id)}{@render huntTegel(s, loopt.length + i)}{/each}
		</div>
		<h2>Kies een ander spel</h2>
	{/if}
	<div class="con-rij kies">
		{#each stil as s, i (s.id)}{@render tegel(s, Math.min(i, 8))}{/each}
		{#each huntsStil as s, i (s.id)}{@render huntTegel(s, Math.min(stil.length + i, 8))}{/each}
		{#if !data.hunts.length}<WinterbergKlaar naar="play" i={Math.min(stil.length, 8)} />{/if}
		{#each LATER as k, i (k)}
			{#snippet beeld()}<Achter spel={k} />{/snippet}
			<div class="con-spel" style:--acc={SPELLEN[k].kleur}>
				<Tegel href="/admin/sets/spel/{k}" kantel i={Math.min(stil.length + i, 9)} achter={beeld}>
					<span class="con-pil"
						>{SPELLEN[k].speelbaar ? 'Nog geen spel gemaakt' : 'Nog niet in de app'}</span
					>
					<b>{SPELLEN[k].naam}</b>
					<span class="uitleg">{SPELLEN[k].uitleg}</span>
				</Tegel>
			</div>
		{/each}
	</div>
	{#if !data.sets.length}
		<p class="con-leeg">Er is nog geen set van M!XTER. Maak er eerst een bij Create.</p>
	{/if}

	{#if data.uitslagen.length}<Posters titel="Eerder gespeeld" uitslagen={data.uitslagen} />{/if}

	{#if log.length}
		<h2>Activiteit</h2>
		<Activiteit {log} teams={data.teams} />
	{/if}

	<h2>Tijdens het spel</h2>
	<div class="con-rij con-lijst twee">
		<Tegel href="/admin/review">
			<span class="con-ic"><Icoon naam="check" /></span>
			<span class="con-tekst">
				<strong>Nakijken</strong>
				<span class="con-sub">Antwoorden die een team laat controleren</span>
			</span>
			{#if data.nakijken}<span class="te-doen">{data.nakijken}</span>{/if}
		</Tegel>
		<Tegel href="/admin/teams" i={1}>
			<span class="con-ic"><Icoon naam="users" /></span>
			<span class="con-tekst">
				<strong>Teams</strong>
				<span class="con-sub">Scores aanpassen en teamfoto’s</span>
			</span>
		</Tegel>
	</div>
</div>

<style>
	.con-spel {
		display: grid;
	}
	.kies {
		--c: 3;
	}
	.te-doen {
		display: grid;
		place-items: center;
		min-width: 32px;
		height: 32px;
		padding: 0 10px;
		border-radius: 16px;
		background: var(--color-con-warn);
		color: #17123a;
		font-weight: 700;
	}
	@media (max-width: 1000px) {
		.kies {
			--c: 2;
		}
	}
	@media (max-width: 640px) {
		.kies,
		.twee {
			--c: 1;
			gap: 12px;
		}
	}
</style>
