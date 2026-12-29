<script lang="ts">
	// Alles van één set: bovenin openen, starten en stoppen, daaronder per onderwerp een tegel met een venster.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { ververs } from '$lib/console/ververs';
	import type { IcoonNaam } from '$lib/console/iconen';
	import { soortVan } from '$lib/console/set-soorten';
	import type { SetData } from './types';
	import Banner from '../Banner.svelte';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import Tegel from '../Tegel.svelte';
	import Challenges from './Challenges.svelte';
	import Powerups from './Powerups.svelte';

	let { data }: { data: SetData } = $props();

	const gs = $derived(data.gameSet);
	const open = $derived(gs.status === 'active');
	const bewaar = new Bewaar();

	// Wat live binnenkomt gaat voor, tot de server weer iets nieuws geeft.
	let fase = $derived<string>(gs.play_state ?? 'joining');
	let spelers = $derived(data.playerCount);
	let namen = $derived<string[]>(data.recentPlayers);

	type PaneelNaam =
		| 'challenges'
		| 'teams'
		| 'powerups'
		| 'regels'
		| 'uitslag'
		| 'beheer'
		| 'openen';
	let paneel = $state<PaneelNaam | null>(null);
	const TITELS: Record<PaneelNaam, string> = {
		challenges: 'Challenges',
		teams: 'Teams en spelers',
		powerups: 'Powerups',
		regels: 'Spelregels',
		uitslag: 'Laatste uitslag',
		beheer: 'Beheer',
		openen: 'Er staat nog een oude stand'
	};

	onMount(() => {
		const set = supabaseBrowser
			.channel(`set-console-${gs.id}`)
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${gs.id}` },
				(p) => {
					const nieuw = p.new as { play_state?: string; status?: string };
					const anders = nieuw.play_state !== fase || nieuw.status !== gs.status;
					if (nieuw.play_state) fase = nieuw.play_state;
					if (anders) ververs();
				}
			)
			.subscribe();
		// Opnieuw tellen in plaats van bijtellen: een speler krijgt zijn set pas na het aanmaken, en bij
		// een DELETE vertelt de database niet uit welke set hij kwam.
		const tel = async () => {
			const { data: l, count } = await supabaseBrowser
				.from('players')
				.select('display_name', { count: 'exact' })
				.eq('set_id', gs.id)
				.order('created_at', { ascending: false })
				.limit(5);
			if (count === null) return;
			spelers = count;
			namen = (l ?? []).map((s) => s.display_name);
		};
		const mensen = supabaseBrowser
			.channel(`set-console-players-${gs.id}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'players', filter: `set_id=eq.${gs.id}` },
				tel
			)
			.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'players' }, tel)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(set);
			supabaseBrowser.removeChannel(mensen);
		};
	});

	// Klok, en het automatisch inleveren en stoppen. De server doet het werk; deze pagina vraagt erom,
	// ook als hij pas opengaat nadat de tijd al om was.
	let nu = $state(Date.now());
	const rest = $derived(
		gs.total_timer_seconds && gs.started_at && fase === 'playing'
			? Math.max(
					0,
					Math.ceil(gs.total_timer_seconds - (nu - new Date(gs.started_at).getTime()) / 1000)
				)
			: null
	);
	const tijdOp = $derived(rest === 0);
	const lever = () =>
		fetch('/api/auto-submit', { method: 'POST' })
			.then(() => invalidateAll())
			.catch(() => {});
	$effect(() => {
		if (fase !== 'playing') return;
		const klok = setInterval(() => (nu = Date.now()), 1000);
		const vraag = setInterval(lever, 10_000);
		return () => {
			clearInterval(klok);
			clearInterval(vraag);
		};
	});
	$effect(() => {
		if (tijdOp) lever();
	});

	// Velden die meteen bewaren
	// svelte-ignore state_referenced_locally
	let v = $state({
		naam: gs.name,
		uitleg: gs.description ?? '',
		teams: gs.team_count,
		spelers: (gs.expected_player_count ?? '') as number | '' | null,
		minuten: (gs.total_timer_seconds ? Math.round(gs.total_timer_seconds / 60) : '') as
			| number
			| ''
			| null
	});
	let veldenForm: HTMLFormElement;
	const bewaarVelden = () => {
		if (!v.naam.trim()) v.naam = gs.name;
		veldenForm.requestSubmit();
	};

	let gekopieerd = $state(false);
	async function kopieer() {
		await navigator.clipboard.writeText(`${location.origin}/sets/${gs.id}/join`);
		gekopieerd = true;
		setTimeout(() => (gekopieerd = false), 2000);
	}

	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
	const tijd = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

	// Vragen hangen aan de knop en niet aan onsubmit: use:enhance heeft het formulier dan al verstuurd.
	/** Vraagt het na als de spelers niet gelijk over de teams passen. */
	function verdeling(e: Event) {
		const n = gs.expected_player_count;
		if (!n || n % gs.team_count === 0) return;
		const extra = n % gs.team_count;
		const basis = Math.floor(n / gs.team_count);
		if (
			!confirm(
				`De spelers passen niet gelijk over de teams: ${aantal(extra, 'team krijgt', 'teams krijgen')} ${basis + 1} spelers en ${gs.team_count - extra} ${basis}. Toch openen?`
			)
		)
			e.preventDefault();
	}
	const vraagt = (tekst: string) => (e: Event) => {
		if (!confirm(tekst)) e.preventDefault();
	};
	const STOP = 'Het spel nu stoppen? Teams kunnen dan niets meer inleveren.';
	const WIS =
		'Dit spel wissen en opnieuw beginnen? Spelers, scores en antwoorden gaan weg. De uitslag blijft bewaard.';

	type Uitslag = { rank: number; team_id: string; team_name: string; score: number };
	const uitslag = $derived(
		Array.isArray(gs.last_results) ? (gs.last_results as unknown as Uitslag[]) : []
	);
	const powerupsAan = $derived(
		data.powerupTypeRows.filter((p) => !p.coming_soon && p.effective_enabled).length
	);
	type Vak = { p: PaneelNaam; icoon: IcoonNaam; t: string; u: string };
	const vakken = $derived.by(() => {
		const l: Vak[] = [
			{
				p: 'challenges',
				icoon: 'list',
				t: 'Challenges',
				u: data.setChallenges.length
					? `${data.setChallenges.length} in deze set${gs.nfc_lock_enabled ? ', openen met NFC' : ''}`
					: 'Nog geen gekozen'
			},
			{
				p: 'teams',
				icoon: 'users',
				t: 'Teams en spelers',
				u: `${aantal(gs.team_count, 'team', 'teams')}, ${gs.expected_player_count ? `${aantal(gs.expected_player_count, 'speler', 'spelers')} verwacht` : gs.team_selection_mode === 'selectable' ? 'zelf kiezen' : 'willekeurig verdeeld'}`
			},
			{
				p: 'powerups',
				icoon: 'bolt',
				t: 'Powerups',
				u: !gs.powerups_enabled
					? 'Staan uit'
					: `${powerupsAan} aan, ${data.powerupMode === 'token_shop' ? 'in de token shop' : 'bij een goede score'}`
			},
			{
				p: 'regels',
				icoon: 'set',
				t: 'Spelregels',
				u: gs.total_timer_seconds
					? aantal(Math.round(gs.total_timer_seconds / 60), 'minuut', 'minuten')
					: 'Geen tijdslimiet'
			}
		];
		if (uitslag.length)
			l.push({
				p: 'uitslag',
				icoon: 'kroon',
				t: 'Laatste uitslag',
				u: `${uitslag[0].team_name} won met ${aantal(uitslag[0].score, 'punt', 'punten')}`
			});
		l.push({
			p: 'beheer',
			icoon: 'copy',
			t: 'Beheer',
			u: open ? 'Kopiëren, wissen of sluiten' : 'Kopiëren of verwijderen'
		});
		return l;
	});
</script>

{#snippet sluitKnop()}
	<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
		<button
			class="con-btn2"
			disabled={bewaar.bezig > 0}
			onclick={vraagt('Deze set sluiten? Spelers kunnen dan niet meer meedoen.')}
			>Sluit de set</button
		>
	</form>
{/snippet}

<div class="con-pg" style:--acc="#ff5bbd">
	<h1 class="sr-only">{gs.name}</h1>
	{#if bewaar.fout && !paneel}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<form
		bind:this={veldenForm}
		method="POST"
		action="?/update"
		class="sr-only"
		use:enhance={bewaar.stuur(({ formData }) => {
			formData.set('name', v.naam);
			formData.set('description', v.uitleg);
			formData.set('team_count', String(v.teams));
			formData.set('expected_player_count', String(v.spelers ?? ''));
			formData.set('total_timer_minutes', String(v.minuten ?? ''));
		})}
	></form>

	<Banner label="Deze set" laag>
		{#if open}
			<span class="con-pil {fase === 'playing' ? 'aan' : 'let-op'}">
				{fase === 'playing' ? 'Spel loopt' : fase === 'recap' ? 'Recap' : 'Spelers kunnen meedoen'}
			</span>
		{/if}
		<input
			class="titel naam"
			aria-label="Naam van de set"
			bind:value={v.naam}
			onchange={bewaarVelden}
			onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
		/>
		<input
			class="uitleg naam"
			aria-label="Omschrijving"
			placeholder="Zet hier een omschrijving"
			bind:value={v.uitleg}
			onchange={bewaarVelden}
			onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
		/>
		<span class="uitleg stand">
			{#if open && fase === 'playing'}
				{aantal(spelers, 'speler', 'spelers')}{#if rest !== null}{#if tijdOp}, <strong class="krap"
							>de tijd is om</strong
						>{:else}, nog <strong class:krap={rest <= 60}>{tijd(rest)}</strong>{/if}{/if}
			{:else if open && fase === 'joining'}
				{spelers ? `${aantal(spelers, 'speler doet', 'spelers doen')} mee` : 'Nog niemand binnen'}
			{:else}
				{soortVan(gs.preset_slug).name}, {aantal(gs.team_count, 'team', 'teams')}, {aantal(
					data.setChallenges.length,
					'challenge',
					'challenges'
				)}
			{/if}
		</span>
		<span class="knoppen">
			{#if !open}
				{#if data.oudeAntwoorden}
					<button type="button" class="con-btn" onclick={() => (paneel = 'openen')}>
						<Icoon naam="play" maat={19} />Open voor spelers
					</button>
				{:else}
					<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
						<button class="con-btn" disabled={bewaar.bezig > 0} onclick={verdeling}>
							<Icoon naam="play" maat={19} />Open voor spelers
						</button>
					</form>
				{/if}
			{:else if fase === 'joining'}
				<form method="POST" action="?/startGame" use:enhance={bewaar.stuur()}>
					<button class="con-btn" disabled={!spelers || bewaar.bezig > 0}>
						<Icoon naam="play" maat={19} />Start het spel
					</button>
				</form>
				<a class="con-btn2" href="/admin/sets/{gs.id}/lobby">Wachtkamer</a>
				{@render sluitKnop()}
			{:else if fase === 'playing'}
				<a class="con-btn" href="/admin/live"><Icoon naam="live" maat={19} />Naar het spel</a>
				<form method="POST" action="?/startRecap" use:enhance={bewaar.stuur()}>
					<button
						class="con-btn2 gevaar"
						disabled={tijdOp || bewaar.bezig > 0}
						onclick={vraagt(STOP)}>Stop het spel</button
					>
				</form>
			{:else}
				<a class="con-btn" href="/admin/sets/{gs.id}/recap">
					<Icoon naam="kroon" maat={19} />{gs.recap_state === 'pending'
						? 'Start de recap'
						: 'Open de recap'}
				</a>
			{/if}
		</span>
	</Banner>

	{#if open && fase === 'joining' && namen.length}
		<p class="binnen">Net binnen: {namen.join(', ')}</p>
	{/if}
	{#if open && fase === 'playing' && data.teamProgress.length}
		<ul class="voortgang" aria-label="Voortgang per team">
			{#each data.teamProgress as t (t.name)}
				<li>
					<span>{t.name}</span><b>{t.done} van {t.total}</b>
					<i style:--deel={t.total ? t.done / t.total : 0}></i>
				</li>
			{/each}
		</ul>
	{/if}

	<div class="vakken">
		{#each vakken as k, i (k.p)}
			<Tegel {i} knop kantel>
				<button type="button" onclick={() => (paneel = k.p)}>
					<span class="ic"><Icoon naam={k.icoon} /></span>
					<strong>{k.t}</strong>
					<span class="con-sub">{k.u}</span>
				</button>
			</Tegel>
		{/each}
	</div>

	{#if paneel}
		<Paneel
			titel={TITELS[paneel]}
			breed={paneel === 'challenges' || paneel === 'powerups'}
			{bewaar}
			sluit={() => {
				paneel = null;
				bewaar.fout = '';
			}}
		>
			{#if open && ['challenges', 'teams', 'powerups', 'regels'].includes(paneel)}
				<p class="open">De set staat open, dus wat je verandert geldt meteen.</p>
			{/if}

			{#if paneel === 'challenges'}
				<Challenges {data} {bewaar} />
			{:else if paneel === 'powerups'}
				<Powerups {data} {bewaar} />
			{:else if paneel === 'teams'}
				<div class="con-regel eerste">
					<div><strong>Aantal teams</strong></div>
					<span class="con-keuze">
						{#each [2, 3, 4, 5, 6] as n (n)}
							<button
								type="button"
								class="cijfer"
								aria-pressed={v.teams === n}
								onclick={() => {
									v.teams = n;
									bewaarVelden();
								}}>{n}</button
							>
						{/each}
					</span>
				</div>
				<label class="con-regel">
					<span>
						<strong>Verwachte spelers</strong>
						<span class="con-sub">Om ze eerlijk over de teams te verdelen</span>
					</span>
					<input
						class="con-in kort"
						type="number"
						min="1"
						placeholder="Geen"
						bind:value={v.spelers}
						onchange={bewaarVelden}
					/>
				</label>
				<div class="con-regel">
					<div>
						<strong>Hoe kom je in een team?</strong>
						<span class="con-sub">
							{gs.team_selection_mode === 'selectable'
								? 'Spelers kiezen zelf een team'
								: 'De app verdeelt de spelers over de teams'}
						</span>
					</div>
					<form method="POST" action="?/setTeamSelectionMode" use:enhance={bewaar.stuur()}>
						<span class="con-keuze">
							{#each [['random', 'Willekeurig'], ['selectable', 'Zelf kiezen']] as [w, t] (w)}
								<button
									name="mode"
									value={w}
									aria-pressed={(gs.team_selection_mode ?? 'random') === w}>{t}</button
								>
							{/each}
						</span>
					</form>
				</div>
				<div class="con-regel">
					<div>
						<strong>Link om mee te doen</strong>
						<span class="con-sub">Stuur hem door, of zet hem op een NFC-tag om te scannen</span>
					</div>
					<button type="button" class="con-btn2" onclick={kopieer}>
						<Icoon naam="copy" maat={19} />{gekopieerd ? 'Gekopieerd' : 'Kopieer de link'}
					</button>
				</div>
			{:else if paneel === 'regels'}
				<label class="con-regel eerste">
					<span>
						<strong>Speeltijd in minuten</strong>
						<span class="con-sub"
							>Als de tijd om is stopt het spel vanzelf. Leeg is geen limiet.</span
						>
					</span>
					<input
						class="con-in kort"
						type="number"
						min="1"
						placeholder="Geen"
						bind:value={v.minuten}
						onchange={bewaarVelden}
					/>
				</label>
			{:else if paneel === 'uitslag'}
				<ol class="uitslag">
					{#each uitslag as t (t.team_id)}
						<li><i>{t.rank}</i><span>{t.team_name}</span><b>{t.score}</b></li>
					{/each}
				</ol>
			{:else if paneel === 'openen'}
				<p class="tekst">
					Er staan nog {aantal(data.oudeAntwoorden, 'antwoord', 'antwoorden')} van de vorige keer. Wil
					je een nieuw spel beginnen, of verder met de oude stand?
				</p>
				<form class="knoppenrij" method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
					<button class="con-btn" disabled={bewaar.bezig > 0} onclick={verdeling}
						>Nieuw spel, oude stand wissen</button
					>
					<button class="con-btn2" name="verder" value="1" disabled={bewaar.bezig > 0}
						>Verder met de oude stand</button
					>
				</form>
			{:else if paneel === 'beheer'}
				<div class="con-regel eerste">
					<div>
						<strong>Kopiëren</strong>
						<span class="con-sub">Een nieuwe set met dezelfde instellingen en challenges</span>
					</div>
					<form method="POST" action="?/duplicateSet" use:enhance={bewaar.stuur()}>
						<button class="con-btn2" disabled={bewaar.bezig > 0}>Kopieer</button>
					</form>
				</div>
				{#if open}
					{#if fase !== 'joining'}
						<div class="con-regel">
							<div>
								<strong>Wissen en opnieuw beginnen</strong>
								<span class="con-sub">
									Spelers, scores en antwoorden gaan weg, de uitslag blijft bewaard
								</span>
							</div>
							<form method="POST" action="?/resetGame" use:enhance={bewaar.stuur()}>
								<button class="con-btn2 gevaar" disabled={bewaar.bezig > 0} onclick={vraagt(WIS)}
									>Wis dit spel</button
								>
							</form>
						</div>
					{/if}
					<div class="con-regel">
						<div>
							<strong>Sluiten</strong>
							<span class="con-sub">Daarna kun je een andere set openen</span>
						</div>
						{@render sluitKnop()}
					</div>
				{:else}
					<div class="con-regel">
						<div>
							<strong>Verwijderen</strong>
							<span class="con-sub">Dit kan niet terug. De challenges zelf blijven bestaan.</span>
						</div>
						<form method="POST" action="?/delete" use:enhance={bewaar.stuur()}>
							<button
								class="con-btn2 gevaar"
								disabled={bewaar.bezig > 0}
								onclick={vraagt(`${gs.name} voorgoed verwijderen?`)}>Verwijder</button
							>
						</form>
					</div>
				{/if}
			{/if}
		</Paneel>
	{/if}
</div>

<style>
	.naam {
		width: 100%;
		padding: 0 8px;
		margin-left: -9px;
		border: 1px solid transparent;
		border-radius: 12px;
		background: transparent;
		text-overflow: ellipsis;
	}
	.naam:hover {
		border-color: rgba(255, 255, 255, 0.22);
	}
	.naam:focus {
		outline: none;
		border-color: var(--acc);
		background: rgba(10, 6, 34, 0.6);
	}
	.naam::placeholder {
		color: rgba(223, 232, 255, 0.62);
	}
	.stand {
		font-weight: 500;
	}
	.binnen {
		margin: 0 4px 18px;
		color: var(--color-con-muted);
	}
	.voortgang {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
		gap: 6px 28px;
		margin: 0 4px 22px;
	}
	.voortgang li {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 6px;
		padding: 8px 0;
		font-size: 15px;
	}
	.voortgang b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.voortgang i {
		grid-column: 1 / -1;
		height: 6px;
		overflow: hidden;
		border-radius: 3px;
		background: #120e30;
	}
	.voortgang i::before {
		content: '';
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--acc);
		transform: scaleX(var(--deel));
		transform-origin: 0 50%;
		transition: transform 0.4s var(--ease-con);
	}
	.vakken {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
	}
	.vakken :global(.vlak) {
		--pad: 0;
	}
	.vakken button {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-height: 148px;
		padding: 18px;
		border-radius: var(--radius-con-card);
		text-align: left;
		cursor: pointer;
	}
	.ic {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		margin-bottom: auto;
		border-radius: var(--radius-con-sm);
		background: color-mix(in srgb, var(--acc) 17%, transparent);
		color: var(--acc);
	}
	.vakken strong {
		margin-top: 14px;
		font-size: 18px;
		font-weight: 600;
		line-height: 1.25;
	}
	.eerste {
		padding-top: 4px;
		border-top: 0;
	}
	.open {
		margin-bottom: 14px;
		color: var(--color-con-warn);
		font-size: 15px;
	}
	.cijfer {
		min-width: 46px;
	}
	.tekst {
		margin-bottom: 20px;
	}
	.knoppenrij {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.uitslag li {
		display: flex;
		align-items: center;
		gap: 16px;
		min-height: 50px;
		border-top: 1px solid var(--color-con-line);
		font-size: 17px;
	}
	.uitslag li:first-child {
		border-top: 0;
	}
	.uitslag i {
		width: 20px;
		color: var(--color-con-muted);
		font: 800 24px/1 var(--font-display);
	}
	.uitslag li:first-child i {
		color: var(--color-con-warn);
	}
	.uitslag span {
		flex: 1;
	}
	.uitslag b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 1000px) {
		.vakken {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 640px) {
		.vakken {
			gap: 12px;
		}
		.vakken button {
			min-height: 136px;
			padding: 15px;
		}
		.vakken strong {
			font-size: 16.5px;
		}
	}
</style>
