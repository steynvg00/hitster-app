<script lang="ts">
	// De stand tijdens het spel en in de recap. Tik een team aan voor meer.
	import type { Snippet } from 'svelte';
	import Icoon from '../Icoon.svelte';
	let {
		teams,
		kroon,
		open,
		knoppen,
		onder
	}: {
		teams: { id: string; naam: string; punten: number; onthuld?: boolean }[];
		kroon: string | null;
		open?: (team: string) => void;
		knoppen?: Snippet;
		onder?: Snippet;
	} = $props();
	const rij = $derived([...teams].sort((a, b) => b.punten - a.punten));
	const top = $derived(Math.max(1, rij[0]?.punten ?? 0));
	const plek = (p: number) => 1 + rij.filter((t) => t.punten > p).length;
</script>

{#snippet regel(t: (typeof rij)[number])}
	<i>{plek(t.punten)}</i>
	<span class="team">
		<span class="naam">
			{t.naam}
			{#if t.id === kroon}
				<span class="kroon" role="img" aria-label="Heeft de kroon">
					<Icoon naam="kroon" maat={17} />
				</span>
			{/if}
			{#if t.onthuld}<small><Icoon naam="check" maat={14} />Onthuld</small>{/if}
		</span>
		<span class="balk"><span style:width="{(Math.max(0, t.punten) / top) * 100}%"></span></span>
	</span>
	<b>{t.punten}</b>
{/snippet}

<section class="con-kaart">
	<div class="kop">
		<h3>Stand</h3>
		{@render knoppen?.()}
	</div>
	<ol>
		{#each rij as t (t.id)}
			<li>
				{#if open}
					<button type="button" class="rij" onclick={() => open(t.id)}>{@render regel(t)}</button>
				{:else}<div class="rij">{@render regel(t)}</div>{/if}
			</li>
		{/each}
	</ol>
	{@render onder?.()}
</section>

<style>
	.kop {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 50px;
	}
	li + li {
		border-top: 1px solid var(--color-con-line);
	}
	.rij {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		min-height: 57px;
		padding: 8px;
		text-align: left;
	}
	button.rij {
		border-radius: 10px;
		cursor: pointer;
	}
	i {
		min-width: 14px;
		color: var(--color-con-muted);
		font: 800 21px/1 var(--font-display);
	}
	li:first-child i {
		color: var(--color-con-warn);
	}
	.team {
		flex: 1;
		min-width: 0;
	}
	.naam {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 500;
	}
	.kroon {
		display: inline-flex;
		color: var(--color-con-warn);
	}
	small {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--color-con-ok);
		font-size: 13px;
	}
	.balk {
		display: block;
		overflow: hidden;
		height: 8px;
		margin-top: 7px;
		border-radius: 4px;
		background: rgba(229, 242, 255, 0.1);
	}
	.balk span {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--acc);
		transition: width 0.6s var(--ease-con);
	}
	b {
		min-width: 34px;
		font: 800 24px/1 var(--font-display);
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	@media (hover: hover) and (pointer: fine) {
		button.rij:hover {
			background: rgba(229, 242, 255, 0.06);
		}
	}
</style>
