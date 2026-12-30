<script lang="ts">
	import { ICONEN, type IcoonNaam } from '$lib/console/iconen';
	let { naam, maat = 22 }: { naam: IcoonNaam; maat?: number } = $props();
</script>

<svg
	width={maat}
	height={maat}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.9"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	style="flex:none"><path d={ICONEN[naam]} /></svg
>
