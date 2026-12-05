<script lang="ts">
	/**
	 * Resultaat van een challenge op de console: verdiende munten groot, per
	 * item goed/fout, wie het was ("Dit was …") en bij een fout wat het team
	 * koos. Het juiste antwoord komt uit de afgeronde run (result.reveal), nooit
	 * eerder. "Verder" tikt het resultaat weg.
	 */
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Check, X, Quote } from 'lucide-svelte';
	import Shield from './Shield.svelte';
	import Coaster from './Coaster.svelte';
	import type { ChallengeResultView } from '$lib/familie/challenges/view';
	import type { TeamSlug } from '$lib/familie/types';

	type Props = {
		result: ChallengeResultView;
		team: { slug: TeamSlug; name: string; coins: number };
		reward: { perGoed: number; bonusAllesGoed: number; minimum: number };
		preview?: boolean;
	};
	let { result, team, reward, preview = false }: Props = $props();

	const allRight = $derived(result.total > 0 && result.correct === result.total);
	const munten = (n: number) => (n === 1 ? '1 munt' : `${n} munten`);
	const uitleg = $derived(
		allRight
			? `${munten(result.correct * reward.perGoed)} + ${reward.bonusAllesGoed} bonus: alles goed!`
			: result.correct * reward.perGoed < reward.minimum
				? `Je krijgt altijd minstens ${munten(reward.minimum)}.`
				: `${munten(reward.perGoed)} per goed antwoord.`
	);

	let pending = $state(false);
	const ack: SubmitFunction = ({ cancel }) => {
		if (preview || pending) {
			cancel();
			return;
		}
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	};
</script>

<div class="rs" data-team={team.slug}>
	<div class="wbt-bar-top" aria-hidden="true"></div>

	<main class="rs__main">
		<section class="card">
			<div class="card__head">
				<Shield team={team.slug} label={team.name} size={56} />
				<div>
					<p class="card__lead">{result.title}</p>
					<h1 class="wbu-title card__title">
						{result.correct} van {result.total} goed
					</h1>
				</div>
			</div>
			{#if result.via === 'deadline'}
				<p class="late">De tijd was om; wat al gekozen was, is verstuurd.</p>
			{/if}

			<ol class="items">
				{#each result.items as it, i (i)}
					<li class="item" class:item--right={it.correct}>
						{#if it.display.kind === 'photo'}
							<img class="item__photo" src={it.display.value} alt="Foto {i + 1}" />
						{:else}
							<div class="item__quote">
								<Quote size={16} strokeWidth={2.5} aria-hidden="true" />
								<span>{it.display.value}</span>
							</div>
						{/if}
						<div class="item__verdict">
							<span class="mark" aria-hidden="true">
								{#if it.correct}<Check size={20} strokeWidth={3.5} />{:else}<X
										size={20}
										strokeWidth={3.5}
									/>{/if}
							</span>
							<span class="item__answer">
								<span class="sr-only">{it.correct ? 'Goed' : 'Fout'}.</span>
								<span class="item__was">Dit was</span>
								{it.answer}
							</span>
						</div>
						{#if !it.correct}
							<span class="item__picked">
								{it.picked ? `Jullie kozen ${it.picked}` : 'Niets gekozen'}
							</span>
						{/if}
					</li>
				{/each}
			</ol>

			<div class="earned">
				<div class="earned__text">
					<span class="earned__label">Verdiend</span>
					<span class="earned__value">+{munten(result.coins)}</span>
					<span class="earned__why">{uitleg}</span>
				</div>
				<Coaster label="Munten" value={team.coins} size={96} />
			</div>

			<form method="POST" action="?/challengeAck" use:enhance={ack}>
				<input type="hidden" name="run_id" value={result.runId} />
				<button class="wbu-btn wbu-btn--primary next" type="submit" disabled={pending}
					>Verder</button
				>
			</form>
		</section>
	</main>

	<div class="wbt-bar-bottom" aria-hidden="true"></div>
</div>

<style>
	.rs {
		height: var(--familie-screen-h, 100vh);
		min-height: 640px;
		display: flex;
		flex-direction: column;
		color: var(--wbu-ink);
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.6), rgba(14, 10, 8, 0.6)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center 60% / cover no-repeat;
	}
	.rs__main {
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		padding: 12px 24px;
	}
	.card {
		width: min(860px, 100%);
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 20px 28px 22px;
		background: var(--wbu-cream);
		border: 3px solid var(--wbu-gold);
		border-radius: 12px;
		box-shadow:
			inset 0 0 0 4px var(--wbu-cream),
			inset 0 0 0 6px var(--wbt-mark, var(--wbu-gold-dark)),
			0 6px 0 rgba(0, 0, 0, 0.4);
	}
	.card__head {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.card__lead {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 22px;
		color: var(--wbu-ink-2);
	}
	.card__title {
		font-size: 52px;
		line-height: 1.05;
		color: var(--wbt-ink, var(--wbu-red));
	}
	.late {
		padding: 6px 12px;
		border-radius: 6px;
		background: var(--wbu-cream-2);
		font-weight: 800;
		font-size: 16px;
	}
	.items {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
		grid-auto-flow: column;
		gap: 12px;
	}
	.item {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 8px;
		border-radius: 8px;
		background: #fbe3df;
		border: 2px solid var(--wbu-red);
	}
	.item--right {
		background: #e3efdf;
		border-color: var(--wbu-green-2);
	}
	/* Vaste hoogte: bij 3 tegels zou een vierkant de kaart te hoog maken. */
	.item__photo {
		width: 100%;
		height: 190px;
		object-fit: cover;
		border-radius: 5px;
		display: block;
	}
	.item__quote {
		height: 190px;
		display: flex;
		gap: 4px;
		padding: 6px;
		overflow: hidden;
		font-family: var(--wbu-font-chalk);
		font-weight: 700;
		font-size: 16px;
		line-height: 1.2;
	}
	.item__verdict {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.mark {
		flex: 0 0 auto;
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-red);
		color: #fff8ec;
	}
	.item--right .mark {
		background: var(--wbu-green);
	}
	.item__answer {
		display: flex;
		flex-direction: column;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 20px;
		line-height: 1.05;
	}
	.item__was {
		font-family: var(--wbu-font-body);
		font-size: 12px;
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	.item__picked {
		font-size: 13px;
		font-weight: 700;
		color: var(--wbu-ink-2);
		text-decoration: line-through;
		text-decoration-thickness: 1.5px;
	}
	.earned {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding-top: 12px;
		border-top: 2px solid var(--wbu-gold);
	}
	.earned__text {
		display: flex;
		flex-direction: column;
	}
	.earned__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
		color: var(--wbu-ink-2);
	}
	.earned__value {
		font-weight: 900;
		font-size: 48px;
		line-height: 1.05;
		color: var(--wbt-ink, var(--wbu-ink));
	}
	.earned__why {
		font-size: 16px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.next {
		width: 100%;
		min-height: 64px;
		font-size: 28px;
		background: var(--wbt-action, var(--wbu-red));
		color: var(--wbt-action-on, #fff8ec);
		border-color: var(--wbu-gold);
	}
	.next:disabled {
		opacity: 0.6;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
