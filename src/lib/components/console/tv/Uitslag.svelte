<script lang="ts">
	// De tussenstand of het podium op de tv.
	import type { Snippet } from 'svelte';
	import Icoon from '../Icoon.svelte';
	type Rij = { id: string; naam: string; punten: number | null; plek: number };
	let {
		lijst,
		podium = false,
		tekst,
		merk
	}: {
		/** Van hoog naar laag. */
		lijst: Rij[];
		podium?: boolean;
		/** Zet de punten in woorden, voor onder de naam op het podium. */
		tekst: (punten: number) => string;
		/** Het teken van een team, een stip of een afbeelding. */
		merk: Snippet<[Rij]>;
	} = $props();
</script>

{#if podium}
	<div class="podium">
		<span class="confetti">
			{#each { length: 26 }, i (i)}
				<i
					style:left="{i * 3.9}%"
					style:--t="{((i * 0.37) % 2.4).toFixed(2)}s"
					style:--k={['#ff5bbd', '#00e5ff', '#ffc24b', '#8df03c'][i % 4]}
				></i>
			{/each}
		</span>
		{#each [1, 0, 2] as i (i)}
			{@const t = lijst[i]}
			{#if t}
				<div class="p{i + 1}">
					<span>
						{#if i === 0}<em><Icoon naam="kroon" /></em>{/if}
						{@render merk(t)}
						<strong>{t.naam}</strong><small>{tekst(t.punten ?? 0)}</small>
					</span>
					<b>{t.plek}</b>
				</div>
			{:else}<div></div>{/if}
		{/each}
	</div>
{:else}
	<div class="stand">
		<h4>Tussenstand</h4>
		{#each lijst as t (t.id)}
			<div>
				<i>{t.plek}</i>{@render merk(t)}<span>{t.naam}</span><b>{t.punten}</b>
			</div>
		{/each}
	</div>
{/if}

<style>
	h4 {
		margin: 0;
		font: 800 7.4cqw/1 var(--font-display);
		text-wrap: balance;
		text-shadow: 0 0.3cqw 1.6cqw rgba(5, 3, 20, 0.8);
	}
	i,
	em {
		font-style: normal;
	}
	.stand,
	.podium {
		position: absolute;
		inset: 0;
	}
	.stand {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1.1cqw;
		padding: 3.4cqw 9cqw;
		background: rgba(10, 6, 30, 0.5);
	}
	.stand h4 {
		margin-bottom: 0.6cqw;
		font-size: 6cqw;
	}
	.stand > div {
		display: flex;
		align-items: center;
		gap: 2.2cqw;
		min-height: 6.4cqw;
		padding: 0.7cqw 2.2cqw;
		border-radius: 1.4cqw;
		background: rgba(53, 42, 112, 0.82);
		font-size: 3.5cqw;
		font-weight: 600;
	}
	.stand span {
		flex: 1;
	}
	.stand i,
	.stand b {
		font: 800 5cqw/1 var(--font-display);
	}
	.stand i {
		width: 3.4cqw;
	}

	.podium {
		display: grid;
		grid-template-columns: repeat(3, 25cqw);
		align-items: end;
		justify-content: center;
		gap: 1cqw;
		background:
			radial-gradient(60% 70% at 50% 20%, rgba(255, 255, 255, 0.1), transparent),
			rgba(10, 6, 30, 0.5);
	}
	.podium > div {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.podium > div > span {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.9cqw;
		padding-bottom: 1.2cqw;
		animation: op 0.7s var(--ease-con) backwards;
		animation-delay: calc(var(--w) + 0.4s);
	}
	.podium > div > b {
		display: grid;
		place-items: center;
		width: 100%;
		border-radius: 1.2cqw 1.2cqw 0 0;
		background: linear-gradient(180deg, #5a48b5, #241c50);
		box-shadow: inset 0 0.3cqw 0 rgba(255, 255, 255, 0.4);
		font: 800 9cqw/1 var(--font-display);
		transform-origin: 50% 100%;
		animation: groei 0.8s var(--ease-con) backwards;
		animation-delay: var(--w);
	}
	.p1 {
		--w: 2s;
	}
	.p2 {
		--w: 1.1s;
	}
	.p3 {
		--w: 0.2s;
	}
	.podium .p1 > b {
		height: 23cqw;
		background: linear-gradient(180deg, #ffc24b, #8a4a12);
		color: #241404;
	}
	.podium .p2 > b {
		height: 16cqw;
	}
	.podium .p3 > b {
		height: 11cqw;
	}
	.podium strong {
		font: 800 4cqw/1 var(--font-display);
	}
	.podium small {
		font-size: 2.4cqw;
	}
	.podium em :global(svg) {
		width: 6cqw;
		height: 6cqw;
		color: #ffc24b;
	}
	.confetti {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.confetti i {
		position: absolute;
		top: -4%;
		width: 1cqw;
		height: 1.8cqw;
		background: var(--k);
		opacity: 0.9;
		animation: valt 3.6s linear calc(2.6s + var(--t)) infinite backwards;
	}
	@keyframes groei {
		from {
			transform: scaleY(0);
		}
	}
	@keyframes op {
		from {
			opacity: 0;
			transform: translateY(5cqw);
		}
	}
	@keyframes valt {
		from {
			transform: translateY(-5cqw) rotate(0);
		}
		to {
			transform: translateY(64cqw) rotate(560deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.confetti {
			display: none;
		}
	}
</style>
