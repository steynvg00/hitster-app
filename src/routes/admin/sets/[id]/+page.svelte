<script lang="ts">
	import type { PageData } from './$types';
	import { onthoudSet } from '$lib/console/spellen';
	import SetConsole from '$lib/components/console/set/SetConsole.svelte';
	let { data }: { data: PageData } = $props();
	// voor "Laatst geopend" in Create
	$effect(() => onthoudSet(data.gameSet.id));
</script>

<svelte:head><title>{data.gameSet.name} | M!XUP</title></svelte:head>

<!-- Per set een verse kopie: na kopiëren blijf je op deze route, en dan mag niets van de oude set blijven staan. -->
{#key data.gameSet.id}<SetConsole {data} />{/key}
