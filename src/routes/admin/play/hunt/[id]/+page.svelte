<script lang="ts">
	// Een Winterberg-spel spelen: klaarzetten, de iPad koppelen, meekijken en afronden.
	import { onMount } from 'svelte';
	import { renderSVG } from 'uqr';
	import { invalidate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { HUNT_PIL, huntLoopt } from '$lib/console/hunt';
	import { SPELLEN } from '$lib/console/spellen';
	import { miniLink, minigame, TEAMS, teamBeeld } from '$lib/winterberg/gegevens';
	import Banner from '$lib/components/console/Banner.svelte';
	import HuntBijsturen from '$lib/components/console/hunt/HuntBijsturen.svelte';
	import HuntInstellingen from '$lib/components/console/hunt/HuntInstellingen.svelte';
	import HuntTvKaart from '$lib/components/console/hunt/HuntTvKaart.svelte';
	import Puzzel from '$lib/components/console/hunt/Puzzel.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Kopieer from '$lib/components/console/play/Kopieer.svelte';
	import Stand from '$lib/components/console/play/Stand.svelte';
	import Stappen from '$lib/components/console/play/Stappen.svelte';
	import Wachtkamer from '$lib/components/console/play/Wachtkamer.svelte';
	import { huntScherm } from '$lib/winterberg/tv';

	let { data }: { data: PageData } = $props();
	const spel = $derived(data.spel);
	const stand = $derived(spel.stand);
	const loopt = $derived(huntLoopt(spel.fase));
	const klaar = $derived(spel.fase === 'afgelopen');
	const bewaar = new Bewaar();
	let wie = $state(false);
	let qr = $state(false);
	let puzzel = $state(false);
	/** Het team waarvoor Bijsturen openstaat. */
	let sturen = $state<string | null>(null);
	/** De plek waarvan de minigame openstaat. */
	let mini = $state<string | null>(null);

	const tvLink = $derived(`${page.url.origin}/spel/${spel.id}/tv`);
	const meeLink = $derived(`${page.url.origin}/spel/${spel.id}/mee`);
	const opTv = $derived(huntScherm(spel.tv));
	const binnen = $derived(spel.kamer.length);
	const vanAf = $derived(
		spel.tv.verwacht ? `${binnen} van ${Math.max(binnen, spel.tv.verwacht)}` : `${binnen}`
	);
	const volgorde = $derived(spel.regie.volg ? spel.regie.volgorde : []);
	/** Hangt er nog een stap tussen de wachtkamer en de start? */
	const moetPuzzelen = $derived(spel.regie.volg && !volgorde.length && !stand);
	const vraagt = (tekst: string) => (e: Event) => {
		if (!confirm(tekst)) e.preventDefault();
	};

	const uitleg = $derived(
		stand?.klaar
			? `${stand.winnaar ?? 'Een team'} heeft de schat gevonden`
			: loopt && stand
				? `${stand.beurt} is aan de beurt`
				: spel.fase === 'open'
					? `${vanAf} spelers in de wachtkamer`
					: 'Winterberg, 4 teams'
	);
	const spelletjes = $derived(
		spel.locaties.flatMap((l) => {
			const m = minigame(l.spel);
			return m ? [{ l, m }] : [];
		})
	);
	const klaarstaand = $derived(
		spel.ingrepen.filter((i) => i.status === 'wacht' || i.status === 'draai')
	);
	const miniKeuze = $derived(spelletjes.find(({ l }) => l.id === mini));
	const miniOpTv = $derived(miniKeuze ? opTv === `mini-${miniKeuze.m.id}` : false);
	const nodig = $derived([
		...new Set(spelletjes.filter(({ m }) => m.beeld).map(({ m }) => m.nodig))
	]);

	// ── Bijblijven ───────────────────────────────────────────────────────────
	let wacht: ReturnType<typeof setTimeout> | undefined;
	function straks() {
		wacht ??= setTimeout(() => {
			wacht = undefined;
			if (!navigating.to && !bewaar.bezig) invalidate('live:hunt');
		}, 400);
	}
	$effect(() => {
		const id = spel.id;
		const kanaal = supabaseBrowser
			.channel(`hunt-${id}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'builder_tv_signal', filter: `game_id=eq.${id}` },
				straks
			)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(kanaal);
		};
	});
	onMount(() => {
		// een gemist bericht komt nooit alsnog, dus tijdens het spelen ook zelf blijven kijken
		const kijk = setInterval(() => loopt && straks(), 15_000);
		const wakker = () => document.visibilityState === 'visible' && straks();
		document.addEventListener('visibilitychange', wakker);
		window.addEventListener('online', wakker);
		return () => {
			clearInterval(kijk);
			clearTimeout(wacht);
			document.removeEventListener('visibilitychange', wakker);
			window.removeEventListener('online', wakker);
		};
	});
</script>

<svelte:head><title>{spel.naam} | M!XUP</title></svelte:head>

{#snippet koppel()}
	<div class="con-kaart links">
		<div class="con-regel">
			<span class="con-ic"><Icoon naam="tablet" /></span>
			<div>
				<strong>iPad van de teams</strong>
				<span class="con-sub">Hierop spelen de teams hun beurt. Inloggen hoeft niet.</span>
			</div>
			<span class="knoppenrij">
				<button type="button" class="con-btn2" onclick={() => (qr = true)}>QR-code</button>
				<Kopieer tekst={data.bordLink} label="Kopieer de link" />
			</span>
		</div>
		<div class="con-regel">
			<span class="con-ic"><Icoon naam="tv" /></span>
			<div>
				<strong>Tv</strong>
				<span class="con-sub">Open deze link op de tv, dan verschijnt het titelscherm</span>
			</div>
			<Kopieer tekst={tvLink} />
		</div>
		<div class="con-regel">
			<span class="con-ic"><Icoon naam="games" /></span>
			<div>
				<strong>Klaarleggen voor de minigames</strong>
				<span class="con-sub">{nodig.join(', ') || 'Nog geen minigames gekozen'}</span>
			</div>
		</div>
	</div>
{/snippet}

<div class="con-pg hunt" style:--acc={SPELLEN.hunt.kleur}>
	<h1 class="sr-only">{spel.naam}</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<Banner label="Dit spel" spel="hunt" laag>
		{#if spel.fase !== 'klaar'}
			<span class="con-pil {HUNT_PIL[spel.fase][1]}">{HUNT_PIL[spel.fase][0]}</span>
		{/if}
		<span class="titel">{spel.naam}</span>
		<span class="uitleg">{uitleg}</span>
		<div class="onder">
			{#if !loopt && !klaar}
				<Stappen
					stappen={spel.regie.volg
						? ['Instellen', 'Wachtkamer', 'Startvolgorde', 'Spel']
						: ['Instellen', 'Wachtkamer', 'Spel']}
					nu={spel.fase === 'klaar' ? 0 : moetPuzzelen || !spel.regie.volg ? 1 : 2}
				/>
			{/if}
			<span class="knoppen">
				{#if klaar}
					<form method="POST" action="?/kopieer" use:enhance={bewaar.stuur()}>
						<button class="con-btn" disabled={bewaar.bezig > 0}>
							<Icoon naam="copy" maat={19} />Kopieer en speel opnieuw
						</button>
					</form>
				{:else if spel.fase === 'bezig'}
					<a
						class={stand?.klaar ? 'con-btn2' : 'con-btn'}
						href="/spel/{spel.id}/bord"
						target="_blank"
					>
						<Icoon naam="map" maat={19} />Open het bord
					</a>
					<button
						type="button"
						class={stand?.klaar ? 'con-btn' : 'con-btn2'}
						onclick={() => (wie = true)}
					>
						<Icoon naam="kroon" maat={19} />{stand?.klaar ? 'Rond het spel af' : 'Schat gevonden'}
					</button>
					<form method="POST" action="?/stop" use:enhance={bewaar.stuur()}>
						<button class="con-btn2" disabled={bewaar.bezig > 0}>
							<Icoon naam="stop" maat={18} />Stop en bewaar
						</button>
					</form>
				{:else if spel.fase === 'gepauzeerd'}
					<form method="POST" action="?/start" use:enhance={bewaar.stuur()}>
						<button class="con-btn" disabled={bewaar.bezig > 0}>
							<Icoon naam="play" maat={19} />Hervat
						</button>
					</form>
				{:else if spel.fase === 'klaar'}
					<form method="POST" action="?/open" use:enhance={bewaar.stuur()}>
						<button class="con-btn" disabled={bewaar.bezig > 0}>
							<Icoon naam="users" maat={19} />Open het spel
						</button>
					</form>
				{:else}
					<span class="tel">
						{#if volgorde.length}<strong>{volgorde[0]}</strong> begint{:else}<strong>{vanAf}</strong
							> binnen{/if}
					</span>
					<form method="POST" action="?/sluit" use:enhance={bewaar.stuur()}>
						<button
							class="con-btn2"
							disabled={bewaar.bezig > 0}
							onclick={vraagt('Dit spel sluiten? De wachtkamer loopt dan leeg.')}>Sluiten</button
						>
					</form>
					{#if moetPuzzelen}
						<button type="button" class="con-btn" onclick={() => (puzzel = true)}>
							<Icoon naam="order" maat={19} />Bepaal de startvolgorde
						</button>
					{:else}
						<form method="POST" action="?/start" use:enhance={bewaar.stuur()}>
							<button class="con-btn" disabled={bewaar.bezig > 0}>
								<Icoon naam="play" maat={19} />Start spel
							</button>
						</form>
					{/if}
				{/if}
			</span>
		</div>
	</Banner>

	{#if loopt}
		<div class="naast">
			<HuntTvKaart tv={spel.tv} {bewaar} />
			<div class="zij">
				<section class="con-kaart" aria-live="polite">
					{#if stand}
						<h3>Ronde {stand.ronde}</h3>
						<p class="nu">
							{stand.klaar
								? `${stand.winnaar ?? 'Een team'} heeft gewonnen`
								: `${stand.beurt} is aan de beurt`}
						</p>
						<ol class="volg">
							{#each stand.teams as t (t.naam)}
								{@const nu = t.naam === (stand.klaar ? stand.winnaar : stand.beurt)}
								<li class:nu aria-current={nu || undefined}>
									<img src={teamBeeld(t.naam)} alt="" /><small>{t.naam}</small>
								</li>
							{/each}
						</ol>
					{:else}
						<h3>Nu</h3>
						<p class="nu">Wacht op de iPad</p>
						<p class="con-sub">
							Open de link op de iPad, tik op Speel het spel en daarna op Nieuw spel. De stand komt
							hier vanzelf.
						</p>
					{/if}
				</section>
				{#if stand}
					<Stand
						teams={stand.teams.map((t) => ({
							id: t.naam,
							naam: `${t.naam}, ${t.stukken.length} van 6 schatstukken`,
							punten: t.munten
						}))}
						kroon={stand.winnaar}
						open={stand.klaar ? undefined : (t) => (sturen = t)}
					>
						{#snippet knoppen()}
							{#if !stand.klaar}
								<button
									type="button"
									class="con-btn2"
									onclick={() => (sturen = stand.teams[0].naam)}
								>
									<Icoon naam="set" maat={18} />Bijsturen
								</button>
							{/if}
						{/snippet}
						{#snippet onder()}
							{#if klaarstaand.length}
								<p class="con-sub klaarstaand" role="status">
									Gaat in bij de volgende beurt: {klaarstaand.map((i) => i.tekst).join('. ')}
								</p>
							{/if}
						{/snippet}
					</Stand>
				{/if}
			</div>
		</div>

		<h2>Minigames</h2>
		<div class="minis">
			{#each spelletjes as { l, m } (l.id)}
				<button
					type="button"
					class="mini"
					aria-pressed={opTv === `mini-${m.id}`}
					onclick={() => (mini = l.id)}
				>
					{#if m.beeld}<img src="/console/winterberg/mg-{m.beeld}.jpg" alt="" />{:else}
						<span class="leeg"><Icoon naam="map" maat={34} /></span>
					{/if}
					<span><strong>{l.naam}</strong><small>{m.nodig}</small></span>
				</button>
			{/each}
		</div>

		{#if stand?.nieuws.length}
			<h2>Activiteit</h2>
			<ul class="con-kaart feed">
				{#each stand.nieuws as n, i (i)}<li>{n}</li>{/each}
			</ul>
		{/if}
		<h2>Schermen</h2>
		{@render koppel()}
	{:else if klaar}
		<div class="naast">
			<HuntTvKaart tv={spel.tv} {bewaar} />
			<div class="con-kaart zij">
				<div>
					<h3>Afgelopen</h3>
					<p class="nu">{uitleg}</p>
					{#if stand}
						<ol class="volg eind">
							{#each stand.teams as t (t.naam)}
								<li class:nu={t.naam === stand.winnaar}>
									<img src={teamBeeld(t.naam)} alt="" /><small>{t.naam}, {t.munten} munten</small>
								</li>
							{/each}
						</ol>
					{/if}
				</div>
			</div>
		</div>
	{:else if spel.fase === 'open'}
		<div class="naast">
			<HuntTvKaart tv={spel.tv} {bewaar} />
			<Wachtkamer
				naam={spel.naam}
				link={meeLink}
				verwacht={spel.tv.verwacht || null}
				teams={TEAMS.map((t) => ({ id: t.naam, naam: t.naam, kleur: t.kleur }))}
				spelers={spel.kamer}
				acties={{ zet: '?/zetInTeam', leeg: '?/leegKamer', weg: '?/uitKamer' }}
				{bewaar}
			/>
		</div>
		<h2>Schermen</h2>
		{@render koppel()}
		<h2>Instellen</h2>
		{#key spel.id}<HuntInstellingen {spel} {bewaar} play />{/key}
	{:else}
		<h2>Instellen</h2>
		{#key spel.id}<HuntInstellingen {spel} {bewaar} play />{/key}
		<h2>Op de tv</h2>
		<div class="naast">
			<HuntTvKaart tv={spel.tv} {bewaar} />
			{@render koppel()}
		</div>
	{/if}
</div>

{#if puzzel}<Puzzel {bewaar} sluit={() => (puzzel = false)} />{/if}
{#if sturen && stand}
	<HuntBijsturen {spel} start={sturen} sluit={() => (sturen = null)} />
{/if}
{#if miniKeuze}
	{@const { l, m } = miniKeuze}
	<Paneel titel={l.naam} {bewaar} sluit={() => (mini = null)}>
		{#if m.beeld}<img class="groot" src="/console/winterberg/mg-{m.beeld}.jpg" alt="" />{/if}
		<div class="con-regel">
			<div>
				<strong>{m.naam}</strong>
				<span class="con-sub">
					{l.wijze === 'duel' ? 'Duel' : 'Ranglijst'}. {m.beeld ? `Nodig: ${m.nodig}` : m.nodig}
				</span>
			</div>
		</div>
		{#if m.beeld}
			<div class="knoppenrij">
				<form method="POST" action="?/tv" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="scherm" value={miniOpTv ? '' : `mini-${m.id}`} />
					<button class={miniOpTv ? 'con-btn2' : 'con-btn'} disabled={bewaar.bezig > 0}>
						<Icoon naam="tv" maat={19} />{miniOpTv ? 'Terug naar het bord' : 'Zet op de tv'}
					</button>
				</form>
				<a class="con-btn2" href={miniLink(spel.id, m.id)} target="_blank" rel="noopener">
					<Icoon naam="open" maat={18} />Open de minigame
				</a>
			</div>
			<p class="con-sub tekst uitleg">
				Op de tv komt het titelbeeld met de knop Speel. Je kunt de minigame ook hier openen. Wie
				wint, tik je aan op de iPad.
			</p>
		{/if}
	</Paneel>
{/if}
{#if qr}
	<Paneel titel="Scan met de iPad" sluit={() => (qr = false)}>
		<p class="con-sub tekst">
			Richt de camera van de iPad op de code en tik op de link. Wie deze link heeft, kan het spel
			spelen en het bord aanpassen, dus deel hem alleen met wie de iPad beheert.
		</p>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- eigen svg van de link hierboven -->
		<div class="qr">{@html renderSVG(data.bordLink)}</div>
	</Paneel>
{/if}
{#if wie}
	<Paneel titel="Welk team vond de schat?" {bewaar} sluit={() => (wie = false)}>
		<p class="con-sub tekst">
			Hiermee rond je het spel af. Daarna wordt er niets meer bewaard, en kun je het spel alleen nog
			kopiëren.
		</p>
		<form
			class="kies"
			method="POST"
			action="?/gevonden"
			use:enhance={bewaar.stuur(undefined, (ok) => ok && (wie = false))}
		>
			{#each TEAMS as t (t.slug)}
				<button
					name="team"
					value={t.naam}
					class:nu={t.naam === stand?.winnaar}
					disabled={bewaar.bezig > 0}
					onclick={(e) => {
						if (!confirm(`${t.naam} heeft gewonnen en het spel is klaar?`)) e.preventDefault();
					}}
				>
					<img src={teamBeeld(t.naam)} alt="" /><strong>{t.naam}</strong>
				</button>
			{/each}
		</form>
	</Paneel>
{/if}

<style>
	:global(.con:has(.hunt)) {
		--acc: #ffb865;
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
	.nu {
		margin: 8px 0 4px;
		font: 800 32px/1.05 var(--font-display);
		text-wrap: balance;
	}
	.volg {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10px;
		margin-top: 14px;
	}
	.volg li {
		margin: 0;
		font: inherit;
	}
	.volg img {
		width: 100%;
		border-radius: 9px;
		opacity: 0.42;
		transition: opacity 0.3s;
	}
	.volg small {
		display: block;
		margin-top: 7px;
		color: var(--color-con-muted);
		font-size: 14px;
		line-height: 1.2;
	}
	.volg .nu img {
		opacity: 1;
		box-shadow: 0 0 0 3px var(--acc);
	}
	.volg .nu small {
		color: #fff;
		font-weight: 600;
	}
	.eind {
		max-width: 640px;
	}
	.zij > :global(*) {
		min-width: 0;
	}
	.onder {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px 22px;
		width: 100%;
		margin-top: 18px;
	}
	.onder .knoppen {
		align-items: center;
		margin: 0 0 0 auto;
	}
	.tel {
		margin-right: 6px;
		color: #d9e1f7;
		font-size: 14.5px;
	}
	.tel strong {
		color: #fff;
		font-weight: 600;
	}
	.klaarstaand {
		padding-top: 12px;
		border-top: 1px solid var(--color-con-line);
		color: var(--color-con-warn);
	}
	.feed li {
		padding: 12px 0;
	}
	.feed li + li {
		border-top: 1px solid var(--color-con-line);
	}
	.groot {
		width: 100%;
		aspect-ratio: 21 / 9;
		border-radius: 16px;
		object-fit: cover;
	}
	.knoppenrij + .uitleg {
		margin-top: 14px;
	}
	.minis {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(164px, 1fr));
		gap: 14px;
		margin-bottom: 14px;
	}
	.mini {
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border-radius: 16px;
		background: var(--color-con-card);
		box-shadow: var(--shadow-con-1);
		text-align: left;
		cursor: pointer;
		transition: transform 0.26s var(--ease-con);
	}
	.mini[aria-pressed='true'] {
		box-shadow: 0 0 0 2.5px var(--acc);
	}
	.mini:active {
		transform: scale(0.97);
	}
	.mini img,
	.leeg {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		color: var(--acc);
	}
	.mini > span:last-child {
		display: block;
		padding: 10px 13px 13px;
	}
	.mini strong,
	.mini small {
		display: block;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	.mini small {
		margin-top: 3px;
		color: var(--color-con-muted);
		font-size: 14px;
	}
	.tekst {
		margin-bottom: 14px;
	}
	.knoppenrij {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.qr {
		width: min(320px, 100%);
		margin: 0 auto;
		padding: 14px;
		border-radius: 18px;
		background: #fff;
	}
	.kies {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.kies button {
		padding: 10px;
		border-radius: 16px;
		background: var(--color-con-raised);
		cursor: pointer;
	}
	.kies .nu {
		margin: 0;
		font: inherit;
		box-shadow: 0 0 0 3px var(--acc);
	}
	.kies img {
		width: 100%;
		border-radius: 10px;
	}
	.kies strong {
		display: block;
		margin-top: 9px;
	}
	@media (hover: hover) and (pointer: fine) {
		.mini:hover {
			transform: translateY(-5px);
		}
	}
	@media (max-width: 640px) {
		.onder .knoppen {
			width: 100%;
			margin: 0;
		}
	}
	@media (max-width: 1000px) {
		.naast {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
