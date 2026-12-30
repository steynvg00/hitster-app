<script lang="ts">
	// De instellingen van een Winterberg-spel: per onderwerp een tegel met een venster.
	import { venster } from '$lib/console/venster';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import type { IcoonNaam } from '$lib/console/iconen';
	import type { HuntData } from '$lib/server/winterberg/opslag';
	import {
		AVONTUUR,
		BEELD,
		BORDEN,
		GEHEIM,
		GEHEIM_PER_TEAM,
		KARAKTERS,
		minigame,
		MINIGAMES,
		PLEKKEN,
		REGELS,
		SABOTAGE,
		STANDAARD,
		TEAMS,
		teamBeeld
	} from '$lib/winterberg/gegevens';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import Tegel from '../Tegel.svelte';
	import Kopieer from '../play/Kopieer.svelte';
	import HuntBeeld from '../tv/HuntBeeld.svelte';
	import Puzzel from './Puzzel.svelte';

	let { spel, bewaar, play = false }: { spel: HuntData; bewaar: Bewaar; play?: boolean } = $props();

	type Naam =
		| 'teams'
		| 'locaties'
		| 'volgorde'
		| 'meedoen'
		| 'karakters'
		| 'geheim'
		| 'regels'
		| 'scores'
		| 'beheer';
	let paneel = $state<Naam | null>(null);
	let puzzel = $state(false);
	const voor = $derived(spel.fase === 'klaar' || spel.fase === 'open');
	const volgorde = $derived(spel.regie.volg ? spel.regie.volgorde : []);

	const afgerond = $derived(spel.fase === 'afgelopen');
	const regels = $derived({ ...STANDAARD, ...spel.regels });
	const uit = $derived(new Set(spel.uit));
	const aan = (l: { id: string }[]) => l.filter((k) => !uit.has(k.id)).length;
	const ingevuld = $derived(Object.values(spel.namen).flat().filter(Boolean).length);
	const metSpel = $derived(spel.locaties.filter((l) => minigame(l.spel)));
	const nodig = TEAMS.length * GEHEIM_PER_TEAM;

	type Vak = { p: Naam; icoon: IcoonNaam; t: string; u: string; beeld?: string[]; kaart?: string };
	const vakken = $derived<Vak[]>([
		{
			p: 'teams',
			icoon: 'users',
			t: 'Teams',
			u: `${ingevuld} van ${Math.max(ingevuld, 14)} namen ingevuld`
		},
		{
			p: 'locaties',
			icoon: 'map',
			t: 'Speciale locaties',
			u: `${metSpel.length} van ${spel.locaties.length} hebben een minigame`,
			beeld: metSpel
				.flatMap((l) => minigame(l.spel)?.beeld ?? [])
				.slice(0, 3)
				.map((b) => `/console/winterberg/mi-${b}.webp`)
		},
		{
			p: 'volgorde',
			icoon: 'order',
			t: 'Startvolgorde',
			u: !spel.regie.volg
				? 'De iPad onthult wie begint'
				: volgorde.length
					? `${volgorde[0]} begint`
					: 'Met de puzzel, vlak voor de start'
		},
		{
			p: 'meedoen',
			icoon: 'schakel',
			t: 'Meedoen',
			u: spel.regie.join === 'nfc' ? 'NFC-pasje in de wachtkamer' : 'QR-code in de wachtkamer'
		},
		{
			p: 'karakters',
			icoon: 'card',
			t: 'Karakterkaarten',
			u: `${aan(KARAKTERS)} van ${KARAKTERS.length} in het spel`,
			kaart: `${BEELD}/kaarten/skill-helikopter.jpg`
		},
		{
			p: 'geheim',
			icoon: 'lock',
			t: 'Geheime opdrachten',
			u: `${aan(GEHEIM)} van ${GEHEIM.length} in het spel, ${GEHEIM_PER_TEAM} per team`,
			kaart: `${BEELD}/kaarten/secret-schatjager.jpg`
		},
		{
			p: 'regels',
			icoon: 'set',
			t: 'Spelregels',
			u: `${regels.stappen} stappen per beurt, schat op ${regels.schat === '?' ? 'een verrassing' : `plek ${regels.schat}`}`
		},
		{ p: 'scores', icoon: 'star', t: 'Scores', u: 'Munten en schatstukken per team' },
		...(play
			? []
			: [
					{
						p: 'beheer' as const,
						icoon: 'copy' as const,
						t: 'Spelbord en beheer',
						u: 'Bord bekijken en kopiëren'
					}
				])
	]);
	const titel = $derived(vakken.find((v) => v.p === paneel)?.t ?? '');

	let namenForm = $state<HTMLFormElement>();
	const velden = (naam: string, i: number) =>
		Math.max(
			PLEKKEN[i],
			(spel.namen[naam]?.length ?? 0) + (spel.namen[naam]?.[PLEKKEN[i] - 1] ? 1 : 0)
		);
</script>

{#snippet kaarten(l: { id: string; naam: string }[])}
	<div class="kaarten">
		{#each l as k (k.id)}
			<form method="POST" action="?/kaart" use:enhance={bewaar.stuur()}>
				<input type="hidden" name="kaart" value={k.id} />
				<button
					class="kaart"
					role="switch"
					aria-checked={!uit.has(k.id)}
					aria-label="{k.naam} in het spel"
					disabled={afgerond}
				>
					<img src="{BEELD}/kaarten/{k.id}.jpg" alt="" loading="lazy" />
					<span
						>{#if !uit.has(k.id)}<Icoon naam="check" maat={17} />{/if}{uit.has(k.id)
							? `${k.naam}, uit het spel`
							: k.naam}</span
					>
				</button>
			</form>
		{/each}
	</div>
{/snippet}

<div class="vakken">
	{#each vakken as k, i (k.p)}
		<Tegel {i} knop kantel>
			<button type="button" onclick={() => (paneel = k.p)}>
				<span class="boven">
					<span class="ic"><Icoon naam={k.icoon} /></span>
					{#each k.beeld ?? [] as src (src)}<img {src} alt="" class="rond" />{/each}
					{#if k.kaart}<img src={k.kaart} alt="" class="plaat" />{/if}
				</span>
				<strong>{k.t}</strong>
				<span class="con-sub">{k.u}</span>
			</button>
		</Tegel>
	{/each}
</div>

{#if puzzel}<Puzzel {bewaar} sluit={() => (puzzel = false)} />{/if}
{#if paneel}
	<Paneel
		{titel}
		breed={['teams', 'locaties', 'karakters', 'geheim'].includes(paneel)}
		{bewaar}
		sluit={() => {
			paneel = null;
			bewaar.fout = '';
		}}
	>
		{#if afgerond && !['beheer', 'scores', 'volgorde', 'meedoen'].includes(paneel)}
			<p class="let-op">Dit spel is afgerond. Maak een kopie om iets te veranderen.</p>
		{:else if spel.stand && !spel.stand.klaar && ['teams', 'locaties', 'karakters', 'geheim', 'regels'].includes(paneel)}
			<p class="let-op">
				Er is al een spel begonnen. Wat je hier verandert geldt pas voor een nieuw spel.
			</p>
		{/if}

		{#if paneel === 'teams'}
			<p class="con-sub tekst">
				Je puzzelstuk bepaalt je team. Vul daarna de namen in, dan vragen de skihutten iets over
				iemand uit het team dat er staat. Zonder namen komen er algemene vragen.
			</p>
			<form bind:this={namenForm} method="POST" action="?/namen" use:enhance={bewaar.stuur()}>
				{#each TEAMS as t, ti (t.slug)}
					<div class="team">
						<img src={teamBeeld(t.naam)} alt={t.naam} />
						<div class="namen">
							{#each { length: velden(t.naam, ti) }, n}
								<input
									class="con-in"
									name={t.slug}
									maxlength="24"
									autocomplete="off"
									autocapitalize="words"
									placeholder="Speler {n + 1}"
									aria-label="{t.naam}, speler {n + 1}"
									value={spel.namen[t.naam]?.[n] ?? ''}
									disabled={afgerond}
									onchange={() => namenForm?.requestSubmit()}
								/>
							{/each}
						</div>
					</div>
				{/each}
			</form>
		{:else if paneel === 'locaties'}
			<p class="con-sub tekst">
				Kies per plek welke minigame er hoort. Bij een duel daagt een team een ander team uit. Bij
				een ranglijst speelt elk team één keer. Dit zijn de plekken op het bord {BORDEN[spel.bord]}.
			</p>
			<div class="testen">
				<a class="con-btn" href="/spel/{spel.id}/test" target="_blank" onclick={venster}>
					<Icoon naam="play" maat={19} />Alles testen
				</a>
				<span class="con-sub">
					Elke minigame, plek, kaart en elk moment los proberen. Er wordt niets bewaard.
				</span>
			</div>
			{#each spel.locaties as l (l.id)}
				{@const m = minigame(l.spel)}
				<form class="con-regel plek" method="POST" action="?/locatie" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="locatie" value={l.id} />
					{#if m?.beeld}<img src="/console/winterberg/mi-{m.beeld}.webp" alt="" />{:else}
						<span class="con-ic"><Icoon naam="map" /></span>
					{/if}
					<div>
						<strong>{l.naam}</strong>
						<span class="con-sub">{m?.nodig ?? 'Nog geen minigame gekozen'}</span>
					</div>
					<select
						class="con-in"
						name="spel"
						aria-label="Minigame op {l.naam}"
						disabled={afgerond}
						onchange={(e) =>
							e.currentTarget.form?.requestSubmit(
								e.currentTarget.form.querySelector<HTMLButtonElement>('[aria-pressed=true]')
							)}
					>
						<option value="open" selected={!m}>Nog open</option>
						{#each MINIGAMES as g (g.id)}
							<option value={g.id} selected={g.id === l.spel}>{g.naam}</option>
						{/each}
					</select>
					<span class="con-keuze">
						{#each [['duel', 'Duel'], ['lijst', 'Ranglijst']] as [w, t] (w)}
							<button name="wijze" value={w} aria-pressed={l.wijze === w} disabled={afgerond}
								>{t}</button
							>
						{/each}
					</span>
					<a
						class="con-btn2"
						href="/spel/{spel.id}/test?deel={m?.beeld ? `mini-${m.id}` : `plek-${l.id}`}"
						target="_blank"
						aria-label="Test {l.naam}"
						onclick={venster}
					>
						<Icoon naam="play" maat={17} />Test
					</a>
				</form>
			{/each}
		{:else if paneel === 'volgorde'}
			<form class="con-regel eerste" method="POST" action="?/volg" use:enhance={bewaar.stuur()}>
				<input type="hidden" name="volg" value={spel.regie.volg ? '0' : '1'} />
				<div>
					<strong>Startvolgorde bepalen met de puzzel</strong>
					<span class="con-sub">Uit: de iPad trekt de volgorde en onthult wie begint</span>
				</div>
				<button
					class="con-schuif"
					role="switch"
					aria-label="Startvolgorde bepalen met de puzzel"
					aria-checked={spel.regie.volg}
					disabled={afgerond}
				></button>
			</form>
			{#if spel.regie.volg}
				<p class="con-sub tekst">
					De teamafbeeldingen liggen door elkaar als puzzelstukken. Iemand tikt een stuk aan en dat
					team is het eerst. Zo gaat het door tot alle plekken vaststaan.
				</p>
				{#if volgorde.length}
					<ol class="rij">
						{#each volgorde as t, i (t)}
							<li><img src={teamBeeld(t)} alt="" /><small>{i + 1}. {t}</small></li>
						{/each}
					</ol>
				{/if}
				{#if voor}
					<button
						type="button"
						class={volgorde.length ? 'con-btn2' : 'con-btn'}
						onclick={() => {
							paneel = null;
							puzzel = true;
						}}
					>
						<Icoon naam="order" maat={19} />{volgorde.length ? 'Leg opnieuw' : 'Leg de puzzel'}
					</button>
				{/if}
			{/if}
		{:else if paneel === 'meedoen'}
			<form class="con-regel eerste" method="POST" action="?/join" use:enhance={bewaar.stuur()}>
				<div><strong>Wat staat er op de tv in de wachtkamer?</strong></div>
				<span class="con-keuze">
					{#each [['qr', 'QR-code'], ['nfc', 'NFC-pasje']] as [k, t] (k)}
						<button name="join" value={k} aria-pressed={spel.regie.join === k} disabled={afgerond}
							>{t}</button
						>
					{/each}
				</span>
			</form>
			<div class="scherm" aria-hidden="true"><HuntBeeld tv={spel.tv} scherm="mee" stil /></div>
			<div class="con-regel">
				<div>
					<strong>Link om mee te doen</strong>
					<span class="con-sub">
						{spel.regie.join === 'nfc'
							? 'Zet deze link op het NFC-pasje'
							: 'De QR-code opent deze link'}
					</span>
				</div>
				<Kopieer tekst="{page.url.origin}/spel/{spel.id}/mee" />
			</div>
			<p class="con-sub">
				Wie meedoet, komt met naam op de tv in de wachtkamer. De teams spelen samen op de iPad, dus
				zonder telefoon kan iedereen ook gewoon meespelen.
			</p>
		{:else if paneel === 'karakters'}
			<p class="con-sub tekst">
				Elk team krijgt in de eerste ronde één kaart. Tik een kaart aan om hem uit het spel te
				halen.
			</p>
			{#if aan(KARAKTERS) < TEAMS.length}
				<p class="let-op">Met minder dan {TEAMS.length} kaarten krijgt niet elk team er een.</p>
			{/if}
			{@render kaarten(KARAKTERS)}
		{:else if paneel === 'geheim'}
			<p class="con-sub tekst">
				Elk team krijgt {GEHEIM_PER_TEAM} kaarten. Tik een kaart aan om hem uit het spel te halen.
			</p>
			{#if aan(GEHEIM) < nodig}
				<p class="let-op">
					Met minder dan {nodig} kaarten krijgt niet elk team er {GEHEIM_PER_TEAM}.
				</p>
			{/if}
			<h3>Avontuur</h3>
			{@render kaarten(AVONTUUR)}
			<h3>Sabotage</h3>
			{@render kaarten(SABOTAGE)}
		{:else if paneel === 'regels'}
			{#each REGELS as g (g.kop)}
				<h3>{g.kop}</h3>
				{#each g.regels as r (r.id)}
					<form class="con-regel" method="POST" action="?/regel" use:enhance={bewaar.stuur()}>
						<input type="hidden" name="regel" value={r.id} />
						<div><strong>{r.naam}</strong></div>
						<select
							class="con-in keus"
							name="waarde"
							aria-label={r.naam}
							disabled={afgerond}
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						>
							{#each r.keuzes as [w, t] (w)}
								<option value={w} selected={w === regels[r.id]}>{t}</option>
							{/each}
						</select>
					</form>
				{/each}
			{/each}
		{:else if paneel === 'scores'}
			{#if spel.stand}
				{#each spel.stand.teams as t (t.naam)}
					<div class="con-regel">
						<div>
							<strong>{t.naam}</strong>
							<span class="con-sub">{t.stukken.length} van 6 schatstukken</span>
						</div>
						<b class="munten">{t.munten}</b>
					</div>
				{/each}
				<p class="con-sub">Het getal is het aantal munten aan het begin van deze beurt.</p>
			{:else}
				<p class="con-leeg">Nog geen stand. Die komt hier zodra het spel begint.</p>
			{/if}
		{:else if paneel === 'beheer'}
			<div class="con-regel eerste">
				<div>
					<strong>Spelbord</strong>
					<span class="con-sub">Winterberg leeft, met pistes, liften en locaties</span>
				</div>
				<a class="con-btn2" href="/spel/{spel.id}/bord" target="_blank">
					<Icoon naam="map" maat={19} />Open het bord
				</a>
			</div>
			<div class="con-regel">
				<div>
					<strong>Kopiëren</strong>
					<span class="con-sub">Bord, regels, kaarten en namen gaan mee, de stand niet</span>
				</div>
				<form
					method="POST"
					action="?/kopieer"
					use:enhance={bewaar.stuur(undefined, (ok) => ok && (paneel = null))}
				>
					<button class="con-btn2" disabled={bewaar.bezig > 0}>
						<Icoon naam="copy" maat={19} />Maak een kopie
					</button>
				</form>
			</div>
			<div class="con-regel">
				<div>
					<strong>Verwijderen</strong>
					<span class="con-sub">Hiervoor is eerst een aanpassing in de database nodig</span>
				</div>
				<span class="con-pil">Nog niet in de app</span>
			</div>
		{/if}
	</Paneel>
{/if}

<style>
	.testen {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		margin: 16px 0;
	}
	.testen .con-sub {
		flex: 1 1 220px;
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
	.boven {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 9px;
		width: 100%;
		margin-bottom: auto;
	}
	.ic {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		margin-right: auto;
		border-radius: var(--radius-con-sm);
		background: color-mix(in srgb, var(--acc) 17%, transparent);
		color: var(--acc);
	}
	.rond {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		object-fit: cover;
	}
	.plaat {
		height: 44px;
		border-radius: 5px;
	}
	.vakken strong {
		margin-top: 14px;
		font-size: 18px;
		font-weight: 600;
		line-height: 1.25;
	}
	.tekst {
		margin-bottom: 14px;
	}
	.let-op {
		margin-bottom: 14px;
		color: var(--color-con-warn);
		font-size: 15px;
	}
	.eerste {
		padding-top: 4px;
		border-top: 0;
	}
	.team {
		display: grid;
		grid-template-columns: 132px minmax(0, 1fr);
		gap: 16px;
		padding: 16px 0;
		border-top: 1px solid var(--color-con-line);
	}
	.team:first-child {
		border-top: 0;
	}
	.team img {
		width: 100%;
		border-radius: 12px;
	}
	.namen {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-content: center;
		gap: 8px;
	}
	.plek {
		flex-wrap: wrap;
	}
	.plek > img {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		object-fit: cover;
	}
	.plek > div {
		flex: 1 1 170px;
	}
	.plek select {
		width: 190px;
	}
	.keus {
		width: auto;
		max-width: 100%;
	}
	.kaarten {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
	}
	.kaart {
		display: block;
		width: 100%;
		border-radius: 14px;
		text-align: left;
		cursor: pointer;
	}
	.kaart img {
		width: 100%;
		border-radius: 13px;
		transition:
			opacity 0.25s,
			filter 0.25s;
	}
	.kaart[aria-checked='false'] img {
		opacity: 0.32;
		filter: grayscale(1);
	}
	.kaart span {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 7px 4px 0;
		color: var(--color-con-muted);
		font-size: 14.5px;
	}
	.kaart[aria-checked='true'] span {
		color: #fff;
	}
	.kaart span :global(svg) {
		color: var(--color-con-ok);
	}
	.rij {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10px;
		margin-bottom: 18px;
	}
	.rij img {
		width: 100%;
		border-radius: 9px;
	}
	.rij small {
		display: block;
		margin-top: 7px;
		font-size: 14px;
		line-height: 1.2;
	}
	.scherm {
		margin: 6px 0 14px;
		padding: 7px;
		border-radius: 14px;
		background: #0b0918;
	}
	.scherm > :global(*) {
		border-radius: 8px;
	}
	.munten {
		font: 800 26px/1 var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 1000px) {
		.vakken {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 640px) {
		.vakken {
			grid-template-columns: minmax(0, 1fr);
			gap: 12px;
		}
		.vakken button {
			min-height: 124px;
		}
		.team {
			grid-template-columns: minmax(0, 1fr);
		}
		.team img {
			max-width: 200px;
		}
		.plek select {
			flex: 1 1 140px;
		}
	}
</style>
