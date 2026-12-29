<script lang="ts">
	import Inlogscherm from '$lib/components/Inlogscherm.svelte';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>MixUp!</title>
</svelte:head>

<Inlogscherm {form} ingelogd={data.loggedIn} />
