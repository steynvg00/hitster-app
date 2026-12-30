<script lang="ts">
	import HuntTvPagina from '$lib/components/console/tv/HuntTvPagina.svelte';
	import EenvoudigeTv from './EenvoudigeTv.svelte';
	let { data } = $props();
</script>

{#if data.hunt}
	<HuntTvPagina begin={data.hunt} />
{:else}
	<EenvoudigeTv {data} />
{/if}

<svelte:head>
	{#if data.hunt}<title>{data.hunt.naam} op de tv | M!XUP</title>{/if}
	<meta name="robots" content="noindex" />
</svelte:head>
