<script lang="ts" module>
	export type PaneelNaam =
		| 'uitnodigen'
		| 'challenges'
		| 'teams'
		| 'powerups'
		| 'regels'
		| 'meedoen'
		| 'uitslag'
		| 'beheer';
</script>

<script lang="ts">
	// De instellingen van een set: per onderwerp een tegel met een venster. Create en Play gebruiken dezelfde.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import type { IcoonNaam } from '$lib/console/iconen';
	import { powerupIcon } from '$lib/mixup-assets';
	import { getChallengeLogo } from '$lib/variants';
	import type { SetData } from './types';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import Tegel from '../Tegel.svelte';
	import Challenges from './Challenges.svelte';
	import Powerups from './Powerups.svelte';

	let {
		data,
		bewaar,
		play = false,
		paneel = $bindable(null),
		voorbeeld
	}: {
		data: SetData;
		bewaar: Bewaar;
		/** In Play staat er ook hoe je meedoet, en geen beheer. */
		play?: boolean;
		paneel?: PaneelNaam | null;
		/** Hoe de wachtkamer er op de tv uitziet. */
		voorbeeld?: Snippet;
	} = $props();

	const gs = $derived(data.gameSet);
	const open = $derived(gs.status === 'active');
	const fase = $derived(gs.play_state ?? 'joining');

	const TITELS: Record<PaneelNaam, string> = {
		uitnodigen: 'Uitnodigen',
		challenges: 'Challenges',
		teams: 'Teams en spelers',
		powerups: 'Powerups',
		regels: 'Spelregels',
		meedoen: 'Meedoen',
		uitslag: 'Laatste uitslag',
		beheer: 'Beheer'
	};

	// Velden die meteen bewaren
	// svelte-ignore state_referenced_locally
	let v = $state({
		teams: gs.team_count,
		spelers: (gs.expected_player_count ?? '') as number | '' | null,
		minuten: (gs.total_timer_seconds ? Math.round(gs.total_timer_seconds / 60) : '') as
			| number
			| ''
			| null
	});
	let veldenForm: HTMLFormElement;
	const bewaarVelden = () => veldenForm.requestSubmit();

	const link = $derived(`${page.url.origin}/sets/${gs.id}/join`);
	let bericht = $derived(`We spelen ${gs.name}! Doe mee via deze link: ${link}`);
	let gekopieerd = $state(false);
	async function kopieer() {
		await navigator.clipboard.writeText(link);
		gekopieerd = true;
		setTimeout(() => (gekopieerd = false), 2000);
	}

	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
	// Vragen hangen aan de knop en niet aan onsubmit: use:enhance heeft het formulier dan al verstuurd.
	const vraagt = (tekst: string) => (e: Event) => {
		if (!confirm(tekst)) e.preventDefault();
	};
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
		const l: Vak[] = [];
		if (play && !open)
			l.push({ p: 'uitnodigen', icoon: 'bel', t: 'Uitnodigen', u: 'Stuur de link in WhatsApp' });
		l.push(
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
		);
		if (play) {
			l.push({
				p: 'meedoen',
				icoon: 'schakel',
				t: 'Meedoen',
				u: gs.join_via === 'nfc' ? 'NFC-pasje op de tv' : 'QR-code op de tv'
			});
			return l;
		}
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
	// de eerste twee soorten en drie powerups, als plaatje op de tegel
	const plaatjes = $derived.by((): Partial<Record<PaneelNaam, string[]>> => {
		if (!play) return {};
		const soort = new Map(data.allChallenges.map((c) => [c.id, c]));
		const logos = data.setChallenges.flatMap((c) => {
			const x = soort.get(c.challenge_id);
			return (x && getChallengeLogo(x.variant, x.title)?.src) || [];
		});
		return {
			challenges: [...new Set(logos)].slice(0, 2),
			powerups: gs.powerups_enabled
				? data.powerupTypeRows
						.filter((p) => !p.coming_soon && p.effective_enabled)
						.slice(0, 3)
						.map((p) => powerupIcon(p.id))
				: []
		};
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

<form
	bind:this={veldenForm}
	method="POST"
	action="?/update"
	class="sr-only"
	use:enhance={bewaar.stuur(({ formData }) => {
		formData.set('name', gs.name);
		formData.set('description', gs.description ?? '');
		formData.set('team_count', String(v.teams));
		formData.set('expected_player_count', String(v.spelers ?? ''));
		formData.set('total_timer_minutes', String(v.minuten ?? ''));
	})}
></form>

<div class="vakken">
	{#each vakken as k, i (k.p)}
		<Tegel {i} knop kantel>
			<button type="button" onclick={() => (paneel = k.p)}>
				<span class="boven">
					<span class="ic"><Icoon naam={k.icoon} /></span>
					{#each plaatjes[k.p] ?? [] as src (src)}<img {src} alt="" class={k.p} />{/each}
				</span>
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
					<span class="con-sub">Als de tijd om is stopt het spel vanzelf. Leeg is geen limiet.</span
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
		{:else if paneel === 'uitnodigen'}
			<p class="con-sub tekst">
				De app zet het bericht klaar. Jij kiest in WhatsApp de groep en verstuurt het.
			</p>
			<textarea class="con-in bericht" rows="4" aria-label="Bericht" bind:value={bericht}
			></textarea>
			<div class="knoppenrij">
				<a
					class="con-btn"
					href="https://wa.me/?text={encodeURIComponent(bericht)}"
					target="_blank"
					rel="noopener"><Icoon naam="open" maat={19} />Deel in WhatsApp</a
				>
				<button type="button" class="con-btn2" onclick={kopieer}>
					<Icoon naam="copy" maat={19} />{gekopieerd ? 'Gekopieerd' : 'Kopieer de link'}
				</button>
			</div>
		{:else if paneel === 'meedoen'}
			<div class="con-regel eerste">
				<div><strong>Wat staat er op de tv in de wachtkamer?</strong></div>
				<form method="POST" action="?/setJoinVia" use:enhance={bewaar.stuur()}>
					<span class="con-keuze">
						{#each [['qr', 'QR-code'], ['nfc', 'NFC-pasje']] as [w, t] (w)}
							<button name="via" value={w} aria-pressed={(gs.join_via ?? 'qr') === w}>{t}</button>
						{/each}
					</span>
				</form>
			</div>
			{@render voorbeeld?.()}
			<div class="con-regel eerste">
				<div>
					<strong>Link om mee te doen</strong>
					<span class="con-sub">
						{gs.join_via === 'nfc'
							? 'Zet deze link op het NFC-pasje'
							: 'De QR-code opent deze link'}
					</span>
				</div>
				<button type="button" class="con-btn2" onclick={kopieer}>
					<Icoon naam="copy" maat={19} />{gekopieerd ? 'Gekopieerd' : 'Kopieer'}
				</button>
			</div>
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

<style>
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
		flex: none;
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
	.boven {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 9px;
		width: 100%;
		margin-bottom: auto;
	}
	.boven .ic {
		margin: 0 auto 0 0;
	}
	.boven img {
		width: 30px;
		height: 30px;
		object-fit: contain;
	}
	.boven img.challenges {
		width: auto;
		max-width: 84px;
		height: 32px;
	}
	.bericht {
		height: auto;
		padding: 12px 14px;
		margin-bottom: 16px;
		line-height: 1.45;
		resize: vertical;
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
		/* naast het icoon past maar een logo */
		.boven img.challenges ~ img,
		.boven img.powerups ~ img ~ img {
			display: none;
		}
		.vakken strong {
			font-size: 16.5px;
		}
	}
</style>
