<script lang="ts">
	/**
	 * TV-minimaal: krijtbord met per team positie, munten, hints en wie aan de
	 * beurt is. Krijgt ALLEEN de publieke velden van familie_tv_state().
	 */
	import Shield from './Shield.svelte';
	import TvChallenge from './TvChallenge.svelte';
	import { nodeLabel } from '$lib/familie/graph';
	import type { TvChallenge as TvChallengeData, TvState } from '$lib/familie/types';

	let {
		tv,
		challenge = null,
		hintsTotal,
		previewSecondsLeft = null
	}: {
		tv: TvState | null;
		/** Lopende challenge (familie_tv_challenge): vervangt de stand zolang hij loopt. */
		challenge?: TvChallengeData | null;
		hintsTotal: number;
		previewSecondsLeft?: number | null;
	} = $props();

	const current = $derived(tv?.teams.find((t) => t.is_current) ?? null);
	const sub = $derived(
		!tv
			? ''
			: tv.status === 'lobby'
				? 'Wachten op de start'
				: tv.status === 'finished'
					? 'Afgelopen'
					: `Ronde ${tv.round} · beurt ${tv.turn_number}`
	);
</script>

<div class="tv">
	<header class="tv__head">
		<div>
			<h1 class="wbu-title tv__title">De Winterberg-tocht</h1>
			{#if sub}<p class="tv__sub">{sub}</p>{/if}
		</div>
		{#if current}
			<div class="now">
				<span class="now__label">Aan de beurt</span>
				<span class="now__team"
					><Shield team={current.slug} label={current.name} size={40} />{current.name}</span
				>
			</div>
		{/if}
	</header>
	<div class="wbu-divider"></div>

	<main class="tv__main">
		{#if tv && challenge}
			<TvChallenge {challenge} {previewSecondsLeft} />
		{:else if !tv}
			<section class="chalk chalk--empty">
				<p>Nog geen spel. De spelleider maakt er een aan op /familie/spelleider.</p>
			</section>
		{:else}
			<section class="chalk">
				<table>
					<thead>
						<tr>
							<th scope="col">Team</th>
							<th scope="col">Positie</th>
							<th scope="col" class="num">Munten</th>
							<th scope="col">Hints</th>
							<th scope="col"><span class="sr-only">Beurt</span></th>
						</tr>
					</thead>
					<tbody>
						{#each tv.teams as t (t.slug)}
							<tr class:is-current={t.is_current}>
								<td class="team"
									><Shield team={t.slug} label={t.name} size={44} /><span>{t.name}</span></td
								>
								<td>{nodeLabel(t.position_node)}</td>
								<td class="num">{t.coins}</td>
								<td>
									<span class="hints" aria-label="{t.hints_found} van {hintsTotal}">
										{#each Array.from({ length: hintsTotal }, (_, i) => i) as i (i)}
											<span class="dot" class:dot--on={i < t.hints_found}></span>
										{/each}
										<span class="hints__n">{t.hints_found}/{hintsTotal}</span>
									</span>
								</td>
								<td
									>{#if t.is_current}<span class="pill">aan de beurt</span>{/if}</td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}
	</main>
</div>

<style>
	.tv {
		min-height: var(--familie-screen-h, 100vh);
		display: flex;
		flex-direction: column;
		color: #fff8ec;
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(
				180deg,
				rgba(14, 10, 8, 0.72) 0%,
				rgba(14, 10, 8, 0.45) 30%,
				rgba(14, 10, 8, 0.6) 100%
			),
			url('/uploads/winterberg/bg-village-night-wide.jpg') center / cover no-repeat;
	}
	.tv__head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		padding: 36px 56px 18px;
	}
	.tv__title {
		font-size: 76px;
	}
	.tv__sub {
		margin-top: 6px;
		font-size: 30px;
		font-weight: 800;
	}
	.now {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
		padding: 10px 20px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 10px;
		box-shadow:
			inset 0 0 0 3px var(--wbu-cream),
			inset 0 0 0 4px var(--wbu-gold-dark),
			0 3px 0 rgba(0, 0, 0, 0.35);
	}
	.now__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 20px;
		color: var(--wbu-ink-2);
	}
	.now__team {
		display: flex;
		align-items: center;
		gap: 12px;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 36px;
		color: var(--wbu-red);
	}
	.wbu-divider {
		margin: 0 56px;
	}
	.tv__main {
		flex: 1;
		display: grid;
		place-items: start center;
		padding: 36px 56px 56px;
	}
	.chalk {
		width: min(1500px, 100%);
		padding: 26px 40px 32px;
		background: var(--wbu-chalk-bg);
		color: var(--wbu-chalk);
		border: 14px solid var(--wbu-wood);
		border-radius: 6px;
		box-shadow:
			inset 0 0 0 2px rgba(0, 0, 0, 0.35),
			0 6px 0 rgba(0, 0, 0, 0.45);
		font-family: var(--wbu-font-chalk);
	}
	.chalk--empty p {
		font-size: 32px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th {
		text-align: left;
		padding: 0 16px 12px;
		font-family: 'Alegreya', serif;
		font-weight: 700;
		font-size: 24px;
		color: var(--wbu-chalk-2);
		border-bottom: 2px solid rgba(241, 239, 230, 0.35);
	}
	td {
		padding: 16px;
		font-weight: 700;
		font-size: 40px;
		border-bottom: 1px dashed rgba(241, 239, 230, 0.22);
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.team {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	tr.is-current td {
		background: rgba(241, 239, 230, 0.08);
	}
	tr.is-current .team span {
		text-decoration: underline;
		text-decoration-thickness: 3px;
		text-underline-offset: 8px;
	}
	.hints {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.dot {
		width: 20px;
		height: 20px;
		border-radius: 999px;
		border: 2px solid var(--wbu-chalk-2);
	}
	.dot--on {
		background: var(--wbu-chalk);
		border-color: var(--wbu-chalk);
	}
	.hints__n {
		margin-left: 8px;
		font-size: 30px;
		color: var(--wbu-chalk-2);
	}
	.pill {
		display: inline-block;
		padding: 4px 16px;
		border-radius: 999px;
		background: var(--wbu-red);
		color: #fff8ec;
		font-family: var(--wbu-font-body);
		font-weight: 900;
		font-size: 22px;
		white-space: nowrap;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
