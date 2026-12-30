<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, Snapshot } from './$types';
	import type { Phase } from '$lib/server/builder/kern';
	import { setPresets } from '$lib/presets/setPresets';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { soortIcoon, soortVan } from '$lib/console/set-soorten';
	import { SPELLEN } from '$lib/console/spellen';
	import Banner from '$lib/components/console/Banner.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import HuntLijst from '$lib/components/console/hunt/HuntLijst.svelte';
	import WinterbergKlaar from '$lib/components/console/hunt/WinterbergKlaar.svelte';
	import SetLijst from '$lib/components/console/SetLijst.svelte';

	let { data }: { data: PageData } = $props();
	const spel = $derived(SPELLEN[data.spel]);
	const hunt = $derived(data.spel === 'hunt');

	const bewaar = new Bewaar();
	let kiezen = $state(false);
	let filter = $state({ zoek: '', stand: '', soort: '', volgorde: 'nieuw' });
	export const snapshot: Snapshot<typeof filter> = {
		capture: () => $state.snapshot(filter),
		restore: (v) => (filter = v)
	};

	const STANDEN = [
		['', 'Alle'],
		['active', 'Actief'],
		['inactive', 'Niet actief']
	];
	// met een handvol sets is zoeken genoeg; bij meer komen soort en volgorde erbij
	const veel = $derived(data.sets.length > 8);
	const soorten = $derived([...new Set(data.sets.map((s) => soortVan(s.preset_slug)))]);

	const zichtbaar = $derived.by(() => {
		const q = filter.zoek.trim().toLowerCase();
		const l = data.sets.filter(
			(s) =>
				(!q || `${s.name} ${s.description ?? ''}`.toLowerCase().includes(q)) &&
				(!filter.stand || s.status === filter.stand) &&
				(!filter.soort || soortVan(s.preset_slug).slug === filter.soort)
		);
		if (filter.volgorde === 'oud') l.reverse();
		if (filter.volgorde === 'naam') l.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
		// een open set staat altijd bovenaan
		return l.sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active'));
	});
	const hunts = $derived.by(() => {
		const q = filter.zoek.trim().toLowerCase();
		const actief = (f: Phase) => f !== 'klaar' && f !== 'afgelopen';
		return data.hunts
			.filter(
				(s) =>
					(!q || s.naam.toLowerCase().includes(q)) &&
					(!filter.stand || (filter.stand === 'active') === actief(s.fase))
			)
			.sort((a, b) => Number(actief(b.fase)) - Number(actief(a.fase)));
	});
	const wis = () => (filter = { zoek: '', stand: '', soort: '', volgorde: filter.volgorde });
</script>

<svelte:head><title>{spel.naam} | M!XUP</title></svelte:head>

<div class="con-pg" style:--acc={spel.kleur}>
	<h1 class="sr-only">{spel.naam}</h1>

	<Banner label={spel.naam} spel={data.spel} laag>
		{#if !spel.speelbaar}<span class="con-pil">Nog niet in de app</span>{/if}
		<b class="titel">{spel.naam}</b>
		<span class="uitleg">{spel.uitleg}</span>
	</Banner>

	{#if spel.speelbaar}
		<div class="balk">
			<input
				class="con-in zoek"
				type="search"
				placeholder="Zoek een set"
				aria-label="Zoek een set"
				bind:value={filter.zoek}
			/>
			<span class="con-keuze">
				{#each STANDEN as [w, t] (w)}
					<button type="button" aria-pressed={filter.stand === w} onclick={() => (filter.stand = w)}
						>{t}</button
					>
				{/each}
			</span>
			{#if veel}
				<select class="con-in" aria-label="Soort" bind:value={filter.soort}>
					<option value="">Alle soorten</option>
					{#each soorten as s (s.slug)}<option value={s.slug}>{s.name}</option>{/each}
				</select>
				<select class="con-in" aria-label="Volgorde" bind:value={filter.volgorde}>
					<option value="nieuw">Nieuwste eerst</option>
					<option value="oud">Oudste eerst</option>
					<option value="naam">Op naam</option>
				</select>
			{/if}
			<button type="button" class="con-btn" onclick={() => (kiezen = true)}>
				<Icoon naam="plus" maat={19} />Nieuwe set
			</button>
		</div>
	{/if}
	<a class="con-btn2 stenen" href="/admin/bouwstenen">
		<Icoon naam="grip" maat={19} />Bekijk de bouwstenen
	</a>

	{#if !spel.speelbaar}
		<p class="con-leeg">
			Dit spel kun je nog niet in de app klaarzetten of spelen. Zodra dat kan, staan je sets hier.
		</p>
	{:else if hunt && hunts.length}
		<HuntLijst spellen={hunts} />
	{:else if zichtbaar.length}
		<SetLijst sets={zichtbaar} />
	{:else if data.sets.length || data.hunts.length}
		<p class="con-leeg">
			Geen set gevonden. <button type="button" class="alles" onclick={wis}>Laat alles zien</button>
		</p>
	{:else if hunt}
		<div class="con-rij klaar"><WinterbergKlaar naar="create" /></div>
	{:else}
		<p class="con-leeg">Er is nog geen set. Maak er een met de knop Nieuwe set.</p>
	{/if}

	{#if kiezen}
		<Paneel titel="Waarmee wil je beginnen?" sluit={() => (kiezen = false)} {bewaar}>
			{#if hunt}
				<form method="POST" action="?/maakHunt" use:enhance={bewaar.stuur()}>
					<button class="soort" disabled={bewaar.bezig > 0}>
						<span class="con-ic"><Icoon naam="map" maat={21} /></span>
						<span class="con-tekst">
							<strong>Winterberg</strong>
							<span class="con-sub">Begin met het bord en de regels van Winterberg</span>
						</span>
						<Icoon naam="right" maat={20} />
					</button>
				</form>
				<button class="soort" disabled>
					<span class="con-ic"><Icoon naam="grip" maat={21} /></span>
					<span class="con-tekst">
						<strong>Leeg bord</strong>
						<span class="con-sub">Eigen kaart maken</span>
					</span>
					<span class="con-pil">Komt later</span>
				</button>
			{/if}
			{#each hunt ? [] : setPresets as p (p.slug)}
				{@const Beeld = soortIcoon(p.icon)}
				<form method="POST" action="/admin/sets?/createFromPreset" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="slug" value={p.slug} />
					<button class="soort" disabled={p.status !== 'ready' || bewaar.bezig > 0}>
						<span class="con-ic"><Beeld size={21} /></span>
						<span class="con-tekst">
							<strong>{p.name}</strong>
							<span class="con-sub">{p.description}</span>
						</span>
						{#if p.status === 'ready'}<Icoon naam="right" maat={20} />{:else}
							<span class="con-pil">Komt later</span>
						{/if}
					</button>
				</form>
			{/each}
		</Paneel>
	{/if}
</div>

<style>
	.klaar {
		--c: 2;
	}
	@media (max-width: 640px) {
		.klaar {
			--c: 1;
		}
	}
	.balk {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin-bottom: 16px;
	}
	.zoek {
		flex: 1 1 200px;
		width: auto;
	}
	.balk select {
		width: auto;
	}
	.stenen {
		margin-bottom: 16px;
	}
	.alles {
		color: var(--acc);
		text-decoration: underline;
		cursor: pointer;
	}
	.soort {
		display: flex;
		align-items: center;
		gap: 16px;
		width: 100%;
		padding: 12px 0;
		border-top: 1px solid var(--color-con-line);
		text-align: left;
		cursor: pointer;
	}
	.soort:disabled {
		opacity: 0.55;
		cursor: default;
	}
	@media (hover: hover) and (pointer: fine) {
		.soort:not(:disabled):hover strong {
			color: var(--acc);
		}
	}
	@media (max-width: 640px) {
		.balk :is(.con-btn, .con-keuze) {
			flex: 1 1 100%;
		}
		.balk .con-keuze button {
			flex: 1;
			padding: 0 8px;
		}
		.balk select {
			flex: 1 1 40%;
		}
	}
</style>
