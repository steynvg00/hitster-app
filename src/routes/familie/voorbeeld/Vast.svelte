<script lang="ts">
	/**
	 * Vaste schermen met fixture-data, voor scripts/shoot-familie.mjs:
	 *   /familie/voorbeeld?team=…&scherm=console|gereisd|blut|doorgeven|tv
	 *   challenges: scherm=foto|zin|resultaat|tv-foto|tv-zin|tv-resultaat
	 *   (fixture uit de PLACEHOLDER-seed; dezelfde componenten als de echte routes)
	 */
	import { page } from '$app/state';
	import FamilieConsole from '$lib/components/familie/FamilieConsole.svelte';
	import Doorgeven from '$lib/components/familie/Doorgeven.svelte';
	import TvStand from '$lib/components/familie/TvStand.svelte';
	import FamilieChallenge from '$lib/components/familie/FamilieChallenge.svelte';
	import FamilieChallengeResult from '$lib/components/familie/FamilieChallengeResult.svelte';
	import { DEV_SEED_PEOPLE } from '$lib/familie/challenges/seed-dev';
	import { personOptions } from '$lib/familie/challenges/person-select';
	import type { ChallengePlayView, ChallengeResultView } from '$lib/familie/challenges/view';
	import type { TvChallenge } from '$lib/familie/types';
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

	// ── challenges (fixture) ──────────────────────────────────────────────
	// Personen buiten het team in beeld, zoals generate() ze ook zou kiezen.
	const people = DEV_SEED_PEOPLE.map((p, i) => ({
		id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
		name: p.name,
		team_id: p.team_slug,
		facts: p.facts
	}));
	// Aantal vragen = werkelijke teamgrootte (4 of 3), zoals teamSize().
	const n = $derived(people.filter((p) => p.team_id === slug).length);
	const outside = $derived(people.filter((p) => p.team_id && p.team_id !== slug).slice(1, 1 + n));
	const isQuote = $derived(scherm === 'zin' || scherm === 'tv-zin');
	const items = $derived(
		outside.map((p) => {
			const f = p.facts.find((x) => x.kind === (isQuote ? 'quote' : 'photo'))!;
			return { kind: f.kind, value: f.value };
		})
	);
	const play = $derived<ChallengePlayView>({
		phase: 'play',
		runId: 'voorbeeld',
		kind: isQuote ? 'wie-zei-dit' : 'wie-is-dit',
		title: isQuote ? 'Wie zei dit?' : 'Wie is dit?',
		prompt: isQuote
			? 'Kies bij elke zin wie hem zei. Elke naam mag één keer.'
			: 'Kies bij elke foto wie het is. Elke naam mag één keer.',
		items,
		options: personOptions(people),
		answers: outside.map((p, i) => (i === 0 ? p.id : i === 2 ? outside[1].id : null)),
		deadlineMs: 0,
		serverNowMs: 0,
		totalSeconds: FAMILIE_CONFIG.challenge.seconden
	});
	const result = $derived<ChallengeResultView>({
		phase: 'result',
		runId: 'voorbeeld',
		kind: 'wie-is-dit',
		title: 'Wie is dit?',
		items: items.map((display, i) => ({
			display,
			picked: [outside[0].name, outside[2].name, outside[1].name, null][i],
			correct: i === 0,
			answer: outside[i].name
		})),
		correct: 1,
		total: n,
		coins: 1,
		via: 'submit'
	});
	const tvChallenge = $derived<TvChallenge>({
		game_id: 'voorbeeld',
		turn_number: 10,
		team_slug: slug,
		team_name: TEAM_NAMES[slug],
		kind: isQuote ? 'wie-zei-dit' : 'wie-is-dit',
		state: scherm === 'tv-resultaat' ? 'judged' : 'running',
		started_at: '2026-12-03T20:00:00Z',
		deadline_at: '2026-12-03T20:01:30Z',
		server_now: '2026-12-03T20:00:28Z',
		total: n,
		answered: 2,
		items,
		correct: scherm === 'tv-resultaat' ? n - 1 : null,
		coins: scherm === 'tv-resultaat' ? n - 1 : null,
		per_item: scherm === 'tv-resultaat' ? outside.map((_, i) => i !== 1) : null,
		reveal: scherm === 'tv-resultaat' ? outside.map((p) => p.name) : null
	});
</script>

<svelte:head><title>Voorbeeld · {scherm} · {slug}</title></svelte:head>

{#if scherm === 'tv'}
	<TvStand {tv} hintsTotal={FAMILIE_CONFIG.hintsTotaal} />
{:else if scherm.startsWith('tv-')}
	<TvStand
		tv={{ ...tv, teams: tv.teams.map((t) => ({ ...t, is_current: t.slug === slug })) }}
		challenge={tvChallenge}
		hintsTotal={FAMILIE_CONFIG.hintsTotaal}
		previewSecondsLeft={62}
	/>
{:else if scherm === 'foto' || scherm === 'zin'}
	<FamilieChallenge challenge={play} {team} round={3} turnNumber={10} preview />
{:else if scherm === 'resultaat'}
	<FamilieChallengeResult
		{result}
		team={{ ...team, coins: team.coins + 1 }}
		reward={FAMILIE_CONFIG.challenge}
		preview
	/>
{:else if scherm === 'doorgeven'}
	<Doorgeven {team} round={game.round} turnNumber={game.turn_number} preview />
{:else}
	<FamilieConsole
		{game}
		{team}
		moves={movesFrom(fx.pos, fx.coins)}
		positionLabel={node.label}
		positionKind={node.kind}
		challengeReward={FAMILIE_CONFIG.challenge}
		hintsTotal={FAMILIE_CONFIG.hintsTotaal}
		preview
	/>
{/if}
