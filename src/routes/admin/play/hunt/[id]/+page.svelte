<script lang="ts">
	// Een Winterberg-spel spelen: klaarzetten, de iPad koppelen, meekijken en afronden.
	import { onMount } from 'svelte';
	import { renderSVG } from 'uqr';
	import { invalidate } from '$app/navigation';
	import { navigating } from '$app/state';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { HUNT_PIL, huntLoopt } from '$lib/console/hunt';
	import { SPELLEN } from '$lib/console/spellen';
	import { minigame, TEAMS, teamBeeld } from '$lib/winterberg/gegevens';
	import Banner from '$lib/components/console/Banner.svelte';
	import HuntInstellingen from '$lib/components/console/hunt/HuntInstellingen.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Kopieer from '$lib/components/console/play/Kopieer.svelte';
	import Stand from '$lib/components/console/play/Stand.svelte';

	let { data }: { data: PageData } = $props();
	const spel = $derived(data.spel);
	const stand = $derived(spel.stand);
	const loopt = $derived(huntLoopt(spel.fase));
	const klaar = $derived(spel.fase === 'afgelopen');
	const bewaar = new Bewaar();
	let wie = $state(false);
	let qr = $state(false);

	const uitleg = $derived(
		stand?.klaar
			? `${stand.winnaar ?? 'Een team'} heeft de schat gevonden`
			: loopt && stand
				? `${stand.beurt} is aan de beurt`
				: 'Winterberg, 4 teams'
	);
	const spelletjes = $derived(
		spel.locaties.flatMap((l) => {
			const m = minigame(l.spel);
			return m ? [{ l, m }] : [];
		})
	);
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
				<span class="con-sub">Titelscherm, wachtkamer, invlucht en het bord</span>
			</div>
			<span class="con-pil">Nog niet in de app</span>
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
		<div class="knoppen">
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
			{:else}
				<form method="POST" action="?/start" use:enhance={bewaar.stuur()}>
					<button class="con-btn" disabled={bewaar.bezig > 0}>
						<Icoon naam="play" maat={19} />{loopt ? 'Hervat' : 'Start het spel'}
					</button>
				</form>
				{#if spel.fase === 'open'}
					<form method="POST" action="?/sluit" use:enhance={bewaar.stuur()}>
						<button class="con-btn2" disabled={bewaar.bezig > 0}>Sluiten</button>
					</form>
				{/if}
			{/if}
		</div>
	</Banner>

	{#if loopt}
		<div class="naast">
			{@render koppel()}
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
							naam: `${t.naam}, ${t.stukken} van 6 schatstukken`,
							punten: t.munten
						}))}
						kroon={null}
					>
						{#snippet onder()}
							<div class="con-regel">
								<div>
									<strong>Bijsturen</strong>
									<span class="con-sub">Munten, kaarten en beurten aanpassen vanaf hier</span>
								</div>
								<span class="con-pil">Nog niet in de app</span>
							</div>
						{/snippet}
					</Stand>
				{/if}
			</div>
		</div>

		<h2>Minigames</h2>
		<div class="minis">
			{#each spelletjes as { l, m } (l.id)}
				<div class="mini">
					{#if m.beeld}<img src="/console/winterberg/mg-{m.beeld}.jpg" alt="" />{:else}
						<span class="leeg"><Icoon naam="map" maat={34} /></span>
					{/if}
					<span><strong>{l.naam}</strong><small>{m.nodig}</small></span>
				</div>
			{/each}
		</div>
		<p class="con-sub">
			Je opent een minigame op de iPad, op het moment dat een team op die plek staat.
		</p>
	{:else if klaar}
		<div class="con-kaart">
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
	{:else}
		<h2>Instellen</h2>
		{#key spel.id}<HuntInstellingen {spel} {bewaar} play />{/key}
		<h2>Schermen</h2>
		{@render koppel()}
	{/if}
</div>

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
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		align-items: start;
		gap: 18px;
	}
	.zij {
		display: grid;
		gap: 18px;
		min-width: 0;
		order: -1;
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
	.minis {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(164px, 1fr));
		gap: 14px;
		margin-bottom: 14px;
	}
	.mini {
		overflow: hidden;
		border-radius: 16px;
		background: var(--color-con-card);
		box-shadow: var(--shadow-con-1);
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
	@media (max-width: 1000px) {
		.naast {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
