<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { BIBLIOTHEEK } from '$lib/console/nav';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Tabs from '$lib/components/console/Tabs.svelte';

	let { data }: { data: PageData } = $props();

	const LIJSTEN = [
		['artists', 'Artiesten'],
		['labels', 'Labels'],
		['festivals', 'Festivals'],
		['vocal_sources', 'Films en series']
	];
	const bewaar = new Bewaar();
	let wijzig = $state<string | null>(null);
	let zoek = $state('');
	let nieuw = $state('');
	const zichtbaar = $derived(
		data.entries.filter((e) => e.name.toLowerCase().includes(zoek.trim().toLowerCase()))
	);
</script>

<svelte:head><title>Antwoorden | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Antwoorden</h1>
	<Tabs tabs={BIBLIOTHEEK} nu="/admin/pools" label="Bibliotheek" />
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<p class="con-sub uitleg">De lijsten waar spelers uit kiezen, in alle challenges.</p>
	<div class="balk">
		<span class="con-keuze">
			{#each LIJSTEN as [k, t] (k)}
				<a href="?pool={k}" aria-current={data.active === k ? 'true' : undefined}>{t}</a>
			{/each}
		</span>
		<input
			class="con-in zoek"
			type="search"
			placeholder="Zoek"
			aria-label="Zoek in deze lijst"
			bind:value={zoek}
		/>
	</div>

	{#if data.loadError}
		<p class="con-fout" role="alert">De lijst laden lukte niet: {data.loadError}</p>
	{:else}
		<form
			class="nieuw"
			method="POST"
			action="?/add"
			use:enhance={bewaar.stuur(undefined, (ok) => ok && (nieuw = ''))}
		>
			<input type="hidden" name="pool" value={data.active} />
			<input
				class="con-in"
				name="name"
				placeholder="Nieuw antwoord"
				aria-label="Nieuw antwoord"
				bind:value={nieuw}
				required
			/>
			<button class="con-btn"><Icoon naam="plus" maat={19} />Voeg toe</button>
		</form>

		<ul>
			{#each zichtbaar as e (e.id)}
				<li>
					{#if wijzig === e.id}
						<form
							class="naam"
							method="POST"
							action="?/update"
							use:enhance={bewaar.stuur(undefined, (ok) => ok && (wijzig = null))}
						>
							<input type="hidden" name="pool" value={data.active} />
							<input type="hidden" name="id" value={e.id} />
							<!-- svelte-ignore a11y_autofocus -->
							<input
								class="con-in"
								name="name"
								value={e.name}
								aria-label="Naam"
								required
								autofocus
							/>
							<button class="con-btn2">Bewaar</button>
						</form>
						<button
							type="button"
							class="rond"
							aria-label="Niet wijzigen"
							onclick={() => (wijzig = null)}><Icoon naam="x" maat={18} /></button
						>
					{:else}
						<button type="button" class="naam" onclick={() => (wijzig = e.id)}>{e.name}</button>
						<form method="POST" action="?/delete" use:enhance={bewaar.stuur()}>
							<input type="hidden" name="pool" value={data.active} />
							<input type="hidden" name="id" value={e.id} />
							<button
								class="rond"
								aria-label="Verwijder {e.name}"
								onclick={(ev) => {
									if (!confirm(`${e.name} uit de lijst halen?`)) ev.preventDefault();
								}}><Icoon naam="x" maat={18} /></button
							>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
		{#if !zichtbaar.length}
			<p class="con-leeg">{data.entries.length ? 'Niets gevonden.' : 'Deze lijst is nog leeg.'}</p>
		{/if}
	{/if}
</div>

<style>
	.uitleg {
		margin: 0 0 14px;
	}
	.balk,
	.nieuw {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-bottom: 14px;
	}
	.con-keuze {
		max-width: 100%;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.con-keuze a {
		display: grid;
		place-items: center;
		min-height: 42px;
		padding: 0 15px;
		border-radius: calc(var(--radius-con-btn) - 4px);
		color: var(--color-con-muted);
		font-size: 14.5px;
		font-weight: 600;
		white-space: nowrap;
	}
	.con-keuze a[aria-current] {
		background: var(--color-con-raised);
		color: var(--color-con-text);
	}
	.zoek,
	.nieuw .con-in {
		flex: 1 1 200px;
		width: auto;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 34px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 56px;
		border-bottom: 1px solid var(--color-con-line);
	}
	.naam {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 8px;
		min-width: 0;
		min-height: 44px;
		text-align: left;
		overflow-wrap: anywhere;
	}
	button.naam {
		cursor: pointer;
	}
	button.naam:hover {
		color: var(--acc);
	}
	.rond {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		color: var(--color-con-muted);
		cursor: pointer;
	}
	.rond:hover {
		background: var(--color-con-raised);
	}
	@media (max-width: 800px) {
		ul {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
