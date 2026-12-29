<script lang="ts">
	import '$lib/styles/console.css';
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import { terugVan } from '$lib/console/nav';
	import { licht } from '$lib/console/licht';
	import { rustig } from '$lib/console/rustig.svelte';
	import InlogKnal from '$lib/components/InlogKnal.svelte';
	import Menu from '$lib/components/console/Menu.svelte';

	let { children, data } = $props();

	// Alleen de eerste waarde telt: bij de volgende navigatie is de vlag al op, maar de
	// ontploffing mag dan nog uitspelen.
	const knal = untrack(() => data.knal);

	// inloggen en "geen toegang" staan los van de console
	const kaal = $derived(
		page.url.pathname === '/admin/login' || page.url.pathname.startsWith('/admin/access-denied')
	);
	let menuOpen = $state(false);
	onMount(() => rustig.laad());
</script>

{#if kaal || !data.profiel}
	{@render children()}
{:else}
	<div
		class="con"
		class:mop={menuOpen}
		class:rustig={rustig.aan}
		class:met-terug={terugVan(page.url.pathname)}
	>
		<aside><Menu profiel={data.profiel} loopt={data.spelLoopt} bind:open={menuOpen} /></aside>
		<main use:licht>
			<div class="con-gloed" aria-hidden="true"></div>
			{@render children()}
		</main>
	</div>
{/if}

{#if knal}
	<InlogKnal />
{/if}
