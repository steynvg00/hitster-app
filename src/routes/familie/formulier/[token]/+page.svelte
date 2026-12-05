<script lang="ts">
	import FamilieFormulier from '$lib/components/familie/FamilieFormulier.svelte';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Familiespel · {data.form.name}</title>
	<meta name="robots" content="noindex, nofollow" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<FamilieFormulier
	form={data.form}
	message={form && 'message' in form ? form.message : null}
	errorField={form && 'field' in form ? form.field : null}
/>
