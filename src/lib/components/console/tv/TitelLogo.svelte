<script lang="ts">
	import { titelLogo } from '$lib/console/titel-logo';
	import { titelHunt } from '$lib/console/titel-hunt';
	import type { SpelNaam } from '$lib/console/spellen';
	let { naam, spel = 'mixter' }: { naam: string; spel?: SpelNaam } = $props();
	let beeld = $state('');
	$effect(() => {
		const n = naam;
		(spel === 'hunt' ? titelHunt : titelLogo)(n).then(
			(u) => n === naam && (beeld = u),
			() => {}
		);
	});
</script>

{#if beeld}<img src={beeld} alt={naam} />{:else}<span class="sr-only">{naam}</span>{/if}
