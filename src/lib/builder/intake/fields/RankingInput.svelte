<script lang="ts">
	/**
	 * ranking: op volgorde zetten met pijltjes omhoog/omlaag (geen slepen:
	 * dat lukt niet iedereen). Waarde: string[] in de gekozen volgorde.
	 */
	import { ChevronDown, ChevronUp } from 'lucide-svelte';
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'ranking'>; value: unknown } = $props();

	const ids = $derived(field.items.map((i) => i.id));
	let order = $state<string[]>([]);
	let touched = $state(false);

	$effect.pre(() => {
		if (order.length) return;
		const v = Array.isArray(value) && value.length === ids.length ? (value as string[]) : null;
		order = v ? [...v] : [...ids];
		touched = !!v;
	});

	function move(i: number, d: -1 | 1) {
		const j = i + d;
		if (j < 0 || j >= order.length) return;
		const next = [...order];
		[next[i], next[j]] = [next[j], next[i]];
		order = next;
		touched = true;
		value = next;
	}

	function accept() {
		touched = true;
		value = [...order];
	}

	const labelOf = (id: string) => field.items.find((i) => i.id === id)?.label ?? id;
</script>

<ol class="bi-rank" aria-labelledby="bi-q">
	{#each order as id, i (id)}
		<li class="bi-rank__item">
			<span class="bi-rank__n" aria-hidden="true">{i + 1}</span>
			<span class="bi-rank__label">{labelOf(id)}</span>
			<button
				type="button"
				class="bi-btn bi-btn--secondary bi-rank__btn"
				aria-label="{labelOf(id)} omhoog"
				disabled={i === 0}
				onclick={() => move(i, -1)}><ChevronUp size={26} strokeWidth={3} /></button
			>
			<button
				type="button"
				class="bi-btn bi-btn--secondary bi-rank__btn"
				aria-label="{labelOf(id)} omlaag"
				disabled={i === order.length - 1}
				onclick={() => move(i, 1)}><ChevronDown size={26} strokeWidth={3} /></button
			>
		</li>
	{/each}
</ol>
{#if !touched}
	<button type="button" class="bi-btn bi-btn--plain" onclick={accept}>Deze volgorde is goed</button>
{/if}

<style>
	.bi-rank {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bi-rank__item {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 60px;
		padding: 6px 6px 6px 12px;
		border: 2px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 0.75);
		background: var(--b-input);
		color: var(--b-input-text);
		font-weight: 600;
	}
	.bi-rank__n {
		flex: none;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--b-mark);
		color: var(--b-on-primary);
		font-weight: 800;
	}
	.bi-rank__label {
		flex: 1;
		min-width: 0;
	}
	.bi-rank__btn {
		flex: none;
		padding: 0;
		width: 52px;
	}
</style>
