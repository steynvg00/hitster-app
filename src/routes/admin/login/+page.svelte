<script lang="ts">
	import Inlogscherm from '$lib/components/Inlogscherm.svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>MixUp!</title>
</svelte:head>

<Inlogscherm {form} />
