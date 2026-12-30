<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { BIBLIOTHEEK } from '$lib/console/nav';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Tabs from '$lib/components/console/Tabs.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data }: { data: PageData } = $props();
	type Tag = (typeof data.tags)[number];

	const SOORT: Record<string, string> = {
		challenge: 'Opent een challenge',
		hint: 'Geeft een hint',
		challenge_unlock: 'Slot van een challenge',
		team_identity: 'Hoort bij een team',
		team_entry: 'Meedoen met een team'
	};
	const hoortBij = (t: Tag) =>
		t.challenge_id
			? { tekst: t.challenge_title ?? 'Challenge', href: `/admin/challenges/${t.challenge_id}` }
			: t.team_color
				? { tekst: `Team ${t.team_color}`, href: null }
				: null;

	const bewaar = new Bewaar();
	let zoek = $state('');
	const gefilterd = $derived(!!(data.slugFilter || data.teamFilter || data.purposeFilter));
	const zichtbaar = $derived(
		data.tags.filter((t) =>
			`${t.slug} ${SOORT[t.purpose] ?? ''} ${hoortBij(t)?.tekst ?? ''}`
				.toLowerCase()
				.includes(zoek.trim().toLowerCase())
		)
	);
</script>

<svelte:head><title>NFC-tags | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">NFC-tags</h1>
	<Tabs tabs={BIBLIOTHEEK} nu="/admin/nfc-tags" label="Bibliotheek" />
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<div class="balk">
		<input
			class="con-in"
			type="search"
			placeholder="Zoek een tag, challenge of team"
			aria-label="Zoek een tag"
			bind:value={zoek}
		/>
		{#if gefilterd}<a class="con-btn2" href="/admin/nfc-tags">Laat alle tags zien</a>{/if}
	</div>

	{#if zichtbaar.length}
		<ul class="con-lijst">
			{#each zichtbaar as t, i (t.id)}
				{@const bij = hoortBij(t)}
				<li>
					<Tegel i={Math.min(i, 8)}>
						<span class="con-ic"><Icoon naam="tag" /></span>
						<span class="con-tekst">
							<strong>{t.slug}</strong>
							<span class="con-sub">
								{SOORT[t.purpose] ?? t.purpose}{#if bij}:
									{#if bij.href}<a href={bij.href}>{bij.tekst}</a>{:else}{bij.tekst}{/if}
								{:else}. Hoort nergens meer bij.{/if}
							</span>
						</span>
						<form method="POST" action="?/delete" use:enhance={bewaar.stuur()}>
							<input type="hidden" name="id" value={t.id} />
							<button
								class="rond"
								aria-label="Verwijder {t.slug}"
								onclick={(e) => {
									if (
										!confirm(`De tag ${t.slug} verwijderen? Dit kan niet ongedaan worden gemaakt.`)
									)
										e.preventDefault();
								}}><Icoon naam="x" maat={19} /></button
							>
						</form>
					</Tegel>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="con-leeg">
			{data.tags.length || gefilterd
				? 'Geen tag gevonden.'
				: 'Er zijn nog geen tags. Je maakt ze bij een challenge of in een set.'}
		</p>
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
		flex: 1 1 220px;
		width: auto;
	}
	.con-sub a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.con-sub a:hover {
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
</style>
