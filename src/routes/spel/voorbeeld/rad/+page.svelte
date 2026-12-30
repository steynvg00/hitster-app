<script lang="ts">
	/**
	 * Dev-demo van het rad: links de iPad (1180×820), rechts de TV (1920×1080),
	 * verkleind. "Draaien" rekent lokaal met dezelfde functies als de server
	 * (pickIndex + planSpin), en de TV speelt hetzelfde bericht af. Onderaan de
	 * kansentabel met een test van 10.000 draaien.
	 *
	 * ?scherm=ipad|tv toont één scherm op ware grootte (voor screenshots).
	 */
	import { page } from '$app/state';
	import ThemeRoot from '$lib/builder/ThemeRoot.svelte';
	import RadIpad from '$lib/builder/rad/RadIpad.svelte';
	import RadTv from '$lib/builder/rad/RadTv.svelte';
	import { THEMES } from '$lib/builder/themes/winterberg';
	import { GAME_SETUPS } from '$lib/builder/registry';
	import { odds, pickIndex, planSpin, restAngle } from '$lib/builder/rad/spin';
	import type { Spin } from '$lib/builder/rad/types';

	const theme = THEMES.winterberg;
	const raderen = GAME_SETUPS.winterberg.raderen;
	const wheels = Object.values(raderen);
	const TEAMS = ['Kahler Asten', 'Bremberg', 'Sürenberg', 'Poppenberg'];
	const scherm = page.url.searchParams.get('scherm');

	let wheelId = $state(page.url.searchParams.get('rad') ?? 'gewoon');
	let team = $state(0);
	let tvSpin = $state<Spin | null>(null);
	let rest = $state<Record<string, number>>({});
	let tally = $state<Record<string, Record<string, number>>>({});

	async function requestSpin(id: string, power: number) {
		const w = raderen[id];
		const start = rest[id] ?? 0;
		const index = pickIndex(w, Math.random());
		const plan = planSpin(w, index, start, power, Math.random());
		const spin: Spin = {
			id: crypto.randomUUID(),
			gameId: 'demo',
			wheelId: id,
			teamId: null,
			teamLabel: TEAMS[team],
			segmentId: w.segments[index].id,
			startAngle: start,
			...plan,
			startedAt: new Date().toISOString(),
			appliedAt: null
		};
		await new Promise((r) => setTimeout(r, 120)); // netwerk nadoen
		tvSpin = spin; // = het realtime-bericht
		return { ok: true as const, spin };
	}

	function finished(spin: Spin) {
		rest = { ...rest, [spin.wheelId]: restAngle(spin) };
		const t = (tally[spin.wheelId] ??= {});
		const title = raderen[spin.wheelId].segments.find((s) => s.id === spin.segmentId)!.title;
		t[title] = (t[title] ?? 0) + 1;
	}

	function test(id: string) {
		const w = raderen[id];
		const t: Record<string, number> = {};
		for (let i = 0; i < 10_000; i++) {
			const title = w.segments[pickIndex(w, Math.random())].title;
			t[title] = (t[title] ?? 0) + 1;
		}
		tally = { ...tally, [id]: t };
	}

	const wheel = $derived(raderen[wheelId]);
	const table = $derived(odds(wheel));
	const tot = $derived(Object.values(tally[wheelId] ?? {}).reduce((a, b) => a + b, 0));

	let ipadW = $state(0);
	let tvW = $state(0);
</script>

<svelte:head><title>Rad · voorbeeld</title></svelte:head>

<ThemeRoot {theme}>
	{#if scherm === 'ipad'}
		<div style="width:1180px;height:820px">
			<RadIpad
				{wheels}
				bind:wheelId
				teamLabel={TEAMS[team]}
				{rest}
				allowPick
				{requestSpin}
				{finished}
			/>
		</div>
	{:else if scherm === 'tv'}
		{#if tvSpin}
			<RadTv spin={tvSpin} wheel={raderen[tvSpin.wheelId]} />
		{:else}
			<RadTv
				spin={{
					id: 'x',
					gameId: 'demo',
					wheelId,
					teamId: null,
					teamLabel: TEAMS[team],
					segmentId: wheel.segments[0].id,
					startAngle: 0,
					endAngle: 0.0001,
					durationMs: 0,
					startedAt: '',
					appliedAt: null
				}}
				{wheel}
				elapsedMs={1}
			/>
		{/if}
	{:else}
		<main class="demo">
			<header>
				<h1>Rad · iPad en TV</h1>
				<button onclick={() => (team = (team + 1) % TEAMS.length)}>Team: {TEAMS[team]}</button>
			</header>
			<div class="devices">
				<figure>
					<div class="frame" bind:clientWidth={ipadW} style:aspect-ratio="1180 / 820">
						<div
							class="inner"
							style:width="1180px"
							style:height="820px"
							style:transform="scale({ipadW / 1180})"
						>
							<RadIpad
								{wheels}
								bind:wheelId
								teamLabel={TEAMS[team]}
								{rest}
								allowPick
								{requestSpin}
								{finished}
							/>
						</div>
					</div>
					<figcaption>iPad · 1180 × 820</figcaption>
				</figure>
				<figure>
					<div class="frame" bind:clientWidth={tvW} style:aspect-ratio="1920 / 1080">
						<div
							class="inner"
							style:width="1920px"
							style:height="1080px"
							style:transform="scale({tvW / 1920})"
						>
							{#if tvSpin}
								{#key tvSpin.id}<RadTv spin={tvSpin} wheel={raderen[tvSpin.wheelId]} />{/key}
							{:else}
								<p class="idle">De TV wacht op een draai.</p>
							{/if}
						</div>
					</div>
					<figcaption>TV · 1920 × 1080 · zelfde bericht, zelfde draai</figcaption>
				</figure>
			</div>

			<section class="odds">
				<h2>{wheel.name}: kansentabel</h2>
				<table>
					<thead
						><tr
							><th>Uitslag</th><th>Vakken</th><th>Kans</th><th
								>{tot ? `Test (${tot.toLocaleString('nl-NL')})` : ''}</th
							></tr
						></thead
					>
					<tbody>
						{#each table as row (row.title)}
							<tr>
								<td>{row.title}</td>
								<td>{row.count} van {wheel.segments.length}</td>
								<td>{Math.round(row.chance * 100)}%</td>
								<td
									>{tot
										? `${(((tally[wheelId]?.[row.title] ?? 0) / tot) * 100).toFixed(1)}%`
										: ''}</td
								>
							</tr>
						{/each}
					</tbody>
				</table>
				<button onclick={() => test(wheelId)}>Test 10.000 draaien</button>
			</section>
		</main>
	{/if}
</ThemeRoot>

<style>
	.demo {
		padding: 24px;
		display: grid;
		gap: 24px;
	}
	header {
		display: flex;
		gap: 16px;
		align-items: center;
	}
	h1 {
		margin: 0;
		font: 800 28px var(--b-font-heading);
	}
	button {
		min-height: 48px;
		padding: 8px 16px;
		border-radius: 10px;
		border: 2px solid var(--b-panel-border);
		background: var(--b-panel);
		color: var(--b-text);
		font: 700 17px var(--b-font-heading);
		cursor: pointer;
	}
	.devices {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 24px;
		align-items: start;
	}
	figure {
		margin: 0;
	}
	.frame {
		position: relative;
		overflow: hidden;
		border-radius: 14px;
		border: 2px solid var(--b-panel-border);
		background: #000;
	}
	.inner {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.idle {
		display: grid;
		place-items: center;
		height: 100%;
		margin: 0;
		font: 700 48px var(--b-font-heading);
		color: var(--b-muted);
	}
	figcaption {
		margin-top: 6px;
		color: var(--b-muted);
	}
	.odds {
		background: var(--b-panel);
		border: 2px solid var(--b-panel-border);
		border-radius: var(--b-radius);
		padding: 20px;
		max-width: 760px;
	}
	.odds h2 {
		margin: 0 0 12px;
		font: 800 22px var(--b-font-heading);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		margin-bottom: 14px;
		font-size: 18px;
	}
	th,
	td {
		text-align: left;
		padding: 6px 8px;
		border-bottom: 1px solid var(--b-panel-inner);
	}
</style>
