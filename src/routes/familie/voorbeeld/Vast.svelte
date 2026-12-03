<script lang="ts">
	/**
	 * Vaste schermen met fixture-data, voor scripts/shoot-familie.mjs:
	 *   /familie/voorbeeld?team=…&scherm=console|gereisd|blut|doorgeven|tv
	 */
	import { page } from '$app/state';
	import FamilieConsole from '$lib/components/familie/FamilieConsole.svelte';
	import Doorgeven from '$lib/components/familie/Doorgeven.svelte';
	import TvStand from '$lib/components/familie/TvStand.svelte';
	import { FAMILIE_CONFIG } from '$lib/familie/config';
	import { GRAPH, movesFrom } from '$lib/familie/graph';
	import { TEAM_NAMES, isTeamSlug, type TeamSlug, type TvState } from '$lib/familie/types';

	// Vaste fixture per team: positie, munten, hints, captain.
	const FIX: Record<TeamSlug, { pos: string; coins: number; hints: number; captain: string }> = {
		'kahler-asten': { pos: 'dorp', coins: 3, hints: 1, captain: 'Anna' },
		bremberg: { pos: 'kappe', coins: 4, hints: 2, captain: 'Bas' },
		surenberg: { pos: 'herrlohkopf', coins: 1, hints: 0, captain: 'Cor' },
		poppenberg: { pos: 'surenberg', coins: 2, hints: 3, captain: 'Dien' }
	};

	const slug = $derived<TeamSlug>(
		isTeamSlug(page.url.searchParams.get('team'))
			? (page.url.searchParams.get('team') as TeamSlug)
			: 'kahler-asten'
	);
	const scherm = $derived(page.url.searchParams.get('scherm') ?? 'console');
	const fx = $derived(scherm === 'blut' ? { ...FIX[slug], pos: 'dorp', coins: 1 } : FIX[slug]);
	const team = $derived({
		id: `voorbeeld-${slug}`,
		slug,
		name: TEAM_NAMES[slug],
		captain_name: fx.captain,
		position_node: fx.pos,
		coins: fx.coins,
		hints_found: fx.hints
	});
	const node = $derived(GRAPH.nodes.find((n) => n.id === fx.pos)!);
	const game = $derived({
		round: 3,
		turn_number: 10,
		turn_moved: scherm === 'gereisd',
		turn_earned: false
	});

	const tv: TvState = {
		game_id: 'voorbeeld',
		name: 'Winterberg',
		status: 'running',
		round: 3,
		turn_number: 10,
		teams: (['bremberg', 'kahler-asten', 'poppenberg', 'surenberg'] as TeamSlug[]).map((s, i) => ({
			slug: s,
			name: TEAM_NAMES[s],
			position_node: FIX[s].pos,
			coins: FIX[s].coins,
			hints_found: FIX[s].hints,
			turn_index: i,
			is_current: s === 'kahler-asten'
		}))
	};
</script>

<svelte:head><title>Voorbeeld · {scherm} · {slug}</title></svelte:head>

{#if scherm === 'tv'}
	<TvStand {tv} hintsTotal={FAMILIE_CONFIG.hintsTotaal} />
{:else if scherm === 'doorgeven'}
	<Doorgeven {team} round={game.round} turnNumber={game.turn_number} preview />
{:else}
	<FamilieConsole
		{game}
		{team}
		moves={movesFrom(fx.pos, fx.coins)}
		positionLabel={node.label}
		positionKind={node.kind}
		earnAmount={FAMILIE_CONFIG.bijverdienen}
		hintsTotal={FAMILIE_CONFIG.hintsTotaal}
		preview
	/>
{/if}
