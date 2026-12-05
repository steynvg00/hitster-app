<script lang="ts">
	/**
	 * /familie/voorbeeld (alleen in dev):
	 *   zonder ?scherm  klikbare lokale demo van de beurtflow (Demo.svelte)
	 *   met ?scherm=…   vaste schermen voor scripts/shoot-familie.mjs (Vast.svelte)
	 *   formulier…      vaste schermen van het invulformulier (Formulier.svelte)
	 */
	import { page } from '$app/state';
	import Demo from './Demo.svelte';
	import Vast from './Vast.svelte';
	import Formulier from './Formulier.svelte';

	const scherm = $derived(page.url.searchParams.get('scherm'));
</script>

{#if scherm?.startsWith('formulier') || scherm === 'spelleider-formulieren'}
	<Formulier />
{:else if scherm !== null}
	<Vast />
{:else}
	<Demo />
{/if}
