<script lang="ts">
	// Een scherm van de tv. Alle maten volgen de breedte van het beeld, dus groot en klein zien er hetzelfde uit.
	import { page } from '$app/state';
	import { CHALLENGE_TYPES, getTypeLogo } from '$lib/variants';
	import { klokTekst, opDeKlok, type TvScherm, type TvStand } from '$lib/console/tv';
	import { teamHex } from '$lib/team-theme';
	import TitelLogo from './TitelLogo.svelte';
	import Kamer from './Kamer.svelte';
	import Uitslag from './Uitslag.svelte';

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
	const voor = $derived(tv.set.status !== 'active' || tv.set.play_state === 'joining');
	const punten = (p: number) => `${p} ${p === 1 ? 'punt' : 'punten'}`;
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
		<Kamer
			naam={tv.set.name}
			spelers={tv.spelers}
			verwacht={tv.verwacht}
			via={tv.joinVia}
			link="{page.url.origin}/sets/{tv.set.id}/join"
			onderaan={voor ? 'wacht' : ''}
		/>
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
		{:else}
			<Uitslag {lijst} podium={scherm === 'podium'} tekst={punten}>
				{#snippet merk(t)}
					<s style:background={teamHex(tv.teams.find((x) => x.id === t.id)?.kleur)}></s>
				{/snippet}
			</Uitslag>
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

	s {
		width: 2cqw;
		height: 2cqw;
		border-radius: 50%;
		box-shadow: 0 0 0 0.3cqw rgba(255, 255, 255, 0.5);
	}
	.stil :global(.confetti) {
		display: none;
	}
	@keyframes komt {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.tvb :global(*) {
			animation: none !important;
		}
	}
</style>
