<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { heeftPunten, STAND, dag, duur, zin } from '$lib/console/uitslag';
	import { SPELLEN } from '$lib/console/spellen';
	import Balk from '$lib/components/console/Balk.svelte';
	import Banner from '$lib/components/console/Banner.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';

	let { data }: { data: PageData } = $props();
	const u = $derived(data.uitslag);
	const meeste = $derived(Math.max(1, ...u.teams.map((t) => t.score)));
</script>

<svelte:head><title>{u.naam} | M!XUP</title></svelte:head>

<div class="con-pg" style:--acc={SPELLEN.mixter.kleur}>
	<h1 class="sr-only">Uitslag van {u.naam}</h1>
	<Banner label={u.naam}>
		<span class="con-pil {STAND[u.stand][1]}">{STAND[u.stand][0]}</span>
		<b class="titel">{u.naam}</b>
		<span class="uitleg">
			{dag(u.op)}{#if u.minuten}, {duur(u.minuten)} gespeeld{/if}. {zin(u)}
		</span>
		<span class="knoppen">
			{#if u.stand === 'bezig'}
				<a class="con-btn" href="/admin/play"><Icoon naam="play" maat={19} />Terug naar het spel</a>
			{:else if u.kanVerder}
				<form method="POST" action="/admin?/runLastSet" use:enhance>
					<input type="hidden" name="set_id" value={u.id} />
					<input type="hidden" name="verder" value="1" />
					<button class="con-btn"><Icoon naam="play" maat={19} />Hervat</button>
				</form>
			{:else}
				<a class="con-btn" href="/admin/sets/{u.id}"><Icoon naam="play" maat={19} />Speel opnieuw</a
				>
			{/if}
		</span>
	</Banner>

	<div class="twee">
		<section>
			<h2>{u.stand === 'afgelopen' ? 'Eindstand' : 'Stand tot nu toe'}</h2>
			<ol>
				{#each u.teams as t (t.id)}
					<li>
						<i class:een={t.plek === 1 && t.score > 0}>{t.score > 0 ? t.plek : ''}</i>
						<div>
							<strong>{t.naam}</strong>
							<Balk deel={t.score / meeste} />
							<span class="namen">
								{#each t.spelers as n, i (i)}
									<a href="/admin/resultaten/vriend/{encodeURIComponent(n)}">{n}</a>
								{:else}
									<span>Geen namen bewaard</span>
								{/each}
							</span>
						</div>
						<b>{t.score}</b>
					</li>
				{/each}
			</ol>
			<p class="con-sub">In punten.</p>
		</section>
		<section>
			<h2>Waar is gescoord?</h2>
			{#if u.delen.length && heeftPunten(u)}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="schuif" tabindex="0" role="group" aria-label="Punten per onderdeel">
					<table>
						<thead>
							<tr
								><th scope="col">Onderdeel</th>{#each u.teams as t (t.id)}<th scope="col"
										>{t.naam}</th
									>{/each}</tr
							>
						</thead>
						<tbody>
							{#each u.delen as d, i (i)}
								{@const top = Math.max(...d.punten)}
								<tr>
									<th scope="row">{d.naam}</th>
									{#each d.punten as p, j (j)}<td class:top={top > 0 && p === top}>{p}</td>{/each}
								</tr>
							{/each}
						</tbody>
						<tfoot>
							<tr
								><th scope="row">Totaal</th>{#each u.teams as t (t.id)}<td>{t.score}</td>{/each}</tr
							>
						</tfoot>
					</table>
				</div>
			{:else}
				<p class="con-leeg">Van dit spel is alleen de eindstand bewaard.</p>
			{/if}
		</section>
	</div>
</div>

<style>
	.twee {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 34px;
	}
	ol li {
		display: flex;
		align-items: flex-start;
		gap: 14px;
		padding: 12px 0;
	}
	ol li + li {
		border-top: 1px solid var(--color-con-line);
	}
	li > i {
		width: 24px;
		color: var(--color-con-muted);
		font: 800 30px/1 var(--font-display);
	}
	li > .een {
		color: var(--color-con-warn);
	}
	li > div {
		display: grid;
		flex: 1;
		gap: 7px;
		min-width: 0;
	}
	li > b {
		min-width: 44px;
		font: 800 28px/1 var(--font-display);
		text-align: right;
	}
	strong {
		font-size: 16px;
		font-weight: 600;
		line-height: 1.3;
	}
	.namen {
		display: flex;
		flex-wrap: wrap;
		gap: 0 16px;
		margin-top: -5px;
		color: var(--color-con-muted);
		font-size: 14.5px;
	}
	.namen > * {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}
	.namen a {
		text-decoration: underline;
		text-decoration-color: rgba(229, 242, 255, 0.25);
		text-underline-offset: 4px;
	}
	.namen a:hover {
		color: #fff;
	}
	.schuif {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 15px;
	}
	th,
	td {
		padding: 11px 8px;
		border-top: 1px solid var(--color-con-line);
		font-variant-numeric: tabular-nums;
		text-align: right;
		white-space: nowrap;
	}
	th:first-child {
		padding-left: 0;
		font-weight: 500;
		text-align: left;
		white-space: normal;
	}
	thead th {
		border-top: 0;
		color: var(--color-con-muted);
		font-size: 14px;
		font-weight: 500;
		line-height: 1.2;
		vertical-align: bottom;
		white-space: normal;
	}
	td {
		color: var(--color-con-muted);
	}
	.top,
	tfoot :is(td, th) {
		color: var(--color-con-text);
		font-weight: 700;
	}
	@media (max-width: 1000px) {
		.twee {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
