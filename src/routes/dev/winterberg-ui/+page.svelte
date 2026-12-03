<script lang="ts">
	/**
	 * Winterberg-UI · statische mockups (dev-only, geen spellogica).
	 *
	 *   /dev/winterberg-ui?v=a|b&screen=ipad|tv[&shot=1]
	 *
	 *   ipad  challenge-frame op één iPad liggend (1180x820), die tussen de
	 *         teams wordt doorgegeven: kop (team, ronde, timer), grote vrije
	 *         inhoudszone, antwoordgebied, actiebalk.
	 *   tv    spelbord op de TV (1920x1080), alleen kijken: start, vier bergen,
	 *         finish, liften, pistes, teamfiches, beurt en stand.
	 *
	 * De skin zit in $lib/styles/winterberg-ui.css (data-skin wbu-fachwerk /
	 * wbu-huette); deze pagina zet alleen het attribuut. Achtergronden zijn de
	 * bestaande nachtdorp-beelden (liggend voor de iPad, breed voor de TV).
	 */
	import { page } from '$app/state';
	import Shield, { TEAMS, type TeamKey, type Variant } from './Shield.svelte';
	import Medallion, { POWERUP_NAMES, type PowerupKind } from './Medallion.svelte';
	import Board from './Board.svelte';

	const v = $derived<Variant>(page.url.searchParams.get('v') === 'b' ? 'b' : 'a');
	const screen = $derived<'ipad' | 'tv'>(
		page.url.searchParams.get('screen') === 'tv' ? 'tv' : 'ipad'
	);
	const shot = $derived(page.url.searchParams.has('shot'));
	const SKIN = { a: 'wbu-fachwerk', b: 'wbu-huette' } as const;
	const NAME = { a: 'A · Sauerland Fachwerk', b: 'B · Hüttenabend' } as const;

	$effect(() => {
		const html = document.documentElement;
		const before = html.dataset.skin;
		html.dataset.skin = SKIN[v];
		return () => {
			if (before) html.dataset.skin = before;
			else delete html.dataset.skin;
		};
	});

	// Teamthema (alleen B, alleen de console): ?team=kahler-asten|bremberg|surenberg|poppenberg
	const TEAM_THEMES = {
		'kahler-asten': 'asten',
		bremberg: 'brem',
		surenberg: 'suren',
		poppenberg: 'poppen'
	} as const satisfies Record<string, TeamKey>;
	type TeamTheme = keyof typeof TEAM_THEMES;
	const teamTheme = $derived<TeamTheme>(
		(Object.keys(TEAM_THEMES) as TeamTheme[]).find(
			(t) => t === page.url.searchParams.get('team')
		) ?? 'surenberg'
	);

	// ── Fixture ────────────────────────────────────────────────────────
	const ME = $derived<TeamKey>(TEAM_THEMES[teamTheme]);
	const held: PowerupKind[] = ['shield', 'hourglass', 'eye'];
	const years = ['1998', '1999', '2000', '2001', '2002', '2003'];
	let year = $state('2000');
	let artist = $state('Scooter');
	let title = $state('');

	const standings: { team: TeamKey; score: number }[] = [
		{ team: 'suren', score: 128 },
		{ team: 'asten', score: 117 },
		{ team: 'kappe', score: 96 },
		{ team: 'brem', score: 88 },
		{ team: 'herrloh', score: 71 },
		{ team: 'poppen', score: 54 }
	];
	const pieces: { team: TeamKey; field: number }[] = [
		{ team: 'suren', field: 21 },
		{ team: 'asten', field: 24 },
		{ team: 'kappe', field: 2 },
		{ team: 'brem', field: 2 },
		{ team: 'herrloh', field: 4 },
		{ team: 'poppen', field: 1 }
	];
	const ACTIVE: TeamKey = 'suren';

	// Bierviltje: geschulpte rand
	const coasterEdge = (() => {
		const n = 40;
		const pts: string[] = [];
		for (let i = 0; i <= n; i++) {
			const a = (i / n) * Math.PI * 2;
			const r = i % 2 ? 46 : 48.5;
			pts.push(`${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}`);
		}
		return 'M' + pts.join(' L') + 'Z';
	})();
</script>

<svelte:head>
	<title>Winterberg-UI · {NAME[v]} · {screen}</title>
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@500;700&family=UnifrakturMaguntia&family=Alegreya:wght@400;700&family=Alegreya+SC:wght@700&family=Kalam:wght@400;700&family=Nunito:wght@600;700;800;900&display=swap"
	/>
</svelte:head>

{#snippet coaster(label: string, value: string)}
	<svg class="coaster" viewBox="0 0 100 100" role="img" aria-label="{label} {value}">
		<path d={coasterEdge} fill="#f7f1e3" stroke="#7d5f24" stroke-width="1" />
		<circle cx="50" cy="50" r="38" fill="none" class="coaster__ring" stroke-width="3" />
		<circle cx="50" cy="50" r="34" fill="none" class="coaster__ring" stroke-width="1" />
		<text x="50" y="34" text-anchor="middle" class="coaster__label">{label}</text>
		<text x="50" y="64" text-anchor="middle" class="coaster__value">{value}</text>
	</svg>
{/snippet}

{#snippet pisteChip(kind: 'blue' | 'red' | 'black', text: string, small = false)}
	<span class="wbu-chip piste piste--{kind}" class:wbu-chip--small={small}
		><span class="piste__dot"></span>{text}</span
	>
{/snippet}

{#if !shot}
	<nav class="mock-nav">
		<a href="?v=a&screen={screen}" class:on={v === 'a'}>A Fachwerk</a>
		<a href="?v=b&screen={screen}" class:on={v === 'b'}>B Hüttenabend</a>
		<span class="sep"></span>
		<a href="?v={v}&screen=ipad" class:on={screen === 'ipad'}>iPad</a>
		<a href="?v={v}&screen=tv" class:on={screen === 'tv'}>TV</a>
	</nav>
{/if}

<!-- ══ iPad · challenge-frame ════════════════════════════════════════ -->
{#if screen === 'ipad'}
	<div class="ipad v-{v}" data-team={v === 'b' ? teamTheme : undefined}>
		<header class="ipad__head" class:wbt-bar-top={v === 'b'}>
			<div class="ipad__team" class:team-etiket={v === 'b'}>
				<Shield team={ME} variant={v} size={v === 'b' ? 40 : 50} />
				<div>
					<div class="ipad__team-name">{TEAMS[ME].name}</div>
					<div class="ipad__team-sub">is aan de beurt</div>
				</div>
			</div>
			<div class="ipad__round">
				{#if v === 'b'}
					<div class="etiket">
						<span class="wbu-title etiket__title">Ronde 2</span>
						<span class="etiket__sub">Challenge 3 van 8</span>
					</div>
				{:else}
					<span class="wbu-title ipad__round-title">Ronde 2</span>
					<span class="ipad__round-sub">Challenge 3 van 8</span>
				{/if}
			</div>
			<div class="ipad__timer">
				{#if v === 'b'}
					{@render coaster('Tijd', '1:12')}
				{:else}
					<div class="timerbox">
						<span class="timerbox__label">Tijd</span>
						<span class="timerbox__value">1:12</span>
					</div>
				{/if}
			</div>
		</header>

		<main class="ipad__main">
			<section class="wbu-card ipad__content">
				<div class="flex items-start justify-between gap-4">
					<h1 class="wbu-title ipad__h1">Raad het nummer</h1>
					<div class="flex shrink-0 gap-2">
						<span class="wbu-chip wbu-chip--small">Hitster</span>
						{@render pisteChip('red', 'Rood', true)}
					</div>
				</div>
				<p class="ipad__lede">
					Luister samen naar het fragment en vul in wat je weet. Het jaar telt dubbel.
				</p>
				<div class="player">
					<button type="button" class="player__btn" aria-label="Afspelen">
						<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"
							><path d="M8 5v14l11-7z" fill="currentColor" /></svg
						>
					</button>
					<div class="player__track"><span class="player__fill" style="width: 42%"></span></div>
					<span class="player__time">0:13 / 0:30</span>
				</div>
				<div class="freezone">
					<span>Vrije inhoudszone</span>
					<small>hoes, foto, fragment of puzzel van de challenge</small>
				</div>
			</section>

			<section class="wbu-card ipad__answer">
				<span class="wbu-label">Jouw antwoord</span>
				<label class="field">
					<span class="field__label">Artiest</span>
					<input class="wbu-input" bind:value={artist} />
				</label>
				<label class="field">
					<span class="field__label"
						>Titel <span class="wbu-chip wbu-chip--small bonus">Bonus</span></span
					>
					<input class="wbu-input" placeholder="Typ de titel…" bind:value={title} />
				</label>
				<div class="field">
					<span class="field__label">Jaar</span>
					<div class="flex flex-wrap gap-2">
						{#each years as y (y)}
							<button
								type="button"
								class="wbu-chip"
								aria-pressed={year === y}
								onclick={() => (year = y)}>{y}</button
							>
						{/each}
					</div>
				</div>
			</section>
		</main>

		<footer class="ipad__bar" class:wbt-bar-bottom={v === 'b'}>
			<div class="flex items-center gap-4">
				<span class="ipad__bar-label">Powerups</span>
				{#each held as p (p)}
					<button type="button" class="medal" aria-label={POWERUP_NAMES[p]}>
						<Medallion kind={p} variant={v} size={v === 'b' ? 52 : 60} />
						<span class="medal__name">{POWERUP_NAMES[p]}</span>
					</button>
				{/each}
			</div>
			<div class="flex items-center gap-3">
				<button type="button" class="wbu-btn wbu-btn--secondary">Twijfel</button>
				<button type="button" class="wbu-btn wbu-btn--primary ipad__submit">Inleveren</button>
			</div>
		</footer>
	</div>

	<!-- ══ TV · spelbord ════════════════════════════════════════════════ -->
{:else}
	<div class="tv v-{v}">
		<header class="tv__head">
			<div>
				<h1 class="wbu-title tv__title">De Winterberg-tocht</h1>
				<p class="tv__sub">Ronde 2 van 3 · vijf challenges gespeeld</p>
			</div>
			<div class="tv__legend">
				{@render pisteChip('blue', 'Blauw · rustig')}
				{@render pisteChip('red', 'Rood · gewoon')}
				{@render pisteChip('black', 'Zwart · snel')}
				<span class="wbu-chip"><span aria-hidden="true">↑</span> Lift kost punten</span>
			</div>
		</header>
		{#if v === 'b'}<div class="wbu-divider tv__raute"></div>{/if}

		<main class="tv__main">
			<section class="wbu-card tv__board">
				<Board variant={v} {pieces} active={ACTIVE} />
			</section>

			<aside class="tv__side">
				<section class="wbu-card turn">
					<span class="wbu-label turn__label">Aan de beurt</span>
					<div class="flex items-center gap-4">
						<Shield team={ACTIVE} variant={v} size={84} />
						<div class="wbu-title turn__name">{TEAMS[ACTIVE].name}</div>
					</div>
					<p class="turn__text">Staat op veld 21. Lopen of de lift nemen (↑ 4 punten)?</p>
					<div class="flex items-center gap-3">
						<Medallion kind="shield" variant={v} size={64} />
						<Medallion kind="dice" variant={v} size={64} />
						<span class="turn__held">2 powerups</span>
					</div>
				</section>

				{#if v === 'b'}
					<section class="chalk">
						<h2 class="wbu-title chalk__title">Stand</h2>
						<ol>
							{#each standings as row, i (row.team)}
								<li class="chalk__row">
									<span class="chalk__rank">{i + 1}.</span>
									<span class="chalk__shield"><Shield team={row.team} variant="b" size={36} /></span
									>
									<span class="chalk__name">{TEAMS[row.team].name}</span>
									<span class="chalk__score">{row.score}</span>
								</li>
							{/each}
						</ol>
					</section>
				{:else}
					<section class="wbu-card stand">
						<h2 class="wbu-title stand__title">Stand</h2>
						<div class="wbu-divider"></div>
						<ol>
							{#each standings as row, i (row.team)}
								<li class="stand__row">
									<span class="stand__rank">{i + 1}</span>
									<Shield team={row.team} variant="a" size={36} />
									<span class="stand__name">{TEAMS[row.team].name}</span>
									<span class="stand__score">{row.score}</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}
			</aside>
		</main>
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
		padding: 6px;
		border-radius: 8px;
		background: #231a14;
		font: 700 13px var(--wbu-font-body);
	}
	.mock-nav a {
		padding: 4px 8px;
		border-radius: 5px;
		color: #e6e0d4;
	}
	.mock-nav a.on {
		background: #f4e9d0;
		color: #231a14;
	}
	.mock-nav .sep {
		width: 1px;
		background: #5a4a3c;
	}

	/* ── gedeeld ─────────────────────────────────────────────────────── */
	.ipad,
	.tv {
		position: relative;
		min-height: 100vh;
		color: #fff8ec;
		font-family: var(--wbu-font-body);
	}
	.ipad {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background:
			linear-gradient(rgba(14, 10, 8, 0.5), rgba(14, 10, 8, 0.5)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center 60% / cover no-repeat;
	}
	.tv {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background:
			linear-gradient(
				180deg,
				rgba(14, 10, 8, 0.72) 0%,
				rgba(14, 10, 8, 0.45) 30%,
				rgba(14, 10, 8, 0.55) 100%
			),
			url('/uploads/winterberg/bg-village-night-wide.jpg') center / cover no-repeat;
	}
	.piste__dot {
		width: 16px;
		height: 16px;
		border-radius: 999px;
		flex: 0 0 auto;
		border: 2px solid #fff8ec;
		box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.45);
	}
	.piste--blue .piste__dot {
		background: var(--wbu-piste-blue);
	}
	.piste--red .piste__dot {
		background: var(--wbu-piste-red);
	}
	.piste--black .piste__dot {
		background: var(--wbu-piste-black);
		border-radius: 2px;
		transform: rotate(45deg) scale(0.9);
	}

	/* ── iPad: kop ───────────────────────────────────────────────────── */
	.ipad__head {
		position: relative;
		flex: 0 0 auto;
		height: 96px;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding: 0 24px;
	}
	.v-a .ipad__head {
		background:
			var(--wbu-slate-texture), linear-gradient(180deg, var(--wbu-slate-2), var(--wbu-slate));
		border-bottom: 8px solid var(--wbu-beam);
	}
	/* B · de kop is het randbeeld van het team (.wbt-bar-top, winterberg-ui.css);
	   geen code-gemaakte planken meer. Hoogte komt uit het beeld. */
	.v-b .ipad__head {
		height: auto;
		padding: 0 20px;
	}
	.ipad__team {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.ipad__team-name {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 30px;
		line-height: 1;
	}
	.ipad__team-sub {
		font-size: 17px;
		font-weight: 700;
		color: #eadfcc;
		margin-top: 4px;
	}
	.ipad__round {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.ipad__round-title {
		font-size: 34px;
	}
	.ipad__round-sub {
		font-size: 17px;
		font-weight: 700;
		color: #eadfcc;
	}
	.etiket {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 4px 28px 6px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 10px;
		box-shadow:
			inset 0 0 0 3px var(--wbu-cream),
			inset 0 0 0 4px var(--wbu-gold-dark),
			0 3px 0 rgba(0, 0, 0, 0.35);
	}
	.etiket__title {
		font-size: 38px;
		color: var(--wbu-red);
	}
	.etiket__sub {
		font-family: var(--wbu-font-label);
		font-size: 16px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.ipad__timer {
		justify-self: end;
	}
	.timerbox {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 6px 16px;
		background: var(--wbu-plaster);
		color: var(--wbu-ink);
		border: 5px solid var(--wbu-beam);
	}
	.timerbox__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
		color: var(--wbu-ink-2);
	}
	.timerbox__value {
		font-family: var(--wbu-font-title);
		font-weight: 700;
		font-size: 40px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.coaster {
		width: 90px;
		height: 90px;
		position: relative;
		z-index: 2;
		filter: drop-shadow(0 3px 0 rgba(0, 0, 0, 0.35));
	}
	.coaster__label {
		font:
			700 13px 'Alegreya SC',
			serif;
		fill: var(--wbt-ink, #a8222b);
	}
	.coaster__ring {
		stroke: var(--wbt-mark, #a8222b);
	}
	.coaster__value {
		font:
			700 27px 'Alegreya',
			serif;
		fill: #2a1a10;
	}

	/* ── iPad: inhoud ────────────────────────────────────────────────── */
	.ipad__main {
		flex: 1 1 auto;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 430px;
		gap: 18px;
		padding: 18px 22px;
	}
	.ipad__content,
	.ipad__answer {
		display: flex;
		flex-direction: column;
		min-height: 0;
		padding: 18px 22px;
	}
	.ipad__answer {
		gap: 14px;
	}
	.ipad__h1 {
		font-size: 38px;
		color: var(--wbu-ink);
	}
	.v-b .ipad__h1 {
		font-size: 42px;
		color: var(--wbu-red);
	}
	.ipad__lede {
		margin-top: 6px;
		font-size: 20px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.player {
		margin-top: 14px;
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.player__btn {
		width: 72px;
		height: 72px;
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		background: var(--wbu-green);
		color: #fff8ec;
		border: 3px solid #143426;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.35);
	}
	.v-b .player__btn {
		border-color: var(--wbu-gold);
	}
	.player__track {
		flex: 1;
		height: 14px;
		border-radius: 2px;
		background: var(--wbu-surface-2);
		border: 2px solid var(--wbu-on-surface-2);
		overflow: hidden;
	}
	.v-a .player__track {
		border-color: var(--wbu-beam);
	}
	.v-b .player__track {
		border-radius: 999px;
		border-color: var(--wbu-gold-dark);
	}
	.player__fill {
		display: block;
		height: 100%;
		background: var(--wbu-green);
	}
	.player__time {
		font-size: 18px;
		font-weight: 800;
		color: var(--wbu-ink-2);
		font-variant-numeric: tabular-nums;
	}
	.freezone {
		flex: 1;
		margin-top: 16px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		background: var(--wbu-surface-2);
		color: var(--wbu-ink-2);
		font-size: 20px;
		font-weight: 800;
	}
	.freezone small {
		font-size: 16px;
		font-weight: 600;
	}
	.v-a .freezone {
		border: 3px solid var(--wbu-beam);
	}
	.v-b .freezone {
		border: 2px solid var(--wbu-gold);
		border-radius: 6px;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.field__label {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 19px;
		color: var(--wbu-ink);
	}
	.bonus {
		min-height: 26px;
		font-size: 14px;
		padding: 0 10px;
	}

	/* ── iPad: actiebalk ─────────────────────────────────────────────── */
	.ipad__bar {
		flex: 0 0 auto;
		height: 104px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 24px;
	}
	/* A · één vakwerkwand: pleistervakken in een doorlopend balkenframe,
	   met rondom een rand van de nachtscène */
	.v-a .ipad__main {
		margin: 16px 22px;
		padding: 12px;
		gap: 12px;
		background: var(--wbu-beam);
		box-shadow: 0 4px 0 rgba(0, 0, 0, 0.45);
	}
	.v-a .ipad__main :global(.wbu-card) {
		border: 0;
		box-shadow: inset 0 0 0 2px var(--wbu-beam-2);
	}
	.v-a .ipad__bar {
		background: var(--wbu-beam);
		border-top: 4px solid var(--wbu-beam-2);
	}
	.v-b .ipad__bar {
		height: auto;
		padding: 0 20px;
	}
	.ipad__bar-label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 22px;
	}
	.medal {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		font-size: 14px;
		font-weight: 800;
		color: #fff8ec;
	}
	.ipad__submit {
		min-width: 240px;
		min-height: 66px;
		font-size: 28px;
	}

	/* ── B · console met teamthema ───────────────────────────────────
	   Alles wat tekst draagt in de balken staat op een eigen crème vlak,
	   zodat het niet op het ornament van de rand hoeft te staan. */
	.v-b .etiket {
		padding: 1px 22px 3px;
		box-shadow:
			inset 0 0 0 3px var(--wbu-cream),
			inset 0 0 0 4px var(--wbt-mark, var(--wbu-gold-dark)),
			0 3px 0 rgba(0, 0, 0, 0.35);
	}
	.v-b .etiket__title {
		font-size: 30px;
		line-height: 1.2;
		color: var(--wbt-ink, var(--wbu-red));
	}
	.v-b .etiket__sub {
		font-size: 15px;
		line-height: 1.2;
	}
	.team-etiket {
		padding: 6px 18px 6px 8px;
		gap: 10px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 10px;
		box-shadow:
			inset 0 0 0 3px var(--wbu-cream),
			inset 0 0 0 4px var(--wbt-mark, var(--wbu-gold-dark)),
			0 3px 0 rgba(0, 0, 0, 0.35);
		justify-self: start;
	}
	.team-etiket .ipad__team-name {
		font-size: 24px;
	}
	.team-etiket .ipad__team-sub {
		font-size: 15px;
		margin-top: 2px;
		color: var(--wbu-ink-2);
	}
	.v-b .coaster {
		width: 76px;
		height: 76px;
	}
	.v-b .ipad__bar-label {
		padding: 4px 14px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 2px solid var(--wbu-gold);
		border-radius: 8px;
		font-size: 20px;
	}
	.v-b .medal {
		gap: 0;
	}
	.v-b .medal__name {
		margin-top: -6px;
		padding: 0 8px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 1.5px solid var(--wbu-gold);
		border-radius: 999px;
		font-size: 13px;
		line-height: 18px;
		position: relative;
	}
	.v-b .ipad__bar :global(.wbu-btn) {
		min-height: 54px;
		font-size: 22px;
	}
	.v-b .ipad__submit {
		min-height: 58px;
		font-size: 26px;
	}

	/* De puzzel in het midden: ongeveer 72% van de vorige breedte, meer
	   lucht rondom zodat de nachtscène zichtbaar is. Geen teamkleuren. */
	.v-b .ipad__main {
		width: 72%;
		max-width: 850px;
		margin: 0 auto;
		grid-template-columns: 1fr 312px;
		gap: 16px;
		padding: 26px 0;
	}
	.v-b .ipad__main :global(.wbu-card) {
		padding: 16px 20px;
	}
	.v-b .ipad__content > div:first-child {
		flex-wrap: wrap;
	}

	/* ── TV ──────────────────────────────────────────────────────────── */
	.tv__head {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		padding: 26px 36px 14px;
	}
	.tv__title {
		font-size: 76px;
		color: #fff8ec;
	}
	.v-b .tv__title {
		font-size: 84px;
	}
	.tv__sub {
		margin-top: 6px;
		font-size: 28px;
		font-weight: 800;
		color: #f1e8d6;
	}
	.tv__legend {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		justify-content: flex-end;
		max-width: 900px;
	}
	.tv__legend :global(.wbu-chip) {
		font-size: 22px;
		min-height: 52px;
	}
	.tv__raute {
		margin: 0 36px 16px;
	}
	.tv__main {
		flex: 1 1 auto;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 470px;
		gap: 24px;
		padding: 0 36px 30px;
	}
	.tv__board {
		overflow: hidden;
		padding: 0;
		display: flex;
	}
	.tv__side {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-height: 0;
	}
	.turn {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 20px 24px;
	}
	.turn__label {
		font-size: 24px;
	}
	.turn__name {
		font-size: 48px;
		color: var(--wbu-ink);
	}
	.v-b .turn__name {
		font-size: 50px;
		color: var(--wbu-red);
	}
	.turn__text {
		font-size: 24px;
		font-weight: 700;
		line-height: 1.3;
		color: var(--wbu-ink);
	}
	.turn__held {
		font-size: 22px;
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	.stand {
		flex: 1;
		padding: 18px 24px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.stand__title {
		font-size: 44px;
	}
	.stand__row,
	.chalk__row {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 6px 0;
	}
	.stand__row + .stand__row {
		border-top: 2px solid var(--wbu-plaster-2);
	}
	.stand__rank {
		width: 26px;
		font-family: var(--wbu-font-title);
		font-weight: 700;
		font-size: 30px;
		color: var(--wbu-ink-2);
	}
	.stand__name {
		flex: 1;
		font-size: 26px;
		font-weight: 800;
	}
	.stand__score {
		font-family: var(--wbu-font-title);
		font-weight: 700;
		font-size: 34px;
		font-variant-numeric: tabular-nums;
	}
	/* B · krijtbord in een houten lijst */
	.chalk {
		flex: 1;
		padding: 16px 26px 18px;
		background:
			radial-gradient(120% 80% at 30% 20%, rgba(255, 255, 255, 0.05), transparent 60%),
			var(--wbu-chalk-bg);
		color: var(--wbu-chalk);
		border: 14px solid var(--wbu-wood);
		border-image: var(--wbu-planks) 14;
		box-shadow: 0 4px 0 rgba(0, 0, 0, 0.4);
	}
	.chalk__title {
		font-size: 58px;
		color: var(--wbu-chalk);
	}
	.chalk__rank {
		width: 32px;
		font: 700 30px var(--wbu-font-chalk);
		color: var(--wbu-chalk-2);
	}
	.chalk__shield {
		display: flex;
	}
	.chalk__name {
		flex: 1;
		font: 700 30px var(--wbu-font-chalk);
	}
	.chalk__score {
		font: 700 36px var(--wbu-font-chalk);
	}
</style>
