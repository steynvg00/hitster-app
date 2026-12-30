<script lang="ts">
	/** consent: één groot aanvinkvak. Waarde: true (of niets). */
	import { Check } from 'lucide-svelte';
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'consent'>; value: unknown } = $props();
</script>

<button
	type="button"
	role="checkbox"
	aria-checked={value === true}
	class="bi-opt"
	onclick={() => (value = value === true ? undefined : true)}
>
	<span class="bi-mark bi-mark--box" aria-hidden="true">
		{#if value === true}<Check size={18} strokeWidth={3.5} />{/if}
	</span>
	<span>{field.text}</span>
</button>
