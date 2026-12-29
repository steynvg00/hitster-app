<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		/** Met een adres is de hele tegel een link; zonder is het een vlak waar knoppen in kunnen. */
		href?: string;
		kantel?: boolean;
		/** Een vlak dat helemaal uit een knop bestaat, beweegt mee als een link. */
		knop?: boolean;
		/** Volgorde bij het binnenkomen. */
		i?: number;
		class?: string;
		/** Beeld achter de inhoud. */
		achter?: Snippet;
		children: Snippet;
	}
	let {
		href,
		kantel = false,
		knop = false,
		i = 0,
		class: klas = '',
		achter,
		children
	}: Props = $props();
</script>

<svelte:element
	this={href ? 'a' : 'div'}
	{href}
	class="tegel {klas}"
	class:kan={href || knop}
	style:--i={i}
	data-kantel={kantel ? '' : undefined}
>
	<span class="kaart" data-kaart>
		<span class="schaduw"></span>
		<span class="vlak">
			{@render achter?.()}
			{@render children()}
		</span>
	</span>
</svelte:element>

<style>
	/* vaste raakzone, bewegende kaart: zo trilt de tegel niet onder de muis */
	.tegel {
		display: block;
		width: 100%;
		min-width: 0;
		perspective: 900px;
		border-radius: var(--radius-con-card);
		outline-offset: 4px;
		animation: op 0.44s var(--ease-con) backwards;
		animation-delay: calc(var(--i) * 45ms);
	}
	.kaart {
		display: block;
		position: relative;
		height: 100%;
		border-radius: inherit;
		transform: translate3d(0, var(--ly, 0), 0) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))
			scale(var(--sc, 1));
		transition: transform 0.26s var(--ease-con);
	}
	.kaart:global(.live) {
		transition-duration: 90ms;
		transition-timing-function: linear;
	}
	.vlak {
		display: flex;
		flex-direction: column;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		height: 100%;
		padding: var(--pad, 18px);
		border-radius: inherit;
		background: var(
			--bk,
			linear-gradient(180deg, var(--color-con-card-top), var(--color-con-card))
		);
	}
	.kaart::before,
	.kaart::after,
	.schaduw,
	.schaduw::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
	}
	.schaduw {
		box-shadow: var(--shadow-con-1);
	}
	.schaduw::after {
		opacity: 0;
		transition: opacity 0.26s ease;
		box-shadow:
			var(--shadow-con-2),
			0 26px 60px -18px color-mix(in srgb, var(--acc) 42%, transparent);
	}
	.kaart::before {
		z-index: 2;
		box-shadow: var(--shadow-con-edge);
	}
	/* licht langs de rand, waar de muis is */
	.kaart::after {
		z-index: 3;
		padding: 1.5px;
		opacity: 0;
		transition: opacity 0.25s;
		background: radial-gradient(
			260px circle at var(--mx, -300px) var(--my, -300px),
			var(--acc),
			transparent 72%
		);
		mask:
			linear-gradient(#000 0 0) content-box exclude,
			linear-gradient(#000 0 0);
	}
	@media (hover: hover) and (pointer: fine) {
		:global(.muis) .kaart::after {
			opacity: 1;
		}
		.kan:hover {
			--ly: -7px;
		}
		.kan:hover .schaduw::after {
			opacity: 1;
		}
	}
	.kan:focus-visible,
	.kan:has(:focus-visible) {
		--ly: -7px;
	}
	.kan:active {
		--sc: 0.972;
		--ly: 0px;
	}
	.kan:active .kaart {
		transition: transform 0.11s ease-out;
	}
	@keyframes op {
		from {
			opacity: 0;
			transform: translateY(16px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tegel {
			animation: none;
		}
		.kan:hover,
		.kan:focus-visible {
			--ly: 0;
		}
	}
</style>
