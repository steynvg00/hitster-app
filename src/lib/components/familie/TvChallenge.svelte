<script lang="ts">
	/**
	 * TV tijdens een challenge: wie er bezig is, het type, de klok en de
	 * voortgang, en de foto's of zinnen groot (iedereen mag meekijken).
	 * Krijgt ALLEEN familie_tv_challenge(): tijdens het spelen geen antwoorden
	 * en nooit de keuzes van het team. Na afloop (afgeronde run): aantal goed,
	 * munten en per item "Dit was …" met goed/fout. Geen teamkleuren (TV).
	 */
	import { onMount } from 'svelte';
	import { Check, Quote, X } from 'lucide-svelte';
	import Shield from './Shield.svelte';
	import { challengeTitle } from '$lib/familie/challenges/index';
	import type { TvChallenge } from '$lib/familie/types';

	type Props = {
		challenge: TvChallenge;
		/** Voorbeeldweergave: vaste resterende tijd, klok staat stil. */
		previewSecondsLeft?: number | null;
	};
	let { challenge, previewSecondsLeft = null }: Props = $props();

	// Klokafwijking t.o.v. de database, bij elke nieuwe payload opnieuw.
	const offset = $derived(Date.parse(challenge.server_now) - Date.now());
	let wall = $state(Date.now());
	onMount(() => {
		if (previewSecondsLeft !== null) return;
		const t = setInterval(() => (wall = Date.now()), 250);
		return () => clearInterval(t);
	});
	const total = $derived(
		(Date.parse(challenge.deadline_at) - Date.parse(challenge.started_at)) / 1000
	);
	const msLeft = $derived(
		previewSecondsLeft !== null
			? previewSecondsLeft * 1000
			: Math.max(0, Date.parse(challenge.deadline_at) - (wall + offset))
	);
	const secs = $derived(Math.ceil(msLeft / 1000));
	const clock = $derived(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
	const fraction = $derived(Math.min(1, Math.max(0, msLeft / 1000 / (total || 1))));
	const done = $derived(challenge.state === 'judged');
	const munten = (n: number) => (n === 1 ? '1 munt' : `${n} munten`);
</script>

<section class="tc" aria-live="polite">
	<div class="tc__side">
		<div class="who">
			<span class="who__label">{done ? 'Klaar' : 'Nu bezig'}</span>
			<span class="who__team"
				><Shield
					team={challenge.team_slug}
					label={challenge.team_name}
					size={52}
				/>{challenge.team_name}</span
			>
		</div>
		<h2 class="wbu-title tc__title">{challengeTitle(challenge.kind)}</h2>

		{#if done}
			<div class="outcome">
				<span class="outcome__big">{challenge.correct} van {challenge.total} goed</span>
				<span class="outcome__coins">+{munten(challenge.coins ?? 0)}</span>
			</div>
		{:else}
			<div
				class="clock"
				class:clock--urgent={secs <= 15}
				role="timer"
				aria-label="Nog {secs} seconden"
			>
				<svg viewBox="0 0 100 100" class="clock__ring" aria-hidden="true">
					<circle cx="50" cy="50" r="44" class="clock__track" />
					<circle
						cx="50"
						cy="50"
						r="44"
						class="clock__arc"
						pathLength="100"
						stroke-dasharray="{fraction * 100} 100"
					/>
				</svg>
				<span class="clock__text">{secs > 0 ? clock : 'Tijd!'}</span>
			</div>
			<div class="progress">
				<span class="progress__text">{challenge.answered} van {challenge.total} ingevuld</span>
				<span class="progress__dots" aria-hidden="true">
					{#each Array.from({ length: challenge.total }, (_, i) => i) as i (i)}
						<span class="dot" class:dot--on={i < challenge.answered}></span>
					{/each}
				</span>
			</div>
		{/if}
	</div>

	<ol class="items items--{challenge.items.length}">
		{#each challenge.items as item, i (i)}
			<li class="item">
				<span class="item__num">{i + 1}</span>
				{#if item.kind === 'photo'}
					<img class="item__photo" src={item.value} alt="Foto {i + 1}" />
				{:else}
					<blockquote class="item__quote">
						<Quote size={34} strokeWidth={2.5} aria-hidden="true" />
						<p>{item.value}</p>
					</blockquote>
				{/if}
				{#if done && challenge.reveal?.[i]}
					{@const right = challenge.per_item?.[i] === true}
					<p class="was" class:was--right={right}>
						<span class="was__mark" aria-hidden="true"
							>{#if right}<Check size={26} strokeWidth={3.5} />{:else}<X
									size={26}
									strokeWidth={3.5}
								/>{/if}</span
						>
						<span class="sr-only">{right ? 'Goed' : 'Fout'}.</span>
						<span><span class="was__label">Dit was</span> {challenge.reveal[i]}</span>
					</p>
				{/if}
			</li>
		{/each}
	</ol>
</section>

<style>
	.tc {
		width: min(1760px, 100%);
		display: grid;
		grid-template-columns: 380px minmax(0, 1fr);
		gap: 40px;
		align-items: stretch;
	}
	.tc__side {
		display: flex;
		flex-direction: column;
		gap: 22px;
		padding: 26px 28px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 12px;
		box-shadow:
			inset 0 0 0 4px var(--wbu-cream),
			inset 0 0 0 5px var(--wbu-gold-dark),
			0 6px 0 rgba(0, 0, 0, 0.45);
	}
	.who {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.who__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 24px;
		color: var(--wbu-ink-2);
	}
	.who__team {
		display: flex;
		align-items: center;
		gap: 12px;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 40px;
		line-height: 1.05;
	}
	.tc__title {
		font-size: 64px;
		line-height: 1.05;
		color: var(--wbu-red);
	}
	.clock {
		position: relative;
		align-self: center;
		width: 250px;
		height: 250px;
		display: grid;
		place-items: center;
	}
	.clock__ring {
		position: absolute;
		inset: 0;
		transform: rotate(-90deg);
	}
	.clock__track {
		fill: none;
		stroke: var(--wbu-cream-2);
		stroke-width: 7;
	}
	.clock__arc {
		fill: none;
		stroke: var(--wbu-green);
		stroke-width: 7;
		stroke-linecap: round;
		transition: stroke-dasharray 0.25s linear;
	}
	.clock__text {
		position: relative;
		font-weight: 900;
		font-size: 80px;
		font-variant-numeric: tabular-nums;
	}
	.clock--urgent .clock__arc {
		stroke: var(--wbu-red);
	}
	.clock--urgent .clock__text {
		color: var(--wbu-red);
	}
	.progress {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
	}
	.progress__text {
		font-weight: 900;
		font-size: 30px;
	}
	.progress__dots {
		display: flex;
		gap: 12px;
	}
	.dot {
		width: 26px;
		height: 26px;
		border-radius: 999px;
		border: 3px solid var(--wbu-gold-dark);
	}
	.dot--on {
		background: var(--wbu-green);
		border-color: var(--wbu-green);
	}
	.outcome {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 16px;
		border-top: 2px solid var(--wbu-gold);
	}
	.outcome__big {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 40px;
	}
	.outcome__coins {
		white-space: nowrap;
		font-weight: 900;
		font-size: 56px;
		color: var(--wbu-green);
	}

	/* ── items op het krijtbord ────────────────────────────────────────── */
	.items {
		display: grid;
		grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
		grid-auto-rows: 1fr;
		align-items: center;
		gap: 22px;
		padding: 24px;
		background: var(--wbu-chalk-bg);
		color: var(--wbu-chalk);
		border: 14px solid var(--wbu-wood);
		border-radius: 6px;
		box-shadow:
			inset 0 0 0 2px rgba(0, 0, 0, 0.35),
			0 6px 0 rgba(0, 0, 0, 0.45);
	}
	.items--1 {
		--cols: 1;
	}
	.items--3,
	.items--4 {
		--cols: 4;
	}
	.items--5,
	.items--6 {
		--cols: 3;
	}
	.item {
		position: relative;
		display: flex;
		flex-direction: column;
	}
	.was {
		margin-top: 14px;
		display: flex;
		align-items: center;
		gap: 12px;
		font-family: var(--wbu-font-chalk);
		font-weight: 700;
		font-size: 36px;
		line-height: 1.1;
	}
	.was__label {
		font-size: 24px;
		color: var(--wbu-chalk-2);
	}
	.was__mark {
		flex: 0 0 auto;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-red);
		color: #fff8ec;
	}
	.was--right .was__mark {
		background: var(--wbu-green);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.item__num {
		position: absolute;
		top: -12px;
		left: -12px;
		z-index: 1;
		width: 54px;
		height: 54px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 30px;
	}
	.item__photo {
		width: 100%;
		aspect-ratio: 3 / 4;
		object-fit: cover;
		border: 6px solid #f4ead8;
		border-radius: 4px;
		box-shadow: 0 4px 0 rgba(0, 0, 0, 0.4);
		display: block;
	}
	.item:has(.item__quote) {
		align-self: stretch;
	}
	.item__quote {
		height: 100%;
		min-height: 420px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 14px;
		padding: 34px 22px 22px;
		border: 2px dashed rgba(241, 239, 230, 0.4);
		border-radius: 6px;
		font-family: var(--wbu-font-chalk);
	}
	.item__quote p {
		font-weight: 700;
		font-size: 42px;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
</style>
