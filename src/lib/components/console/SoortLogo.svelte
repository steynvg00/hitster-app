<script lang="ts">
	import { getTypeLogo } from '$lib/variants';
	import Icoon from './Icoon.svelte';
	let { soort }: { soort: string } = $props();
	const logo = $derived(getTypeLogo(soort));
</script>

{#if logo}
	<img src={logo.src} alt="" loading="lazy" />
{:else}
	<span class="con-ic"><Icoon naam="music" /></span>
{/if}

<style>
	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
</style>
