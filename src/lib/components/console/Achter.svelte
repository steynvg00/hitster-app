<script lang="ts">
	// Het bewegende beeld van een spel, achter een tegel of banner.
	import { aurora, BREED, HOOG } from '$lib/console/aurora';
	import type { SpelNaam } from '$lib/console/spellen';
	import CodeAchtergrond from './CodeAchtergrond.svelte';
	let { spel, breed = false }: { spel: SpelNaam; breed?: boolean } = $props();
</script>

{#if spel === 'mixter'}
	<CodeAchtergrond {breed} />
{:else}
	<span class="beeld {spel}" class:breed aria-hidden="true">
		<i>
			{#if spel === 'hunt'}
				<canvas width={BREED} height={HOOG} use:aurora></canvas>
			{:else}
				<span class="portaal"><img src="/console/portaal.webp" alt="" /></span>
			{/if}
		</i>
	</span>
{/if}

<style>
	.beeld {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		container-type: size;
	}
	.hunt {
		--ar: 1.3393;
		--by: 0.3;
	}
	.matrix {
		--ar: 1.5026;
		--by: 0.42;
	}
	i {
		--w: max(100cqw, 100cqh * var(--ar));
		--h: max(100cqh, 100cqw / var(--ar));
		position: absolute;
		left: calc((100cqw - var(--w)) / 2);
		top: calc((100cqh - var(--h)) * var(--by));
		width: var(--w);
		height: var(--h);
		isolation: isolate;
	}
	.hunt i {
		background: url('/console/winterberg-nacht.webp') 0 0/100% 100%;
	}
	.matrix i {
		background: url('/console/matrix.webp') 0 0/100% 100%;
	}
	canvas {
		position: absolute;
		inset: 0 0 auto;
		width: 100%;
		height: 45.76%;
		mix-blend-mode: screen;
	}
	.portaal {
		position: absolute;
		left: 26.813%;
		top: 17.971%;
		width: 46.296%;
		aspect-ratio: 1;
		overflow: hidden;
		mask: url('/console/portaal-masker.webp') 0 0/100% 100%;
	}
	.portaal img {
		width: 100%;
		height: 100%;
		max-width: none;
		animation: draai 22s linear infinite;
	}
	@keyframes draai {
		to {
			transform: rotate(-360deg);
		}
	}
	.beeld::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, transparent 34%, rgba(12, 9, 34, 0.86) 88%);
	}
	@media (min-width: 900px) {
		.breed::after {
			background: linear-gradient(90deg, rgba(12, 9, 34, 0.78), transparent 62%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.portaal img {
			animation: none;
		}
	}
</style>
