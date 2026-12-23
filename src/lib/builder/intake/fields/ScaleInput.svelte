<script lang="ts">
	/**
	 * Schalen: slider (met een meegroeiend silhouet bij display 'height'),
	 * rating (sterren of cijfers), emoji_scale en percent. Een schuif heeft
	 * altijd ook − en + knoppen: fijn afstellen zonder te slepen.
	 */
	import { Minus, Plus, Star } from 'lucide-svelte';
	import { DEFAULT_EMOJIS, heightLabel } from '../fields';
	import type { Field } from '../types';

	let { field, value = $bindable() }: { field: Field; value: unknown } = $props();

	const isSlider = $derived(field.type === 'slider' || field.type === 'percent');
	const s = $derived(
		field.type === 'slider'
			? (field as Extract<Field, { type: 'slider' }>)
			: { min: 0, max: 100, step: 1, unit: '%', display: undefined, start: 50 }
	);
	const step = $derived(s.step ?? 1);

	// Een schuif heeft altijd een stand; pas na aanraken telt hij als antwoord.
	let pos = $state<number>(0);
	let touched = $state(false);
	$effect.pre(() => {
		if (!isSlider || touched) return;
		if (typeof value === 'number') {
			pos = value;
			touched = true;
		} else pos = s.start ?? Math.round((s.min + s.max) / 2 / step) * step;
	});

	function setPos(n: number) {
		pos = Math.min(s.max, Math.max(s.min, Math.round(n / step) * step));
		touched = true;
		value = pos;
	}

	const label = $derived(
		s.display === 'height'
			? heightLabel(pos)
			: `${pos.toLocaleString('nl-NL')}${s.unit ? (s.unit === '%' ? '%' : ` ${s.unit}`) : ''}`
	);
	const frac = $derived((pos - s.min) / (s.max - s.min));

	const rating = $derived(
		field.type === 'rating' ? (field as Extract<Field, { type: 'rating' }>) : null
	);
	const rmax = $derived(rating?.max ?? 5);
	const stars = $derived((rating?.style ?? (rmax === 5 ? 'stars' : 'numbers')) === 'stars');

	const emoji = $derived(
		field.type === 'emoji_scale' ? (field as Extract<Field, { type: 'emoji_scale' }>) : null
	);
	const emojis = $derived(emoji?.emojis ?? DEFAULT_EMOJIS);
</script>

{#if isSlider}
	<div class="bi-slider">
		{#if s.display === 'height'}
			<div class="bi-height" aria-hidden="true">
				<svg viewBox="0 0 40 100" style="height: {45 + frac * 55}%">
					<circle cx="20" cy="9" r="8" />
					<path
						d="M8 22 Q20 17 32 22 L30 58 L26 58 L25 98 L21 98 L20 64 L19 98 L15 98 L14 58 L10 58 Z"
					/>
				</svg>
			</div>
		{/if}
		<p class="bi-slider__value" aria-hidden="true">{touched ? label : '—'}</p>
		<div class="bi-slider__row">
			<button
				type="button"
				class="bi-btn bi-btn--secondary bi-slider__btn"
				aria-label="Minder"
				onclick={() => setPos(pos - step)}><Minus size={26} strokeWidth={3} /></button
			>
			<input
				type="range"
				class="bi-range"
				min={s.min}
				max={s.max}
				{step}
				value={pos}
				aria-labelledby="bi-q"
				aria-valuetext={label}
				style="--f: {frac * 100}%"
				oninput={(e) => setPos(Number((e.currentTarget as HTMLInputElement).value))}
			/>
			<button
				type="button"
				class="bi-btn bi-btn--secondary bi-slider__btn"
				aria-label="Meer"
				onclick={() => setPos(pos + step)}><Plus size={26} strokeWidth={3} /></button
			>
		</div>
		{#if !touched}
			<button type="button" class="bi-btn bi-btn--plain" onclick={() => setPos(pos)}
				>{label} klopt</button
			>
		{/if}
	</div>
{:else if rating}
	<div class="bi-rating" class:bi-rating--nums={!stars} role="radiogroup" aria-labelledby="bi-q">
		{#each Array.from({ length: rmax }, (_, i) => i + 1) as n (n)}
			<button
				type="button"
				role="radio"
				aria-checked={value === n}
				aria-label="{n} van {rmax}"
				class="bi-rating__btn"
				class:on={typeof value === 'number' && n <= value}
				onclick={() => (value = n)}
			>
				{#if stars}
					<Star
						size={40}
						strokeWidth={2}
						fill={typeof value === 'number' && n <= value ? 'currentColor' : 'none'}
					/>
				{:else}
					{n}
				{/if}
			</button>
		{/each}
	</div>
{:else if emoji}
	<div
		class="bi-emoji"
		role="radiogroup"
		aria-labelledby="bi-q"
		style="--n: {Math.min(emojis.length, 6)}"
	>
		{#each emojis as e, i (i)}
			<button
				type="button"
				role="radio"
				aria-checked={value === i}
				aria-label={emoji.labels?.[i] ?? e}
				class="bi-emoji__btn"
				onclick={() => (value = i)}
			>
				<span class="bi-emoji__e" aria-hidden="true">{e}</span>
			</button>
		{/each}
	</div>
	<p class="bi-emoji__label" aria-live="polite">
		{typeof value === 'number' ? (emoji.labels?.[value] ?? '') : ' '}
	</p>
{/if}

<style>
	.bi-slider {
		display: grid;
		gap: 12px;
		justify-items: center;
	}
	.bi-height {
		height: 180px;
		display: flex;
		align-items: flex-end;
	}
	.bi-height svg {
		fill: var(--b-accent);
		transition: height 0.15s;
	}
	.bi-slider__value {
		margin: 0;
		font-family: var(--b-font-heading);
		font-size: 2em;
		font-weight: 800;
		color: var(--b-accent);
	}
	.bi-slider__row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
	}
	.bi-slider__btn {
		flex: none;
		padding: 0;
		width: 56px;
	}
	.bi-range {
		flex: 1;
		min-width: 0;
		height: 48px;
		margin: 0;
		appearance: none;
		background: transparent;
	}
	.bi-range::-webkit-slider-runnable-track {
		height: 12px;
		border-radius: 6px;
		background: linear-gradient(to right, var(--b-mark) var(--f), var(--b-input) var(--f));
		border: 2px solid var(--b-input-border);
	}
	.bi-range::-webkit-slider-thumb {
		appearance: none;
		width: 40px;
		height: 40px;
		margin-top: -16px;
		border-radius: 50%;
		background: var(--b-input);
		border: 4px solid var(--b-mark);
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
	}
	.bi-range::-moz-range-track {
		height: 12px;
		border-radius: 6px;
		background: linear-gradient(to right, var(--b-mark) var(--f), var(--b-input) var(--f));
		border: 2px solid var(--b-input-border);
	}
	.bi-range::-moz-range-thumb {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--b-input);
		border: 4px solid var(--b-mark);
	}
	.bi-range:focus-visible {
		outline: 3px solid var(--b-accent);
		outline-offset: 4px;
	}

	.bi-rating {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
	}
	.bi-rating__btn {
		display: grid;
		place-items: center;
		width: 60px;
		height: 60px;
		border: none;
		background: transparent;
		color: var(--b-muted);
		cursor: pointer;
	}
	.bi-rating__btn.on {
		color: var(--b-accent);
	}
	.bi-rating--nums .bi-rating__btn {
		width: 52px;
		height: 56px;
		border: 2px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 0.75);
		background: var(--b-input);
		color: var(--b-input-text);
		font-weight: 800;
	}
	.bi-rating--nums .bi-rating__btn[aria-checked='true'] {
		background: var(--b-mark);
		color: var(--b-on-primary);
		border-color: var(--b-mark);
	}
	.bi-rating__btn:focus-visible,
	.bi-emoji__btn:focus-visible {
		outline: 3px solid var(--b-accent);
		outline-offset: 2px;
	}

	.bi-emoji {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 4px;
	}
	.bi-emoji__btn {
		display: grid;
		place-items: center;
		min-height: 64px;
		min-width: 48px;
		padding: 0;
		border: 2px solid transparent;
		border-radius: calc(var(--b-radius) * 0.75);
		background: transparent;
		cursor: pointer;
	}
	.bi-emoji__btn[aria-checked='true'] {
		border-color: var(--b-accent);
		background: color-mix(in srgb, var(--b-accent) 20%, transparent);
	}
	.bi-emoji__e {
		font-size: 2.1em;
		line-height: 1;
	}
	.bi-emoji__label {
		margin: 0;
		min-height: 1.4em;
		text-align: center;
		font-weight: 700;
		color: var(--b-accent);
	}
</style>
