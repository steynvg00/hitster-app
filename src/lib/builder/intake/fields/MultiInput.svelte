<script lang="ts">
	/** multi_choice: tegels met een vierkant vinkje. Waarde: string[]. */
	import { Check } from 'lucide-svelte';
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'multi_choice'>; value: unknown } = $props();

	const picked = $derived(Array.isArray(value) ? (value as string[]) : []);
	const max = $derived(field.max ?? field.options.length);

	function toggle(id: string) {
		if (picked.includes(id)) value = picked.filter((x) => x !== id);
		else if (picked.length < max) value = [...picked, id];
	}
</script>

{#if max < field.options.length}
	<p class="bi-hint">
		Kies er hooguit {max}.{picked.length ? ` Nog ${max - picked.length} over.` : ''}
	</p>
{/if}
<div class="bi-options" role="group" aria-labelledby="bi-q">
	{#each field.options as o (o.id)}
		{@const on = picked.includes(o.id)}
		<button
			type="button"
			class="bi-opt"
			aria-pressed={on}
			disabled={!on && picked.length >= max}
			onclick={() => toggle(o.id)}
		>
			<span class="bi-mark bi-mark--box" aria-hidden="true">
				{#if on}<Check size={18} strokeWidth={3.5} />{/if}
			</span>
			<span>{o.label}</span>
		</button>
	{/each}
</div>

<style>
	button:disabled {
		opacity: 0.5;
	}
</style>
