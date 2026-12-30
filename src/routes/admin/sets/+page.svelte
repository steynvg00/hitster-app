<script lang="ts">
	import type { PageData } from './$types';
	import { SPELLEN, type SpelNaam } from '$lib/console/spellen';
	import { SPEELWIJZEN } from '$lib/console/bouwstenen';
	import Achter from '$lib/components/console/Achter.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import SetLijst from '$lib/components/console/SetLijst.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data }: { data: PageData } = $props();
	let samenstellen = $state(false);
	const spellen = Object.entries(SPELLEN) as [SpelNaam, (typeof SPELLEN)[SpelNaam]][];
</script>

<svelte:head><title>Create | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Create</h1>

	<div class="con-rij spellen">
		{#each spellen as [k, s], i (k)}
			{#snippet beeld()}<Achter spel={k} />{/snippet}
			<div class="con-spel" style:--acc={s.kleur}>
				<Tegel href="/admin/sets/spel/{k}" kantel {i} achter={beeld}>
					<b class:glitch={k === 'matrix'}>{s.naam}</b>
					<span class="uitleg">{s.uitleg}</span>
				</Tegel>
			</div>
		{/each}
	</div>

	<h2>Eigen spellen</h2>
	<div class="knoppen">
		<button type="button" class="con-btn" onclick={() => (samenstellen = true)}>
			<Icoon naam="plus" maat={19} />Stel een spel samen
		</button>
		<a class="con-btn2" href="/admin/bouwstenen"><Icoon naam="grip" maat={19} />Alle bouwstenen</a>
	</div>

	<h2>{data.laatst.length ? 'Laatst geopend' : 'Je sets'}</h2>
	{#if data.nieuwste.length}
		<SetLijst sets={data.laatst.length ? data.laatst : data.nieuwste} />
	{:else}
		<p class="con-leeg">Er is nog geen set. Kies hierboven M!XTER om er een te maken.</p>
	{/if}

	{#if samenstellen}
		<Paneel titel="Nieuw spel" sluit={() => (samenstellen = false)}>
			<p class="con-sub">
				Zelf een spel samenstellen kan nog niet in de app. Dit zijn de manieren waaruit je straks
				kiest.
			</p>
			{#each SPEELWIJZEN as w (w.naam)}
				<div class="con-regel">
					<div><strong>{w.naam}</strong><span class="con-sub">{w.uitleg}</span></div>
					<span class="con-pil">Komt later</span>
				</div>
			{/each}
		</Paneel>
	{/if}
</div>

<style>
	.spellen {
		--c: 3;
	}
	.con-spel {
		display: grid;
	}
	.glitch {
		text-shadow:
			2px 0 rgba(0, 229, 255, 0.75),
			-2px 0 rgba(255, 45, 170, 0.75);
	}
	.knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	@media (max-width: 1000px) {
		.spellen {
			--c: 2;
		}
		.con-spel:nth-child(3) {
			grid-column: 1/-1;
		}
	}
	@media (max-width: 640px) {
		.spellen {
			--c: 1;
			gap: 12px;
		}
		.con-spel:nth-child(3) {
			grid-column: auto;
		}
	}
</style>
