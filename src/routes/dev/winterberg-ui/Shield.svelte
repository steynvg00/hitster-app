<script lang="ts" module>
	/**
	 * Teamschildje. Alle teams delen één palet; het schildje + de naam doen
	 * het onderscheid. Plat heraldisch schild: pleister- of crème veld, rand
	 * in balk (A) of goud (B), een eenvoudig wapenteken in diepgroen.
	 */
	export type TeamKey = 'asten' | 'brem' | 'suren' | 'poppen' | 'kappe' | 'herrloh';
	export type Variant = 'a' | 'b';

	export const TEAMS: Record<TeamKey, { name: string }> = {
		asten: { name: 'Kahler Asten' },
		brem: { name: 'Bremberg' },
		suren: { name: 'Sürenberg' },
		poppen: { name: 'Poppenberg' },
		kappe: { name: 'Kappe' },
		herrloh: { name: 'Herrlohkopf' }
	};

	// Wapentekens in een 24x24-vak, plat gevuld.
	const CHARGES: Record<TeamKey, string> = {
		// toren met kantelen
		asten: 'M7 22V9h10v13zM6 9V5h2.5v2H11V5h2v2h2.5V5H18v4z',
		// sneeuwster
		brem: 'M11 2h2v6.3l4.5-2.6 1 1.7L14 10l4.5 2.6-1 1.7L13 11.7V18h-2v-6.3l-4.5 2.6-1-1.7L10 10 5.5 7.4l1-1.7L11 8.3z M11 18h2v4h-2z',
		// den
		suren: 'M12 2l5 7h-2.5l4.5 6h-3.5l4 5H4.5l4-5H5l4.5-6H7z M11 20h2v3h-2z',
		// berg met sneeuwkap
		poppen: 'M1.5 21L9 8l3 5 3-6 7.5 14z',
		// maansikkel
		kappe: 'M15.5 3.5A8.5 8.5 0 1 0 20.5 18 7 7 0 0 1 15.5 3.5z',
		// hart (Lebkuchenherz)
		herrloh:
			'M12 21s-8.5-5.2-8.5-11A4.5 4.5 0 0 1 12 7.3 4.5 4.5 0 0 1 20.5 10C20.5 15.8 12 21 12 21z'
	};
</script>

<script lang="ts">
	let { team, variant, size = 44 }: { team: TeamKey; variant: Variant; size?: number } = $props();

	const field = $derived(variant === 'a' ? '#f4f1ea' : '#f4e7c8');
	const rim = $derived(variant === 'a' ? '#2a1f18' : '#b08a3e');
	const rimInner = $derived(variant === 'a' ? '#2a1f18' : '#7d5f24');
</script>

<svg
	width={size}
	height={size * 1.15}
	viewBox="0 0 40 46"
	role="img"
	aria-label="Schild {TEAMS[team].name}"
	class="shield"
>
	<path
		d="M3 3h34v17c0 11-8 18-17 23C11 38 3 31 3 20z"
		fill={field}
		stroke={rim}
		stroke-width={variant === 'a' ? 3.5 : 3}
		stroke-linejoin="round"
	/>
	{#if variant === 'b'}
		<path
			d="M6.5 6.5h27v13.5c0 9-6.5 15-13.5 19.3C13 35 6.5 29 6.5 20z"
			fill="none"
			stroke={rimInner}
			stroke-width="1"
		/>
	{:else}
		<!-- schildhoofd als balk -->
		<path d="M3 3h34v5H3z" fill={rim} />
	{/if}
	<path d={CHARGES[team]} transform="translate(8 {variant === 'a' ? 12 : 10})" fill="#1f4a37" />
</svg>

<style>
	.shield {
		flex: 0 0 auto;
		display: block;
	}
</style>
