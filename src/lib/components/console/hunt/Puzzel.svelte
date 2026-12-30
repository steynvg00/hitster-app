<script lang="ts">
	// De startvolgorde: de teamafbeeldingen liggen als puzzelstukken door elkaar. Een stuk aantikken laat zien
	// welk team aan de beurt komt, tot alle plekken vaststaan. Elk stuk is de hele afbeelding met een uitsnede.
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import { enhance } from '$app/forms';
	import { TEAMS, teamBeeld } from '$lib/winterberg/gegevens';
	import Icoon from '../Icoon.svelte';

	let { bewaar, sluit }: { bewaar: Bewaar; sluit: () => void } = $props();

	const RATIO = 1.338;
	const stukken = TEAMS.flatMap((t) => [0, 1, 2, 3].map((q) => ({ team: t.naam, q })));
	for (let i = stukken.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[stukken[i], stukken[j]] = [stukken[j], stukken[i]];
	}

	let venster: HTMLDialogElement;
	let formulier: HTMLFormElement;
	let b = $state(0);
	let h = $state(0);
	let volgorde = $state<string[]>([]);
	/** Het team dat net gevonden is en groot in beeld ligt. */
	let toont = $state<string | null>(null);
	let bezig = $state(false);
	let titel = $state('Tik een puzzelstuk aan');
	const klaar = $derived(volgorde.length === TEAMS.length && !toont);

	const maat = $derived.by(() => {
		const B = Math.min(b, h * RATIO) * 0.94;
		const n = stukken.length;
		const past = (k: number) => Math.min(b / k, (h / Math.ceil(n / k)) * RATIO);
		const kolommen = [2, 3, 4, 5, 6, 8].reduce((x, k) => (past(k) > past(x) ? k : x));
		const vak = { b: b / kolommen, h: h / Math.ceil(n / kolommen) };
		const H = B / RATIO;
		return { B, H, kolommen, vak, s: Math.min(vak.b / (B / 2), vak.h / (H / 2)) * 0.76 };
	});

	/** De omtrek van een kwart, met de lipjes van een puzzel. */
	function omtrek(B: number, H: number, q: number) {
		const [x, y, k, r] = [B / 2, H / 2, H * 0.05, H * 0.075];
		const [boven, onder, links, rechts] = [H / 4, H * 0.75, B / 4, B * 0.75];
		const boog = (s: number, naarX: number, naarY: number) =>
			`A${r} ${r} 0 1 ${s} ${naarX} ${naarY}`;
		const neer = (m: number, s: number) => `L${x} ${m - k}${boog(s, x, m + k)}`;
		const op = (m: number, s: number) => `L${x} ${m + k}${boog(s, x, m - k)}`;
		const heen = (m: number, s: number) => `L${m - k} ${y}${boog(s, m + k, y)}`;
		const terug = (m: number, s: number) => `L${m + k} ${y}${boog(s, m - k, y)}`;
		return [
			`M0 0L${x} 0${neer(boven, 1)}L${x} ${y}${terug(links, 0)}L0 ${y}Z`,
			`M${x} 0L${B} 0L${B} ${y}${terug(rechts, 1)}L${x} ${y}${op(boven, 0)}Z`,
			`M0 ${y}${heen(links, 1)}L${x} ${y}${neer(onder, 0)}L${x} ${H}L0 ${H}Z`,
			`M${x} ${y}${heen(rechts, 0)}L${B} ${y}L${B} ${H}L${x} ${H}${op(onder, 1)}Z`
		][q];
	}
	function ligt(p: (typeof stukken)[number], i: number) {
		const { B, H, kolommen, vak, s } = maat;
		if (toont === p.team) return `translate(${(b - B) / 2}px,${(h - H) / 2}px)`;
		const x = ((i % kolommen) + 0.5) * vak.b - (p.q % 2 ? 0.75 : 0.25) * B * s;
		const y = (Math.floor(i / kolommen) + 0.5) * vak.h - (p.q > 1 ? 0.75 : 0.25) * H * s;
		return `translate(${x}px,${y}px) scale(${s})`;
	}

	const wacht = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
	let weg = false;
	$effect(() => {
		venster.showModal();
		return () => {
			weg = true;
		};
	});
	async function pak(team: string) {
		bezig = true;
		volgorde.push(team);
		toont = team;
		titel = `${team} ${volgorde.length === 1 ? 'begint' : `is nummer ${volgorde.length}`}`;
		await wacht(2100);
		if (weg) return;
		toont = null;
		await wacht(450);
		if (weg) return;
		const rest = TEAMS.filter((t) => !volgorde.includes(t.naam));
		if (rest.length === 1) return pak(rest[0].naam);
		bezig = false;
		if (rest.length) titel = 'Tik het volgende stuk aan';
		else {
			titel = 'De startvolgorde staat vast';
			formulier.requestSubmit();
		}
	}
</script>

<dialog bind:this={venster} aria-labelledby="puzzel-titel" onclose={sluit}>
	<header>
		<h2 id="puzzel-titel" aria-live="polite">{titel}</h2>
		{#if klaar}
			<button type="button" class="con-btn" onclick={() => venster.close()}>Naar de console</button>
		{:else}
			<button type="button" class="dicht" aria-label="Sluiten" onclick={() => venster.close()}>
				<Icoon naam="x" maat={22} />
			</button>
		{/if}
	</header>
	{#if bewaar.fout}
		<p class="con-fout" role="alert">
			{bewaar.fout}
			<button type="button" class="con-btn2" onclick={() => formulier.requestSubmit()}
				>Probeer opnieuw</button
			>
		</p>
	{/if}
	<div class="tafel" bind:clientWidth={b} bind:clientHeight={h}>
		{#if b && h}
			{#each stukken as p, i (p)}
				{@const gepakt = volgorde.includes(p.team) && toont !== p.team}
				<button
					type="button"
					class="stuk"
					aria-label="Puzzelstuk {i + 1}"
					disabled={bezig || gepakt}
					style:width="{maat.B}px"
					style:height="{maat.H}px"
					style:clip-path="path('{omtrek(maat.B, maat.H, p.q)}')"
					style:background-image="url({teamBeeld(p.team)})"
					style:transform={ligt(p, i)}
					style:opacity={gepakt ? 0 : toont && toont !== p.team ? 0.12 : 1}
					style:pointer-events={gepakt ? 'none' : null}
					style:z-index={toont === p.team ? 5 : 1}
					onclick={() => pak(p.team)}
				></button>
			{/each}
		{/if}
	</div>
	<ol>
		{#each TEAMS as _, i (i)}
			{@const t = volgorde[i]}
			<li>
				<i>{i + 1}</i>
				{#if t && toont !== t}<img src={teamBeeld(t)} alt="" /><span>{t}</span>{/if}
			</li>
		{/each}
	</ol>
	<form bind:this={formulier} method="POST" action="?/volgorde" use:enhance={bewaar.stuur()} hidden>
		{#each volgorde as t (t)}<input type="hidden" name="team" value={t} />{/each}
	</form>
</dialog>

<style>
	dialog {
		width: 100vw;
		max-width: none;
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: 18px clamp(14px, 3vw, 32px) max(16px, env(safe-area-inset-bottom));
		overflow: hidden;
		background: #33276f;
		color: #fff;
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		min-height: 52px;
	}
	h2 {
		margin: 0;
		font: 800 clamp(28px, 4vw, 42px) / 1.05 var(--font-display);
	}
	.dicht {
		display: grid;
		place-items: center;
		flex: none;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		background: rgba(15, 12, 41, 0.5);
		cursor: pointer;
	}
	.tafel {
		position: relative;
		flex: 1;
		min-height: 0;
		margin: 12px 0;
	}
	.stuk {
		position: absolute;
		left: 0;
		top: 0;
		background-size: 100% 100%;
		transform-origin: 0 0;
		transition:
			transform 0.62s var(--ease-con),
			opacity 0.3s;
		cursor: pointer;
	}
	ol {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 12px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 92px;
		padding: 8px;
		border-radius: 14px;
		background: rgba(11, 11, 31, 0.35);
		font-weight: 600;
		line-height: 1.15;
	}
	li i {
		width: 32px;
		color: var(--color-con-accent);
		font: 800 34px/1 var(--font-display);
		text-align: center;
	}
	li img {
		flex: none;
		height: 76px;
		border-radius: 9px;
	}
	@media (max-width: 1000px) {
		li {
			position: relative;
			flex-direction: column;
			gap: 4px;
			height: 124px;
			font-size: 14px;
			text-align: center;
		}
		li i {
			position: absolute;
			left: 8px;
			top: 8px;
		}
	}
	@media (max-width: 640px) {
		ol {
			gap: 6px;
		}
		li {
			height: 104px;
			padding: 6px;
			font-size: 13px;
		}
		li img {
			height: 46px;
		}
		li i {
			width: auto;
			font-size: 24px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stuk {
			transition: none;
		}
	}
</style>
