<script lang="ts">
	import { titelLogo } from '$lib/console/titel-logo';
	let { naam }: { naam: string } = $props();
	let beeld = $state('');
	$effect(() => {
		const n = naam;
		titelLogo(n).then(
			(u) => n === naam && (beeld = u),
			() => {}
		);
	});
</script>

{#if beeld}<img src={beeld} alt={naam} />{:else}<span class="sr-only">{naam}</span>{/if}
