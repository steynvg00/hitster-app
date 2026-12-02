<script lang="ts" module>
	/**
	 * Team-emblemen voor de Winterberg-skin. Teams hebben in deze skin geen
	 * eigen kleur, dus het embleem + de naam doen al het onderscheid. Elk
	 * embleem = een gefacetteerde kristal-glyph (zelfde taal als de powerup-
	 * iconen: kristalvulling, lichte facetkant, dikke donkere rand) in een
	 * kader dat per skin wisselt:
	 *   A leisteen → geschubde leisteen-tegel met ijsrand
	 *   B vakwerk  → schild met neon-balk en schoor
	 *   C hutte    → ronde houten schijf met raamlicht-gloed
	 */
	export type TeamKey = 'asten' | 'brem' | 'suren' | 'poppen' | 'kappe' | 'herrloh';
	export type SkinKey = 'a' | 'b' | 'c' | 'd';

	export const TEAMS: Record<TeamKey, { name: string; short: string }> = {
		asten: { name: 'Kahler Asten', short: 'Asten' },
		brem: { name: 'Bremberg', short: 'Bremberg' },
		suren: { name: 'Sürenberg', short: 'Sürenberg' },
		poppen: { name: 'Poppenberg', short: 'Poppenberg' },
		kappe: { name: 'Kappe', short: 'Kappe' },
		herrloh: { name: 'Herrlohkopf', short: 'Herrloh' }
	};

	// Glyphs in een 24x24-vak.
	const GLYPHS: Record<TeamKey, string> = {
		// Astenturm: toren met omloop en mast
		asten:
			'M7.5 22 L7.5 10.5 L16.5 10.5 L16.5 22 Z M6.5 10.5 L6.5 8.5 L17.5 8.5 L17.5 10.5 Z M11.2 8.5 L11.2 2 L12.8 2 L12.8 8.5 Z',
		// sneeuwkristal (zespuntige ster)
		brem: 'M12 1.5 L14 8.5 L21 6.5 L16 12 L21 17.5 L14 15.5 L12 22.5 L10 15.5 L3 17.5 L8 12 L3 6.5 L10 8.5 Z',
		// bliksem
		suren: 'M14 1.5 L5 13.5 L11 13.5 L9 22.5 L19.5 9.5 L13.5 9.5 L16 1.5 Z',
		// kristal / diamant
		poppen: 'M7 3 L17 3 L21.5 9 L12 22.5 L2.5 9 Z',
		// bergtop met sneeuwkap
		kappe: 'M1.5 21 L9 7 L12.5 12.5 L15.5 4 L22.5 21 Z',
		// den
		herrloh:
			'M12 1.5 L17.5 9 L14.5 9 L19.5 15 L15 15 L20 21 L13.3 21 L13.3 23 L10.7 23 L10.7 21 L4 21 L9 15 L4.5 15 L9.5 9 L6.5 9 Z'
	};

	const FRAMES: Record<SkinKey, string> = {
		// leisteen-schub: rechte bovenkant, ronde onderkant
		a: 'M6 5 L42 5 L42 27 C42 38.5 33.5 45 24 45 C14.5 45 6 38.5 6 27 Z',
		// dorp: dezelfde leisteen-tegel, met vakwerkbalk en sneeuwrand
		d: 'M6 5 L42 5 L42 27 C42 38.5 33.5 45 24 45 C14.5 45 6 38.5 6 27 Z',
		// heraldisch schild
		b: 'M24 3 L43 8.5 L43 23 C43 34 35 41.5 24 46 C13 41.5 5 34 5 23 L5 8.5 Z',
		// ronde houten schijf
		c: 'M24 3 A21 21 0 1 1 23.99 3 Z'
	};
</script>

<script lang="ts">
	let {
		team,
		skin,
		size = 40,
		glow = true
	}: { team: TeamKey; skin: SkinKey; size?: number; glow?: boolean } = $props();

	const uid = $props.id();
	const glyph = $derived(GLYPHS[team]);
	const frame = $derived(FRAMES[skin]);
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 48 48"
	class="wb-emblem"
	class:wb-emblem--glow={glow}
	role="img"
	aria-label={TEAMS[team].name}
>
	<defs>
		<linearGradient id="{uid}-crystal" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#d8fbff" />
			<stop offset="0.45" stop-color="#00e5ff" />
			<stop offset="1" stop-color="#7c4dff" />
		</linearGradient>
		<linearGradient id="{uid}-slate" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#2b3747" />
			<stop offset="1" stop-color="#141b26" />
		</linearGradient>
		<linearGradient id="{uid}-night" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#21134a" />
			<stop offset="1" stop-color="#0a0820" />
		</linearGradient>
		<pattern id="{uid}-grain" width="6" height="48" patternUnits="userSpaceOnUse">
			<rect width="6" height="48" fill="#5a3920" />
			<rect width="1.2" height="48" fill="#3a2414" />
			<rect x="3.5" width="0.8" height="48" fill="#7a4f2c" />
		</pattern>
		<clipPath id="{uid}-left"><rect x="0" y="0" width="12" height="24" /></clipPath>
	</defs>

	<!-- Kader -->
	{#if skin === 'a'}
		<path
			d={frame}
			fill="url(#{uid}-slate)"
			stroke="#9fe8ff"
			stroke-opacity="0.45"
			stroke-width="1.2"
		/>
		<!-- ijsrand bovenop de tegel -->
		<path d="M6 5 L42 5 L42 7.5 L6 7.5 Z" fill="#9fe8ff" opacity="0.8" />
		<path
			d="M9 15 Q15 12 21 15 M27 15 Q33 12 39 15 M12 24 Q18 21 24 24 Q30 21 36 24"
			fill="none"
			stroke="#aac3e1"
			stroke-opacity="0.12"
			stroke-width="1"
		/>
	{:else if skin === 'd'}
		<path d={frame} fill="#333a51" stroke="#dee7f6" stroke-opacity="0.35" stroke-width="1.2" />
		<path d="M30 5 L42 17" stroke="#b77b66" stroke-width="1.6" opacity="0.85" />
		<path d="M6 5 L42 5 L42 7.5 L6 7.5 Z" fill="#dee7f6" opacity="0.85" />
	{:else if skin === 'b'}
		<path d={frame} fill="url(#{uid}-night)" stroke="#00e5ff" stroke-width="2" />
		<path d="M5 8.5 L17 20 M43 8.5 L31 20" stroke="#ff2daa" stroke-width="1.4" opacity="0.9" />
	{:else}
		<path d={frame} fill="url(#{uid}-grain)" />
		<circle cx="24" cy="24" r="16.5" fill="#15142a" />
		<circle
			cx="24"
			cy="24"
			r="16.5"
			fill="none"
			stroke="#ffb25c"
			stroke-opacity="0.35"
			stroke-width="1"
		/>
		<circle cx="11" cy="11" r="1.1" fill="#2a1a0e" />
		<circle cx="37" cy="11" r="1.1" fill="#2a1a0e" />
	{/if}

	<!-- Kristal-glyph: vulling, lichte facetkant links, dikke donkere rand -->
	<g transform="translate(12 {skin === 'c' ? 12 : 13}) scale(1)">
		<path
			d={glyph}
			fill="url(#{uid}-crystal)"
			stroke="#0b0b1f"
			stroke-width="1.6"
			stroke-linejoin="round"
			paint-order="stroke"
		/>
		<path d={glyph} fill="#ffffff" opacity="0.32" clip-path="url(#{uid}-left)" />
	</g>
</svg>

<style>
	.wb-emblem {
		flex: 0 0 auto;
		overflow: visible;
	}
	.wb-emblem--glow {
		filter: drop-shadow(0 0 6px rgba(0, 229, 255, 0.45));
	}
	:global(html[data-skin='wb-hutte']) .wb-emblem--glow {
		filter: drop-shadow(0 0 7px rgba(255, 160, 70, 0.4));
	}
	:global(html[data-skin='wb-vakwerk']) .wb-emblem--glow {
		filter: drop-shadow(0 0 5px rgba(0, 229, 255, 0.8));
	}
</style>
