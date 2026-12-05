<script lang="ts">
	/**
	 * Challenge-scherm op de console (iPad 1180×820, stijl B, teamthema via
	 * data-team): foto's of zinnen groot, per item een keuzelijst met alle
	 * namen (elke naam één keer), een grote klok en "Versturen".
	 *
	 * Krijgt alleen het publieke deel (ChallengePlayView): wie het is weet
	 * alleen de server. Elke keuze wordt als concept opgeslagen; bij 0:00
	 * verstuurt de iPad zelf. Mist dat, dan rondt de server af met het concept.
	 */
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Camera, Quote } from 'lucide-svelte';
	import Shield from './Shield.svelte';
	import type { ChallengePlayView } from '$lib/familie/challenges/view';
	import type { TeamSlug } from '$lib/familie/types';

	type Props = {
		challenge: ChallengePlayView;
		team: { slug: TeamSlug; name: string };
		round: number;
		turnNumber: number;
		message?: string | null;
		/** Voorbeeldweergave (screenshots): niets versturen, klok staat stil. */
		preview?: boolean;
		/** Alleen voor preview: vaste resterende tijd in seconden. */
		previewSecondsLeft?: number;
	};
	let {
		challenge,
		team,
		round,
		turnNumber,
		message = null,
		preview = false,
		previewSecondsLeft = 62
	}: Props = $props();

	// ── antwoorden (concept) ─────────────────────────────────────────────
	// Bewust een kopie bij het mounten: daarna is dit scherm de bron. Een
	// nieuwe run komt via een nieuwe {#key} in de pagina.
	// svelte-ignore state_referenced_locally
	let answers = $state<(string | null)[]>([...challenge.answers]);
	const chosen = $derived(new Set(answers.filter((a): a is string => !!a)));
	const filled = $derived(answers.filter(Boolean).length);

	let draftTimer: ReturnType<typeof setTimeout> | undefined;
	function saveDraft() {
		if (preview) return;
		clearTimeout(draftTimer);
		draftTimer = setTimeout(async () => {
			const fd = new FormData();
			fd.set('run_id', challenge.runId);
			fd.set('answers_json', JSON.stringify(answers));
			try {
				await fetch('?/challengeDraft', {
					method: 'POST',
					body: fd,
					headers: { accept: 'application/json' }
				});
			} catch {
				// Concept is een vangnet; bij versturen gaan de antwoorden opnieuw mee.
			}
		}, 250);
	}
	function pick(i: number, value: string) {
		answers[i] = value || null;
		saveDraft();
	}

	// ── klok (servertijd) ────────────────────────────────────────────────
	// svelte-ignore state_referenced_locally
	const offset = challenge.serverNowMs - Date.now();
	let now = $state(Date.now() + offset);
	const msLeft = $derived(
		preview ? previewSecondsLeft * 1000 : Math.max(0, challenge.deadlineMs - now)
	);
	const secsLeft = $derived(Math.ceil(msLeft / 1000));
	const clock = $derived(`${Math.floor(secsLeft / 60)}:${String(secsLeft % 60).padStart(2, '0')}`);
	const fraction = $derived(
		Math.min(1, Math.max(0, msLeft / (challenge.totalSeconds * 1000 || 1)))
	);
	const urgent = $derived(secsLeft <= 15);

	let form = $state<HTMLFormElement | null>(null);
	let sending = $state(false);
	let autoSent = false;

	onMount(() => {
		if (preview) return;
		const tick = setInterval(() => {
			now = Date.now() + offset;
			if (now >= challenge.deadlineMs && !autoSent && form) {
				autoSent = true;
				form.requestSubmit();
			}
		}, 200);
		return () => {
			clearInterval(tick);
			clearTimeout(draftTimer);
		};
	});

	const submit: SubmitFunction = ({ cancel, formData }) => {
		if (preview || sending) {
			cancel();
			return;
		}
		clearTimeout(draftTimer);
		// Direct uit de state, niet via de DOM (Svelte werkt die pas later bij).
		formData.set('answers_json', JSON.stringify(answers));
		sending = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'failure') {
				await invalidateAll();
				sending = false;
			}
		};
	};

	const ITEM_LABEL = { photo: 'Foto', quote: 'Zin' } as const;
</script>

<div class="ch" data-team={team.slug}>
	<!-- ══ kop ══════════════════════════════════════════════════════════ -->
	<header class="wbt-bar-top ch__top">
		<div class="etiket etiket--team">
			<Shield team={team.slug} label={team.name} size={40} />
			<div>
				<div class="team__name">{team.name}</div>
				<div class="team__sub">Ronde {round} · beurt {turnNumber}</div>
			</div>
		</div>
		<div class="etiket etiket--title">
			<span class="wbu-label title__label">Bijverdienen</span>
			<h1 class="wbu-title title__text">{challenge.title}</h1>
		</div>
		<div
			class="clock"
			class:clock--urgent={urgent}
			role="timer"
			aria-live="off"
			aria-label="Nog {secsLeft} seconden"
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
			<span class="clock__text">{clock}</span>
		</div>
	</header>

	<!-- ══ midden ═══════════════════════════════════════════════════════ -->
	<form
		bind:this={form}
		method="POST"
		action="?/challengeSubmit"
		use:enhance={submit}
		class="ch__body"
	>
		<input type="hidden" name="run_id" value={challenge.runId} />
		<input type="hidden" name="answers_json" value={JSON.stringify(answers)} />

		<p class="prompt">{challenge.prompt}</p>

		<ol
			class="items items--{challenge.items.length}"
			class:items--quote={challenge.items[0]?.kind === 'quote'}
		>
			{#each challenge.items as item, i (i)}
				<li class="wbu-card item">
					<span class="item__num" aria-hidden="true">{i + 1}</span>
					{#if item.kind === 'photo'}
						<div class="item__photo">
							<img src={item.value} alt="{ITEM_LABEL.photo} {i + 1}" draggable="false" />
						</div>
					{:else}
						<blockquote class="item__quote">
							<Quote size={26} strokeWidth={2.5} aria-hidden="true" />
							<p>{item.value}</p>
						</blockquote>
					{/if}
					<label class="pick" class:pick--set={!!answers[i]}>
						<span class="sr-only">{ITEM_LABEL[item.kind]} {i + 1}: wie?</span>
						<select
							class="pick__select"
							value={answers[i] ?? ''}
							onchange={(e) => pick(i, (e.currentTarget as HTMLSelectElement).value)}
							disabled={sending}
						>
							<option value="">Kies een naam…</option>
							{#each challenge.options as o (o.id)}
								<option value={o.id} disabled={chosen.has(o.id) && answers[i] !== o.id}
									>{o.name}</option
								>
							{/each}
						</select>
					</label>
				</li>
			{/each}
		</ol>
	</form>

	<!-- ══ onderbalk ════════════════════════════════════════════════════ -->
	<footer class="wbt-bar-bottom ch__bottom">
		<div class="etiket etiket--status">
			<span class="status__turn">
				{#if challenge.items[0]?.kind === 'photo'}<Camera
						size={18}
						strokeWidth={2.5}
					/>{:else}<Quote size={18} strokeWidth={2.5} />{/if}
				{filled} van {challenge.items.length} ingevuld
			</span>
			<span class="status__text">Elke naam mag één keer · bij 0:00 gaat hij vanzelf</span>
		</div>
		{#if message}
			<p class="etiket etiket--msg" role="alert">{message}</p>
		{/if}
		<button
			type="button"
			class="wbu-btn wbu-btn--primary send"
			disabled={sending}
			onclick={() => form?.requestSubmit()}
		>
			{sending ? 'Versturen…' : 'Versturen'}
		</button>
	</footer>
</div>

<style>
	.ch {
		height: var(--familie-screen-h, 100vh);
		min-height: 640px;
		display: flex;
		flex-direction: column;
		color: var(--wbu-ink);
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.58), rgba(14, 10, 8, 0.58)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center 60% / cover no-repeat;
	}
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
	.ch__top {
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
	.etiket--title {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 2px 26px 4px;
	}
	.title__label {
		font-size: 14px;
	}
	.title__text {
		font-size: 34px;
		line-height: 1.15;
		color: var(--wbt-ink, var(--wbu-red));
	}

	/* grote klok: crème schijf met teamring die leegloopt */
	.clock {
		justify-self: end;
		position: relative;
		z-index: 2;
		width: 104px;
		height: 104px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-cream);
		border: 3px solid var(--wbu-gold);
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.35);
	}
	.clock__ring {
		position: absolute;
		inset: 4px;
		transform: rotate(-90deg);
	}
	.clock__track {
		fill: none;
		stroke: var(--wbu-cream-2);
		stroke-width: 8;
	}
	.clock__arc {
		fill: none;
		stroke: var(--wbt-mark, var(--wbu-green));
		stroke-width: 8;
		stroke-linecap: round;
		transition: stroke-dasharray 0.2s linear;
	}
	.clock__text {
		position: relative;
		font-family: var(--wbu-font-body);
		font-weight: 900;
		font-size: 32px;
		font-variant-numeric: tabular-nums;
		color: var(--wbt-ink, var(--wbu-ink));
	}
	.clock--urgent .clock__arc {
		stroke: var(--wbu-red);
	}
	.clock--urgent .clock__text {
		color: var(--wbu-red);
	}

	/* ── midden ────────────────────────────────────────────────────────── */
	.ch__body {
		flex: 1 1 auto;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px 22px 14px;
		max-width: 1120px;
		width: 100%;
		margin: 0 auto;
	}
	.prompt {
		align-self: center;
		padding: 4px 16px;
		border-radius: 999px;
		background: rgba(14, 10, 8, 0.55);
		color: #fff8ec;
		font-size: 18px;
		font-weight: 800;
	}
	.items {
		flex: 1 1 auto;
		min-height: 0;
		display: grid;
		grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr));
		gap: 14px;
	}
	.items--1 {
		--cols: 1;
		max-width: 360px;
		margin: 0 auto;
		width: 100%;
	}
	.items--2 {
		--cols: 2;
		max-width: 720px;
		margin: 0 auto;
		width: 100%;
	}
	.items--3 {
		--cols: 3;
	}
	.item {
		position: relative;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px;
	}
	.item__num {
		position: absolute;
		top: -10px;
		left: -10px;
		z-index: 1;
		width: 38px;
		height: 38px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbt-action, var(--wbu-red));
		color: var(--wbt-action-on, #fff8ec);
		border: 3px solid var(--wbu-gold);
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 20px;
	}
	.item__photo {
		flex: 1 1 auto;
		min-height: 0;
		border-radius: 6px;
		overflow: hidden;
		border: 2px solid var(--wbu-gold-dark);
		background: var(--wbu-cream-2);
	}
	.item__photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		user-select: none;
	}
	.item__quote {
		flex: 1 1 auto;
		min-height: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 10px;
		padding: 16px 16px 12px;
		border-radius: 6px;
		background: #fffaf0;
		border: 2px solid var(--wbu-gold-dark);
		color: var(--wbt-ink, var(--wbu-ink));
		overflow: auto;
	}
	.item__quote p {
		font-family: var(--wbu-font-chalk);
		font-weight: 700;
		font-size: 29px;
		line-height: 1.25;
		overflow-wrap: anywhere;
		color: var(--wbu-ink);
	}
	.pick {
		flex: 0 0 auto;
		display: block;
	}
	.pick__select {
		width: 100%;
		min-height: 56px;
		padding: 0 14px;
		border-radius: 8px;
		border: 2px solid var(--wbu-gold-dark);
		background: #fffaf0;
		color: var(--wbu-ink-2);
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 21px;
		appearance: auto;
	}
	.pick--set .pick__select {
		color: var(--wbu-ink);
		border-color: var(--wbt-mark, var(--wbu-green));
		box-shadow: inset 0 0 0 2px var(--wbt-mark, var(--wbu-green));
	}
	.pick__select:focus-visible {
		outline: 3px solid var(--wbu-green-2);
		outline-offset: 2px;
	}

	/* ── onderbalk ─────────────────────────────────────────────────────── */
	.ch__bottom {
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
		display: inline-flex;
		align-items: center;
		gap: 6px;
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
	.send {
		min-width: 260px;
		min-height: 62px;
		font-size: 26px;
	}
	.send:disabled {
		cursor: not-allowed;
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
