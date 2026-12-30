<script lang="ts">
	import Icoon from '../Icoon.svelte';
	let { tekst, label = 'Kopieer' }: { tekst: string; label?: string } = $props();
	let gelukt = $state(false);
	async function kopieer() {
		await navigator.clipboard.writeText(tekst);
		gelukt = true;
		setTimeout(() => (gelukt = false), 2000);
	}
</script>

<button type="button" class="con-btn2" onclick={kopieer}>
	<Icoon naam="copy" maat={18} />{gelukt ? 'Gekopieerd' : label}
</button>
