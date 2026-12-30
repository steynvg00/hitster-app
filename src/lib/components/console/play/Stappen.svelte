<script lang="ts">
	// Waar het spel is: instellen, wachtkamer, spel, recap.
	import type { Fase } from '$lib/console/tv';
	import Icoon from '../Icoon.svelte';
	let { fase }: { fase: Fase } = $props();
	const STAP = ['Instellen', 'Wachtkamer', 'Spel', 'Recap'];
	const nu = $derived(['dicht', 'joining', 'playing', 'recap'].indexOf(fase));
</script>

<ol>
	{#each STAP as s, i (s)}
		<li class:nu={i === nu} class:ok={i < nu} aria-current={i === nu ? 'step' : undefined}>
			<i
				>{#if i < nu}<Icoon naam="check" maat={14} />{:else}{i + 1}{/if}</i
			>{s}
		</li>
	{/each}
</ol>

<style>
	ol {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 0;
		color: #d9e1f7;
		font-size: 14.5px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	li + li::before {
		content: '';
		width: 18px;
		height: 1.5px;
		margin: 0 2px 0 8px;
		background: rgba(229, 242, 255, 0.3);
	}
	i {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: rgba(11, 9, 34, 0.62);
		font-style: normal;
		font-size: 13px;
		font-weight: 600;
	}
	.nu {
		color: #fff;
		font-weight: 600;
	}
	.nu i {
		background: var(--acc);
		color: var(--color-con-on-accent);
	}
	.ok i {
		background: rgba(24, 74, 62, 0.9);
		color: var(--color-con-ok);
	}
	@media (max-width: 640px) {
		li {
			gap: 6px;
			font-size: 13.5px;
		}
		li:not(.nu) {
			font-size: 0;
			gap: 0;
		}
		li + li::before {
			margin: 0 6px;
		}
	}
</style>
