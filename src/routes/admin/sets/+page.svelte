<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, Snapshot } from './$types';
	import { setPresets } from '$lib/presets/setPresets';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { soortIcoon, soortVan } from '$lib/console/set-soorten';
	import CodeAchtergrond from '$lib/components/console/CodeAchtergrond.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data }: { data: PageData } = $props();

	const bewaar = new Bewaar();
	let kiezen = $state(false);
	let filter = $state({ zoek: '', stand: '', soort: '', volgorde: 'nieuw' });
	export const snapshot: Snapshot<typeof filter> = {
		capture: () => $state.snapshot(filter),
		restore: (v) => (filter = v)
	};

	const STANDEN = [
		['', 'Alle'],
		['active', 'Open'],
		['inactive', 'Dicht']
	];
	const FASE = { joining: 'Spelers kunnen meedoen', playing: 'Spel loopt', recap: 'Recap' };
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
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
	const wis = () => (filter = { zoek: '', stand: '', soort: '', volgorde: filter.volgorde });
</script>

<svelte:head><title>Create | M!XUP</title></svelte:head>

{#snippet code()}<CodeAchtergrond />{/snippet}
{#snippet winterberg()}<img class="beeld" src="/console/treasure-hunt.webp" alt="" />{/snippet}
{#snippet matrix()}<img class="beeld" src="/console/matrix.webp" alt="" />{/snippet}

<div class="con-pg" style:--acc="#ff5bbd">
	<h1 class="sr-only">Create</h1>

	<div class="con-rij spellen">
		<Tegel href="#sets" kantel achter={code}>
			<b>M!XTER</b>
			<span class="sub">Raad het nummer, scan de borden</span>
		</Tegel>
		<Tegel i={1} achter={winterberg} class="later">
			<span class="con-pil">Nog niet in de app</span>
			<b>Treasure Hunt</b>
			<span class="sub">Reis over het bord en vind de schat</span>
		</Tegel>
		<Tegel i={2} achter={matrix} class="later">
			<span class="con-pil">Nog niet in de app</span>
			<b>The Matr!x of Madness</b>
			<span class="sub">Vriendenweekend 2027 in vijf chapters</span>
		</Tegel>
	</div>

	<h2 id="sets">Sets van M!XTER</h2>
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
		<select class="con-in" aria-label="Soort" bind:value={filter.soort}>
			<option value="">Alle soorten</option>
			{#each soorten as s (s.slug)}<option value={s.slug}>{s.name}</option>{/each}
		</select>
		<select class="con-in" aria-label="Volgorde" bind:value={filter.volgorde}>
			<option value="nieuw">Nieuwste eerst</option>
			<option value="oud">Oudste eerst</option>
			<option value="naam">Op naam</option>
		</select>
		<button type="button" class="con-btn" onclick={() => (kiezen = true)}>
			<Icoon naam="plus" maat={19} />Nieuwe set
		</button>
	</div>

	{#if zichtbaar.length}
		<ul class="lijst">
			{#each zichtbaar as s, i (s.id)}
				{@const soort = soortVan(s.preset_slug)}
				{@const Beeld = soortIcoon(soort.icon)}
				<li>
					<Tegel href="/admin/sets/{s.id}" i={Math.min(i, 8)}>
						<span class="ic"><Beeld size={21} /></span>
						<span class="tekst">
							<strong>{s.name}</strong>
							<span class="con-sub">
								{soort.name}, {aantal(s.team_count, 'team', 'teams')}, {aantal(
									s.challenge_count,
									'challenge',
									'challenges'
								)}{#if s.player_count}, {aantal(s.player_count, 'speler', 'spelers')}{/if}
							</span>
							{#if s.description}<span class="con-sub om">{s.description}</span>{/if}
						</span>
						{#if s.status === 'active'}
							<span class="con-pil {s.play_state === 'playing' ? 'aan' : 'let-op'}">
								{FASE[s.play_state as keyof typeof FASE] ?? 'Open'}
							</span>
						{/if}
					</Tegel>
				</li>
			{/each}
		</ul>
	{:else if data.sets.length}
		<p class="leeg">
			Geen set gevonden. <button type="button" onclick={wis}>Laat alles zien</button>
		</p>
	{:else}
		<p class="leeg">Er is nog geen set. Maak er een met de knop Nieuwe set.</p>
	{/if}

	{#if kiezen}
		<Paneel titel="Waarmee wil je beginnen?" sluit={() => (kiezen = false)} {bewaar}>
			{#each setPresets as p (p.slug)}
				{@const Beeld = soortIcoon(p.icon)}
				<form method="POST" action="?/createFromPreset" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="slug" value={p.slug} />
					<button class="soort" disabled={p.status !== 'ready' || bewaar.bezig > 0}>
						<span class="ic"><Beeld size={21} /></span>
						<span class="tekst">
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
	.spellen {
		--c: 3;
	}
	.spellen :global(.vlak) {
		min-height: 236px;
		justify-content: flex-end;
	}
	.spellen b {
		font: 800 30px/1 var(--font-display);
	}
	.spellen .sub {
		margin-top: 6px;
		color: #dfe8ff;
		font-size: 14.5px;
	}
	.spellen .con-pil {
		position: absolute;
		top: 14px;
		left: 14px;
	}
	.beeld {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(0.55) brightness(0.6);
		mask: linear-gradient(#000 45%, rgba(0, 0, 0, 0.3));
	}
	#sets {
		scroll-margin-top: 24px;
	}
	.balk {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin-bottom: 18px;
	}
	.zoek {
		flex: 1 1 200px;
		width: auto;
	}
	.balk select {
		width: auto;
	}
	.lijst {
		display: grid;
		gap: 12px;
	}
	.lijst :global(.vlak) {
		--pad: 15px 18px;
		flex-direction: row;
		align-items: center;
		gap: 16px;
	}
	.ic {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-con-sm);
		background: color-mix(in srgb, var(--acc) 17%, transparent);
		color: var(--acc);
	}
	.tekst {
		flex: 1;
		min-width: 0;
	}
	.tekst strong {
		display: block;
		font-size: 17.5px;
		font-weight: 600;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	.om {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.leeg {
		padding: 26px 0;
		color: var(--color-con-muted);
	}
	.leeg button {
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
		.spellen {
			--c: 2;
			gap: 12px;
		}
		.spellen > :global(:first-child) {
			grid-column: 1 / -1;
		}
		.spellen :global(.later .vlak) {
			--pad: 14px;
			min-height: 170px;
		}
		.spellen :global(.later b) {
			font-size: 23px;
		}
		.spellen :global(.later .con-pil) {
			top: 10px;
			left: 10px;
			height: 27px;
			padding: 0 10px;
			font-size: 12.5px;
		}
		.spellen :global(.later .sub) {
			display: none;
		}
		.balk .con-btn,
		.balk .con-keuze {
			flex: 1 1 100%;
		}
		.balk .con-keuze button {
			flex: 1;
		}
		.balk select {
			flex: 1 1 40%;
		}
		.lijst :global(.vlak) {
			flex-wrap: wrap;
		}
		.lijst .con-pil {
			margin-left: 60px;
		}
	}
</style>
