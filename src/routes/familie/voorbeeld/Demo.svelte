<script lang="ts">
	/**
	 * Klikbare lokale demo van de hele beurtflow, zonder Supabase.
	 *
	 * Links de iPad-console (1180×820), rechts een verkleinde TV (1920×1080),
	 * allebei op ware grootte getekend en geschaald. Dezelfde componenten als
	 * de echte routes; de staat leeft in deze pagina ($lib/familie/demo-engine,
	 * met de regels uit config.ts en graph.json).
	 */
	import FamilieConsole from '$lib/components/familie/FamilieConsole.svelte';
	import Doorgeven from '$lib/components/familie/Doorgeven.svelte';
	import TvStand from '$lib/components/familie/TvStand.svelte';
	import Shield from '$lib/components/familie/Shield.svelte';
	import { FAMILIE_CONFIG } from '$lib/familie/config';
	import { GRAPH, movesFrom } from '$lib/familie/graph';
	import { REASON_TEXT, TEAM_NAMES, type TeamSlug } from '$lib/familie/types';
	import {
		currentTeam,
		demoClaim,
		demoEarn,
		demoEndTurn,
		demoMove,
		demoTvState,
		newDemo,
		type DemoResult
	} from '$lib/familie/demo-engine';

	const CAPTAINS: Record<TeamSlug, string> = {
		'kahler-asten': 'Anna',
		bremberg: 'Bas',
		surenberg: 'Cor',
		poppenberg: 'Dien'
	};

	let demo = $state(newDemo({ captains: CAPTAINS }));
	let message = $state<string | null>(null);

	const team = $derived(currentTeam(demo));
	const node = $derived(GRAPH.nodes.find((n) => n.id === team.position_node));
	const moves = $derived(movesFrom(team.position_node, team.coins));
	const tv = $derived(demoTvState(demo));

	function apply(r: DemoResult) {
		// 'stale' = dubbele tik of retry: net als de echte route geen melding.
		if (r.ok || r.reason === 'stale') {
			demo = r.state;
			message = null;
		} else {
			message = REASON_TEXT[r.reason];
		}
	}

	const handlers = {
		move: (f: { teamId: string; expectedTurn: number; edgeId: string }) => apply(demoMove(demo, f)),
		earn: (f: { teamId: string; expectedTurn: number }) => apply(demoEarn(demo, f)),
		endTurn: (f: { teamId: string; expectedTurn: number }) => apply(demoEndTurn(demo, f))
	};
	const onClaim = (f: { teamId: string; expectedTurn: number }) => apply(demoClaim(demo, f));

	function restart() {
		demo = newDemo({ captains: CAPTAINS });
		message = null;
	}

	// ── schaal: iPad en TV op ware grootte tekenen, dan verkleinen ──────────
	const IPAD = { w: 1180, h: 820 };
	const TV = { w: 1920, h: 1080 };
	const TV_RATIO = 0.54; // TV-schaal ten opzichte van de iPad-schaal
	const GAP = 24;
	const PAD = 24;
	const CHROME_H = 132; // kop + bijschriften

	let pageW = $state(0);
	let pageH = $state(0);
	const ipadScale = $derived.by(() => {
		if (!pageW || !pageH) return 0.5;
		const byWidth = (pageW - 2 * PAD - GAP) / (IPAD.w + TV.w * TV_RATIO);
		const byHeight = (pageH - CHROME_H) / IPAD.h;
		return Math.max(0.3, Math.min(1, byWidth, byHeight));
	});
	const tvScale = $derived(ipadScale * TV_RATIO);
</script>

<svelte:window bind:innerHeight={pageH} />
<svelte:head><title>Lokale demo · Familie-editie</title></svelte:head>

<div class="demo" bind:clientWidth={pageW}>
	<header class="demo__head">
		<div>
			<h1 class="wbu-title demo__title">Lokale demo</h1>
			<p class="demo__sub">
				Familie-editie · geen database: alles leeft in deze pagina en is weg na herladen.
			</p>
		</div>
		<button type="button" class="wbu-btn wbu-btn--primary demo__restart" onclick={restart}>
			Opnieuw beginnen
		</button>
	</header>

	<div class="demo__stage" style:gap="{GAP}px">
		<figure class="device">
			<figcaption class="device__cap">iPad · 1180 × 820</figcaption>
			<div
				class="device__frame"
				style:width="{IPAD.w * ipadScale}px"
				style:height="{IPAD.h * ipadScale}px"
			>
				<div
					class="device__screen"
					style:width="{IPAD.w}px"
					style:height="{IPAD.h}px"
					style:transform="scale({ipadScale})"
					style:--familie-screen-h="{IPAD.h}px"
				>
					{#if !demo.turn_claimed}
						<Doorgeven
							{team}
							round={demo.round}
							turnNumber={demo.turn_number}
							{message}
							{onClaim}
						/>
					{:else}
						<FamilieConsole
							game={demo}
							{team}
							{moves}
							positionLabel={node?.label ?? team.position_node}
							positionKind={node?.kind ?? 'dorp'}
							earnAmount={FAMILIE_CONFIG.bijverdienen}
							hintsTotal={FAMILIE_CONFIG.hintsTotaal}
							{message}
							{handlers}
						/>
					{/if}
				</div>
			</div>
		</figure>

		<div class="side" style:width="{TV.w * tvScale}px">
			<figure class="device">
				<figcaption class="device__cap">TV · 1920 × 1080 · ververst direct mee</figcaption>
				<div
					class="device__frame"
					style:width="{TV.w * tvScale}px"
					style:height="{TV.h * tvScale}px"
				>
					<div
						class="device__screen"
						style:width="{TV.w}px"
						style:height="{TV.h}px"
						style:transform="scale({tvScale})"
						style:--familie-screen-h="{TV.h}px"
					>
						<TvStand {tv} hintsTotal={FAMILIE_CONFIG.hintsTotaal} />
					</div>
				</div>
			</figure>

			<section class="wbu-card panel" aria-label="Verloop">
				<div class="panel__row">
					<h2 class="panel__title">Volgorde</h2>
					<span class="panel__meta">Ronde {demo.round} · beurt {demo.turn_number}</span>
				</div>
				<ol class="order">
					{#each demo.teams as t (t.id)}
						<li class:current={t.id === demo.current_team_id}>
							<span class="order__n">{t.turn_index + 1}</span>
							<Shield team={t.slug} label={t.name} size={22} />
							<span class="order__name">{t.name}</span>
							{#if t.id === demo.current_team_id}
								<span class="order__now">
									{demo.turn_claimed ? 'speelt' : 'krijgt de iPad'}
								</span>
							{/if}
						</li>
					{/each}
				</ol>
				<h2 class="panel__title panel__title--log">Logboek</h2>
				<ol class="log">
					{#each demo.log as e, i (i)}
						<li>
							<span class="log__when">R{e.round} · B{e.turn}</span>
							<span class="log__text">
								{#if e.team}<strong>{TEAM_NAMES[e.team]}</strong>{`: ${e.text}`}{:else}{e.text}{/if}
							</span>
						</li>
					{/each}
				</ol>
			</section>
		</div>
	</div>
</div>

<style>
	.demo {
		min-height: 100vh;
		padding: 16px 24px 24px;
		color: #fff8ec;
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.82), rgba(14, 10, 8, 0.82)),
			url('/uploads/winterberg/bg-village-night-wide.jpg') center / cover fixed no-repeat;
	}
	.demo__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 10px;
	}
	.demo__title {
		font-size: 40px;
	}
	.demo__sub {
		font-size: 15px;
		font-weight: 700;
		color: #eadfcc;
	}
	.demo__restart {
		min-height: 50px;
		font-size: 20px;
	}
	.demo__stage {
		display: flex;
		align-items: flex-start;
		justify-content: center;
	}
	.device {
		margin: 0;
	}
	.device__cap {
		margin-bottom: 6px;
		font-size: 13px;
		font-weight: 800;
		color: #eadfcc;
	}
	.device__frame {
		position: relative;
		overflow: hidden;
		border-radius: 10px;
		box-shadow:
			0 0 0 6px #1b1410,
			0 0 0 7px #4a2e19,
			0 10px 30px rgba(0, 0, 0, 0.5);
	}
	.device__screen {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
		overflow: hidden;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}
	.panel {
		padding: 12px 14px;
		color: var(--wbu-ink);
		font-size: 14px;
	}
	.panel__row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.panel__title {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
	}
	.panel__title--log {
		margin-top: 10px;
	}
	.panel__meta {
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	.order {
		margin-top: 6px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.order li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 3px 6px;
		border-radius: 6px;
		font-weight: 700;
	}
	.order li.current {
		background: var(--wbu-cream-2);
		outline: 2px solid var(--wbu-red);
	}
	.order__n {
		width: 16px;
		font-weight: 900;
		color: var(--wbu-ink-2);
	}
	.order__name {
		flex: 1;
	}
	.order__now {
		font-size: 12px;
		font-weight: 900;
		color: var(--wbu-red);
	}
	.log {
		margin-top: 6px;
		max-height: 168px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.log li {
		display: grid;
		grid-template-columns: 64px 1fr;
		gap: 6px;
		line-height: 1.3;
	}
	.log__when {
		font-weight: 800;
		color: var(--wbu-ink-2);
		font-variant-numeric: tabular-nums;
	}
</style>
