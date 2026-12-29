<script lang="ts">
	import { onMount } from 'svelte';
	let { n }: { n: number } = $props();
	let rol = $state(false);
	onMount(() => {
		const f = requestAnimationFrame(() => (rol = true));
		return () => cancelAnimationFrame(f);
	});
	const cijfers = $derived([...String(Math.max(0, Math.round(n)))].map(Number));
</script>

<span class="num" role="img" aria-label={String(n)}>
	{#each cijfers as c, i (cijfers.length - i)}
		<i style:--n={rol ? c : 0} aria-hidden="true">
			{#each Array(10) as _, k (k)}<span>{k}</span>{/each}
		</i>
	{/each}
</span>

<style>
	.num {
		display: flex;
		height: 1em;
		overflow: hidden;
		font-size: 44px;
		font-weight: 800;
		line-height: 1;
		font-family: var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	i {
		display: block;
		height: 10em;
		font-style: normal;
		transform: translateY(calc(var(--n) * -1em));
		transition: transform 0.78s var(--ease-con);
	}
	i span {
		display: block;
		height: 1em;
	}
	@media (prefers-reduced-motion: reduce) {
		i {
			transition: none;
		}
	}
</style>
