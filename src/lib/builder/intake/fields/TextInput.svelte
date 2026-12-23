<script lang="ts">
	/** short_text, long_text, secret_fact, quote, number en date. */
	import type { Field } from '../types';

	let { field, value = $bindable() }: { field: Field; value: unknown } = $props();

	const multiline = $derived(['long_text', 'secret_fact'].includes(field.type));
	const max = $derived(
		(field as { maxLength?: number }).maxLength ??
			(field.type === 'long_text'
				? 1000
				: field.type === 'secret_fact'
					? 300
					: field.type === 'quote'
						? 200
						: 80)
	);
	const size = $derived(field.size ?? (multiline ? 'middel' : 'klein'));
	const placeholder = $derived((field as { placeholder?: string }).placeholder ?? 'Typ hier…');
	const id = $derived(`bi-${field.id}`);

	let text = $state(typeof value === 'string' || typeof value === 'number' ? String(value) : '');
	$effect(() => {
		if (field.type === 'number') {
			const t = text.trim();
			value = t === '' ? undefined : Number(t.replace(',', '.'));
		} else value = text === '' ? undefined : text;
	});
</script>

{#if field.type === 'number'}
	{@const n = field as Extract<Field, { type: 'number' }>}
	<div class="bi-row bi-num">
		<input
			{id}
			class="bi-input"
			type="text"
			inputmode="decimal"
			autocomplete="off"
			aria-labelledby="bi-q"
			bind:value={text}
			placeholder={n.min !== undefined && n.max !== undefined ? `${n.min} – ${n.max}` : ''}
		/>
		{#if n.unit}<span class="bi-unit">{n.unit}</span>{/if}
	</div>
{:else if field.type === 'date'}
	{@const d = field as Extract<Field, { type: 'date' }>}
	<input
		{id}
		class="bi-input"
		type="date"
		aria-labelledby="bi-q"
		min={d.min}
		max={d.max}
		bind:value={text}
	/>
{:else if multiline || size !== 'klein'}
	<textarea
		{id}
		class="bi-input bi-input--{size}"
		aria-labelledby="bi-q"
		maxlength={max}
		{placeholder}
		bind:value={text}
	></textarea>
	{#if text.length > max * 0.7}<p class="bi-count">{text.length} / {max}</p>{/if}
{:else}
	<div class:bi-quote={field.type === 'quote'}>
		<input
			{id}
			class="bi-input"
			type="text"
			autocomplete="off"
			enterkeyhint="next"
			aria-labelledby="bi-q"
			maxlength={max}
			{placeholder}
			bind:value={text}
		/>
	</div>
	{#if text.length > max * 0.7}<p class="bi-count">{text.length} / {max}</p>{/if}
{/if}

<style>
	.bi-num {
		align-items: center;
		flex-wrap: nowrap;
	}
	.bi-num input {
		max-width: 12ch;
	}
	.bi-unit {
		font-weight: 700;
	}
	.bi-quote {
		position: relative;
	}
	.bi-quote::before {
		content: '“';
		position: absolute;
		left: 10px;
		top: -2px;
		font-family: var(--b-font-heading);
		font-size: 2.2em;
		color: var(--b-mark);
		pointer-events: none;
	}
	.bi-quote input {
		padding-left: 40px;
	}
</style>
