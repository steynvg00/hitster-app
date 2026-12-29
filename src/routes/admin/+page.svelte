<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import type { PageData, ActionData } from './$types';
	import type { ActivityLogRow } from '$lib/types/database';
	import type { IcoonNaam } from '$lib/console/iconen';
	import ActivityFeed from '$lib/components/admin/ActivityFeed.svelte';
	import Cijfer from '$lib/components/console/Cijfer.svelte';
	import CodeAchtergrond from '$lib/components/console/CodeAchtergrond.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Fase = 'joining' | 'playing' | 'recap';

	let bezig = $state(false);
	let eindeForm = $state<HTMLFormElement | null>(null);
	let tijdOp = $state(false);

	// Wat er live binnenkomt gaat voor op wat de server bij het laden gaf, tot de server iets nieuws geeft.
	let activiteit = $derived<ActivityLogRow[]>([...data.recentActivity]);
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
		const kanaal = supabaseBrowser
			.channel('dashboard-activity')
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'activity_log' },
				(p) => (activiteit = [p.new as ActivityLogRow, ...activiteit].slice(0, 10))
			)
			.subscribe();
		return () => {
			clearInterval(klok);
			supabaseBrowser.removeChannel(kanaal);
		};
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
	const dag = (iso: string) =>
		new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;

	const laatst = $derived(data.gespeeld[0] ?? null);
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
			u: 'Speel en stuur een spel',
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

{#snippet code()}<CodeAchtergrond breed />{/snippet}
{#snippet codeSmal()}<CodeAchtergrond />{/snippet}

<div class="con-pg">
	<h1 class="sr-only">Start</h1>
	{#if form?.error}<p class="con-fout" role="alert">{form.error}</p>{/if}

	<section class="banner" style:--acc="#ff5bbd" aria-label="Laatste spel">
		<Tegel achter={code}>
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
			{:else if laatst || eersteKeer}
				{@const set = laatst ?? eersteKeer!}
				<b class="titel">{set.name}</b>
				<span class="uitleg">
					{#if laatst}
						{laatst.gespeeld_op
							? `Laatst gespeeld op ${dag(laatst.gespeeld_op)}`
							: 'Laatst gespeeld'}{#if laatst.top[0]}. {laatst.top[0].naam} won{/if}
					{:else}
						Nog niet gespeeld
					{/if}
				</span>
				<span class="knoppen">
					<form method="POST" action="?/runLastSet" use:enhance={stuur}>
						<input type="hidden" name="set_id" value={set.id} />
						<button
							class="con-btn"
							disabled={bezig}
							onclick={(e) => {
								if (
									laatst &&
									!confirm(
										`${laatst.name} opnieuw openen? Alle scores en antwoorden van de vorige keer worden gewist.`
									)
								)
									e.preventDefault();
							}}
						>
							<Icoon naam="play" maat={19} />{laatst ? 'Speel opnieuw' : 'Speel dit spel'}
						</button>
					</form>
					<a class="con-btn2" href="/admin/sets/{set.id}">Bekijk de set</a>
				</span>
			{:else}
				<b class="titel">Nog geen spel</b>
				<span class="uitleg">Maak je eerste set, dan staat die hier.</span>
				<span class="knoppen">
					<a class="con-btn" href="/admin/sets"><Icoon naam="maak" maat={19} />Maak een set</a>
				</span>
			{/if}
		</Tegel>
	</section>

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

	{#if data.gespeeld.length}
		<h2 id="gespeeld">Laatst gespeeld</h2>
		<ul class="posters" aria-labelledby="gespeeld">
			{#each data.gespeeld as g, i (g.id)}
				<li style:--acc="#ff5bbd">
					<Tegel href="/admin/sets/{g.id}" kantel {i} class="poster" achter={codeSmal}>
						<b class="poster-naam">{g.name}</b>
						<span class="uitleg">{g.gespeeld_op ? dag(g.gespeeld_op) : 'Datum onbekend'}</span>
						{#if g.top.length}
							<ol>
								{#each g.top as t, n (n)}
									<li>
										<i>{n + 1}</i><span>{t.naam}</span>{#if t.score !== null}<b>{t.score}</b>{/if}
									</li>
								{/each}
							</ol>
						{:else}
							<span class="uitleg geen"
								>{g.afgelopen ? 'Geen uitslag bewaard' : 'Niet afgemaakt'}</span
							>
						{/if}
					</Tegel>
				</li>
			{/each}
		</ul>
	{/if}

	<h2>Laatste activiteit</h2>
	<ActivityFeed events={activiteit} limit={10} teams={data.teams} />
</div>

<style>
	.banner {
		--pad: 28px;
		display: grid;
		margin-bottom: 18px;
	}
	.banner :global(.vlak) {
		min-height: 300px;
		justify-content: flex-end;
		align-items: flex-start;
	}
	.banner .con-pil {
		position: absolute;
		top: 18px;
		left: 18px;
	}
	.titel {
		max-width: 100%;
		font: 800 46px/1 var(--font-display);
		overflow-wrap: anywhere;
	}
	.uitleg {
		display: block;
		margin-top: 5px;
		color: #dfe8ff;
		font-size: 15px;
	}
	.uitleg strong {
		font-variant-numeric: tabular-nums;
		color: #fff;
	}
	.uitleg .krap {
		color: var(--color-con-danger);
	}
	.knoppen {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 18px;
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
	.posters {
		--marge: clamp(16px, 3vw, 36px);
		display: flex;
		gap: 18px;
		margin: 0 calc(-1 * var(--marge));
		padding: 8px var(--marge) 34px;
		overflow-x: auto;
		scroll-padding: var(--marge);
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.posters > li {
		flex: 0 0 min(300px, 80%);
		display: grid;
		scroll-snap-align: start;
	}
	.posters :global(.vlak) {
		min-height: 370px;
		justify-content: flex-end;
	}
	.poster-naam {
		font: 800 28px/1 var(--font-display);
		overflow-wrap: anywhere;
	}
	.posters ol {
		margin-top: 14px;
	}
	.posters ol li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 34px;
		border-top: 1px solid var(--color-con-line);
		font-size: 15px;
	}
	.posters ol span {
		flex: 1;
	}
	.posters ol b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.posters i {
		width: 14px;
		color: var(--color-con-muted);
		font: 800 19px/1 var(--font-display);
	}
	.posters ol li:first-child i {
		color: var(--color-con-warn);
	}
	.geen {
		color: var(--color-con-muted);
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
		.banner {
			--pad: 20px;
		}
		.banner :global(.vlak) {
			min-height: 390px;
		}
		.titel {
			font-size: 36px;
		}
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
