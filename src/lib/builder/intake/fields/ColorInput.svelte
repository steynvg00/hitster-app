<script lang="ts">
	/** color: grote kleurvlakken; waarde '#rrggbb'. */
	import { Check } from 'lucide-svelte';
	import { DEFAULT_SWATCHES } from '../fields';
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'color'>; value: unknown } = $props();
	const swatches = $derived(field.swatches ?? DEFAULT_SWATCHES);

	// licht of donker vinkje, afhankelijk van de kleur
	function ink(hex: string) {
		const n = parseInt(hex.slice(1), 16);
		const l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
		return l > 150 ? '#111' : '#fff';
	}
</script>

<div class="bi-colors" role="radiogroup" aria-labelledby="bi-q">
	{#each swatches as c (c)}
		<button
			type="button"
			role="radio"
			aria-checked={value === c}
			aria-label="Kleur {c}"
			class="bi-color"
			style="background: {c}; color: {ink(c)}"
			onclick={() => (value = c)}
		>
			{#if value === c}<Check size={30} strokeWidth={4} />{/if}
		</button>
	{/each}
</div>

<style>
	.bi-colors {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
		gap: 10px;
	}
	.bi-color {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		min-height: 64px;
		border: 3px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 0.75);
		cursor: pointer;
	}
	.bi-color[aria-checked='true'] {
		border-color: var(--b-accent);
		box-shadow: 0 0 0 3px var(--b-accent);
	}
	.bi-color:focus-visible {
		outline: 3px solid var(--b-accent);
		outline-offset: 3px;
	}
</style>
