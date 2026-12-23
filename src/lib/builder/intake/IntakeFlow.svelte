<script lang="ts" module>
	export type SaveRequest = {
		fieldId: string;
		mode: 'set' | 'clear' | 'keep';
		value?: unknown;
		file?: Blob | null;
		position: number;
	};
	export type SaveResponse =
		| { ok: true; answer?: unknown }
		| { ok: false; message?: string; closed?: boolean };
	export type SubmitResponse =
		| { ok: true }
		| { ok: false; message?: string; missing?: string[]; closed?: boolean };
</script>

<script lang="ts">
	/**
	 * Game builder · het intakeformulier als flow: welkom, één vraag per
	 * scherm, controleren, versturen. Alles wat spelspecifiek is komt binnen:
	 * de config (vragen), het thema (via ThemeRoot eromheen) en twee functies
	 * die opslaan en versturen (de pagina praat met de server).
	 *
	 * Opslaan gebeurt bij elke Volgende. Gaat het mis, dan blijft de vraag
	 * staan met "Niet gelukt, probeer het nog eens" en dezelfde knop. Geen
	 * timers, geen vegen, geen popups.
	 */
	import { tick } from 'svelte';
	import { ArrowLeft, ArrowRight, Check, Lock, Pencil } from 'lucide-svelte';
	import type { Theme } from '../theme';
	import { isEmpty, isMedia, summarize, validateField, type Ctx } from './fields';
	import type { Field, IntakeConfig, IntakeView, MediaView } from './types';
	import { FIELD_VIEWS } from './views';
	import { isMediaDraft, type MediaDraft } from './fields/media';
	import './intake.css';

	let {
		config,
		theme,
		view,
		save,
		submit
	}: {
		config: IntakeConfig;
		theme: Theme;
		view: IntakeView;
		save: (req: SaveRequest) => Promise<SaveResponse>;
		submit: () => Promise<SubmitResponse>;
	} = $props();

	// svelte-ignore state_referenced_locally
	const initial = view;
	// svelte-ignore state_referenced_locally
	const fields = config.fields;
	const n = fields.length;
	const ctx: Ctx = { people: initial.people, selfId: initial.selfId };

	let answers = $state<Record<string, unknown>>({ ...initial.answers });
	let drafts = $state<Record<string, unknown>>(
		Object.fromEntries(fields.map((f) => [f.id, toDraft(f, initial.answers[f.id])]))
	);
	let submitted = $state(initial.submitted);
	let screen = $state<'welcome' | 'q' | 'review' | 'sent' | 'locked'>(
		!initial.open ? 'locked' : initial.submitted ? 'review' : 'welcome'
	);
	let index = $state(0);
	let backToReview = $state(false);
	let busy = $state(false);
	let error = $state('');
	let missing = $state<string[]>([]);
	let heading = $state<HTMLElement | null>(null);

	const field = $derived(fields[index]);
	const Input = $derived(FIELD_VIEWS[field.type]);
	const resumeAt = Math.min(Math.max(0, initial.position), n);

	function toDraft(f: Field, v: unknown): unknown {
		if (v === undefined) return undefined;
		return isMedia(f)
			? ({ kind: 'existing', view: v as MediaView } satisfies MediaDraft)
			: structuredClone(v);
	}

	const answered = (f: Field) => answers[f.id] !== undefined;
	const firstName = $derived(initial.name.split(' ')[0]);
	const fill = (s: string) => s.replaceAll('{naam}', firstName);

	async function go(next: typeof screen, i = index) {
		screen = next;
		index = i;
		error = '';
		await tick();
		window.scrollTo({ top: 0 });
		heading?.focus({ preventScroll: true });
	}

	function begin() {
		if (resumeAt >= n) go('review');
		else go('q', resumeAt);
	}

	function same(a: unknown, b: unknown) {
		return JSON.stringify(a) === JSON.stringify(b);
	}

	async function next(skip = false) {
		if (busy) return;
		error = '';
		const f = field;
		const draft = skip ? undefined : drafts[f.id];
		const position = index + 1;
		let req: SaveRequest;

		if (isEmpty(draft)) {
			if (f.required) {
				error = 'Deze vraag moet ingevuld worden.';
				return;
			}
			req = { fieldId: f.id, mode: answered(f) ? 'clear' : 'keep', position };
		} else if (isMedia(f)) {
			if (!isMediaDraft(draft)) return;
			req =
				draft.kind === 'existing'
					? { fieldId: f.id, mode: 'keep', position }
					: { fieldId: f.id, mode: 'set', file: draft.blob, value: draft.seconds, position };
		} else {
			const v = validateField(f, draft, ctx);
			if (!v.ok) {
				error = v.message;
				return;
			}
			req = same(v.value, answers[f.id])
				? { fieldId: f.id, mode: 'keep', position }
				: { fieldId: f.id, mode: 'set', value: v.value, position };
		}

		busy = true;
		let r: SaveResponse;
		try {
			r = await save(req);
		} catch {
			r = { ok: false };
		}
		busy = false;

		if (!r.ok) {
			if (r.closed) return go('locked');
			error = r.message ? `Niet gelukt: ${r.message}` : 'Niet gelukt, probeer het nog eens.';
			return;
		}
		if (req.mode === 'clear') {
			delete answers[f.id];
			drafts[f.id] = undefined;
		} else if (req.mode === 'set') {
			answers[f.id] = r.answer;
			if (isMedia(f)) {
				const d = drafts[f.id];
				if (isMediaDraft(d) && d.kind === 'new') URL.revokeObjectURL(d.url);
				drafts[f.id] = toDraft(f, r.answer);
			}
		}
		if (skip) drafts[f.id] = toDraft(f, answers[f.id]);

		if (backToReview || index === n - 1) {
			backToReview = false;
			go('review');
		} else go('q', index + 1);
	}

	function back() {
		if (backToReview) {
			backToReview = false;
			return go('review');
		}
		if (index === 0) go('welcome');
		else go('q', index - 1);
	}

	function edit(i: number) {
		backToReview = true;
		missing = [];
		go('q', i);
	}

	async function send() {
		if (busy) return;
		busy = true;
		error = '';
		let r: SubmitResponse;
		try {
			r = await submit();
		} catch {
			r = { ok: false };
		}
		busy = false;
		if (r.ok) {
			submitted = true;
			missing = [];
			return go('sent');
		}
		if (r.closed) return go('locked');
		missing = r.missing ?? [];
		error = missing.length
			? 'Een paar verplichte vragen zijn nog leeg. Tik op Wijzig om ze in te vullen.'
			: r.message
				? `Niet gelukt: ${r.message}`
				: 'Niet gelukt, probeer het nog eens.';
	}

	const imageOf = (f: Field) =>
		isMedia(f) === 'image' ? ((answers[f.id] as MediaView | undefined)?.src ?? null) : null;
	const manyDots = n > 14;
</script>

<div
	class="bi bi-flow"
	style:--bi-bg={theme.images.bg ? `url("${theme.images.bg}")` : 'none'}
	style:--bi-bg-land={theme.images.bgLandscape
		? `url("${theme.images.bgLandscape}")`
		: `var(--bi-bg)`}
>
	<div class="bi-flow__col">
		{#if screen === 'welcome'}
			<header
				class="bi-banner"
				style:--bi-parch={theme.images.header ? `url("${theme.images.header}")` : 'none'}
			>
				<p class="bi-banner__title">{theme.headerText ?? initial.gameName}</p>
			</header>
			{#if theme.emblems?.length}
				<div
					class="bi-emblems"
					aria-hidden="true"
					style:--bi-flag={theme.images.banner ? `url("${theme.images.banner}")` : 'none'}
				>
					{#each theme.emblems as e (e.id)}
						<span class="bi-emblem"><img src={e.icon} alt="" /></span>
					{/each}
				</div>
			{/if}
			<section class="bi-panel bi-stack">
				<h1 class="bi-h1" tabindex="-1" bind:this={heading}>{fill(config.welcome.title)}</h1>
				{#each config.welcome.lines as line, i (i)}
					<p class="bi-p">{line}</p>
				{/each}
				<button type="button" class="bi-btn bi-btn--primary bi-btn--wide" onclick={begin}>
					{resumeAt > 0 ? 'Verder waar je was' : (config.welcome.button ?? 'Beginnen')}
					<ArrowRight size={24} strokeWidth={3} />
				</button>
			</section>
		{:else if screen === 'q'}
			<div class="bi-progress">
				<p class="bi-progress__text">Vraag {index + 1} van {n}</p>
				{#if manyDots}
					<div class="bi-progress__bar" aria-hidden="true">
						<span style="width: {((index + 1) / n) * 100}%"></span>
					</div>
				{:else}
					<div class="bi-dots" aria-hidden="true">
						{#each fields as f, i (f.id)}
							<span class="bi-dot" class:bi-dot--done={answered(f)} class:bi-dot--now={i === index}
							></span>
						{/each}
					</div>
				{/if}
			</div>
			<section class="bi-panel bi-stack bi-q bi-q--{field.size ?? 'middel'}">
				{#if field.eyebrow && field.eyebrow !== field.label}<p class="bi-eyebrow">
						{field.eyebrow}
					</p>{/if}
				<h1 class="bi-h1 bi-h1--q" id="bi-q" tabindex="-1" bind:this={heading}>
					{field.label}{#if field.required}<span class="bi-req" aria-label="(verplicht)">
							*</span
						>{/if}
				</h1>
				{#if field.help}<p class="bi-hint">{field.help}</p>{/if}
				{#key field.id}
					<Input {field} bind:value={drafts[field.id]} people={ctx.people} selfId={ctx.selfId} />
				{/key}
				{#if error}<p class="bi-error" role="alert">{error}</p>{/if}
			</section>
			<nav class="bi-nav">
				<button type="button" class="bi-btn bi-btn--secondary" onclick={back} disabled={busy}>
					<ArrowLeft size={24} strokeWidth={3} /> Terug
				</button>
				<button
					type="button"
					class="bi-btn bi-btn--primary bi-nav__next"
					onclick={() => next()}
					disabled={busy}
				>
					{busy ? 'Opslaan…' : error && !busy ? 'Nog eens' : backToReview ? 'Klaar' : 'Volgende'}
					{#if !busy}<ArrowRight size={24} strokeWidth={3} />{/if}
				</button>
			</nav>
			{#if !field.required}
				<button
					type="button"
					class="bi-btn bi-btn--plain bi-skip"
					onclick={() => next(true)}
					disabled={busy}
				>
					Sla deze vraag over
				</button>
			{/if}
		{:else if screen === 'review'}
			<section class="bi-panel bi-stack">
				<h1 class="bi-h1" tabindex="-1" bind:this={heading}>{config.review.title}</h1>
				{#if submitted}
					<p class="bi-sent-note">
						<Check size={22} strokeWidth={3.5} /> Al verstuurd. Wijzigen kan nog tot het spel begint.
					</p>
				{/if}
				<ol class="bi-review">
					{#each fields as f, i (f.id)}
						{@const img = imageOf(f)}
						<li class="bi-review__item" class:bi-review__item--missing={missing.includes(f.id)}>
							<div class="bi-review__text">
								<p class="bi-review__q">{i + 1}. {f.label}</p>
								{#if img}
									<img class="bi-review__img" src={img} alt="Jouw foto" />
								{:else}
									<p class="bi-review__a" class:bi-review__a--empty={!answered(f)}>
										{answered(f)
											? summarize(f, answers[f.id], ctx)
											: f.required
												? 'Nog leeg (verplicht)'
												: 'Overgeslagen'}
									</p>
								{/if}
							</div>
							<button
								type="button"
								class="bi-btn bi-btn--secondary bi-review__edit"
								onclick={() => edit(i)}
								aria-label="Wijzig vraag {i + 1}"
							>
								<Pencil size={20} /> Wijzig
							</button>
						</li>
					{/each}
				</ol>
				{#if error}<p class="bi-error" role="alert">{error}</p>{/if}
				<button
					type="button"
					class="bi-btn bi-btn--primary bi-btn--wide"
					onclick={send}
					disabled={busy}
				>
					{busy
						? 'Versturen…'
						: submitted
							? 'Opnieuw versturen'
							: (config.review.button ?? 'Versturen')}
				</button>
			</section>
		{:else if screen === 'sent'}
			<section class="bi-panel bi-stack bi-center">
				<span class="bi-big-icon" aria-hidden="true"><Check size={44} strokeWidth={3.5} /></span>
				<h1 class="bi-h1" tabindex="-1" bind:this={heading}>{config.sent.title}</h1>
				{#each config.sent.lines as line, i (i)}<p class="bi-p">{line}</p>{/each}
				<button
					type="button"
					class="bi-btn bi-btn--secondary bi-btn--wide"
					onclick={() => go('review')}>Bekijk je antwoorden</button
				>
			</section>
		{:else}
			<section class="bi-panel bi-stack bi-center">
				<span class="bi-big-icon" aria-hidden="true"><Lock size={40} strokeWidth={3} /></span>
				<h1 class="bi-h1" tabindex="-1" bind:this={heading}>{config.locked.title}</h1>
				{#each config.locked.lines as line, i (i)}<p class="bi-p">{line}</p>{/each}
			</section>
		{/if}
	</div>
</div>

<style>
	.bi-flow {
		min-height: 100svh;
		box-sizing: border-box;
		padding: max(16px, env(safe-area-inset-top)) 14px max(24px, env(safe-area-inset-bottom));
		background:
			linear-gradient(rgba(8, 12, 32, 0.35), rgba(8, 12, 32, 0.55)),
			var(--bi-bg) center / cover no-repeat fixed,
			var(--b-bg);
	}
	@media (orientation: landscape) and (min-width: 900px) {
		.bi-flow {
			background:
				linear-gradient(rgba(8, 12, 32, 0.35), rgba(8, 12, 32, 0.55)),
				var(--bi-bg-land) center / cover no-repeat fixed,
				var(--b-bg);
		}
	}
	.bi-flow__col {
		display: grid;
		gap: 16px;
		max-width: 680px;
		margin: 0 auto;
	}

	.bi-panel {
		padding: 22px 20px;
		border: 2px solid var(--b-panel-border);
		border-radius: var(--b-radius);
		outline: 1px solid var(--b-panel-inner);
		outline-offset: -7px;
		background: var(--b-panel);
		box-shadow: var(--b-shadow);
	}
	.bi-center {
		justify-items: center;
		text-align: center;
	}

	.bi-h1 {
		margin: 0;
		font-family: var(--b-font-heading);
		font-size: max(26px, 1.625rem);
		line-height: 1.2;
		font-weight: 800;
		color: var(--b-text);
	}
	.bi-h1:focus {
		outline: none;
	}
	.bi-h1--q {
		font-size: max(24px, 1.5rem);
	}
	.bi-req {
		color: var(--b-accent);
	}
	.bi-p {
		margin: 0;
	}
	.bi-eyebrow {
		margin: 0;
		font-family: var(--b-font-heading);
		font-size: 0.85em;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--b-accent);
	}

	/* vraagvak: klein / middel / groot = hoeveel ruimte het scherm neemt */
	.bi-q--middel {
		min-height: 32svh;
	}
	.bi-q--groot {
		min-height: 52svh;
	}
	.bi-q {
		align-content: start;
	}

	/* welkom: perkamenten kop met de titel, rij vaandels */
	.bi-banner {
		display: grid;
		place-items: center;
		min-height: 110px;
		padding: 18px 24px;
		background: var(--bi-parch) center / 100% 100% no-repeat;
	}
	.bi-banner__title {
		margin: 0;
		font-family: var(--b-font-display);
		font-size: clamp(34px, 9vw, 56px);
		line-height: 1.1;
		color: #3a2412;
		text-align: center;
	}
	.bi-emblems {
		display: flex;
		justify-content: center;
		gap: clamp(8px, 3vw, 22px);
		margin-top: -10px;
	}
	.bi-emblem {
		display: grid;
		place-items: start center;
		width: clamp(62px, 18vw, 92px);
		aspect-ratio: 0.72;
		padding-top: 14%;
		box-sizing: border-box;
		background: var(--bi-flag) center top / contain no-repeat;
	}
	.bi-emblem img {
		width: 62%;
		height: auto;
	}

	/* voortgang */
	.bi-progress {
		display: grid;
		justify-items: center;
		gap: 8px;
	}
	.bi-progress__text {
		margin: 0;
		font-family: var(--b-font-heading);
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--b-text);
		text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
	}
	.bi-dots {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
	}
	.bi-dot {
		width: 12px;
		height: 12px;
		transform: rotate(45deg);
		border: 2px solid var(--b-accent);
		background: transparent;
	}
	.bi-dot--done {
		background: var(--b-accent);
	}
	.bi-dot--now {
		outline: 2px solid var(--b-text);
		outline-offset: 3px;
	}
	.bi-progress__bar {
		width: min(100%, 360px);
		height: 10px;
		border-radius: 5px;
		background: rgba(255, 255, 255, 0.2);
		overflow: hidden;
	}
	.bi-progress__bar span {
		display: block;
		height: 100%;
		background: var(--b-accent);
	}

	.bi-nav {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 12px;
	}
	.bi-skip {
		justify-self: center;
		color: var(--b-text);
		text-shadow: 0 2px 6px rgba(0, 0, 0, 0.7);
	}

	/* controleren */
	.bi-review {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bi-review__item {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px;
		border: 1px solid var(--b-panel-inner);
		border-radius: calc(var(--b-radius) * 0.75);
	}
	.bi-review__item--missing {
		border: 2px solid var(--b-danger);
	}
	/* grote systeemtekst: Wijzig zakt vanzelf onder de vraag */
	.bi-review__item {
		flex-wrap: wrap;
	}
	.bi-review__text {
		flex: 1 1 180px;
		min-width: 0;
	}
	.bi-review__q {
		margin: 0;
		font-weight: 700;
	}
	.bi-review__a {
		margin: 4px 0 0;
		color: var(--b-accent);
		overflow-wrap: anywhere;
	}
	.bi-review__a--empty {
		color: var(--b-muted);
		font-style: italic;
	}
	.bi-review__img {
		display: block;
		margin-top: 6px;
		width: 96px;
		height: 96px;
		object-fit: cover;
		border-radius: 8px;
		border: 2px solid var(--b-input-border);
	}
	.bi-review__edit {
		flex: none;
		padding: 8px 14px;
	}
	.bi-sent-note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		color: var(--b-accent);
		font-weight: 700;
	}
	.bi-big-icon {
		display: grid;
		place-items: center;
		width: 80px;
		height: 80px;
		border-radius: 50%;
		background: linear-gradient(var(--b-primary-top), var(--b-primary-bottom));
		color: var(--b-on-primary);
		border: 3px solid var(--b-panel-border);
	}
</style>
