<script lang="ts">
	// De wachtkamer op de tv: wie er binnen is en hoe je meedoet. Alle maten volgen de breedte van het beeld.
	import { renderSVG } from 'uqr';
	import type { SpelNaam } from '$lib/console/spellen';
	import SpelerBeeld from '../SpelerBeeld.svelte';
	import Pasje from './Pasje.svelte';
	import TitelLogo from './TitelLogo.svelte';

	let {
		naam,
		spel = 'mixter',
		spelers,
		verwacht,
		via,
		link,
		onderaan
	}: {
		naam: string;
		spel?: SpelNaam;
		spelers: { id: string; naam: string; foto?: string | null }[];
		verwacht: number | null;
		via: 'qr' | 'nfc';
		link: string;
		/** `wacht` als het spel nog moet beginnen, anders de tekst onderin. */
		onderaan: 'wacht' | string;
	} = $props();

	const n = $derived(spelers.length);
	const vol = $derived(Math.max(n, verwacht ?? 0));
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
</script>

<div class="kamer">
	<div class="kop"><TitelLogo {naam} {spel} /></div>
	<div>
		<h4>{n ? (verwacht ? `${n} van ${vol} binnen` : `${n} binnen`) : 'Nog niemand binnen'}</h4>
		<div class="wie" style:--av="{rooster.av}cqw" style:--k={rooster.kolommen}>
			{#each spelers as s (s.id)}
				<span>
					<SpelerBeeld naam={s.naam} foto={s.foto ?? null} /><small>{s.naam}</small>
				</span>
			{/each}
		</div>
	</div>
	<div class="mee">
		{#if via === 'nfc'}
			<span class="pas"><Pasje /></span>
			<strong>Join met NFC</strong>
			<small>Houd je telefoon tegen het pasje</small>
		{:else}
			<span class="qr" role="img" aria-label="QR-code om mee te doen">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- zelf gemaakte QR van ons eigen adres -->
				{@html renderSVG(link)}
			</span>
			<strong>Scan en doe mee</strong>
			<small>{new URL(link).host}</small>
		{/if}
	</div>
	{#if onderaan === 'wacht'}
		<p class="wacht">Wachten tot de host het spel start<i></i><i></i><i></i></p>
	{:else if onderaan}<p class="wacht">{onderaan}</p>{/if}
</div>

<style>
	h4 {
		margin: 0;
		font: 800 7.4cqw/1 var(--font-display);
		text-wrap: balance;
		text-shadow: 0 0.3cqw 1.6cqw rgba(5, 3, 20, 0.8);
	}
	p {
		margin: 0;
		text-shadow: 0 0.2cqw 1cqw rgba(5, 3, 20, 0.9);
	}
	.kamer {
		position: absolute;
		inset: 0;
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
		color: var(--acc, #ff5bbd);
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
</style>
