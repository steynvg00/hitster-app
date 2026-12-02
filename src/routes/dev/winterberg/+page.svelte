<script lang="ts">
	/**
	 * Winterberg-skin · stijlmockups (dev-only).
	 *
	 *   /dev/winterberg?skin=a|b|c&screen=challenge|hub|leaderboard|board[&shot=1]
	 *
	 * Vier schermen × drie skins op vaste fixture-data. De opbouw volgt de echte
	 * schermen (challenge/[id] antwoordformulier, team-hub console, /leaderboard)
	 * en gebruikt waar dat kan de echte componenten en assets: PlayerScreen,
	 * TrackSegmentBar, OpenText, MultipleChoice, de powerup-iconen, de
	 * challenge-logo's, de kroon. De bord-weergave bestaat nog niet in de app;
	 * die is hier nieuw, met een placeholder-skigebiedkaart.
	 *
	 * De skin zelf zit NIET in dit bestand maar in $lib/styles/winterberg.css
	 * (data-skin op <html>); deze pagina zet alleen het attribuut.
	 */
	import { page } from '$app/state';
	import PlayerScreen from '$lib/components/game/PlayerScreen.svelte';
	import TrackSegmentBar from '$lib/components/game/TrackSegmentBar.svelte';
	import OpenText from '$lib/components/ui/OpenText.svelte';
	import MultipleChoice from '$lib/components/ui/MultipleChoice.svelte';
	import {
		CHALLENGE_LOGOS,
		ICON_ASSETS,
		MIXUP_LOGO,
		RANK_ASSETS,
		powerupIcon
	} from '$lib/mixup-assets';
	import Emblem, { TEAMS, type SkinKey, type TeamKey } from './Emblem.svelte';
	import SkiMap, { type Piste, type Station } from './SkiMap.svelte';

	const SKINS: Record<SkinKey, { attr: string; name: string }> = {
		a: { attr: 'wb-leisteen', name: 'A · Leisteen' },
		b: { attr: 'wb-vakwerk', name: 'B · Vakwerk-neon' },
		c: { attr: 'wb-hutte', name: 'C · Hüttenabend' },
		d: { attr: 'wb-dorp', name: 'D · Dorp (achtergrond)' }
	};
	type Screen = 'challenge' | 'hub' | 'leaderboard' | 'board';
	const SCREENS: Screen[] = ['challenge', 'hub', 'leaderboard', 'board'];

	const skin = $derived<SkinKey>(
		(['a', 'b', 'c', 'd'] as const).find((s) => s === page.url.searchParams.get('skin')) ?? 'a'
	);
	const screen = $derived<Screen>(
		SCREENS.find((s) => s === page.url.searchParams.get('screen')) ?? 'challenge'
	);
	const shot = $derived(page.url.searchParams.has('shot'));

	$effect(() => {
		const html = document.documentElement;
		const before = html.dataset.skin;
		html.dataset.skin = SKINS[skin].attr;
		return () => {
			if (before) html.dataset.skin = before;
			else delete html.dataset.skin;
		};
	});

	// ── Fixture ────────────────────────────────────────────────────────────
	// JS-kant van --wb-accent (OpenText/MultipleChoice/TrackSegmentBar krijgen een hex).
	const ACCENT = $derived(skin === 'd' ? '#35cbe3' : '#00e5ff');
	const ACCENT_ON = '#04131a';
	const ME: TeamKey = 'suren';

	const standings: { team: TeamKey; score: number; delta: number; streak: number }[] = [
		{ team: 'suren', score: 128, delta: 1, streak: 3 },
		{ team: 'asten', score: 117, delta: -1, streak: 0 },
		{ team: 'kappe', score: 96, delta: 0, streak: 2 },
		{ team: 'brem', score: 88, delta: 1, streak: 0 },
		{ team: 'herrloh', score: 71, delta: -1, streak: 0 },
		{ team: 'poppen', score: 54, delta: 0, streak: 0 }
	];
	const topScore = standings[0].score;

	type Row = {
		logo: keyof typeof CHALLENGE_LOGOS;
		difficulty: number;
		state: 'done' | 'play' | 'locked';
		earned?: number;
	};
	const challenges: Row[] = [
		{ logo: 'hitster', difficulty: 2, state: 'done', earned: 42 },
		{ logo: 'anthems', difficulty: 3, state: 'done', earned: 36 },
		{ logo: 'icons', difficulty: 5, state: 'play' },
		{ logo: 'effects', difficulty: 3, state: 'play' },
		{ logo: 'fragments', difficulty: 4, state: 'locked' },
		{ logo: 'mashups', difficulty: 1, state: 'locked' }
	];

	const held = [
		{ id: 'shield', name: 'Schild' },
		{ id: 'time_drain', name: 'Time drain' },
		{ id: 'x_ray', name: 'X-ray' }
	];

	function piste(d: number): Piste {
		return d <= 2 ? 'blue' : d === 3 ? 'red' : 'black';
	}
	const PISTE_NL: Record<Piste, string> = { blue: 'Blauw', red: 'Rood', black: 'Zwart' };

	const stations: Station[] = [
		{ n: 1, x: 165, y: 252, piste: 'blue', label: 'HITSTER', status: 'done' },
		{ n: 2, x: 365, y: 272, piste: 'red', label: 'ANTHEMS', status: 'done' },
		{ n: 3, x: 468, y: 300, piste: 'black', label: 'ICONS', status: 'live' },
		{ n: 4, x: 664, y: 236, piste: 'red', label: 'EFFECTS', status: 'live' },
		{ n: 5, x: 790, y: 222, piste: 'blue', label: 'LABEL', status: 'open' },
		{ n: 6, x: 588, y: 340, piste: 'black', label: 'FRAGMENTS', status: 'locked' },
		{ n: 7, x: 300, y: 452, piste: 'red', label: 'BATTLE', status: 'open' },
		{ n: 8, x: 758, y: 410, piste: 'blue', label: 'MASHUPS', status: 'locked' }
	];
	const teamsAt: { team: TeamKey; station: number }[] = [
		{ team: 'suren', station: 3 },
		{ team: 'asten', station: 3 },
		{ team: 'kappe', station: 4 },
		{ team: 'brem', station: 5 },
		{ team: 'herrloh', station: 7 },
		{ team: 'poppen', station: 2 }
	];

	// Statische waveform (deterministisch, geen audio nodig voor een mockup).
	const bars = Array.from({ length: 46 }, (_, i) => {
		const v = Math.abs(Math.sin(i * 0.61) * 0.6 + Math.sin(i * 1.7) * 0.3) + 0.12;
		return Math.min(1, v);
	});
	const progress = 0.42;

	let year = $state('2022');
	let artist = $state('Sub Zero Project');
	let title = $state('');
</script>

<svelte:head><title>Winterberg · {SKINS[skin].name} · {screen}</title></svelte:head>

{#snippet difficulty(d: number)}
	{#if skin === 'c' || skin === 'd'}
		{@const p = piste(d)}
		<span class="piste-chip piste-chip--{p}"
			><span class="piste-chip__dot"></span>{PISTE_NL[p]}</span
		>
	{:else}
		<span class="pips pips--{skin}" aria-label="Moeilijkheid {d} van 5">
			{#each [1, 2, 3, 4, 5] as k (k)}
				<span class="pip" class:pip--on={k <= d}></span>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet scene()}
	{#if skin === 'a'}
		<!-- leisteen-dakrand met sneeuw -->
		<svg class="scene scene--a" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true">
			<path
				d="M0 40 L0 18 Q30 10 60 16 T130 14 T200 18 T270 12 T340 17 T390 14 L390 40 Z"
				fill="#e8f3ff"
				opacity="0.9"
			/>
		</svg>
	{:else if skin === 'c'}
		<!-- hutjes met raamlicht onder aan het scherm -->
		<svg
			class="scene scene--c"
			viewBox="0 0 390 70"
			preserveAspectRatio="xMidYMax slice"
			aria-hidden="true"
		>
			<path d="M0 70 L0 46 Q100 30 200 44 T390 40 L390 70 Z" fill="#dbe5f3" opacity="0.18" />
			{#each [150, 238] as x (x)}
				<g transform="translate({x} 34)">
					<path d="M-22 10 L0 -10 L22 10 L22 34 L-22 34 Z" fill="#2a1a0e" />
					<path
						d="M-26 11 L0 -13 L26 11"
						fill="none"
						stroke="#f2f8ff"
						stroke-width="3"
						opacity="0.7"
					/>
					<rect x="-12" y="14" width="9" height="8" fill="#ffc27a" />
					<rect x="4" y="14" width="9" height="8" fill="#ffc27a" opacity="0.8" />
				</g>
			{/each}
		</svg>
	{/if}
{/snippet}

{#if !shot}
	<nav class="mock-nav">
		{#each Object.entries(SKINS) as [k, s] (k)}
			<a href="?skin={k}&screen={screen}" class:on={k === skin}>{s.name}</a>
		{/each}
		<span class="sep"></span>
		{#each SCREENS as s (s)}
			<a href="?skin={skin}&screen={s}" class:on={s === screen}>{s}</a>
		{/each}
	</nav>
{/if}

<!-- ══ CHALLENGE-SCHERM (antwoordformulier, scherm 7B) ═══════════════════ -->
{#if screen === 'challenge'}
	<div class="phone">
		<PlayerScreen fitViewport flushTop class="answer-screen wb-answer">
			<div class="top-zone">
				<div class="flex items-center justify-between px-5">
					<span class="team-pill">
						<Emblem team={ME} {skin} size={26} />
						<span class="text-[11px] font-extrabold tracking-[0.1em] text-mixup-paper uppercase"
							>{TEAMS[ME].name}</span
						>
					</span>
					<div class="flex items-center gap-2.5">
						{@render difficulty(3)}
						<span class="timer">01:12</span>
					</div>
				</div>

				<div class="px-5 pt-3 pb-2.5">
					<TrackSegmentBar
						count={4}
						activeIndex={2}
						fillStatus={['full', 'full', 'partial', 'empty']}
						doubt={{ 1: true }}
						hex={ACCENT}
						onColor={ACCENT_ON}
						onselect={() => {}}
						ontoggledoubt={() => {}}
					/>
				</div>

				<div class="wb-card audio mx-5 mb-3 px-3.5 py-3">
					<div class="flex items-center gap-3">
						<button type="button" class="play" aria-label="Afspelen">
							<svg class="ml-0.5 h-5 w-5" fill="currentColor" viewBox="0 0 20 20"
								><path
									d="M6.3 2.841A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z"
								/></svg
							>
						</button>
						<svg class="wave" viewBox="0 0 184 34" preserveAspectRatio="none" aria-hidden="true">
							{#each bars as b, i (i)}
								<rect
									x={i * 4}
									y={17 - b * 15}
									width="2.4"
									height={b * 30}
									rx="1.2"
									class={i / bars.length < progress ? 'wave__on' : 'wave__off'}
								/>
							{/each}
						</svg>
						<span class="shrink-0 font-data text-[11px] font-medium text-mixup-muted"
							>0:13 / 0:30</span
						>
					</div>
				</div>
			</div>

			<div class="scroll-zone">
				<div class="wb-card wb-card--lit form mx-4 flex flex-col gap-3.5 p-4">
					<div class="flex items-center justify-between">
						<span class="wb-label">Track 3 <span style="opacity:.55">/ 4</span></span>
						<span class="font-data text-[10px] tracking-[0.14em] text-mixup-muted"
							>HITSTER · NORMAAL</span
						>
					</div>
					<div class="wb-divider"></div>

					<div class="flex flex-col gap-1.5">
						<span class="field-label">Artiest</span>
						<OpenText
							name="artist"
							teamHex={ACCENT}
							placeholder="Typ je antwoord…"
							bind:value={artist}
						/>
					</div>
					<div class="flex flex-col gap-1.5">
						<span class="field-label">Titel <span class="bonus">Bonus</span></span>
						<OpenText
							name="title"
							teamHex={ACCENT}
							placeholder="Typ je antwoord…"
							bind:value={title}
						/>
					</div>
					<div class="flex flex-col gap-1.5">
						<span class="field-label">Jaar</span>
						<MultipleChoice
							name="year"
							options={['2019', '2020', '2021', '2022', '2023', '2024']}
							teamHex={ACCENT}
							onColor={ACCENT_ON}
							layout="chips"
							bind:value={year}
						/>
					</div>
				</div>

				<div class="wb-card mx-4 mt-3 flex items-center gap-2.5 px-3 py-2">
					<span class="wb-label shrink-0">Powerups</span>
					<div class="flex gap-2">
						{#each held as p (p.id)}
							<span class="pu"><img src={powerupIcon(p.id)} alt={p.name} /></span>
						{/each}
					</div>
				</div>

				<div class="mx-4 mt-3.5 flex gap-2.5 pb-2">
					<button type="button" class="mixup-btn flex-1 mixup-btn-primary">Inleveren</button>
					<button type="button" class="mixup-btn w-[52px] mixup-btn-ghost" aria-label="Twijfel"
						>?</button
					>
				</div>
			</div>
			{@render scene()}
		</PlayerScreen>
	</div>

	<!-- ══ TEAM-HUB (console, scherm 5) ════════════════════════════════════ -->
{:else if screen === 'hub'}
	<div class="phone">
		<PlayerScreen class="hub">
			<div class="wb-banner">
				<Emblem team={ME} {skin} size={58} />
				<div class="min-w-0 flex-1">
					<div class="wb-banner__eyebrow">Jouw team</div>
					<div class="wb-banner__team">{TEAMS[ME].name}</div>
				</div>
				<img src={RANK_ASSETS.crown} alt="Koploper" class="crown" />
			</div>

			<div class="flex gap-2.5 px-5 pt-3.5">
				<div class="wb-card flex-1 py-3 text-center">
					<div
						class="font-display text-[34px] leading-none font-black text-mixup-yellow tabular-nums"
					>
						128
					</div>
					<div class="mt-1 text-[10px] font-bold tracking-[0.1em] text-mixup-muted">SCORE</div>
				</div>
				<div class="wb-card flex-1 py-3 text-center">
					<div
						class="font-display text-[34px] leading-none font-black text-mixup-cyan tabular-nums"
					>
						#1
					</div>
					<div class="mt-1 text-[10px] font-bold tracking-[0.1em] text-mixup-muted">VAN 6</div>
				</div>
			</div>

			<div class="px-5 pt-3">
				<div class="wb-card flex flex-col gap-2.5 p-3.5">
					<span class="wb-label">Powerups</span>
					<div class="flex gap-2.5">
						{#each held as p (p.id)}
							<div class="pu-card">
								<span class="pu"><img src={powerupIcon(p.id)} alt="" /></span>
								<span class="text-[10px] font-bold tracking-[0.08em] text-mixup-soft uppercase"
									>{p.name}</span
								>
							</div>
						{/each}
					</div>
				</div>
			</div>

			<div class="flex items-center justify-between px-5 pt-4 pb-2">
				<span class="wb-label">Challenges</span>
				<div class="flex items-center gap-2">
					<span class="text-[10px] font-bold tracking-[0.1em] text-mixup-muted">2/6 KLAAR</span>
					<span class="hub-link">STAND</span>
				</div>
			</div>
			<div class="wb-divider mx-5 mb-2.5"></div>

			<div class="flex flex-col gap-2.5 px-5">
				{#each challenges as ch (ch.logo)}
					{@const logo = CHALLENGE_LOGOS[ch.logo]}
					<div
						class="wb-card flex items-center gap-2.5 px-3 py-2"
						style="opacity: {ch.state === 'locked' ? 0.6 : 1};"
					>
						<span class="ch-logo-slot">
							<span
								class="ch-logo"
								style="height: {logo.height}px; background-image: url('{logo.src}');"
							></span>
						</span>
						{@render difficulty(ch.difficulty)}
						{#if ch.state === 'locked'}
							<img src={ICON_ASSETS.lock} alt="" class="ch-lock" />
						{:else if ch.state === 'done'}
							<span class="ch-tag ch-tag--done">DONE · +{ch.earned}</span>
						{:else}
							<span class="ch-tag ch-tag--play">▶ PLAY</span>
						{/if}
					</div>
				{/each}
			</div>
			{@render scene()}
		</PlayerScreen>
	</div>

	<!-- ══ LEADERBOARD (TV, 1280x720) ══════════════════════════════════════ -->
{:else if screen === 'leaderboard'}
	<div class="tv mixup-page">
		<div class="tv__inner">
			<img src={MIXUP_LOGO} alt="M!XUP" class="tv__logo" />
			<h1 class="tv__title">Tussenstand</h1>
			<div class="tv__sub">WINTERBERG · RONDE 2 VAN 3</div>
			<div class="wb-divider tv__divider"></div>
			<div class="tv__rows">
				{#each standings as row, i (row.team)}
					<div class="wb-card tv-row" class:wb-card--lit={i === 0}>
						<span class="tv-row__rank">{i + 1}</span>
						<Emblem team={row.team} {skin} size={40} />
						<span class="tv-row__name">
							{TEAMS[row.team].name}
							{#if row.streak >= 2}<span class="tv-row__flag">🔥</span>{/if}
							{#if row.delta !== 0}
								<span class="tv-row__move" class:up={row.delta > 0}
									>{row.delta > 0 ? '▲' : '▼'}</span
								>
							{/if}
						</span>
						<span class="tv-row__track">
							<span class="tv-row__fill" style="width: {(row.score / topScore) * 100}%;"></span>
						</span>
						<span class="tv-row__score">{row.score}</span>
						<span class="tv-row__crown">
							{#if row.score === topScore}<img src={RANK_ASSETS.crown} alt="Koploper" />{/if}
						</span>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- ══ BORD (TV, 1280x720) — nieuw, skigebied als speelbord ═════════════ -->
{:else}
	<div class="tv board mixup-page">
		<div class="board__map wb-card">
			<SkiMap {skin} {stations} {teamsAt} />
			<div class="board__legend">
				{#each ['blue', 'red', 'black'] as const as p (p)}
					<span class="legend-item"
						><span class="legend-dot legend-dot--{p}"></span>{PISTE_NL[p]}</span
					>
				{/each}
				<span class="legend-item"><span class="legend-lift"></span>Lift</span>
				<span class="legend-item opacity-70">placeholder-kaart</span>
			</div>
		</div>
		<aside class="board__side">
			<div class="flex items-center gap-3">
				<img src={MIXUP_LOGO} alt="M!XUP" class="h-[34px] w-auto" />
				<div>
					<div class="board__title">Challenge-bord</div>
					<div class="font-data text-[10px] tracking-[0.18em] text-mixup-muted">
						SKILIFTKARUSSELL · 8 STATIONS
					</div>
				</div>
			</div>
			<div class="wb-divider my-3"></div>
			<div class="flex flex-col gap-1.5">
				{#each stations as s (s.n)}
					<div class="wb-card station-row" style="opacity: {s.status === 'locked' ? 0.55 : 1};">
						<span class="station-num station-num--{s.piste}">{s.n}</span>
						<span class="flex-1 text-[12px] font-extrabold tracking-[0.1em] text-mixup-paper"
							>{s.label}</span
						>
						<span class="flex -space-x-1.5">
							{#each teamsAt.filter((t) => t.station === s.n) as t (t.team)}
								<Emblem team={t.team} {skin} size={24} glow={false} />
							{/each}
						</span>
						<span class="st st--{s.status}"
							>{{ done: 'KLAAR', live: 'LIVE', open: 'OPEN', locked: 'SCAN' }[s.status]}</span
						>
					</div>
				{/each}
			</div>
			<div class="wb-divider my-3"></div>
			<div class="wb-label mb-1.5">Top 3</div>
			<div class="flex flex-col gap-1">
				{#each standings.slice(0, 3) as row, i (row.team)}
					<div class="flex items-center gap-2">
						<span class="w-4 font-display text-[18px] font-black text-mixup-muted">{i + 1}</span>
						<Emblem team={row.team} {skin} size={26} glow={false} />
						<span class="flex-1 text-[12px] font-extrabold tracking-[0.08em] uppercase"
							>{TEAMS[row.team].name}</span
						>
						{#if i === 0}<img src={RANK_ASSETS.crown} alt="" class="h-[18px] w-auto" />{/if}
						<span class="font-display text-[20px] font-black text-mixup-yellow tabular-nums"
							>{row.score}</span
						>
					</div>
				{/each}
			</div>
		</aside>
	</div>
{/if}

<style>
	/* ── mockup-chroom ───────────────────────────────────────────────── */
	.mock-nav {
		position: fixed;
		top: 8px;
		right: 8px;
		z-index: 100;
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
		max-width: 520px;
		padding: 6px;
		border-radius: 10px;
		background: rgba(0, 0, 0, 0.7);
		font-family: var(--font-data);
		font-size: 11px;
	}
	.mock-nav a {
		padding: 3px 7px;
		border-radius: 6px;
		color: #8e9bc9;
	}
	.mock-nav a.on {
		background: #00e5ff;
		color: #04131a;
	}
	.mock-nav .sep {
		width: 1px;
		background: #444;
	}
	.phone {
		max-width: 390px;
		margin: 0 auto;
		position: relative;
	}
	/* Dorp: de kolombreedte komt uit de skin (zoals op de echte pagina). */
	:global(html[data-skin='wb-dorp']) .phone {
		max-width: none;
	}

	/* ── challenge-scherm ────────────────────────────────────────────── */
	.team-pill {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 3px 12px 3px 4px;
		border-radius: 999px;
		background: rgba(229, 242, 255, 0.06);
		border: 1px solid rgba(229, 242, 255, 0.16);
	}
	.timer {
		font-family: var(--font-ui);
		font-size: 28px;
		font-weight: 700;
		line-height: 1;
		color: var(--wb-accent);
		text-shadow: 0 0 16px color-mix(in srgb, var(--wb-accent) 55%, transparent);
		font-variant-numeric: tabular-nums;
	}
	.play {
		width: 56px;
		height: 56px;
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		background: var(--wb-accent);
		color: var(--wb-accent-on);
		border: 2px solid rgba(229, 242, 255, 0.5);
		box-shadow: 0 0 22px color-mix(in srgb, var(--wb-accent) 55%, transparent);
	}
	.wave {
		flex: 1;
		height: 34px;
		min-width: 0;
	}
	.wave__on {
		fill: var(--wb-accent);
	}
	.wave__off {
		fill: rgba(229, 242, 255, 0.28);
	}
	.field-label {
		display: flex;
		align-items: center;
		gap: 6px;
		font-family: var(--font-ui);
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--color-mixup-paper);
	}
	.bonus {
		border-radius: 999px;
		padding: 1px 7px;
		font-size: 10px;
		letter-spacing: 0.04em;
		text-transform: none;
		color: var(--wb-ice);
		background: rgba(159, 232, 255, 0.14);
	}
	.pu {
		width: 42px;
		height: 42px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 12px;
		background: rgba(229, 242, 255, 0.05);
		border: 1px solid rgba(229, 242, 255, 0.16);
	}
	.pu img {
		width: 34px;
		height: 34px;
		object-fit: contain;
		filter: drop-shadow(0 0 6px rgba(0, 229, 255, 0.35));
	}
	.pu-card {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}

	/* De echte .top-zone/.scroll-zone zitten in de challenge-pagina zelf; hier
	   een vereenvoudigde kopie zodat het scherm dezelfde verdeling heeft. */
	.top-zone {
		flex: 0 0 auto;
	}
	.scroll-zone {
		flex: 1 1 auto;
		overflow: auto;
		padding-bottom: 70px;
	}

	/* ── team-hub ────────────────────────────────────────────────────── */
	:global(.hub) {
		padding-left: 0 !important;
		padding-right: 0 !important;
	}
	.wb-banner {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0 14px;
		padding: 14px 16px;
		background: var(--wb-card-bg);
		border: var(--wb-card-border);
		border-radius: var(--wb-card-radius);
		box-shadow: var(--wb-card-shadow);
	}
	.wb-banner__eyebrow {
		font-family: var(--font-data);
		font-size: 10px;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: var(--wb-label);
	}
	.wb-banner__team {
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 34px;
		line-height: 0.95;
		text-transform: uppercase;
		color: var(--color-mixup-paper);
	}
	.crown {
		height: 44px;
		width: auto;
		filter: drop-shadow(0 0 10px rgba(255, 230, 0, 0.5));
	}
	.hub-link {
		height: 26px;
		padding: 0 10px;
		display: inline-flex;
		align-items: center;
		font-family: var(--font-data);
		font-size: 10px;
		letter-spacing: 0.14em;
		background: rgba(229, 242, 255, 0.05);
		border: 1px solid rgba(229, 242, 255, 0.18);
		border-radius: 999px;
		color: var(--color-mixup-muted);
	}
	.ch-logo-slot {
		flex: 1;
		min-width: 0;
		height: 40px;
		display: flex;
		align-items: center;
	}
	.ch-logo {
		display: inline-block;
		width: 100%;
		max-width: 140px;
		background-size: contain;
		background-repeat: no-repeat;
		background-position: left center;
	}
	.ch-lock {
		width: 22px;
		height: 27px;
		object-fit: contain;
	}
	.ch-tag {
		font-family: var(--font-ui);
		font-weight: 800;
		font-size: 10px;
		letter-spacing: 0.1em;
		border-radius: 999px;
		padding: 6px 11px;
		border: 1px solid;
		white-space: nowrap;
	}
	.ch-tag--done {
		background: rgba(43, 217, 122, 0.1);
		border-color: rgba(43, 217, 122, 0.5);
		color: var(--color-mixup-green);
	}
	.ch-tag--play {
		background: color-mix(in srgb, var(--wb-accent) 16%, transparent);
		border-color: var(--wb-accent);
		color: var(--color-mixup-paper);
	}

	/* ── moeilijkheid ────────────────────────────────────────────────── */
	.pips {
		display: inline-flex;
		gap: 3px;
		align-items: center;
	}
	.pip {
		width: 7px;
		height: 7px;
		transform: rotate(45deg);
		background: rgba(229, 242, 255, 0.14);
	}
	.pip--on {
		background: linear-gradient(135deg, #d8fbff, #00e5ff);
		box-shadow: 0 0 5px rgba(0, 229, 255, 0.6);
	}
	.pips--b .pip {
		transform: skewX(-20deg);
		width: 4px;
		height: 12px;
	}
	.pips--b .pip--on {
		background: #ff2daa;
		box-shadow: 0 0 6px #ff2daa;
	}
	.piste-chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 3px 8px 3px 4px;
		border-radius: 999px;
		font-family: var(--font-ui);
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: #f2f8ff;
		color: #1b1a2c;
		white-space: nowrap;
	}
	.piste-chip__dot {
		width: 12px;
		height: 12px;
		border-radius: 999px;
	}
	.piste-chip--blue .piste-chip__dot {
		background: var(--wb-piste-blue);
	}
	.piste-chip--red .piste-chip__dot {
		background: var(--wb-piste-red);
	}
	.piste-chip--black .piste-chip__dot {
		background: var(--wb-piste-black);
		border-radius: 2px;
		transform: rotate(45deg) scale(0.85);
	}

	/* ── decor onderaan ──────────────────────────────────────────────── */
	.scene {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		pointer-events: none;
	}
	.scene--a {
		height: 26px;
		opacity: 0.18;
	}
	.scene--c {
		height: 70px;
	}

	/* ── TV ──────────────────────────────────────────────────────────── */
	.tv {
		position: relative;
		min-height: 100svh;
		overflow: hidden;
		font-family: var(--font-ui);
	}
	.tv__inner {
		position: relative;
		z-index: 1;
		min-height: 100svh;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 18px 120px 18px;
	}
	.tv__logo {
		width: 140px;
	}
	.tv__title {
		margin-top: 8px;
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 46px;
		line-height: 1;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		text-shadow: 0 0 30px rgba(0, 229, 255, 0.55);
	}
	.tv__sub {
		margin-top: 6px;
		font-family: var(--font-data);
		font-size: 12px;
		letter-spacing: 0.24em;
		color: var(--wb-label);
	}
	.tv__divider {
		width: 60%;
		margin: 12px 0 12px;
	}
	.tv__rows {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.tv-row {
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 4px 20px;
	}
	.tv-row__rank {
		width: 30px;
		text-align: right;
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 34px;
		color: var(--color-mixup-muted);
	}
	.tv-row__name {
		width: 260px;
		display: flex;
		align-items: center;
		gap: 0.4em;
		font-weight: 800;
		font-size: 22px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.tv-row__flag,
	.tv-row__move {
		font-size: 0.7em;
	}
	.tv-row__move {
		color: #ff2daa;
	}
	.tv-row__move.up {
		color: #2bd97a;
	}
	.tv-row__track {
		flex: 1;
		height: 14px;
		border-radius: 999px;
		background: rgba(229, 242, 255, 0.08);
		overflow: hidden;
	}
	.tv-row__fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--gradient-mixup-brand);
	}
	.tv-row__score {
		width: 80px;
		text-align: right;
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 38px;
		color: var(--color-mixup-yellow);
		font-variant-numeric: tabular-nums;
	}
	.tv-row__crown {
		width: 44px;
	}
	.tv-row__crown img {
		height: 34px;
		width: auto;
		filter: drop-shadow(0 0 8px rgba(255, 230, 0, 0.5));
	}

	/* ── bord ────────────────────────────────────────────────────────── */
	.board {
		display: grid;
		grid-template-columns: 1fr 340px;
		gap: 18px;
		padding: 20px;
		height: 100svh;
		box-sizing: border-box;
	}
	.board__side {
		position: relative;
		z-index: 1;
	}
	.board__map {
		position: relative;
		z-index: 1;
		overflow: hidden;
		padding: 0;
	}
	.board__legend {
		position: absolute;
		left: 14px;
		bottom: 12px;
		display: flex;
		gap: 14px;
		padding: 6px 12px;
		border-radius: 999px;
		background: rgba(11, 11, 31, 0.72);
		font-family: var(--font-data);
		font-size: 10px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #e5f2ff;
	}
	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.legend-dot {
		width: 14px;
		height: 4px;
		border-radius: 2px;
		outline: 1px solid rgba(255, 255, 255, 0.5);
	}
	.legend-dot--blue {
		background: var(--wb-piste-blue);
	}
	.legend-dot--red {
		background: var(--wb-piste-red);
	}
	.legend-dot--black {
		background: var(--wb-piste-black);
	}
	.legend-lift {
		width: 16px;
		border-top: 2px dotted #e5f2ff;
	}
	.board__side {
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.board__title {
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 26px;
		line-height: 1;
		text-transform: uppercase;
	}
	.station-row {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 5px 9px;
		min-height: 38px;
	}
	.station-num {
		width: 22px;
		height: 22px;
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		border: 1.5px solid #f2f8ff;
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 13px;
		color: #fff;
	}
	.station-num--blue {
		background: var(--wb-piste-blue);
	}
	.station-num--red {
		background: var(--wb-piste-red);
	}
	.station-num--black {
		background: var(--wb-piste-black);
	}
	.st {
		font-family: var(--font-data);
		font-size: 9px;
		letter-spacing: 0.14em;
		padding: 3px 7px;
		border-radius: 999px;
		border: 1px solid rgba(229, 242, 255, 0.2);
		color: var(--color-mixup-muted);
	}
	.st--done {
		color: var(--color-mixup-green);
		border-color: rgba(43, 217, 122, 0.5);
	}
	.st--live {
		color: var(--wb-accent-on);
		background: var(--wb-accent);
		border-color: var(--wb-accent);
	}

	/* ── skin-specifieke accenten in deze mockups ───────────────────── */
	:global(html[data-skin='wb-dorp']) .team-pill {
		background: rgba(51, 58, 81, 0.8);
		border-color: rgba(222, 231, 246, 0.2);
	}
	:global(html[data-skin='wb-dorp']) .pu {
		background: rgba(51, 58, 81, 0.82);
		border-color: rgba(222, 231, 246, 0.2);
	}
	:global(html[data-skin='wb-dorp']) .bonus {
		color: var(--color-wb-lamp);
		background: color-mix(in srgb, var(--color-wb-window) 16%, transparent);
	}
	:global(html[data-skin='wb-dorp']) .piste-chip {
		background: var(--color-wb-snow);
		color: var(--color-wb-night);
	}
	:global(html[data-skin='wb-vakwerk']) .play {
		border-radius: 4px;
		box-shadow:
			0 0 10px #00e5ff,
			0 0 28px rgba(0, 229, 255, 0.5);
	}
	:global(html[data-skin='wb-vakwerk']) .pu,
	:global(html[data-skin='wb-vakwerk']) .hub-link,
	:global(html[data-skin='wb-vakwerk']) .ch-tag,
	:global(html[data-skin='wb-vakwerk']) .team-pill {
		border-radius: 3px;
	}
	:global(html[data-skin='wb-vakwerk']) .tv-row__track {
		border-radius: 0;
		height: 10px;
		background: repeating-linear-gradient(
			60deg,
			rgba(0, 229, 255, 0.12) 0 2px,
			transparent 2px 10px
		);
	}
	:global(html[data-skin='wb-vakwerk']) .tv-row__fill {
		border-radius: 0;
		box-shadow: 0 0 10px rgba(255, 45, 170, 0.7);
	}
	:global(html[data-skin='wb-leisteen']) .tv-row__track {
		height: 12px;
		border-radius: 3px;
		background: var(--wb-texture), #141b26;
		box-shadow: inset 0 0 0 1px rgba(159, 232, 255, 0.15);
	}
	:global(html[data-skin='wb-leisteen']) .tv-row__fill {
		border-radius: 3px;
		background: linear-gradient(90deg, #00e5ff, #9fe8ff);
		box-shadow: 0 0 10px rgba(0, 229, 255, 0.45);
	}
	:global(html[data-skin='wb-hutte']) .tv-row__track {
		height: 12px;
		background: var(--wb-grain);
		box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.6);
	}
	:global(html[data-skin='wb-hutte']) .tv-row__fill {
		background: linear-gradient(90deg, #00e5ff, #7c4dff);
		box-shadow: 0 0 12px rgba(255, 160, 70, 0.35);
	}
	:global(html[data-skin='wb-hutte']) .tv__title {
		text-shadow:
			0 0 24px rgba(255, 160, 70, 0.55),
			0 0 2px #ffb25c;
	}
	:global(html[data-skin='wb-hutte']) .pu {
		background: rgba(40, 28, 22, 0.6);
		border-color: rgba(255, 178, 92, 0.35);
	}
	:global(html[data-skin='wb-hutte']) .timer {
		color: #00e5ff;
	}
	:global(html[data-skin='wb-leisteen']) .pu {
		background: var(--wb-texture), #18212e;
		border-color: rgba(159, 232, 255, 0.22);
		border-radius: 10px;
	}
</style>
