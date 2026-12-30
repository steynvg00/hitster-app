<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { PageData, ActionData } from './$types';
	import { formatTimer } from '$lib/challenge-timer';
	import { CHALLENGE_TYPES } from '$lib/variants';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { SOORTEN, soortNaam } from '$lib/console/challenge-soorten';
	import { BIBLIOTHEEK } from '$lib/console/nav';
	import SoortLogo from '$lib/components/console/SoortLogo.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Tabs from '$lib/components/console/Tabs.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const bewaar = new Bewaar();
	let maken = $state(false);

	const STAND: Record<string, [string, string]> = {
		draft: ['Concept', 'let-op'],
		active: ['Klaar', 'aan'],
		completed: ['Afgelopen', '']
	};
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;

	function zet(sleutel: string, waarde: string) {
		const u = new URL(location.href);
		if (waarde) u.searchParams.set(sleutel, waarde);
		else u.searchParams.delete(sleutel);
		goto(`${u.pathname}${u.search}`, { replaceState: true, noScroll: true, keepFocus: true });
	}
	let wacht: ReturnType<typeof setTimeout>;
	function typ(v: string) {
		clearTimeout(wacht);
		wacht = setTimeout(() => zet('q', v), 300);
	}
	const gefilterd = $derived(
		!!(data.q || data.typeFilter || data.statusFilter || data.hasTabsFilter !== 'all')
	);
</script>

<svelte:head><title>Challenges | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Challenges</h1>
	<Tabs tabs={BIBLIOTHEEK} nu="/admin/challenges" label="Bibliotheek" />
	{#if bewaar.fout || form?.error}
		<p class="con-fout" role="alert">{bewaar.fout || form?.error}</p>
	{/if}

	<div class="balk">
		<input
			class="con-in zoek"
			type="search"
			placeholder="Zoek een challenge"
			aria-label="Zoek een challenge"
			value={data.q}
			oninput={(e) => typ(e.currentTarget.value)}
		/>
		<select
			class="con-in"
			aria-label="Soort"
			value={data.typeFilter}
			onchange={(e) => zet('type', e.currentTarget.value)}
		>
			<option value="">Alle soorten</option>
			{#each CHALLENGE_TYPES as t (t)}<option value={t}>{SOORTEN[t].naam}</option>{/each}
		</select>
		<select
			class="con-in"
			aria-label="Status"
			value={data.statusFilter}
			onchange={(e) => zet('status', e.currentTarget.value)}
		>
			<option value="">Elke status</option>
			{#each Object.entries(STAND) as [k, [t]] (k)}<option value={k}>{t}</option>{/each}
		</select>
		<select
			class="con-in"
			aria-label="Nummers"
			value={data.hasTabsFilter}
			onchange={(e) => zet('has_tabs', e.currentTarget.value)}
		>
			<option value="all">Met en zonder nummers</option>
			<option value="yes">Met nummers</option>
			<option value="no">Zonder nummers</option>
		</select>
		<select
			class="con-in"
			aria-label="Volgorde"
			value={data.sort}
			onchange={(e) => zet('sort', e.currentTarget.value)}
		>
			<option value="created_desc">Nieuwste eerst</option>
			<option value="created_asc">Oudste eerst</option>
			<option value="name_asc">Naam A tot Z</option>
			<option value="name_desc">Naam Z tot A</option>
			<option value="type_asc">Op soort</option>
		</select>
		<button type="button" class="con-btn" onclick={() => (maken = true)}>
			<Icoon naam="plus" maat={19} />Nieuwe challenge
		</button>
	</div>

	{#if data.challenges.length}
		<ul class="con-lijst">
			{#each data.challenges as c, i (c.id)}
				{@const [stand, kleur] = STAND[c.status] ?? [c.status, '']}
				<li>
					<Tegel i={Math.min(i, 8)} knop>
						<a class="open" href="/admin/challenges/{c.id}">
							<span class="logo"><SoortLogo soort={c.variant} /></span>
							<span class="con-tekst">
								<strong>{c.title}</strong>
								<span class="con-sub">
									{#if c.stage_label}{c.stage_label},
									{/if}{aantal(c.tabCount, 'onderdeel', 'onderdelen')}{#if c.timer_seconds}, {formatTimer(
											c.timer_seconds
										)}{/if}{#if c.submissionCount}, {c.submissionCount} keer ingeleverd{/if}
								</span>
							</span>
							<span class="con-pil {kleur}">{stand}</span>
						</a>
						<form method="POST" action="?/delete" use:enhance={bewaar.stuur()}>
							<input type="hidden" name="id" value={c.id} />
							<button
								class="rond"
								aria-label="Verwijder {c.title}"
								onclick={(e) => {
									if (!confirm(`${c.title} verwijderen?`)) e.preventDefault();
								}}><Icoon naam="x" maat={19} /></button
							>
						</form>
					</Tegel>
				</li>
			{/each}
		</ul>
	{:else if gefilterd}
		<p class="con-leeg">Geen challenge gevonden. <a href="/admin/challenges">Laat alles zien</a></p>
	{:else}
		<p class="con-leeg">Er is nog geen challenge. Maak er een met de knop Nieuwe challenge.</p>
	{/if}

	{#snippet soort(slug: string, naam: string, uitleg: string)}
		<form method="POST" action="?/createChallenge" use:enhance={bewaar.stuur()}>
			<input type="hidden" name="type" value={slug} />
			<button class="soort" disabled={bewaar.bezig > 0}>
				<span class="logo"><SoortLogo soort={slug} /></span>
				<span class="con-tekst">
					<strong>{naam}</strong><span class="con-sub">{uitleg}</span>
				</span>
				<Icoon naam="right" maat={20} />
			</button>
		</form>
	{/snippet}
	{#if maken}
		<Paneel titel="Welke soort wordt het?" sluit={() => (maken = false)} {bewaar}>
			{#each CHALLENGE_TYPES as t (t)}{@render soort(t, soortNaam(t), SOORTEN[t].uitleg)}{/each}
			{@render soort('instrument', 'Instrument', 'De artiest raden aan een geluid')}
		</Paneel>
	{/if}
</div>

<style>
	.balk {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-bottom: 16px;
	}
	.balk .con-in {
		flex: 1 1 150px;
		width: auto;
	}
	.balk .zoek {
		flex: 3 1 260px;
	}
	.con-lijst :global(.vlak) {
		--pad: 0 12px 0 0;
		gap: 4px;
	}
	.open {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 16px;
		min-width: 0;
		min-height: 74px;
		padding: 12px 0 12px 16px;
	}
	.logo {
		display: grid;
		flex: none;
		place-items: center;
		width: 96px;
		height: 44px;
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
	.soort {
		display: flex;
		align-items: center;
		gap: 16px;
		width: 100%;
		min-height: 72px;
		padding: 10px 0;
		border-top: 1px solid var(--color-con-line);
		text-align: left;
		cursor: pointer;
	}
	.con-leeg a {
		color: var(--acc);
		text-decoration: underline;
	}
	@media (hover: hover) and (pointer: fine) {
		.soort:hover strong {
			color: var(--acc);
		}
	}
	@media (max-width: 640px) {
		.logo {
			width: 66px;
		}
		.open {
			gap: 12px;
		}
		.balk .con-btn {
			flex: 1 1 100%;
		}
	}
</style>
