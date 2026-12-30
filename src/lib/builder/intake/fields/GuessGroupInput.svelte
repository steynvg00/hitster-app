<script lang="ts">
	/** guess_group: eerst je eigen antwoord, dan wat je denkt dat de groep zegt. */
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'guess_group'>; value: unknown } = $props();

	const start = value as { own?: string; guess?: string } | undefined;
	let own = $state<string | undefined>(start?.own);
	let guess = $state<string | undefined>(start?.guess);
	$effect(() => {
		value = own || guess ? { own, guess } : undefined;
	});
</script>

{#each [{ key: 'own', label: field.ownLabel ?? 'Wat vind jij?' }, { key: 'guess', label: field.guessLabel ?? 'Wat zegt de meerderheid?' }] as part (part.key)}
	<p class="bi-label" id="bi-gg-{part.key}">{part.label}</p>
	<div class="bi-options bi-options--two" role="radiogroup" aria-labelledby="bi-gg-{part.key}">
		{#each field.options as o (o.id)}
			{@const on = (part.key === 'own' ? own : guess) === o.id}
			<button
				type="button"
				role="radio"
				aria-checked={on}
				class="bi-opt bi-opt--center"
				onclick={() => (part.key === 'own' ? (own = o.id) : (guess = o.id))}>{o.label}</button
			>
		{/each}
	</div>
{/each}
