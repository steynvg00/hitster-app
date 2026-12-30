<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import type { PageData, ActionData } from './$types';
	import type { IcoonNaam } from '$lib/console/iconen';
	import Banner from '$lib/components/console/Banner.svelte';
	import Cijfer from '$lib/components/console/Cijfer.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Posters from '$lib/components/console/Posters.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';
	import { dag, STAND, zin } from '$lib/console/uitslag';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Fase = 'joining' | 'playing' | 'recap';

	let bezig = $state(false);
	let eindeForm = $state<HTMLFormElement | null>(null);
	let tijdOp = $state(false);

	// Wat er live binnenkomt gaat voor op wat de server bij het laden gaf, tot de server iets nieuws geeft.
	let fase = $derived<Fase | null>(data.activeSet?.play_state ?? null);
	let gestartOp = $derived<string | null>(data.activeSet?.started_at ?? null);
	let spelers = $derived(data.activeSet?.player_count ?? 0);

	let nu = $state(Date.now());
	const rest = $derived.by(() => {
		const totaal = data.activeSet?.total_timer_seconds;
		if (!totaal || !gestartOp || fase !== 'playing') return null;
		return Math.max(0, Math.ceil(totaal - (nu - new Date(gestartOp).getTime()) / 1000));
	});

	// is de tijd om, dan stopt het spel vanzelf
	$effect(() => {
		if (rest === 0 && !tijdOp && eindeForm) {
			tijdOp = true;
			eindeForm.requestSubmit();
		}
	});

	onMount(() => {
		const klok = setInterval(() => (nu = Date.now()), 1000);
		return () => clearInterval(klok);
	});

	// Hangt aan de set die actief is, dus ook als je hem hier net hebt opengezet.
	const setId = $derived(data.activeSet?.id);
	$effect(() => {
		if (!setId) return;
		const id = setId;
		const set = supabaseBrowser
			.channel('dashboard-set')
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${id}` },
				(p) => {
					fase = p.new.play_state as Fase;
					gestartOp = p.new.started_at as string | null;
					if (fase !== 'playing') tijdOp = false;
				}
			)
			.subscribe();
		const mensen = supabaseBrowser
			.channel('dashboard-players')
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'players', filter: `set_id=eq.${id}` },
				async () => {
					const { count } = await supabaseBrowser
						.from('players')
						.select('*', { count: 'exact', head: true })
						.eq('set_id', id);
					if (count !== null) spelers = count;
				}
			)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(set);
			supabaseBrowser.removeChannel(mensen);
		};
	});

	const stuur = () => {
		bezig = true;
		return async ({ update }: { update: (o: { reset: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			bezig = false;
		};
	};

	const tijd = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;

	const laatst = $derived(data.uitslagen[0] ?? null);
	const eersteKeer = $derived(!laatst ? data.lastInactiveSet : null);
	const KNOPPEN: { href: string; icoon: IcoonNaam; t: string; u: string; k: string }[] = [
		{
			href: '/admin/sets',
			icoon: 'maak',
			t: 'Create',
			u: 'Maak of verander een spel',
			k: '#0c7fae, #2b1b6b'
		},
		{
			href: '/admin/play',
			icoon: 'play',
			t: 'Play',
			u: 'Kies een spel en begin',
			k: '#c2167f, #47177a'
		},
		{
			href: '/admin/bibliotheek',
			icoon: 'list',
			t: 'Bibliotheek',
			u: 'Challenges, muziek en NFC-tags',
			k: '#6d35d8, #271a63'
		}
	];
	const TELLERS = $derived([
		{ href: '/admin/tracks', n: data.stats.tracks, t: ['nummer', 'nummers'] },
		{ href: '/admin/sets', n: data.stats.sets, t: ['game', 'games'] },
		{ href: '/admin/challenges', n: data.stats.challenges, t: ['challenge', 'challenges'] },
		{ href: '/admin/nfc-tags', n: data.stats.nfcTags, t: ['NFC-tag', 'NFC-tags'] }
	]);
</script>

<svelte:head><title>Start | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Start</h1>
	{#if form?.error}<p class="con-fout" role="alert">{form.error}</p>{/if}

	<Banner label="Laatste spel">
		{#if data.activeSet && fase}
			<span class="con-pil {fase === 'playing' ? 'aan' : 'let-op'}">
				{fase === 'playing'
					? 'Spel loopt'
					: fase === 'joining'
						? 'Spelers kunnen meedoen'
						: 'Recap'}
			</span>
			<b class="titel">{data.activeSet.name}</b>
			<span class="uitleg">
				{aantal(data.activeSet.team_count, 'team', 'teams')}, {aantal(
					spelers,
					'speler',
					'spelers'
				)}{#if rest !== null}, nog <strong class:krap={rest <= 60}>{tijd(rest)}</strong>{/if}
			</span>
			<span class="knoppen">
				{#if fase === 'joining'}
					<form method="POST" action="?/startGame" use:enhance={stuur}>
						<button class="con-btn" disabled={bezig}
							><Icoon naam="play" maat={19} />Start het spel</button
						>
					</form>
					<a class="con-btn2" href="/admin/sets/{data.activeSet.id}/lobby">Wachtkamer</a>
					<a class="con-btn2" href="/admin/sets/{data.activeSet.id}">Instellen</a>
				{:else if fase === 'playing'}
					<a class="con-btn" href="/admin/live"><Icoon naam="play" maat={19} />Naar het spel</a>
					<a class="con-btn2" href="/admin/sets/{data.activeSet.id}">Instellen</a>
					<form bind:this={eindeForm} method="POST" action="?/endGame" use:enhance={stuur}>
						<button
							class="con-btn2 gevaar"
							disabled={bezig}
							onclick={(e) => {
								if (!confirm('Het spel nu stoppen? Teams kunnen dan niets meer inleveren.'))
									e.preventDefault();
							}}>Stop het spel</button
						>
					</form>
				{:else}
					<a class="con-btn" href="/admin/sets/{data.activeSet.id}/recap">Open de recap</a>
				{/if}
			</span>
		{:else if laatst}
			<span class="con-pil {STAND[laatst.stand][1]}">{STAND[laatst.stand][0]}</span>
			<b class="titel">{laatst.naam}</b>
			<span class="uitleg">{dag(laatst.op)}. {zin(laatst)}</span>
			<span class="knoppen">
				{#if laatst.kanVerder}
					<form method="POST" action="?/runLastSet" use:enhance={stuur}>
						<input type="hidden" name="set_id" value={laatst.id} />
						<input type="hidden" name="verder" value="1" />
						<button class="con-btn" disabled={bezig}><Icoon naam="play" maat={19} />Hervat</button>
					</form>
					<a class="con-btn2" href="/admin/resultaten/{laatst.id}">
						<Icoon naam="kroon" maat={19} />Bekijk de stand
					</a>
				{:else}
					<a class="con-btn" href="/admin/resultaten/{laatst.id}">
						<Icoon naam="kroon" maat={19} />Terugkijken
					</a>
					<a class="con-btn2" href="/admin/sets/{laatst.id}">
						<Icoon naam="play" maat={18} />Speel opnieuw
					</a>
				{/if}
			</span>
		{:else if eersteKeer}
			<b class="titel">{eersteKeer.name}</b>
			<span class="uitleg">Nog niet gespeeld</span>
			<span class="knoppen">
				<a class="con-btn" href="/admin/sets/{eersteKeer.id}">
					<Icoon naam="play" maat={19} />Speel dit spel
				</a>
			</span>
		{:else}
			<b class="titel">Nog geen spel</b>
			<span class="uitleg">Maak je eerste set, dan staat die hier.</span>
			<span class="knoppen">
				<a class="con-btn" href="/admin/sets/spel/mixter"
					><Icoon naam="maak" maat={19} />Maak een set</a
				>
			</span>
		{/if}
	</Banner>

	<div class="con-rij drie">
		{#each KNOPPEN as k, i (k.href)}
			<Tegel href={k.href} kantel {i} class="grote-knop">
				<span class="kleur" style:background="linear-gradient(200deg, {k.k} 78%)"></span>
				<span class="groot-icoon"><Icoon naam={k.icoon} maat={120} /></span>
				<b class="knop-naam">{k.t}</b>
				<span class="uitleg">{k.u}</span>
			</Tegel>
		{/each}
	</div>

	<div class="con-rij vier">
		{#each TELLERS as t, i (t.href)}
			<Tegel href={t.href} i={i + 3}>
				<Cijfer n={t.n} />
				<span class="con-sub">{t.n === 1 ? t.t[0] : t.t[1]}</span>
			</Tegel>
		{/each}
	</div>

	{#if data.uitslagen.length}<Posters titel="Laatst gespeeld" uitslagen={data.uitslagen} />{/if}
</div>

<style>
	.uitleg {
		display: block;
		margin-top: 5px;
		color: #dfe8ff;
		font-size: 15px;
	}
	.drie {
		--c: 3;
		margin-bottom: 16px;
	}
	.vier {
		--c: 4;
	}
	.drie :global(.vlak) {
		--pad: 22px;
		min-height: 188px;
		justify-content: flex-end;
	}
	.kleur {
		position: absolute;
		inset: 0;
		z-index: -2;
	}
	.knop-naam {
		font: 800 40px/1 var(--font-display);
	}
	.groot-icoon {
		position: absolute;
		right: -6px;
		top: -10px;
		z-index: -1;
		color: #fff;
		opacity: 0.2;
		rotate: -10deg;
		transition:
			opacity 0.3s,
			translate 0.4s var(--ease-con),
			rotate 0.4s var(--ease-con);
	}
	@media (hover: hover) and (pointer: fine) {
		:global(.grote-knop:hover) .groot-icoon {
			opacity: 0.42;
			translate: -10px 8px;
			rotate: 0deg;
		}
	}
	@media (max-width: 1000px) {
		.knop-naam {
			font-size: 32px;
		}
		.drie :global(.vlak) {
			--pad: 18px;
			min-height: 160px;
		}
	}
	@media (max-width: 640px) {
		.drie {
			--c: 1;
			gap: 12px;
		}
		.drie :global(.vlak) {
			min-height: 108px;
		}
		.vier {
			--c: 2;
			gap: 12px;
		}
	}
</style>
