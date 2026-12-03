<script lang="ts">
	/**
	 * /familie/voorbeeld (alleen in dev):
	 *   zonder ?scherm  klikbare lokale demo van de beurtflow (Demo.svelte)
	 *   met ?scherm=…   vaste schermen voor scripts/shoot-familie.mjs (Vast.svelte)
	 */
	import { page } from '$app/state';
	import Demo from './Demo.svelte';
	import Vast from './Vast.svelte';
</script>

{#if page.url.searchParams.has('scherm')}
	<Vast />
{:else}
	<Demo />
{/if}
