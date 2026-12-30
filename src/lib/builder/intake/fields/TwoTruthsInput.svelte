<script lang="ts">
	/** two_truths: drie stellingen, daarna aantikken welke de leugen is. */
	import type { FieldOf } from '../types';

	let { value = $bindable() }: { field: FieldOf<'two_truths'>; value: unknown } = $props();

	const start = value as { statements?: string[]; lie?: number } | undefined;
	let st = $state<string[]>([0, 1, 2].map((i) => start?.statements?.[i] ?? ''));
	let lie = $state<number | null>(typeof start?.lie === 'number' ? start.lie : null);

	$effect(() => {
		const any = st.some((s) => s.trim());
		value = any ? { statements: [...st], lie } : undefined;
	});
</script>

<div class="bi-stack">
	{#each [0, 1, 2] as i (i)}
		<div class="bi-truth" class:bi-truth--lie={lie === i}>
			<label class="bi-label" for="bi-tt-{i}">Stelling {i + 1}</label>
			<textarea
				id="bi-tt-{i}"
				class="bi-input bi-input--klein"
				rows="2"
				maxlength="160"
				bind:value={st[i]}
			></textarea>
		</div>
	{/each}
	<p class="bi-label" id="bi-tt-lie">Welke is de leugen?</p>
	<div class="bi-options bi-tt__pick" role="radiogroup" aria-labelledby="bi-tt-lie">
		{#each [0, 1, 2] as i (i)}
			<button
				type="button"
				role="radio"
				aria-checked={lie === i}
				class="bi-opt bi-opt--center"
				onclick={() => (lie = i)}
			>
				{i + 1}
			</button>
		{/each}
	</div>
</div>

<style>
	.bi-tt__pick {
		grid-template-columns: repeat(3, 1fr);
	}
	.bi-truth--lie :global(textarea) {
		border-color: var(--b-mark);
		box-shadow: inset 0 0 0 2px var(--b-mark);
	}
	.bi-truth--lie .bi-label::after {
		content: ' · de leugen';
		color: var(--b-accent);
	}
</style>
