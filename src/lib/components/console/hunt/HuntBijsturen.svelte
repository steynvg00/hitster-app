<script lang="ts">
	// Bijsturen in Winterberg: een team, wat er verandert, waarom, en een knop. De iPad past het toe aan het
	// begin van een beurt. Een fout blijft hier staan met alles wat je invulde.
	import { deserialize } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import type { IcoonNaam } from '$lib/console/iconen';
	import type { HuntData } from '$lib/server/winterberg/opslag';
	import { STUKKEN, type Ingreep, type Soort } from '$lib/winterberg/bijsturen';
	import { KARAKTERS } from '$lib/winterberg/gegevens';
	import { munten } from '$lib/winterberg/tv';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';

	let { spel, start, sluit }: { spel: HuntData; start: string; sluit: () => void } = $props();

	const SOORTEN: [Soort, string, IcoonNaam][] = [
		['punten', 'Munten', 'munt'],
		['beloning', 'Beloning', 'gift'],
		['beurt', 'Beurt', 'order'],
		['terug', 'Terugzetten', 'terug']
	];
	const REDENEN = ['Telling klopte niet', 'Techniek haperde', 'Afgesproken met de groep'];

	const teams = $derived(spel.stand?.teams ?? []);
	// svelte-ignore state_referenced_locally
	let team = $state(start);
	let soort = $state<Soort | null>(null);
	let d = $state(0);
	let kaart = $state('');
	let stuk = $state('');
	let reden = $state('');
	let fout = $state('');
	let bezig = $state(false);

	const nu = $derived(teams.find((t) => t.naam === team));
	const kaarten = $derived(KARAKTERS.filter((k) => spel.stand?.pot.includes(k.id)));
	const zin = $derived.by(() => {
		if (soort === 'punten' && d)
			return d < 0 ? `Haal ${munten(-d)} af bij ${team}` : `Geef ${team} ${munten(d)}`;
		if (soort === 'beloning' && kaart) return `Geef ${team} deze kaart`;
		if (soort === 'beurt') return `Geef ${team} de beurt`;
		if (soort === 'terug' && stuk) return `Zet terug bij ${team}`;
		return 'Voer door';
	});

	function kies(k: Soort) {
		soort = k;
		d = 0;
		kaart = stuk = fout = '';
	}

	// Een nummer per ingreep: valt de verbinding weg en tik je nog eens, dan telt het niet dubbel.
	const vers = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
	let nummer = vers();
	let inhoud = '';

	async function stuur(actie: string, velden: Record<string, string>): Promise<boolean> {
		bezig = true;
		fout = '';
		const body = new FormData();
		for (const [k, w] of Object.entries(velden)) body.set(k, w);
		try {
			const r = deserialize(
				await (
					await fetch(`?/${actie}`, {
						method: 'POST',
						body,
						headers: { 'x-sveltekit-action': 'true' }
					})
				).text()
			);
			if (r.type === 'success') {
				await invalidate('live:hunt');
				return true;
			}
			fout = (r.type === 'failure' && (r.data as { error?: string })?.error) || 'Er ging iets mis.';
		} catch {
			fout =
				'Geen verbinding. Je invoer blijft staan. Tik gerust nog een keer, het telt nooit dubbel.';
		} finally {
			bezig = false;
		}
		return false;
	}
	async function doe(e: SubmitEvent) {
		e.preventDefault();
		if (!soort) return;
		const mist =
			soort === 'punten' && !d
				? 'Kies eerst hoeveel erbij of eraf gaat.'
				: soort === 'beloning' && !kaart
					? 'Kies eerst een kaart.'
					: soort === 'terug' && !stuk
						? 'Kies eerst wat je terugzet.'
						: !reden.trim()
							? 'Vul eerst een reden in.'
							: '';
		if (mist) {
			fout = mist;
			return;
		}
		const velden = { team, soort, d: String(d), kaart, stuk, reden };
		const zelfde = JSON.stringify(velden);
		if (zelfde !== inhoud) nummer = vers();
		inhoud = zelfde;
		if (await stuur('bijsturen', { ...velden, nummer })) {
			soort = null;
			reden = inhoud = '';
		}
	}

	const STATUS: Record<Ingreep['status'], string> = {
		wacht: 'Gaat in bij de volgende beurt',
		klaar: '',
		draai: 'Wordt teruggedraaid bij de volgende beurt',
		uit: 'Teruggedraaid',
		mis: 'Kon niet meer'
	};
	const tijd = (t: number) =>
		new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
</script>

<Paneel titel="Bijsturen" {sluit}>
	<p class="con-sub">
		De iPad past het aan zodra de volgende beurt begint. Zo raakt niemand halverwege een beurt in de
		war.
	</p>
	<h3>Welk team?</h3>
	<div class="con-kies">
		{#each teams as t (t.naam)}
			<button
				type="button"
				aria-pressed={team === t.naam}
				onclick={() => {
					team = t.naam;
					stuk = fout = '';
				}}>{t.naam}</button
			>
		{/each}
	</div>

	<h3>Wat pas je aan?</h3>
	<div class="con-kies">
		{#each SOORTEN as [k, n, icoon] (k)}
			<button type="button" aria-pressed={soort === k} onclick={() => kies(k)}>
				<Icoon naam={icoon} maat={18} />{n}
			</button>
		{/each}
	</div>

	{#if soort && nu}
		<form onsubmit={doe} novalidate>
			<div class="vak">
				{#if soort === 'punten'}
					<div class="teller">
						{#each [-3, -1] as s (s)}
							<button type="button" class="con-btn2" onclick={() => (d += s)}>−{-s}</button>
						{/each}
						<b aria-live="polite">{d > 0 ? '+' : ''}{d}</b>
						{#each [1, 3] as s (s)}
							<button type="button" class="con-btn2" onclick={() => (d += s)}>+{s}</button>
						{/each}
					</div>
					<p class="con-sub">
						Nu {nu.munten}, dan {Math.max(0, nu.munten + d)}. Dit is de stand aan het begin van deze
						beurt.
					</p>
				{:else if soort === 'beloning'}
					{#if kaarten.length}
						<select class="con-in" bind:value={kaart} aria-label="Karakterkaart">
							<option value="">Welke karakterkaart?</option>
							{#each kaarten as k (k.id)}<option value={k.id}>{k.naam}</option>{/each}
						</select>
						<p class="con-sub">Kaarten die een team al heeft, staan er niet bij.</p>
					{:else}<p class="con-sub">Alle karakterkaarten zijn al bij een team.</p>{/if}
				{:else if soort === 'beurt'}
					<p class="con-sub">Daarna gaat de volgorde gewoon verder.</p>
				{:else if nu.stukken.length}
					<select class="con-in" bind:value={stuk} aria-label="Schatstuk">
						<option value="">Wat zet je terug?</option>
						{#each nu.stukken as k (k)}<option value={k}>{STUKKEN[k] ?? k}</option>{/each}
					</select>
					<p class="con-sub">
						Het team raakt dit schatstuk kwijt en kan het in dezelfde skihut opnieuw verdienen.
					</p>
				{:else}<p class="con-sub">Dit team heeft nog niets om terug te zetten.</p>{/if}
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
				maxlength="80"
				placeholder="Of typ zelf een reden"
				aria-label="Reden"
				bind:value={reden}
			/>
			{#if fout}<p class="con-fout" role="alert">{fout}</p>{/if}
			<button class="con-btn doe" disabled={bezig}><Icoon naam="check" maat={19} />{zin}</button>
		</form>
	{:else if fout}<p class="con-fout" role="alert">{fout}</p>{/if}

	{#if spel.ingrepen.length}
		<h3>Geschiedenis</h3>
		{#each spel.ingrepen as i (i.id)}
			<div class="con-regel" class:weg={i.status === 'uit' || i.status === 'mis'}>
				<div>
					<strong>{i.tekst}</strong>
					<span class="con-sub">
						{tijd(i.at)}, {i.reden}{STATUS[i.status] && i.status !== 'uit'
							? `. ${STATUS[i.status]}`
							: ''}
					</span>
				</div>
				{#if i.status === 'wacht' || i.status === 'klaar'}
					<button
						type="button"
						class="con-btn2"
						disabled={bezig}
						onclick={() => stuur('draaiTerug', { ingreep: i.id })}
						>{i.status === 'wacht' ? 'Trek in' : 'Draai terug'}</button
					>
				{:else if i.status === 'uit'}<span class="con-sub">Teruggedraaid</span>{/if}
			</div>
		{/each}
	{/if}
</Paneel>

<style>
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
		min-width: 56px;
	}
	.vak .con-sub,
	.reden {
		margin-top: 10px;
	}
	.con-fout {
		margin: 12px 0 0;
	}
	.doe {
		width: 100%;
		margin-top: 14px;
		white-space: normal;
	}
	.weg strong {
		color: var(--color-con-muted);
		text-decoration: line-through;
	}
</style>
