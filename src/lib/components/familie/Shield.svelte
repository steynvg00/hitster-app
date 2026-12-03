<script lang="ts" module>
	/**
	 * Teamschildje van de Familie-editie (stijl B · Hüttenabend).
	 * Zelfde tekening als de mockup (src/routes/dev/winterberg-ui/Shield.svelte),
	 * maar op de vier team-slugs van het spel: crème veld, goudrand met
	 * binnenlijn, wapenteken in diepgroen.
	 */
	import type { TeamSlug } from '$lib/familie/types';

	const CHARGES: Record<TeamSlug, string> = {
		// toren met kantelen
		'kahler-asten': 'M7 22V9h10v13zM6 9V5h2.5v2H11V5h2v2h2.5V5H18v4z',
		// sneeuwster
		bremberg:
			'M11 2h2v6.3l4.5-2.6 1 1.7L14 10l4.5 2.6-1 1.7L13 11.7V18h-2v-6.3l-4.5 2.6-1-1.7L10 10 5.5 7.4l1-1.7L11 8.3z M11 18h2v4h-2z',
		// den
		surenberg: 'M12 2l5 7h-2.5l4.5 6h-3.5l4 5H4.5l4-5H5l4.5-6H7z M11 20h2v3h-2z',
		// berg met sneeuwkap
		poppenberg: 'M1.5 21L9 8l3 5 3-6 7.5 14z'
	};
</script>

<script lang="ts">
	let { team, label, size = 44 }: { team: TeamSlug; label: string; size?: number } = $props();
</script>

<svg width={size} height={size * 1.15} viewBox="0 0 40 46" role="img" aria-label="Schild {label}">
	<path
		d="M3 3h34v17c0 11-8 18-17 23C11 38 3 31 3 20z"
		fill="#f4e7c8"
		stroke="#b08a3e"
		stroke-width="3"
		stroke-linejoin="round"
	/>
	<path
		d="M6.5 6.5h27v13.5c0 9-6.5 15-13.5 19.3C13 35 6.5 29 6.5 20z"
		fill="none"
		stroke="#7d5f24"
		stroke-width="1"
	/>
	<path d={CHARGES[team]} transform="translate(8 10)" fill="#1f4a37" />
</svg>

<style>
	svg {
		flex: 0 0 auto;
		display: block;
	}
</style>
