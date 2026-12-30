<script lang="ts" module>
	/**
	 * Powerup-icoon als houten medaillon. Plat, geen glans:
	 *   A · gesneden — het teken is in het hout uitgestoken (donker vlak met
	 *       een lichte onderrand, zoals een kerf die licht vangt)
	 *   B · geschilderd — een crème geschilderde schijf met het teken in
	 *       rood/groen, zoals boerenschilderwerk op een kast
	 */
	export type PowerupKind = 'shield' | 'hourglass' | 'eye' | 'dice';

	export const POWERUP_NAMES: Record<PowerupKind, string> = {
		shield: 'Schild',
		hourglass: 'Tijdrover',
		eye: 'Doorkijk',
		dice: 'Gelukje'
	};

	// Tekens in een 24x24-vak.
	const GLYPHS: Record<PowerupKind, string> = {
		shield: 'M12 2l8 3v6c0 5.5-3.6 9.4-8 11-4.4-1.6-8-5.5-8-11V5z',
		hourglass: 'M6 2h12v2h-1v3.5L13.5 12l3.5 4.5V20h1v2H6v-2h1v-3.5L10.5 12 7 7.5V4H6z',
		eye: 'M12 5C6.5 5 2.5 12 2.5 12s4 7 9.5 7 9.5-7 9.5-7S17.5 5 12 5zm0 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
		dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'
	};
	const PAINT: Record<PowerupKind, string> = {
		shield: '#1f4a37',
		hourglass: '#a8222b',
		eye: '#2f63a8',
		dice: '#a8222b'
	};
</script>

<script lang="ts">
	let {
		kind,
		variant,
		size = 56
	}: { kind: PowerupKind; variant: 'a' | 'b'; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={POWERUP_NAMES[kind]}>
	<!-- houten schijf: rand, vlak, jaarringen -->
	<circle cx="24" cy="24" r="22.5" fill="#4a2e19" />
	<circle cx="24" cy="24" r="20" fill="#a56c3c" />
	{#each [5, 9, 13, 17] as r (r)}
		<circle cx="22" cy="25" {r} fill="none" stroke="#8a5530" stroke-width="0.8" opacity="0.7" />
	{/each}
	<path
		d="M24 4.5a19.5 19.5 0 0 1 0 39"
		fill="none"
		stroke="#7a4b28"
		stroke-width="1"
		opacity="0.5"
	/>

	{#if variant === 'a'}
		<!-- gesneden: lichte kerfrand onder, donker uitgestoken vlak erboven -->
		<g transform="translate(12 12.8)">
			<path d={GLYPHS[kind]} fill="#d9a46b" fill-rule="evenodd" />
		</g>
		<g transform="translate(12 12)">
			<path d={GLYPHS[kind]} fill="#3a2212" fill-rule="evenodd" />
		</g>
	{:else}
		<!-- geschilderd: crème schijf met een dun goud randje, teken in verf -->
		<circle cx="24" cy="24" r="16" fill="#f4e7c8" stroke="#7d5f24" stroke-width="1" />
		<g transform="translate(13 13) scale(0.917)">
			<path
				d={GLYPHS[kind]}
				fill={PAINT[kind]}
				fill-rule="evenodd"
				stroke="#2a1a10"
				stroke-width="1"
				stroke-linejoin="round"
			/>
		</g>
	{/if}
</svg>
