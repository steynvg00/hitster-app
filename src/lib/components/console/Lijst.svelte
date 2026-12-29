<script lang="ts" module>
	import type { IcoonNaam } from '$lib/console/iconen';
	export type Ingang = { href: string; icoon: IcoonNaam; t: string; u: string; let_op?: string };
</script>

<script lang="ts">
	// Tegels die naar een pagina leiden: icoon, naam en wat je er vindt.
	import Icoon from './Icoon.svelte';
	import Tegel from './Tegel.svelte';
	let { items }: { items: readonly Ingang[] } = $props();
</script>

<div class="rij">
	{#each items as m, i (m.href)}
		<Tegel href={m.href} kantel {i}>
			<span class="kop">
				<span class="ic"><Icoon naam={m.icoon} /></span>
				{#if m.let_op}<span class="con-pil let-op">{m.let_op}</span>{/if}
			</span>
			<strong>{m.t}</strong>
			<span class="con-sub">{m.u}</span>
		</Tegel>
	{/each}
</div>

<style>
	.rij {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
		gap: 16px;
	}
	.rij :global(.vlak) {
		min-height: 158px;
	}
	.kop {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: auto;
		padding-bottom: 14px;
	}
	.ic {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-con-sm);
		background: color-mix(in srgb, var(--acc) 17%, transparent);
		color: var(--acc);
	}
	strong {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.25;
	}
</style>
