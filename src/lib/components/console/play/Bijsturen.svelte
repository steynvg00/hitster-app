<script lang="ts">
	// Bijsturen: een team, wat er verandert, waarom, en een knop. De regels staan in $lib/server/host-tools;
	// een fout blijft hier staan met alles wat je invulde.
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { IcoonNaam } from '$lib/console/iconen';
	import type { ActivityLogRow } from '$lib/types/database';
	import { activiteit, wanneer } from '$lib/console/activiteit';
	import { powerupName } from '$lib/powerups-copy';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import { lopend, terugTeZetten, type Live } from './spel';

	let {
		teams,
		live,
		ingrepen,
		start,
		sluit,
		klaar
	}: {
		teams: { id: string; display_name: string; score: number }[];
		/** Tijdens de recap is er geen lopend spel meer, dan kun je alleen punten bijsturen. */
		live: Live | null;
		ingrepen: ActivityLogRow[];
		start: string;
		sluit: () => void;
		klaar: (tekst: string) => void;
	} = $props();

	type Soort = 'punten' | 'tijd' | 'beloning' | 'terug';
	const SOORTEN: [Soort, string, IcoonNaam][] = [
		['punten', 'Punten', 'star'],
		['tijd', 'Tijd', 'clock'],
		['beloning', 'Beloning', 'gift'],
		['terug', 'Terugzetten', 'terug']
	];
	const ACTIE: Record<Soort, string> = {
		punten: '?/adjustScore',
		tijd: '?/grantExtraTime',
		beloning: '?/grantPowerup',
		terug: '?/resetTeamAttempt'
	};
	const REDENEN = ['Telling klopte niet', 'Techniek haperde', 'Afgesproken met de groep'];
	const TIJDEN: [number, string][] = [
		[30, '+30 sec'],
		[60, '+1 min'],
		[120, '+2 min'],
		[300, '+5 min'],
		[600, '+10 min']
	];
	/** Bij sommige beloningen is geven hetzelfde als meteen inzetten; dat zie je niet aan de naam. */
	const EFFECT: Record<string, string> = {
		bonus_points: 'Zet 5 punten klaar voor de volgende inlevering van dit team.',
		lucky_dice: 'Gooit nu meteen en zet de punten op de score.',
		hard_gaan: 'Start nu het kwartier waarin alles meer telt.',
		single_event_mult: 'Bepaalt nu hoeveel keer de volgende challenge van dit team telt.',
		power_spin:
			'Draait het rad en geeft de prijs meteen. Het team ziet alleen de uitkomst, niet het draaien.',
		penalty_shot:
			'Dit team moet een shot nemen. De kaart komt niet op hun telefoon, dus zeg het zelf.'
	};

	// svelte-ignore state_referenced_locally
	let team = $state(start);
	let soort = $state<Soort | null>(null);
	let punten = $state(0);
	let seconden = $state(0);
	let type = $state('');
	let challenge = $state('');
	let reden = $state('');
	let fout = $state('');
	let bezig = $state(false);

	const gekozen = $derived(teams.find((t) => t.id === team));
	const nu = $derived(live && gekozen ? lopend(live, gekozen.id) : null);
	const kanTerug = $derived(live && gekozen ? terugTeZetten(live, gekozen.id) : []);
	const beloning = $derived(live?.powerupTypes.find((p) => p.id === type));
	const nieuw = $derived(Math.max(0, (gekozen?.score ?? 0) + punten));
	const een = (n: number) => `${n} ${n === 1 ? 'punt' : 'punten'}`;

	const zin = $derived.by(() => {
		const n = gekozen?.display_name ?? 'alle teams';
		if (soort === 'punten' && punten)
			return punten < 0 ? `Haal ${een(-punten)} af bij ${n}` : `Geef ${n} ${een(punten)}`;
		if (soort === 'tijd' && seconden)
			return `Geef ${n} ${TIJDEN.find((t) => t[0] === seconden)![1].slice(1)} extra`;
		if (soort === 'beloning' && beloning)
			return `Geef ${n} ${powerupName(beloning.id, beloning.name)}`;
		if (soort === 'terug' && challenge) return `Zet terug bij ${n}`;
		return 'Voer door';
	});

	function kies(k: Soort) {
		soort = k;
		fout = '';
		punten = 0;
		seconden = 0;
		type = '';
		challenge = '';
		if (k !== 'tijd' && team === 'alle') team = teams[0].id;
	}
	function tel(d: number) {
		punten += d;
		fout = '';
	}
	function kiesTeam(id: string) {
		team = id;
		challenge = '';
		fout = '';
	}

	// Een nummer per venster en inhoud: valt de verbinding weg en tik je nog eens, dan telt het niet dubbel.
	const venster = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
	const stuur: SubmitFunction = ({ formData, action, cancel }) => {
		const mist =
			soort === 'punten' && !punten
				? 'Kies eerst hoeveel erbij of eraf gaat.'
				: soort === 'tijd' && !seconden
					? 'Kies eerst hoeveel tijd erbij komt.'
					: soort === 'beloning' && !type
						? 'Kies eerst een beloning.'
						: soort === 'terug' && !challenge
							? 'Kies eerst wat je terugzet.'
							: !reden.trim()
								? 'Vul eerst een reden in.'
								: '';
		if (mist) {
			fout = mist;
			return cancel();
		}
		if (soort === 'terug' && !confirm(`${zin}? Dit kun je niet terugdraaien.`)) return cancel();
		const inhoud = [...formData]
			.filter(([k]) => k !== 'reason')
			.map(([, w]) => String(w))
			.join(':');
		formData.set('request_id', `${venster}:${action.search}:${inhoud}`);
		return verwerk();
	};
	const verwerk = (): ReturnType<SubmitFunction> => {
		bezig = true;
		fout = '';
		return async ({ result, update }) => {
			bezig = false;
			if (result.type === 'success') {
				await update({ reset: false });
				klaar((result.data as { message?: string } | undefined)?.message ?? 'Gelukt.');
			} else if (result.type === 'failure') {
				fout = (result.data as { error?: string } | undefined)?.error ?? 'Er ging iets mis.';
			} else if (result.type === 'error') {
				// niet doorgeven aan SvelteKit: dat vervangt de pagina door een foutpagina, midden in het spel
				fout =
					'Geen antwoord van de server. Je invoer blijft staan. Tik gerust nog een keer, het telt nooit dubbel.';
			} else await update();
		};
	};

	const gegevens = (a: ActivityLogRow) => (a.payload ?? {}) as Record<string, unknown>;
	const isTerug = (a: ActivityLogRow) =>
		ingrepen.some((x) => gegevens(x).request_id === `terug:${a.id}`);
	const verschil = (a: ActivityLogRow) => {
		const g = gegevens(a);
		return Number(g.new_score ?? 0) - Number(g.old_score ?? 0);
	};
	const kanTerugdraaien = (a: ActivityLogRow) =>
		a.event_type === 'score_adjustment' &&
		verschil(a) !== 0 &&
		!String(gegevens(a).request_id ?? '').startsWith('terug:');
	const naam = (id: string | null) => teams.find((t) => t.id === id)?.display_name ?? '';
</script>

<Paneel titel="Bijsturen" {sluit}>
	<h3 class="eerste">Welk team?</h3>
	<div class="con-kies">
		{#each teams as t (t.id)}
			<button type="button" aria-pressed={team === t.id} onclick={() => kiesTeam(t.id)}
				>{t.display_name}</button
			>
		{/each}
		{#if soort === 'tijd'}
			<button type="button" aria-pressed={team === 'alle'} onclick={() => kiesTeam('alle')}
				>Alle teams</button
			>
		{/if}
	</div>

	<h3>Wat pas je aan?</h3>
	<div class="con-kies">
		{#each live ? SOORTEN : SOORTEN.slice(0, 1) as [k, n, icoon] (k)}
			<button type="button" aria-pressed={soort === k} onclick={() => kies(k)}>
				<Icoon naam={icoon} maat={18} />{n}
			</button>
		{/each}
	</div>

	{#if soort}
		<form method="POST" action={ACTIE[soort]} use:enhance={stuur} novalidate>
			<input type="hidden" name="team_id" value={team} />
			<div class="vak">
				{#if soort === 'punten'}
					<input type="hidden" name="delta" value={punten} />
					<div class="teller">
						{#each [-10, -5, -1] as d (d)}
							<button type="button" class="con-btn2" onclick={() => tel(d)}>−{-d}</button>
						{/each}
						<b aria-live="polite">{punten > 0 ? '+' : ''}{punten}</b>
						{#each [1, 5, 10] as d (d)}
							<button type="button" class="con-btn2" onclick={() => tel(d)}>+{d}</button>
						{/each}
					</div>
					<p class="con-sub">Nu {gekozen?.score ?? 0}, dan {nieuw}.</p>
				{:else if soort === 'tijd'}
					{#if team !== 'alle' && !nu}
						<p class="con-sub">
							Dit team is nu niet met een challenge bezig. Is de tijd al om, kies dan Terugzetten.
						</p>
					{:else}
						<input type="hidden" name="challenge_id" value={nu?.id ?? ''} />
						<input type="hidden" name="seconds" value={seconden} />
						<div class="con-kies">
							{#each TIJDEN as [s, t] (s)}
								<button type="button" aria-pressed={seconden === s} onclick={() => (seconden = s)}
									>{t}</button
								>
							{/each}
						</div>
						<p class="con-sub">
							{nu && team !== 'alle'
								? `Komt erbij op ${nu.title}.`
								: 'Voor elk team dat nu met een challenge bezig is.'}
						</p>
					{/if}
				{:else if soort === 'beloning' && live}
					<select class="con-in" name="powerup_type_id" bind:value={type} aria-label="Beloning">
						<option value="">Welke beloning?</option>
						{#each live.powerupTypes as p (p.id)}
							<option value={p.id}>{powerupName(p.id, p.name)}</option>
						{/each}
					</select>
					{#if beloning}
						<p class="con-sub">
							{EFFECT[beloning.id] ??
								(beloning.immediate_use
									? 'Werkt meteen zodra je hem geeft.'
									: 'Het team kan hem zelf inzetten, net als een verdiende powerup.')}
						</p>
					{/if}
				{:else if soort === 'terug'}
					{#if kanTerug.length}
						<select
							class="con-in"
							name="challenge_id"
							bind:value={challenge}
							aria-label="Challenge"
						>
							<option value="">Wat zet je terug?</option>
							{#each kanTerug as c (c.id)}<option value={c.id}>{c.title}</option>{/each}
						</select>
						<p class="con-sub">
							Het team kan deze challenge opnieuw spelen. De punten ervan gaan eraf en ongebruikte
							powerups die ze ermee verdienden vervallen. Al gebruikte powerups blijven staan.
						</p>
					{:else}<p class="con-sub">Dit team heeft nog niets om terug te zetten.</p>{/if}
				{/if}
			</div>

			<h3>Waarom?</h3>
			<div class="con-kies klein">
				{#each REDENEN as r (r)}
					<button
						type="button"
						aria-pressed={reden === r}
						onclick={() => {
							reden = r;
							fout = '';
						}}>{r}</button
					>
				{/each}
			</div>
			<input
				class="con-in reden"
				name="reason"
				maxlength="80"
				placeholder="Of typ zelf een reden"
				aria-label="Reden"
				bind:value={reden}
			/>
			{#if fout}<p class="con-fout" role="alert">{fout}</p>{/if}
			<button class="con-btn doe" disabled={bezig}><Icoon naam="check" maat={19} />{zin}</button>
		</form>
	{/if}

	{#if ingrepen.length}
		<h3>Geschiedenis</h3>
		{#each ingrepen as a (a.id)}
			{@const weg = isTerug(a)}
			<div class="con-regel" class:weg>
				<div>
					<strong>{naam(a.team_id)}</strong>
					<span class="con-sub">{wanneer(a.created_at)}, {activiteit(a)}</span>
				</div>
				{#if weg}<span class="con-sub">Teruggedraaid</span>
				{:else if kanTerugdraaien(a)}
					<form method="POST" action="?/adjustScore" use:enhance={() => verwerk()}>
						<input type="hidden" name="team_id" value={a.team_id} />
						<input type="hidden" name="delta" value={-verschil(a)} />
						<input type="hidden" name="reason" value="Teruggedraaid: {gegevens(a).reason}" />
						<input type="hidden" name="request_id" value="terug:{a.id}" />
						<button class="con-btn2" disabled={bezig}>Draai terug</button>
					</form>
				{/if}
			</div>
		{/each}
	{/if}
</Paneel>

<style>
	.eerste {
		margin-top: 4px !important;
	}
	.vak {
		margin-top: 14px;
	}
	.teller {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.teller b {
		flex: 1;
		font: 800 38px/1 var(--font-display);
		text-align: center;
	}
	.teller button {
		min-width: 52px;
		padding: 0 8px;
	}
	.vak .con-sub {
		margin-top: 10px;
	}
	.reden {
		margin-top: 10px;
	}
	.con-fout {
		margin: 12px 0 0;
	}
	.doe {
		width: 100%;
		margin-top: 14px;
		min-width: 0;
		white-space: normal;
	}
	.weg strong {
		color: var(--color-con-muted);
		text-decoration: line-through;
	}
	@media (max-width: 640px) {
		.teller {
			gap: 6px;
		}
		.teller button {
			min-width: 44px;
			padding: 0 4px;
		}
	}
</style>
