<script lang="ts">
	import Cijfer from './Cijfer.svelte';
	import Tegel from './Tegel.svelte';
	let { lijst }: { lijst: [n: number, tekst: string][] } = $props();
</script>

<div class="con-rij" style:--c={lijst.length}>
	{#each lijst as [n, tekst], i (tekst)}
		<Tegel {i}><Cijfer {n} /><span class="con-sub">{tekst}</span></Tegel>
	{/each}
</div>

<style>
	@media (max-width: 640px) {
		.con-rij {
			--c: 2 !important;
			gap: 12px;
		}
	}
</style>
