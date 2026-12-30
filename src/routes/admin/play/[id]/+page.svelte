<script lang="ts">
	// Een spel spelen, van instellen tot recap. Welke fase het is bepaalt wat er op de pagina staat.
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { ververs } from '$lib/console/ververs';
	import { venster } from '$lib/console/venster';
	import { klokTekst, opDeKlok } from '$lib/console/tv';
	import { teamHex } from '$lib/team-theme';
	import Banner from '$lib/components/console/Banner.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Posters from '$lib/components/console/Posters.svelte';
	import Instellingen, { type PaneelNaam } from '$lib/components/console/set/Instellingen.svelte';
	import TvBeeld from '$lib/components/console/tv/TvBeeld.svelte';
	import Activiteit from '$lib/components/console/play/Activiteit.svelte';
	import Bijsturen from '$lib/components/console/play/Bijsturen.svelte';
	import HoudVast from '$lib/components/console/play/HoudVast.svelte';
	import Kopieer from '$lib/components/console/play/Kopieer.svelte';
	import Stand from '$lib/components/console/play/Stand.svelte';
	import Stappen from '$lib/components/console/play/Stappen.svelte';
	import TeamPaneel from '$lib/components/console/play/TeamPaneel.svelte';
	import TvKaart from '$lib/components/console/play/TvKaart.svelte';
	import Voortgang from '$lib/components/console/play/Voortgang.svelte';
	import Wachtkamer from '$lib/components/console/play/Wachtkamer.svelte';
	import { cel } from '$lib/components/console/play/spel';

	let { data }: { data: PageData } = $props();
	const gs = $derived(data.gameSet);
	const fase = $derived(data.fase);
	const live = $derived(data.live);
	const recap = $derived(data.recap);
	const bewaar = new Bewaar();

	// ── Klok ─────────────────────────────────────────────────────────────────
	let tik = $state(Date.now());
	/** De klok van de server, want die van dit apparaat kan voor of achter lopen. */
	let scheef = $state(0);
	$effect(() => {
		scheef = data.tv.nu - Date.now();
	});
	const nu = $derived(tik + scheef);
	const rest = $derived(opDeKlok(data.tv, nu));

	// ── Bijblijven ───────────────────────────────────────────────────────────
	let wacht: ReturnType<typeof setTimeout> | undefined;
	/** Meldingen komen in groepjes binnen; een keer verversen is dan genoeg. */
	function straks() {
		wacht ??= setTimeout(() => {
			wacht = undefined;
			if (!navigating.to) invalidate('live:spel');
		}, 400);
	}
	$effect(() => {
		const id = gs.id;
		const kanaal = supabaseBrowser
			.channel(`play-${id}`)
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${id}` },
				(p) => {
					// een andere fase verandert ook het menu, dus dan alles
					if (p.new.status !== gs.status || p.new.play_state !== gs.play_state) ververs();
					else straks();
				}
			);
		for (const table of [
			'teams',
			'players',
			'submissions',
			'challenge_attempts',
			'activity_log',
			'team_powerups',
			'team_effects'
		])
			kanaal.on('postgres_changes', { event: '*', schema: 'public', table }, straks);
		kanaal.subscribe();
		return () => {
			supabaseBrowser.removeChannel(kanaal);
		};
	});
	onMount(() => {
		const klok = setInterval(() => (tik = Date.now()), 1000);
		// een gemist bericht komt nooit alsnog, dus tijdens het spelen ook zelf blijven kijken
		const kijk = setInterval(() => fase !== 'dicht' && straks(), 10_000);
		const wakker = () => document.visibilityState === 'visible' && ververs();
		document.addEventListener('visibilitychange', wakker);
		window.addEventListener('online', wakker);
		return () => {
			clearInterval(klok);
			clearInterval(kijk);
			clearTimeout(wacht);
			document.removeEventListener('visibilitychange', wakker);
			window.removeEventListener('online', wakker);
		};
	});
	// Is de speeltijd om, dan meteen afsluiten en niet pas bij de volgende ronde van tien seconden.
	const tijdOp = $derived(fase === 'playing' && rest === 0);
	$effect(() => {
		if (tijdOp)
			fetch('/api/auto-submit', { method: 'POST' })
				.then(ververs)
				.catch(() => {});
	});

	// ── Banner ───────────────────────────────────────────────────────────────
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
	const binnen = $derived(data.tv.spelers.length);
	const vanAf = $derived(
		gs.expected_player_count
			? `${binnen} van ${Math.max(binnen, gs.expected_player_count)}`
			: `${binnen}`
	);
	const uitleg = $derived(
		fase === 'dicht'
			? `${aantal(gs.team_count, 'team', 'teams')}, ${aantal(data.tv.challenges, 'challenge', 'challenges')}`
			: fase === 'joining'
				? `${vanAf} spelers in de wachtkamer`
				: `${vanAf} spelers binnen`
	);
	const hervat = $derived(!!data.vorige[0]?.kanVerder);
	let oud = $state(false);
	const vraagt = (tekst: string) => (e: Event) => {
		if (!confirm(tekst)) e.preventDefault();
	};
	/** Vraagt het na als de spelers niet gelijk over de teams passen. */
	function verdeling(e: Event) {
		const n = gs.expected_player_count;
		if (!n || n % gs.team_count === 0) return;
		const extra = n % gs.team_count;
		const basis = Math.floor(n / gs.team_count);
		vraagt(
			`De spelers passen niet gelijk over de teams: ${aantal(extra, 'team krijgt', 'teams krijgen')} ${basis + 1} spelers en ${gs.team_count - extra} ${basis}. Toch openen?`
		)(e);
	}

	// ── Spel ─────────────────────────────────────────────────────────────────
	let paneel = $state<PaneelNaam | null>(null);
	let teamOpen = $state<string | null>(null);
	let sturen = $state<string | null>(null);
	let gelukt = $state('');
	let meldKlok: ReturnType<typeof setTimeout> | undefined;
	function klaar(tekst: string) {
		sturen = null;
		gelukt = tekst;
		clearTimeout(meldKlok);
		meldKlok = setTimeout(() => (gelukt = ''), 7000);
	}
	const beurten = $derived.by(() => {
		if (!live) return { bezig: 0, af: 0, totaal: 0 };
		const c = live.teams.map((t) => live.challenges.map((ch) => cel(live, ch, t.id, 0).soort));
		return {
			bezig: c.filter((r) => r.includes('bezig')).length,
			af: c.flat().filter((s) => s === 'klaar').length,
			totaal: c.flat().length
		};
	});
	const battles = $derived(
		live
			? live.challenges.flatMap((c) =>
					live.battleStatus[c.id] ? [{ c, b: live.battleStatus[c.id] }] : []
				)
			: []
	);
	const stuurTeams = $derived(
		live?.teams ??
			[...(recap?.rankedTeams ?? [])].reverse().map((t) => ({ ...t, score: t.setScore }))
	);
	const teamNamen = $derived(Object.fromEntries(stuurTeams.map((t) => [t.id, t.display_name])));

	// ── Recap ────────────────────────────────────────────────────────────────
	const volgorde = $derived((gs.recap_ranking ?? []) as string[]);
	const onthuld = $derived(gs.recap_reveal_index ?? 0);
	const battleNr = $derived(gs.battle_reveal_index ?? 0);
	const recapKlaar = $derived(gs.recap_state === 'complete');
	const volgende = $derived.by(() => {
		if (!recap || recapKlaar) return '';
		if (gs.recap_state === 'battle_reveal') {
			const b = recap.battles[battleNr];
			return b ? `Onthul battle: ${b.title}` : 'Door naar de teams';
		}
		const id = volgorde[onthuld] ?? recap.rankedTeams[onthuld]?.id;
		const plek = recap.rankedTeams.length - onthuld;
		return id ? `Onthul plek ${plek}: ${teamNamen[id]}` : '';
	});
</script>

<svelte:head><title>{gs.name} | M!XUP</title></svelte:head>

{#snippet voorbeeld()}<TvBeeld tv={data.tv} scherm="mee" {nu} stil />{/snippet}

<div class="con-pg play">
	<h1 class="sr-only">{gs.name}</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}
	{#if data.andere && fase === 'dicht'}
		<p class="con-fout">
			{data.andere.name} staat nog open. Sluit die set eerst, dan kun je deze openen.
			<a href="/admin/play/{data.andere.id}">Naar {data.andere.name}</a>
		</p>
	{/if}

	<Banner label="Dit spel" laag>
		<div class="tekst">
			<span class="titel">{gs.name}</span>
			<span class="uitleg">{uitleg}</span>
		</div>
		<div class="onder">
			{#if fase !== 'playing'}<Stappen
					stappen={['Instellen', 'Wachtkamer', 'Spel', 'Recap']}
					nu={['dicht', 'joining', 'playing', 'recap'].indexOf(fase)}
				/>{/if}
			<span class="knoppen">
				{#if fase === 'dicht'}
					{#if hervat}
						<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
							<button class="con-btn2" name="verder" value="1" disabled={bewaar.bezig > 0}>
								<Icoon naam="play" maat={19} />Hervat
							</button>
						</form>
					{/if}
					{#if data.ingesteld?.oudeAntwoorden}
						<button
							type="button"
							class="con-btn"
							disabled={!!data.andere}
							onclick={() => (oud = true)}
						>
							<Icoon naam="users" maat={19} />Open het spel
						</button>
					{:else}
						<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
							<button
								class="con-btn"
								disabled={bewaar.bezig > 0 || !!data.andere}
								onclick={verdeling}><Icoon naam="users" maat={19} />Open het spel</button
							>
						</form>
					{/if}
				{:else if fase === 'joining'}
					<span class="tel"><strong>{vanAf}</strong> binnen</span>
					<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
						<button
							class="con-btn2"
							disabled={bewaar.bezig > 0}
							onclick={vraagt('Dit spel sluiten? Spelers kunnen dan niet meer meedoen.')}
							>Sluiten</button
						>
					</form>
					<form method="POST" action="?/startGame" use:enhance={bewaar.stuur()}>
						<button
							class="con-btn"
							disabled={bewaar.bezig > 0 || !binnen}
							title={binnen ? undefined : 'Er is nog niemand binnen'}
						>
							<Icoon naam="play" maat={19} />Start spel
						</button>
					</form>
				{:else if fase === 'playing'}
					<form method="POST" action="?/toggle" use:enhance={bewaar.stuur()}>
						<button
							class="con-btn2"
							disabled={bewaar.bezig > 0}
							onclick={vraagt(
								'Stoppen en de stand bewaren? Teams kunnen dan niets meer inleveren. Je kunt later verder met Hervat; de speeltijd begint dan opnieuw.'
							)}><Icoon naam="stop" maat={18} />Stop en bewaar</button
						>
					</form>
					<form method="POST" action="?/startRecap" use:enhance={bewaar.stuur()}>
						<HoudVast
							vraag="Het spel stoppen en de recap starten? Teams kunnen dan niets meer inleveren."
							uit={bewaar.bezig > 0}
						>
							<Icoon naam="check" maat={18} />Houd vast: start de recap
						</HoudVast>
					</form>
				{:else}
					<form method="POST" action="?/endAndReset" use:enhance={bewaar.stuur()}>
						<button
							class={recapKlaar ? 'con-btn' : 'con-btn2'}
							disabled={bewaar.bezig > 0}
							onclick={(e) => {
								if (!recapKlaar)
									vraagt('Nog niet alles is onthuld. Toch afronden? De eindstand blijft bewaard.')(
										e
									);
							}}><Icoon naam="check" maat={19} />Recap afronden</button
						>
					</form>
				{/if}
			</span>
		</div>
	</Banner>

	{#if fase === 'dicht' && data.ingesteld}
		<h2>Instellen</h2>
		<Instellingen data={data.ingesteld} {bewaar} play bind:paneel {voorbeeld} />
		<h2>Schermen</h2>
		<div class="naast">
			<TvKaart tv={data.tv} {nu} {bewaar} />
			<div class="con-kaart links">
				<div class="con-regel">
					<span class="con-ic"><Icoon naam="live" /></span>
					<div>
						<strong>Tv</strong>
						<span class="con-sub">Open deze link op de tv, dan verschijnt het titelscherm</span>
					</div>
					<span class="knoppen">
						<a class="con-btn2" href="/sets/{gs.id}/tv" target="_blank" onclick={venster}>
							<Icoon naam="open" maat={18} />Open in nieuw venster
						</a>
						<Kopieer tekst="{page.url.origin}/sets/{gs.id}/tv" label="Kopieer" />
					</span>
				</div>
				<div class="con-regel">
					<span class="con-ic"><Icoon naam="users" /></span>
					<div>
						<strong>Telefoons van de spelers</strong>
						<span class="con-sub">Deel de link of zet hem op een NFC-tag</span>
					</div>
					<Kopieer tekst="{page.url.origin}/sets/{gs.id}/join" label="Kopieer" />
				</div>
			</div>
		</div>
		{#if data.vorige.length}<Posters titel="Eerder gespeeld" uitslagen={data.vorige} />{/if}
	{:else if fase === 'joining' && data.kamer && data.ingesteld}
		<div class="naast">
			<TvKaart tv={data.tv} {nu} {bewaar} />
			<Wachtkamer
				naam={gs.name}
				link="{page.url.origin}/sets/{gs.id}/join"
				verwacht={gs.expected_player_count}
				teams={data.kamer.teams.map((t) => ({
					id: t.id,
					naam: t.display_name,
					kleur: teamHex(t.color)
				}))}
				spelers={data.kamer.spelers.map((s) => ({
					id: s.id,
					naam: s.display_name,
					foto: s.photo_url,
					team: s.team_id
				}))}
				acties={{ zet: '?/movePlayer', leeg: '?/leegWachtkamer' }}
				{bewaar}
			/>
		</div>
		<h2>Instellen</h2>
		<Instellingen data={data.ingesteld} {bewaar} play bind:paneel {voorbeeld} />
	{:else if live}
		<div class="naast">
			<TvKaart tv={data.tv} {nu} {bewaar} />
			<div class="zij">
				<section class="con-kaart">
					<h3>{rest === null ? 'Speeltijd' : 'Nog te spelen'}</h3>
					<p class="klok">{rest === null ? 'Geen limiet' : klokTekst(rest)}</p>
					<p class="con-sub">
						{beurten.bezig === 1 ? '1 team is' : `${beurten.bezig} teams zijn`} bezig. {beurten.af}
						van {beurten.totaal} beurten af.
					</p>
					{#if rest !== null}
						<form method="POST" action="?/meerTijd" use:enhance={bewaar.stuur()}>
							<button class="con-btn2" disabled={bewaar.bezig > 0 || tijdOp}>
								<Icoon naam="plus" maat={18} />5 minuten
							</button>
						</form>
					{/if}
				</section>
				<Stand
					teams={live.teams.map((t) => ({ id: t.id, naam: t.display_name, punten: t.score }))}
					kroon={gs.crown_holder_team_id}
					open={(id) => (teamOpen = id)}
				>
					{#snippet knoppen()}
						<button type="button" class="con-btn2" onclick={() => (sturen = live.teams[0].id)}>
							<Icoon naam="set" maat={18} />Bijsturen
						</button>
					{/snippet}
					{#snippet onder()}
						<form
							class="con-regel"
							method="POST"
							action="?/toggleScoresHidden"
							use:enhance={bewaar.stuur()}
						>
							<div>
								<strong>Stand verbergen</strong>
								<span class="con-sub">Op de tv en de telefoons, jij blijft hem zien</span>
							</div>
							<button
								class="con-schuif"
								role="switch"
								aria-label="Stand verbergen"
								aria-checked={gs.scores_hidden ?? false}
							></button>
						</form>
					{/snippet}
				</Stand>
			</div>
		</div>

		<div class="kopregel">
			<h2>Voortgang</h2>
			<a class="con-btn2" href="/admin/review">
				<Icoon naam="check" maat={18} />Nakijken{data.nakijken ? ` (${data.nakijken})` : ''}
			</a>
		</div>
		<Voortgang {live} {nu} open={(id) => (teamOpen = id)} />

		{#if battles.length}
			<h2>Battles</h2>
			<div class="con-kaart">
				{#each battles as { c, b } (c.id)}
					<div class="con-regel">
						<div>
							<strong>{c.title}</strong>
							<span class="con-sub">
								{#if b.resolved}
									Beslecht. {(b.ranking ?? [])
										.map((r) => `${r.rank}. ${teamNamen[r.team_id] ?? ''} (+${r.awarded})`)
										.join(', ')}
								{:else if b.outstandingTeamIds.length}
									Wacht op {b.outstandingTeamIds.map((id) => teamNamen[id]).join(', ')}
								{:else}Alle teams zijn klaar{/if}
							</span>
						</div>
						{#if !b.resolved && b.hasSubmission}
							<form method="POST" action="?/resolveBattleNow" use:enhance={bewaar.stuur()}>
								<input type="hidden" name="challenge_id" value={c.id} />
								<button
									class="con-btn2"
									disabled={bewaar.bezig > 0}
									onclick={(e) => {
										if (b.outstandingTeamIds.length)
											vraagt(
												'Nu beslechten? Teams die nog niet klaar zijn krijgen geen battlepunten.'
											)(e);
									}}>Beslecht nu</button
								>
							</form>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<h2>Activiteit</h2>
		<Activiteit log={data.activiteit} teams={teamNamen} />
	{:else if recap}
		<div class="naast">
			<TvKaart tv={data.tv} {nu} {bewaar} />
			<div class="zij">
				<section class="con-kaart">
					<h3>Nu</h3>
					<p class="nu">{recapKlaar ? 'Alles is onthuld' : 'Recap'}</p>
					<p class="con-sub">
						{recapKlaar
							? 'Het podium staat op de tv. Rond de recap af als jullie klaar zijn.'
							: 'Onthul stap voor stap. De tv en de telefoons gaan meteen mee.'}
					</p>
					{#if volgende}
						<form method="POST" action="?/reveal" use:enhance={bewaar.stuur()}>
							<button class="con-btn onthul" disabled={bewaar.bezig > 0}>{volgende}</button>
						</form>
					{/if}
				</section>
				<Stand
					teams={recap.rankedTeams.map((t) => ({
						id: t.id,
						naam: t.display_name,
						punten: t.setScore,
						onthuld: volgorde.indexOf(t.id) > -1 && volgorde.indexOf(t.id) < onthuld
					}))}
					kroon={gs.crown_holder_team_id}
					open={onthuld ? undefined : (id) => (sturen = id)}
				>
					{#snippet knoppen()}
						{#if !onthuld}
							<button type="button" class="con-btn2" onclick={() => (sturen = stuurTeams[0].id)}>
								<Icoon naam="set" maat={18} />Bijsturen
							</button>
						{/if}
					{/snippet}
				</Stand>
			</div>
		</div>
		{#if recap.battles.length}
			<h2>Battles</h2>
			<div class="con-kaart">
				{#each recap.battles as b, i (b.challenge_id)}
					<div class="con-regel">
						<strong>{b.title}</strong>
						<span class="con-sub">
							{gs.recap_state !== 'battle_reveal' || i < battleNr ? 'Onthuld' : 'Nog niet onthuld'}
						</span>
					</div>
				{/each}
			</div>
		{/if}
		{#if recap.fastestAnswers.length}
			<h2>Snelste goede antwoorden</h2>
			<div class="con-kaart">
				{#each recap.fastestAnswers as f (f.challenge_id)}
					<div class="con-regel">
						<div>
							<strong>{f.challenge_name}</strong>
							<span class="con-sub">{f.team_display_name}</span>
						</div>
						<span class="tijd">{klokTekst(Math.round(f.elapsed_seconds))}</span>
					</div>
				{/each}
			</div>
		{/if}
		<h2>Activiteit</h2>
		<Activiteit log={data.activiteit} teams={teamNamen} />
	{/if}
</div>

{#if oud}
	<Paneel titel="Er staat nog een oude stand" {bewaar} sluit={() => (oud = false)}>
		<p>
			Er staan nog {aantal(data.ingesteld?.oudeAntwoorden ?? 0, 'antwoord', 'antwoorden')} van de vorige
			keer. Wil je een nieuw spel beginnen, of verder met de oude stand?
		</p>
		<form
			class="keus"
			method="POST"
			action="?/toggle"
			use:enhance={bewaar.stuur(undefined, (ok) => ok && (oud = false))}
		>
			<button class="con-btn" disabled={bewaar.bezig > 0} onclick={verdeling}
				>Nieuw spel, oude stand wissen</button
			>
			<button class="con-btn2" name="verder" value="1" disabled={bewaar.bezig > 0}
				>Verder met de oude stand</button
			>
		</form>
	</Paneel>
{/if}

{#if live && teamOpen}
	<TeamPaneel
		{live}
		teamId={teamOpen}
		{nu}
		sluit={() => (teamOpen = null)}
		bijsturen={() => {
			sturen = teamOpen;
			teamOpen = null;
		}}
	/>
{/if}
{#if sturen && stuurTeams.length}
	<Bijsturen
		teams={stuurTeams}
		{live}
		ingrepen={data.ingrepen}
		start={sturen}
		sluit={() => (sturen = null)}
		{klaar}
	/>
{/if}
{#if gelukt}<p class="gelukt" role="status"><Icoon naam="check" maat={19} />{gelukt}</p>{/if}

<style>
	/* ook het menu en de gloed krijgen de kleur van het spel */
	:global(.con:has(.play)) {
		--acc: #ff5bbd;
	}
	/* de banner van een spel is lager dan elders: naam bovenin, stappen en knoppen onderin */
	.play :global(.banner.laag) {
		--hoog: 176px;
		--pad: 24px;
	}
	.play :global(.banner .vlak) {
		align-items: stretch;
		justify-content: space-between;
		gap: 22px;
	}
	.play .titel {
		display: block;
		font-size: 42px;
	}
	.onder {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.onder .knoppen {
		margin: 0 0 0 auto;
	}
	.tel {
		align-self: center;
		padding-right: 6px;
	}
	.naast {
		display: grid;
		grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
		align-items: start;
		gap: 18px;
	}
	.zij {
		display: grid;
		gap: 18px;
		min-width: 0;
	}
	.links {
		padding-block: 8px;
	}
	.links .con-regel {
		flex-wrap: wrap;
	}
	.links .con-regel > div {
		flex: 1 1 180px;
	}
	.links .knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.klok {
		margin: 6px 0 4px;
		font: 800 72px/1 var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	.nu {
		margin: 8px 0 4px;
		font: 800 32px/1.05 var(--font-display);
	}
	.con-kaart form:not(.con-regel) {
		margin-top: 16px;
	}
	.onthul {
		width: 100%;
		min-width: 0;
		white-space: normal;
	}
	.kopregel {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 26px 0 13px;
	}
	.kopregel h2 {
		margin: 0;
	}
	.tijd {
		font: 800 22px/1 var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	.con-fout a {
		margin-left: 8px;
		text-decoration: underline;
	}
	.keus {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 18px;
	}
	.gelukt {
		position: fixed;
		z-index: 60;
		bottom: calc(24px + env(safe-area-inset-bottom, 0px));
		left: 50%;
		display: flex;
		align-items: center;
		gap: 10px;
		width: max-content;
		max-width: calc(100vw - 32px);
		padding: 14px 20px;
		border-radius: 16px;
		background: #184a3e;
		color: #fff;
		box-shadow: var(--shadow-con-2);
		transform: translateX(-50%);
	}
	@media (max-width: 1000px) {
		.naast {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 640px) {
		/* het logo staat hier boven de naam in plaats van ernaast */
		.play :global(.banner .vlak) {
			padding-top: 118px;
		}
		.play .titel {
			font-size: 34px;
		}
		.onder .knoppen {
			margin-left: 0;
		}
		.klok {
			font-size: 58px;
		}
	}
</style>
