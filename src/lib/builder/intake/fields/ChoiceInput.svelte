<script lang="ts">
	/**
	 * Eén keuze: choice, binary, image_choice, pick_person, prediction en
	 * never_have_i. Grote tegels met een rondje; "Iets anders" krijgt een
	 * tekstvak eronder. Waarde: {id, other?}; bij personen het id, bij
	 * never_have_i true/false.
	 */
	import { Check } from 'lucide-svelte';
	import { YES_NO } from '../fields';
	import type { Field, Option, Person } from '../types';

	let {
		field,
		value = $bindable(),
		people = [],
		selfId = null
	}: { field: Field; value: unknown; people?: Person[]; selfId?: string | null } = $props();

	const kind = $derived(
		field.type === 'pick_person' || field.type === 'prediction'
			? 'person'
			: field.type === 'never_have_i'
				? 'bool'
				: 'option'
	);

	const options: Option[] = $derived.by(() => {
		if (kind === 'person') {
			const ex = (field as { excludeSelf?: boolean }).excludeSelf;
			return people
				.filter((p) => !(ex && p.id === selfId))
				.map((p) => ({ id: p.id, label: p.name }));
		}
		if (kind === 'bool')
			return [
				{ id: 'true', label: 'Ja, wel eens' },
				{ id: 'false', label: 'Nee, nog nooit' }
			];
		if (field.type === 'binary') return (field as { options?: Option[] }).options ?? YES_NO;
		return (field as { options: Option[] }).options;
	});

	const selected = $derived(
		kind === 'person'
			? (value as string | undefined)
			: kind === 'bool'
				? value === undefined
					? undefined
					: String(value)
				: (value as { id?: string } | undefined)?.id
	);

	let other = $state((value as { other?: string } | undefined)?.other ?? '');

	function pick(o: Option) {
		if (kind === 'person') value = o.id;
		else if (kind === 'bool') value = o.id === 'true';
		else value = o.other ? { id: o.id, other } : { id: o.id };
	}

	$effect(() => {
		const v = value as { id?: string; other?: string } | undefined;
		const o = options.find((x) => x.id === v?.id);
		if (kind === 'option' && o?.other && v?.other !== other) value = { id: o.id, other };
	});

	const layout = $derived(
		field.type === 'image_choice'
			? 'grid'
			: options.length === 2 && options.every((o) => o.label.length <= 14)
				? 'two'
				: 'list'
	);
</script>

{#if field.type === 'never_have_i'}
	<p class="bi-statement">{(field as { statement: string }).statement}</p>
{/if}

{#if kind === 'person' && !options.length}
	<p class="bi-hint">Er staan nog geen namen in het spel.</p>
{/if}

<div class="bi-options bi-options--{layout}" role="radiogroup" aria-labelledby="bi-q">
	{#each options as o (o.id)}
		<button
			type="button"
			role="radio"
			aria-checked={selected === o.id}
			class="bi-opt"
			class:bi-opt--tile={layout === 'grid'}
			class:bi-opt--center={layout === 'two'}
			onclick={() => pick(o)}
		>
			{#if o.image}
				<img src={o.image} alt="" />
			{:else if layout === 'list'}
				<span class="bi-mark" aria-hidden="true">
					{#if selected === o.id}<Check size={18} strokeWidth={3.5} />{/if}
				</span>
			{/if}
			<span>{o.label}</span>
		</button>
		{#if o.other && selected === o.id}
			<input
				class="bi-input"
				type="text"
				maxlength="80"
				placeholder="Wat dan?"
				aria-label="Wat dan?"
				bind:value={other}
			/>
		{/if}
	{/each}
</div>

<style>
	.bi-statement {
		margin: 0;
		font-family: var(--b-font-heading);
		font-size: 1.3em;
		font-weight: 700;
		color: var(--b-accent);
	}
</style>
