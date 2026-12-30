<script lang="ts">
	// Een scherm van de tv. Alle maten volgen de breedte van het beeld, dus groot en klein zien er hetzelfde uit.
	import { page } from '$app/state';
	import { renderSVG } from 'uqr';
	import { CHALLENGE_TYPES, getTypeLogo } from '$lib/variants';
	import { klokTekst, opDeKlok, type TvScherm, type TvStand } from '$lib/console/tv';
	import { teamHex } from '$lib/team-theme';
	import Icoon from '../Icoon.svelte';
	import SpelerBeeld from '../SpelerBeeld.svelte';
	import TitelLogo from './TitelLogo.svelte';
	import Pasje from './Pasje.svelte';

	let {
		tv,
		scherm,
		nu,
		stil = false
	}: { tv: TvStand; scherm: TvScherm; nu: number; stil?: boolean } = $props();

	const LOGOS = CHALLENGE_TYPES.flatMap((t) => getTypeLogo(t)?.src ?? []);
	const lijst = $derived(tv.teams.toSorted((a, b) => a.plek - b.plek));
	const leeg = $derived(!tv.teams.some((t) => t.punten));
	const rest = $derived(opDeKlok(tv, nu));
	const link = $derived(`${page.url.origin}/sets/${tv.set.id}/join`);
	const n = $derived(tv.spelers.length);
	const vol = $derived(Math.max(n, tv.verwacht ?? 0));
	const voor = $derived(tv.set.status !== 'active' || tv.set.play_state === 'joining');
	/** Zoveel rijen dat iedereen zo groot mogelijk in beeld past. Maten in cqw. */
	const rooster = $derived.by(() => {
		let best = { av: 0, kolommen: 1 };
		for (let rijen = 1; rijen <= 5; rijen++) {
			const kolommen = Math.max(1, Math.ceil(n / rijen));
			const av = Math.min(8.6, 62 / kolommen - 1.6, 24.6 / rijen - 4.1);
			if (av > best.av) best = { av, kolommen };
		}
		return best;
	});
	const punten = (p: number | null) => `${p ?? 0} ${p === 1 ? 'punt' : 'punten'}`;
</script>

{#snippet logos(sterkte: number)}
	<div class="logos" style:opacity={sterkte}>
		{#each LOGOS as src (src)}<img {src} alt="" />{/each}
	</div>
{/snippet}

<div class="tvb" class:stil class:zwart={scherm === 'zwart'}>
	{#if scherm === 'titel'}
		{@render logos(0.13)}
		<div class="titel"><TitelLogo naam={tv.set.name} /></div>
	{:else if scherm === 'intro'}
		<img class="vol" src="/console/intro-mixter.webp" alt="" />
	{:else if scherm === 'mee'}
		{@render logos(0.13)}
		<div class="kamer">
			<div class="kop"><TitelLogo naam={tv.set.name} /></div>
			<div>
				<h4>
					{n ? (tv.verwacht ? `${n} van ${vol} binnen` : `${n} binnen`) : 'Nog niemand binnen'}
				</h4>
				<div class="wie" style:--av="{rooster.av}cqw" style:--k={rooster.kolommen}>
					{#each tv.spelers as s (s.id)}
						<span><SpelerBeeld naam={s.naam} foto={s.foto} /><small>{s.naam}</small></span>
					{/each}
				</div>
			</div>
			<div class="mee">
				{#if tv.joinVia === 'nfc'}
					<span class="pas"><Pasje /></span>
					<strong>Join met NFC</strong>
					<small>Houd je telefoon tegen het pasje</small>
				{:else}
					<span class="qr" role="img" aria-label="QR-code om mee te doen">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- zelf gemaakte QR van ons eigen adres -->
						{@html renderSVG(link)}
					</span>
					<strong>Scan en doe mee</strong>
					<small>{page.url.host}</small>
				{/if}
			</div>
			{#if voor}<p class="wacht">Wachten tot de host het spel start<i></i><i></i><i></i></p>{/if}
		</div>
	{:else if scherm === 'klok'}
		<div class="klok">
			<b class:laag={tv.eind && rest !== null && rest < 60} class:lang={rest === null}>
				{rest === null ? tv.set.name : klokTekst(rest)}
			</b>
			<p>{rest === null ? '' : rest === 0 ? 'De tijd is om' : 'nog te spelen'}</p>
			<div>
				{#each tv.teams as t (t.id)}
					<span>
						<i>{t.naam}</i>
						<em><u style:width="{tv.challenges ? (t.af / tv.challenges) * 100 : 0}%"></u></em>
					</span>
				{/each}
			</div>
		</div>
	{:else if scherm === 'stand' || scherm === 'podium'}
		{@render logos(tv.verborgen || leeg ? 0.3 : 0.12)}
		{#if tv.verborgen || leeg}
			<div class="tekst">
				<h4>{tv.verborgen ? 'De stand blijft nog geheim' : 'Nog geen punten'}</h4>
			</div>
		{:else if scherm === 'stand'}
			<div class="stand">
				<h4>Tussenstand</h4>
				{#each lijst as t (t.id)}
					<div>
						<i>{t.plek}</i><s style:background={teamHex(t.kleur)}></s><span>{t.naam}</span><b
							>{t.punten}</b
						>
					</div>
				{/each}
			</div>
		{:else}
			<div class="podium">
				<span class="confetti">
					{#each { length: 26 }, i (i)}
						<i
							style:left="{i * 3.9}%"
							style:--t="{((i * 0.37) % 2.4).toFixed(2)}s"
							style:--k={['#ff5bbd', '#00e5ff', '#ffc24b', '#8df03c'][i % 4]}
						></i>
					{/each}
				</span>
				{#each [1, 0, 2] as i (i)}
					{@const t = lijst[i]}
					{#if t}
						<div class="p{i + 1}">
							<span>
								{#if i === 0}<em><Icoon naam="kroon" /></em>{/if}
								<s style:background={teamHex(t.kleur)}></s>
								<strong>{t.naam}</strong><small>{punten(t.punten)}</small>
							</span>
							<b>{t.plek}</b>
						</div>
					{:else}<div></div>{/if}
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.tvb {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		container-type: size;
		width: 100%;
		aspect-ratio: 16/9;
		background: radial-gradient(70% 90% at 50% 40%, #6b2190, #271555 60%, #0f0a2a);
		color: #fff;
		font-family: var(--font-ui);
		line-height: 1.4;
		text-align: left;
	}
	.zwart {
		background: #000;
	}
	.tvb > div {
		position: absolute;
		inset: 0;
	}
	.stil :global(*) {
		animation: none !important;
	}
	.vol {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	h4 {
		margin: 0;
		font: 800 7.4cqw/1 var(--font-display);
		text-wrap: balance;
		text-shadow: 0 0.3cqw 1.6cqw rgba(5, 3, 20, 0.8);
	}
	p {
		margin: 0;
		font-size: 2.8cqw;
		text-shadow: 0 0.2cqw 1cqw rgba(5, 3, 20, 0.9);
	}
	i,
	em {
		font-style: normal;
	}
	.logos {
		z-index: -1;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		place-items: center;
		padding: 3cqw;
	}
	.logos img {
		width: 22cqw;
	}
	.titel {
		display: grid;
		place-items: center;
		padding: 3cqw 9cqw 9cqw;
		animation: komt 0.8s var(--ease-con);
	}
	.titel :global(img) {
		max-width: 82cqw;
		max-height: 40cqh;
	}
	.tekst {
		display: grid;
		place-items: center;
		padding: 4cqw;
		text-align: center;
		background: rgba(15, 8, 42, 0.5);
	}

	.kamer {
		display: grid;
		grid-template: 12.5cqw minmax(0, 1fr) 4cqw / minmax(0, 1fr) 25cqw;
		gap: 1.6cqw 4cqw;
		padding: 2.6cqw 4.5cqw 2.4cqw;
		background: linear-gradient(180deg, rgba(8, 5, 26, 0.4), rgba(8, 5, 26, 0.8) 45%);
	}
	.kop {
		grid-column: 1/-1;
		display: grid;
		place-items: center;
		min-height: 0;
	}
	.kop :global(img) {
		max-width: 60cqw;
		max-height: 12.5cqw;
	}
	.kamer h4 {
		margin-bottom: 1.8cqw;
		font-size: 5.4cqw;
	}
	.wie {
		display: grid;
		grid-template-columns: repeat(var(--k), min(calc(62cqw / var(--k)), calc(var(--av) * 1.35)));
		gap: 1.3cqw 0;
	}
	.wie > span {
		min-width: 0;
		padding: 0 0.2cqw;
		text-align: center;
		animation: erbij 0.6s cubic-bezier(0.2, 1.5, 0.4, 1);
	}
	.wie > span > :global(.beeld) {
		width: var(--av);
		margin: 0 auto 0.5cqw;
	}
	.wie small {
		display: block;
		overflow: hidden;
		font-size: min(1.9cqw, calc(14.6cqw / var(--k)));
		font-weight: 500;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.mee {
		align-self: start;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.7cqw;
		padding: 1.8cqw 1.4cqw;
		border-radius: 2cqw;
		background: rgba(15, 12, 41, 0.82);
		text-align: center;
	}
	.mee strong {
		font: 800 3.3cqw/1 var(--font-display);
		white-space: nowrap;
	}
	.mee small {
		color: #cfd8f2;
		font-size: 1.9cqw;
		line-height: 1.25;
	}
	.qr {
		overflow: hidden;
		width: 17cqw;
		padding: 0.8cqw;
		border-radius: 1cqw;
		background: #fff;
	}
	.qr :global(svg) {
		display: block;
		width: 100%;
	}
	.pas {
		width: 17cqw;
		color: #ff5bbd;
	}
	.wacht {
		grid-column: 1/-1;
		align-self: end;
		text-align: center;
		font-size: 2.7cqw;
		font-weight: 500;
	}
	.wacht i {
		display: inline-block;
		width: 0.6cqw;
		height: 0.6cqw;
		margin-left: 0.6cqw;
		border-radius: 50%;
		background: currentColor;
		animation: stip 1.4s ease-in-out infinite;
	}
	.wacht i:nth-child(2) {
		animation-delay: 0.2s;
	}
	.wacht i:nth-child(3) {
		animation-delay: 0.4s;
	}

	.klok {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 4cqw 7cqw;
	}
	.klok > b {
		max-width: 100%;
		font: 800 21cqw/0.86 var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	.klok > b.laag {
		color: var(--color-con-danger);
	}
	.klok > b.lang {
		font-size: 11cqw;
		text-align: center;
	}
	.klok p {
		min-height: 1.4em;
		margin: 1cqw 0 3.4cqw;
	}
	.klok > div {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.5cqw 5cqw;
		width: 100%;
	}
	.klok span {
		display: flex;
		align-items: center;
		gap: 2cqw;
		min-width: 0;
		font-size: 2.7cqw;
		font-weight: 600;
	}
	.klok i {
		overflow: hidden;
		flex: 0 1 auto;
		max-width: 27cqw;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.klok em {
		flex: 1 0 9cqw;
		overflow: hidden;
		height: 1.8cqw;
		border-radius: 1cqw;
		background: rgba(255, 255, 255, 0.16);
	}
	.klok u {
		display: block;
		height: 100%;
		border-radius: 1cqw;
		background: #ff5bbd;
		transition: width 0.6s var(--ease-con);
	}

	.stand {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1.1cqw;
		padding: 3.4cqw 9cqw;
		background: rgba(10, 6, 30, 0.5);
	}
	.stand h4 {
		margin-bottom: 0.6cqw;
		font-size: 6cqw;
	}
	.stand > div {
		display: flex;
		align-items: center;
		gap: 2.2cqw;
		min-height: 6.4cqw;
		padding: 0.7cqw 2.2cqw;
		border-radius: 1.4cqw;
		background: rgba(53, 42, 112, 0.82);
		font-size: 3.5cqw;
		font-weight: 600;
	}
	.stand span {
		flex: 1;
	}
	.stand i,
	.stand b {
		font: 800 5cqw/1 var(--font-display);
	}
	.stand i {
		width: 3.4cqw;
	}
	.stand s,
	.podium s {
		width: 2cqw;
		height: 2cqw;
		border-radius: 50%;
		box-shadow: 0 0 0 0.3cqw rgba(255, 255, 255, 0.5);
	}

	.podium {
		display: grid;
		grid-template-columns: repeat(3, 25cqw);
		align-items: end;
		justify-content: center;
		gap: 1cqw;
		background:
			radial-gradient(60% 70% at 50% 20%, rgba(255, 255, 255, 0.1), transparent),
			rgba(10, 6, 30, 0.5);
	}
	.podium > div {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.podium > div > span {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.9cqw;
		padding-bottom: 1.2cqw;
		animation: op 0.7s var(--ease-con) backwards;
		animation-delay: calc(var(--w) + 0.4s);
	}
	.podium > div > b {
		display: grid;
		place-items: center;
		width: 100%;
		border-radius: 1.2cqw 1.2cqw 0 0;
		background: linear-gradient(180deg, #5a48b5, #241c50);
		box-shadow: inset 0 0.3cqw 0 rgba(255, 255, 255, 0.4);
		font: 800 9cqw/1 var(--font-display);
		transform-origin: 50% 100%;
		animation: groei 0.8s var(--ease-con) backwards;
		animation-delay: var(--w);
	}
	.p1 {
		--w: 2s;
	}
	.p2 {
		--w: 1.1s;
	}
	.p3 {
		--w: 0.2s;
	}
	.podium .p1 > b {
		height: 23cqw;
		background: linear-gradient(180deg, #ffc24b, #8a4a12);
		color: #241404;
	}
	.podium .p2 > b {
		height: 16cqw;
	}
	.podium .p3 > b {
		height: 11cqw;
	}
	.podium strong {
		font: 800 4cqw/1 var(--font-display);
	}
	.podium small {
		font-size: 2.4cqw;
	}
	.podium em :global(svg) {
		width: 6cqw;
		height: 6cqw;
		color: #ffc24b;
	}
	.confetti {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.stil .confetti {
		display: none;
	}
	.confetti i {
		position: absolute;
		top: -4%;
		width: 1cqw;
		height: 1.8cqw;
		background: var(--k);
		opacity: 0.9;
		animation: valt 3.6s linear calc(2.6s + var(--t)) infinite backwards;
	}
	@keyframes komt {
		from {
			opacity: 0;
		}
	}
	@keyframes erbij {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
	@keyframes stip {
		0%,
		60%,
		100% {
			opacity: 0.25;
		}
		30% {
			opacity: 1;
		}
	}
	@keyframes groei {
		from {
			transform: scaleY(0);
		}
	}
	@keyframes op {
		from {
			opacity: 0;
			transform: translateY(5cqw);
		}
	}
	@keyframes valt {
		from {
			transform: translateY(-5cqw) rotate(0);
		}
		to {
			transform: translateY(64cqw) rotate(560deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tvb :global(*) {
			animation: none !important;
		}
		.confetti {
			display: none;
		}
	}
</style>
