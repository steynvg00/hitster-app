<script lang="ts" module>
	// Geschulpte rand van een bierviltje (zelfde vorm als de mockup).
	const EDGE = (() => {
		const n = 40;
		const pts: string[] = [];
		for (let i = 0; i <= n; i++) {
			const a = (i / n) * Math.PI * 2;
			const r = i % 2 ? 46 : 48.5;
			pts.push(`${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}`);
		}
		return 'M' + pts.join(' L') + 'Z';
	})();
</script>

<script lang="ts">
	/** Bierviltje: label boven, waarde groot. Ringkleur uit het teamthema (--wbt-mark). */
	let {
		label,
		value,
		size = 76
	}: { label: string; value: string | number; size?: number } = $props();
</script>

<svg
	class="coaster"
	width={size}
	height={size}
	viewBox="0 0 100 100"
	role="img"
	aria-label="{label} {value}"
>
	<path d={EDGE} fill="#f7f1e3" stroke="#7d5f24" stroke-width="1" />
	<circle cx="50" cy="50" r="38" fill="none" class="ring" stroke-width="3" />
	<circle cx="50" cy="50" r="34" fill="none" class="ring" stroke-width="1" />
	<text x="50" y="35" text-anchor="middle" class="label">{label}</text>
	<text x="50" y="68" text-anchor="middle" class="value">{value}</text>
</svg>

<style>
	.coaster {
		flex: 0 0 auto;
		filter: drop-shadow(0 3px 0 rgba(0, 0, 0, 0.35));
	}
	.label {
		font:
			700 13px 'Alegreya SC',
			serif;
		fill: var(--wbt-ink, #a8222b);
	}
	.ring {
		stroke: var(--wbt-mark, #a8222b);
	}
	.value {
		font:
			700 32px 'Alegreya',
			serif;
		fill: #2a1a10;
	}
</style>
