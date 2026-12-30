<script lang="ts">
	import { avatarKeuze, POP_KLEUREN } from '$lib/console/avatars';
	let { sleutel, maat = 42 }: { sleutel: string; maat?: number } = $props();
	const id = $props.id();
	const keuze = $derived(avatarKeuze(sleutel));
	const pop = $derived(POP_KLEUREN[keuze[0]]);
</script>

<span class="av" style:--b={keuze[2] ?? '#0b0818'} style:width="{maat}px" style:height="{maat}px">
	{#if pop}
		<svg viewBox="0 0 100 100" aria-hidden="true">
			<defs>
				<linearGradient id="pg{id}" x1="0" y1="0" x2="1" y2="1">
					<stop stop-color={pop[1]} /><stop offset="1" stop-color="#170d3a" />
				</linearGradient>
			</defs>
			<rect width="100" height="100" fill="url(#pg{id})" />
			<ellipse
				cx="50"
				cy="45"
				rx="37"
				ry="10"
				fill="none"
				stroke={pop[0]}
				stroke-opacity=".4"
				stroke-width="2"
				transform="rotate(-6 50 45)"
			/>
			<path
				d="M36.5 18q-.4-4 3.5-4h20q3.9 0 3.5 4L58 60.5q-.4 3.5-3.5 3.5h-9q-3.1 0-3.5-3.5z"
				fill={pop[0]}
			/>
			<circle cx="50" cy="79" r="9.5" fill={pop[0]} />
			<path
				d="M13.2 48.9C16 57 33 59 50 57.3S85 49 86.8 41.1"
				fill="none"
				stroke={pop[0]}
				stroke-width="2.6"
				stroke-linecap="round"
			/>
			<path
				d="M41.5 20l3 26"
				stroke="#fff"
				stroke-opacity=".6"
				stroke-width="2.6"
				stroke-linecap="round"
				fill="none"
			/>
		</svg>
	{:else}
		<img src="/console/av-{keuze[0]}.webp" alt="" loading="lazy" />
	{/if}
</span>

<style>
	.av {
		display: block;
		flex: none;
		overflow: hidden;
		border-radius: 50%;
		background: var(--b);
	}
	.av > * {
		display: block;
		width: 100%;
		height: 100%;
		max-width: none;
	}
</style>
