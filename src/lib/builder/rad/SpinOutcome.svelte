<script lang="ts">
	/** De uitslag van een draai: icoon, titel, uitleg. iPad (kaart) en TV (groot). */
	import type { Segment } from './types';

	let {
		segment,
		team = null,
		big = false,
		children
	}: {
		segment: Segment;
		team?: string | null;
		big?: boolean;
		children?: import('svelte').Snippet;
	} = $props();
</script>

<div class="out" class:out--big={big} role="status">
	<div class="out__ic">
		{#if segment.icon}
			<img src={segment.icon} alt="" />
		{:else}
			<b>{segment.label}</b>
		{/if}
	</div>
	<div class="out__txt">
		{#if team}<p class="out__team">{team}</p>{/if}
		<h3>{segment.title}</h3>
		<p>{segment.text}</p>
		{#if segment.note}<small>{segment.note}</small>{/if}
	</div>
	{#if children}<div class="out__act">{@render children()}</div>{/if}
</div>

<style>
	.out {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 18px;
		align-items: center;
		background: var(--b-input);
		color: var(--b-input-text);
		border: 3px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 1.5);
		padding: 16px 20px;
		box-shadow: var(--b-shadow);
		font-family: var(--b-font-body);
		animation: rise 320ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
	}
	.out__ic {
		width: 76px;
		height: 76px;
		display: grid;
		place-items: center;
	}
	.out__ic img {
		max-width: 100%;
		max-height: 100%;
	}
	.out__ic b {
		font: 800 44px/1 var(--b-font-heading);
	}
	h3 {
		margin: 0;
		font: 800 26px/1.15 var(--b-font-heading);
	}
	p {
		margin: 4px 0 0;
		font-size: 19px;
		line-height: 1.35;
	}
	.out__team {
		margin: 0 0 2px;
		font: 700 15px/1 var(--b-font-heading);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.75;
	}
	small {
		display: block;
		margin-top: 6px;
		font-size: 16px;
		opacity: 0.8;
	}
	.out--big {
		gap: 36px;
		padding: 32px 44px;
		border-width: 5px;
	}
	.out--big .out__ic {
		width: 170px;
		height: 170px;
	}
	.out--big .out__ic b {
		font-size: 110px;
	}
	.out--big h3 {
		font-size: 64px;
	}
	.out--big p {
		font-size: 34px;
	}
	.out--big .out__team {
		font-size: 30px;
	}
	.out--big small {
		font-size: 26px;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(18px) scale(0.97);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.out {
			animation: none;
		}
	}
</style>
