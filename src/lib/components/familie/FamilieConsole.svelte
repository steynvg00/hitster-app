<script lang="ts">
	/**
	 * Team-console van de Familie-editie: één iPad liggend (1180×820), stijl B
	 * (Hüttenabend), teamthema via data-team (randen en knopkleuren uit
	 * $lib/styles/winterberg-ui.css).
	 *
	 *   kop        team + captain · ronde + beurt · munten (bierviltje)
	 *   links      huidige positie en "Kies je zet"
	 *   rechts     Bijverdienen · hints x/4 · lege vakken voor skill en achterkant
	 *   onderbalk  status van de beurt · "Beurt afronden"
	 *
	 * Alle knoppen posten naar de server; die beslist (src/lib/server/familie/turns.ts).
	 * Elke form draagt de turn_number die hier getoond wordt, zodat een dubbele
	 * tik of een retry niets doorschuift.
	 */
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { CableCar, Bus, MountainSnow, Lock } from 'lucide-svelte';
	import Shield from './Shield.svelte';
	import Coaster from './Coaster.svelte';
	import { CONNECTION_LABEL, mustEarn, type MoveOption, type NodeKind } from '$lib/familie/graph';
	import type { TeamSlug } from '$lib/familie/types';

	type Props = {
		game: { round: number; turn_number: number; turn_moved: boolean; turn_earned: boolean };
		team: {
			id: string;
			slug: TeamSlug;
			name: string;
			captain_name: string;
			position_node: string;
			coins: number;
			hints_found: number;
		};
		moves: MoveOption[];
		positionLabel: string;
		positionKind: NodeKind;
		/** Lokale demo: vast bedrag zonder challenge. */
		earnAmount?: number;
		/** Echte console: "Bijverdienen" start een challenge met deze beloning. */
		challengeReward?: {
			seconden: number;
			perGoed: number;
			bonusAllesGoed: number;
			minimum: number;
		} | null;
		hintsTotal: number;
		message?: string | null;
		/** Voorbeeldweergave: knoppen doen niets (voor screenshots). */
		preview?: boolean;
		/**
		 * Lokale demo (/familie/voorbeeld): de knoppen roepen deze functies aan
		 * in plaats van naar de server te posten. Zonder `handlers` verandert er
		 * niets aan het gedrag van de echte console.
		 */
		handlers?: ConsoleHandlers | null;
	};
	/** Wat het scherm liet zien: team en beurtnummer (zoals de verborgen velden). */
	type TurnFields = { teamId: string; expectedTurn: number };
	type ConsoleHandlers = {
		move: (fields: TurnFields & { edgeId: string }) => void;
		earn: (fields: TurnFields) => void;
		endTurn: (fields: TurnFields) => void;
	};
	let {
		game,
		team,
		moves,
		positionLabel,
		positionKind,
		earnAmount = 0,
		challengeReward = null,
		hintsTotal,
		message = null,
		preview = false,
		handlers = null
	}: Props = $props();

	const broke = $derived(mustEarn(moves));
	const ICON = { lift: CableCar, bus: Bus, piste: MountainSnow } as const;
	const VIA = { lift: 'met de lift', bus: 'met de bus', piste: 'over de piste' } as const;

	let pending = $state<string | null>(null);
	function act(name: string): SubmitFunction {
		return ({ cancel, formData }) => {
			if (preview || pending) {
				cancel();
				return;
			}
			if (handlers) {
				cancel();
				const fields = {
					teamId: String(formData.get('team_id') ?? ''),
					expectedTurn: Number(formData.get('expected_turn'))
				};
				if (name === 'earn') handlers.earn(fields);
				else if (name === 'end') handlers.endTurn(fields);
				else handlers.move({ ...fields, edgeId: String(formData.get('edge') ?? '') });
				return;
			}
			pending = name;
			return async ({ result, update }) => {
				await update({ reset: false });
				// Ook na een weigering (bv. 'stale'): de actuele stand ophalen.
				if (result.type === 'failure') await invalidateAll();
				pending = null;
			};
		};
	}

	const munten = (n: number) => (n === 1 ? '1 munt' : `${n} munten`);
	const status = $derived(
		game.turn_moved
			? game.turn_earned
				? 'Gereisd en bijverdiend'
				: 'Gereisd'
			: game.turn_earned
				? 'Bijverdiend, nog niet gereisd'
				: 'Nog niet gereisd'
	);
</script>

{#snippet turnFields()}
	<input type="hidden" name="team_id" value={team.id} />
	<input type="hidden" name="expected_turn" value={game.turn_number} />
{/snippet}

<div class="fc" data-team={team.slug}>
	<!-- ══ kop ══════════════════════════════════════════════════════════ -->
	<header class="wbt-bar-top fc__top">
		<div class="etiket etiket--team">
			<Shield team={team.slug} label={team.name} size={40} />
			<div>
				<div class="team__name">{team.name}</div>
				<div class="team__sub">
					{team.captain_name ? `Captain ${team.captain_name}` : 'is aan de beurt'}
				</div>
			</div>
		</div>
		<div class="etiket etiket--round">
			<span class="wbu-title round__title">Ronde {game.round}</span>
			<span class="round__sub">Beurt {game.turn_number}</span>
		</div>
		<div class="fc__coins">
			<Coaster label="Munten" value={team.coins} />
		</div>
	</header>

	<!-- ══ midden ═══════════════════════════════════════════════════════ -->
	<main class="fc__main">
		<section class="wbu-card moves" aria-labelledby="kies-je-zet">
			<div class="here">
				<span class="wbu-label">Je staat op</span>
				<span class="wbu-title here__name">{positionLabel}</span>
				<span class="wbu-chip wbu-chip--small">{positionKind === 'dorp' ? 'Dorp' : 'Top'}</span>
			</div>

			<div class="moves__head">
				<h2 id="kies-je-zet" class="moves__title">Kies je zet</h2>
				<span class="moves__hint">Eén verplaatsing per beurt</span>
			</div>

			{#if game.turn_moved}
				<p class="notice notice--done">
					Je bent deze beurt al gereisd. Verdien eventueel bij en rond je beurt af.
				</p>
			{:else if broke && !game.turn_earned}
				<p class="notice notice--earn" role="status">
					<strong>Je moet bijverdienen.</strong> Geen enkele zet is nu te betalen.
				</p>
			{:else if broke}
				<p class="notice notice--earn" role="status">
					<strong>Nog steeds te duur.</strong> Rond je beurt af; volgende beurt kun je weer bijverdienen.
				</p>
			{/if}

			<ul class="moves__list">
				{#each moves as m (m.edgeId)}
					{@const Icon = ICON[m.type]}
					{@const blocked = game.turn_moved || !m.affordable}
					<li>
						<form method="POST" action="?/move" use:enhance={act(`move:${m.edgeId}`)}>
							{@render turnFields()}
							<input type="hidden" name="edge" value={m.edgeId} />
							<button
								class="move"
								class:move--off={blocked}
								type="submit"
								disabled={blocked || pending !== null}
								aria-describedby={!m.affordable ? `kort-${m.edgeId}` : undefined}
							>
								<span class="move__icon move__icon--{m.type}"
									><Icon size={26} strokeWidth={2.25} /></span
								>
								<span class="move__text">
									<span class="move__to">{m.toLabel}</span>
									<span class="move__via" title={CONNECTION_LABEL[m.type]}>{VIA[m.type]}</span>
								</span>
								<span class="move__cost">
									{#if !m.affordable}
										<span id="kort-{m.edgeId}" class="move__short">
											<Lock size={15} strokeWidth={2.5} /> Te duur · je mist {munten(m.short)}
										</span>
									{/if}
									<span class="cost">{m.cost === 0 ? 'Gratis' : munten(m.cost)}</span>
								</span>
							</button>
						</form>
					</li>
				{:else}
					<li class="notice">Vanaf hier vertrekt geen verbinding.</li>
				{/each}
			</ul>
		</section>

		<aside class="side">
			<section class="wbu-card block">
				<div class="block__head">
					<h2 class="block__title">Bijverdienen</h2>
					<span class="block__meta">{challengeReward ? 'Challenge' : `+${munten(earnAmount)}`}</span
					>
				</div>
				<p class="block__text">
					{#if game.turn_earned}
						Deze beurt al gedaan.
					{:else if challengeReward}
						Een challenge van {challengeReward.seconden} seconden: {munten(challengeReward.perGoed)} per
						goed antwoord, +{challengeReward.bonusAllesGoed}
						als alles goed is, minstens {munten(challengeReward.minimum)}. Eén keer per beurt.
					{:else}
						Eén keer per beurt, vóór of na je zet.
					{/if}
				</p>
				<form method="POST" action="?/earn" use:enhance={act('earn')}>
					{@render turnFields()}
					<button
						type="submit"
						class="wbu-btn wbu-btn--secondary block__btn"
						class:earn--urgent={broke && !game.turn_earned}
						disabled={game.turn_earned || pending !== null}
					>
						{game.turn_earned ? 'Bijverdiend' : 'Bijverdienen'}
					</button>
				</form>
			</section>

			<section class="wbu-card block">
				<div class="block__head">
					<h2 class="block__title">Hints</h2>
					<span class="block__meta">{team.hints_found}/{hintsTotal}</span>
				</div>
				<ol class="hints" aria-label="{team.hints_found} van {hintsTotal} hints gevonden">
					{#each Array.from({ length: hintsTotal }, (_, i) => i) as i (i)}
						<li class="slot" class:slot--found={i < team.hints_found}>{i + 1}</li>
					{/each}
				</ol>
			</section>

			<div class="pair">
				<section class="wbu-card block--empty block">
					<h2 class="block__title">Skill</h2>
					<div class="empty">Nog leeg</div>
				</section>
				<section class="wbu-card block--empty block--tab block">
					<span class="tab">Achterkant</span>
					<div class="empty">Nog leeg</div>
				</section>
			</div>
		</aside>
	</main>

	<!-- ══ onderbalk ════════════════════════════════════════════════════ -->
	<footer class="wbt-bar-bottom fc__bottom">
		<div class="etiket etiket--status">
			<span class="status__turn">Beurt {game.turn_number}</span>
			<span class="status__text">{status}</span>
		</div>
		{#if message}
			<p class="etiket etiket--msg" role="alert">{message}</p>
		{/if}
		<form method="POST" action="?/endTurn" use:enhance={act('end')}>
			{@render turnFields()}
			<button type="submit" class="wbu-btn wbu-btn--primary end" disabled={pending !== null}>
				{pending === 'end' ? 'Bezig…' : 'Beurt afronden'}
			</button>
		</form>
	</footer>
</div>

<style>
	.fc {
		/* --familie-screen-h: alleen gezet door een omhullend kader (de lokale
		   demo toont de iPad verkleind); anders gewoon het scherm. */
		height: var(--familie-screen-h, 100vh);
		min-height: 640px;
		display: flex;
		flex-direction: column;
		color: var(--wbu-ink);
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.5), rgba(14, 10, 8, 0.5)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center 60% / cover no-repeat;
	}

	/* ── etiketten (crème vlak op de rand) ─────────────────────────────── */
	.etiket {
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 10px;
		box-shadow:
			inset 0 0 0 3px var(--wbu-cream),
			inset 0 0 0 4px var(--wbt-mark, var(--wbu-gold-dark)),
			0 3px 0 rgba(0, 0, 0, 0.35);
	}

	/* ── kop ───────────────────────────────────────────────────────────── */
	.fc__top {
		flex: 0 0 auto;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding: 0 20px;
	}
	.etiket--team {
		justify-self: start;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 5px 18px 5px 8px;
	}
	.team__name {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 24px;
		line-height: 1.05;
	}
	.team__sub {
		margin-top: 2px;
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.etiket--round {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1px 22px 3px;
	}
	.round__title {
		font-size: 30px;
		line-height: 1.2;
		color: var(--wbt-ink, var(--wbu-red));
	}
	.round__sub {
		font-family: var(--wbu-font-label);
		font-size: 15px;
		font-weight: 700;
		line-height: 1.2;
		color: var(--wbu-ink-2);
	}
	.fc__coins {
		justify-self: end;
		position: relative;
		z-index: 2;
	}

	/* ── midden ────────────────────────────────────────────────────────── */
	.fc__main {
		flex: 1 1 auto;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 16px;
		padding: 16px 22px;
		max-width: 1080px;
		width: 100%;
		margin: 0 auto;
	}
	.moves {
		display: flex;
		flex-direction: column;
		min-height: 0;
		padding: 16px 20px;
	}
	.here {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.here__name {
		font-size: 40px;
		color: var(--wbu-red);
	}
	.here :global(.wbu-chip) {
		align-self: center;
	}
	.moves__head {
		margin-top: 10px;
		padding-top: 10px;
		border-top: 2px solid var(--wbu-gold);
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.moves__title,
	.block__title {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 22px;
		color: var(--wbu-ink);
	}
	.moves__hint {
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.notice {
		margin-top: 8px;
		padding: 8px 12px;
		border-radius: 6px;
		font-size: 17px;
		font-weight: 700;
		color: var(--wbu-ink);
		background: var(--wbu-cream-2);
	}
	.notice--earn {
		background: #fbe3df;
		border: 2px solid var(--wbu-red);
	}
	.notice--earn strong {
		color: var(--wbu-red);
	}
	.notice--done {
		border: 2px solid var(--wbu-green-2);
	}
	.moves__list {
		margin-top: 10px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
		min-height: 0;
	}
	.move {
		width: 100%;
		min-height: 64px;
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		padding: 6px 12px 6px 8px;
		text-align: left;
		background: #fffaf0;
		border: 2px solid var(--wbu-gold-dark);
		border-radius: 8px;
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.2);
		cursor: pointer;
	}
	.move:not(:disabled):active {
		transform: translateY(1px);
		box-shadow: none;
	}
	.move:focus-visible {
		outline: 3px solid var(--wbu-green-2);
		outline-offset: 2px;
	}
	.move__icon {
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		color: #fff8ec;
		background: var(--wbu-green);
		border: 2px solid var(--wbu-gold);
	}
	.move__icon--bus {
		background: var(--wbu-red);
	}
	.move__icon--piste {
		background: var(--wbu-piste-blue);
	}
	.move__text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.move__to {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 23px;
		line-height: 1.1;
	}
	.move__via {
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.move__cost {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.cost {
		min-width: 92px;
		padding: 4px 12px;
		text-align: center;
		border-radius: 999px;
		font-weight: 900;
		font-size: 17px;
		background: var(--wbu-cream);
		border: 2px solid var(--wbu-gold-dark);
	}
	.move__short {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 15px;
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	/* te duur of al gereisd: grijs, maar leesbaar (AA) */
	.move--off {
		cursor: not-allowed;
		background: #ece6da;
		border-color: #a89d8a;
		box-shadow: none;
	}
	.move--off .move__icon {
		background: #8a8174;
		border-color: #a89d8a;
	}
	.move--off .move__to,
	.move--off .cost {
		color: #5c5449;
	}
	.move--off .cost {
		background: #ece6da;
		border-color: #a89d8a;
	}

	/* ── rechts ────────────────────────────────────────────────────────── */
	.side {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-height: 0;
	}
	.block {
		padding: 12px 16px 14px;
	}
	.block__head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.block__meta {
		font-weight: 900;
		font-size: 18px;
		color: var(--wbt-ink, var(--wbu-ink-2));
	}
	.block__text {
		margin: 2px 0 10px;
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.block__btn {
		width: 100%;
		min-height: 54px;
		font-size: 22px;
		background: var(--wbt-action-2, var(--wbu-green));
		color: var(--wbt-action-2-on, #fff8ec);
		border-color: var(--wbu-gold);
	}
	.earn--urgent {
		outline: 3px solid var(--wbu-red);
		outline-offset: 3px;
	}
	.wbu-btn:disabled {
		cursor: not-allowed;
		opacity: 0.55;
	}
	.hints {
		margin-top: 8px;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
	}
	.slot {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 6px;
		border: 2px dashed var(--wbu-gold-dark);
		background: var(--wbu-cream-2);
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 20px;
		color: var(--wbu-ink-2);
	}
	.slot--found {
		border-style: solid;
		background: var(--wbu-green);
		color: #fff8ec;
	}
	.pair {
		flex: 1 1 auto;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.block--empty {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-height: 0;
	}
	.empty {
		flex: 1;
		min-height: 64px;
		display: grid;
		place-items: center;
		border-radius: 6px;
		border: 2px dashed var(--wbu-gold-dark);
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.block--tab {
		position: relative;
		padding-top: 12px;
	}
	.tab {
		align-self: flex-start;
		padding: 2px 12px;
		border-radius: 8px 8px 0 0;
		background: var(--wbu-cream-2);
		border: 2px solid var(--wbu-gold-dark);
		border-bottom: 0;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
		margin-bottom: -8px;
	}

	/* ── onderbalk ─────────────────────────────────────────────────────── */
	.fc__bottom {
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 0 20px;
	}
	.etiket--status {
		display: flex;
		flex-direction: column;
		padding: 4px 16px;
	}
	.status__turn {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 19px;
		line-height: 1.1;
	}
	.status__text {
		font-size: 14px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.etiket--msg {
		padding: 6px 14px;
		font-weight: 800;
		font-size: 16px;
		color: var(--wbu-red);
	}
	.end {
		min-width: 260px;
		min-height: 62px;
		font-size: 26px;
	}
</style>
