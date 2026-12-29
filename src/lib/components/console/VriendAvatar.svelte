<script lang="ts">
	// Vrienden kiezen in M!XTER geen avatar. Elke naam krijgt er een vaste uit de lijst.
	import { AVATARS } from '$lib/console/avatars';
	import Avatar from './Avatar.svelte';
	let { naam, maat = 44 }: { naam: string; maat?: number } = $props();
	const LIJST = [...AVATARS.Winterberg, ...AVATARS['M!XUP']];
	const sleutel = $derived.by(() => {
		let h = 7;
		for (const l of naam.trim().toLowerCase()) h = (h * 31 + l.codePointAt(0)!) >>> 0;
		return LIJST[h % LIJST.length][0];
	});
</script>

<Avatar {sleutel} {maat} />
