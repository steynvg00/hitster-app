<script lang="ts">
	// Grote banner van M!XTER. Zet er een .titel, .uitleg en .knoppen in.
	import type { Snippet } from 'svelte';
	import CodeAchtergrond from './CodeAchtergrond.svelte';
	import Tegel from './Tegel.svelte';
	let {
		label,
		laag = false,
		children
	}: { label: string; laag?: boolean; children: Snippet } = $props();
</script>

{#snippet code()}<CodeAchtergrond breed />{/snippet}

<section class="banner" class:laag style:--acc="#ff5bbd" aria-label={label}>
	<Tegel achter={code}>{@render children()}</Tegel>
</section>

<style>
	.banner {
		--pad: 28px;
		--hoog: 300px;
		display: grid;
		margin-bottom: 18px;
	}
	.banner.laag {
		--hoog: 236px;
	}
	.banner :global {
		.vlak {
			min-height: var(--hoog);
			justify-content: flex-end;
			align-items: flex-start;
		}
		.con-pil {
			position: absolute;
			top: 18px;
			left: 18px;
		}
		.titel {
			max-width: 100%;
			font: 800 46px/1 var(--font-display);
			overflow-wrap: anywhere;
		}
		.uitleg {
			display: block;
			margin-top: 5px;
			color: #dfe8ff;
			font-size: 15px;
		}
		.uitleg strong {
			font-variant-numeric: tabular-nums;
			color: #fff;
		}
		.uitleg .krap {
			color: var(--color-con-danger);
		}
		.knoppen {
			position: relative;
			z-index: 4;
			display: flex;
			flex-wrap: wrap;
			gap: 10px;
			margin-top: 18px;
		}
	}
	/* in de lage banner staat de pil boven de naam, anders vallen ze over elkaar */
	.laag :global(.con-pil) {
		position: static;
		margin-bottom: 12px;
	}
	@media (max-width: 640px) {
		.banner,
		.banner.laag {
			--pad: 20px;
			--hoog: 390px;
		}
		.banner :global(.titel) {
			font-size: 36px;
		}
	}
</style>
