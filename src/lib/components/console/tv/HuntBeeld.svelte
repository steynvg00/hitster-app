<script lang="ts">
	// Een scherm van Winterberg op de tv. Alle maten volgen de breedte van het beeld, net als bij M!XTER.
	import { page } from '$app/state';
	import { teamBeeld } from '$lib/winterberg/gegevens';
	import { munten, rangen, vanMini, type HuntScherm, type HuntTv } from '$lib/winterberg/tv';
	import Achter from '../Achter.svelte';
	import Kamer from './Kamer.svelte';
	import TitelLogo from './TitelLogo.svelte';
	import Uitslag from './Uitslag.svelte';

	let {
		tv,
		scherm,
		stil = false,
		kaal = false
	}: {
		tv: HuntTv;
		scherm: HuntScherm;
		stil?: boolean;
		/** Zonder de foto van het bord, als het echte bord eronder staat. */
		kaal?: boolean;
	} = $props();

	const mini = $derived(vanMini(scherm));
	const voor = $derived(tv.fase === 'klaar' || tv.fase === 'open');
	const beurt = $derived(tv.stand?.beurt ?? tv.volgorde[0]);
	const lijst = $derived(
		rangen(tv.stand?.teams ?? [], tv.stand?.winnaar ?? null).map((t) => ({
			id: t.naam,
			naam: t.naam,
			punten: t.munten,
			plek: t.plek
		}))
	);
	const leeg = $derived(!tv.stand?.winnaar && !lijst.some((t) => t.punten));
	const FOTO = {
		intro: 'intro-hunt.webp',
		vlucht: 'vlucht.webp',
		bord: 'bord.jpg'
	} as const;
	const foto = $derived(scherm in FOTO ? FOTO[scherm as keyof typeof FOTO] : null);
</script>

<div class="tvb" class:stil class:zwart={scherm === 'zwart'} class:kaal>
	{#if scherm === 'welkom' || scherm === 'mee' || scherm === 'stand' || scherm === 'podium'}
		<div class="achter" class:stilstaand={stil}>
			{#if stil}<img src="/console/winterberg-nacht.webp" alt="" />{:else}<Achter
					spel="hunt"
				/>{/if}
		</div>
	{/if}
	{#if foto && !(kaal && scherm === 'bord')}
		<img class="vol" src="/console/winterberg/{foto}" alt="" />
	{/if}

	{#if scherm === 'welkom'}
		<div class="titel"><TitelLogo naam={tv.naam} spel="hunt" /></div>
	{:else if scherm === 'mee'}
		<Kamer
			naam={tv.naam}
			spel="hunt"
			spelers={tv.spelers}
			verwacht={tv.verwacht || null}
			via={tv.join}
			link="{page.url.origin}/spel/{tv.id}/mee"
			onderaan={voor ? 'wacht' : 'Je kunt nog meedoen'}
		/>
	{:else if scherm === 'bord' && beurt}
		<div class="beurt">
			<img src={teamBeeld(tv.stand?.winnaar ?? beurt)} alt="" />
			<span>
				<small>{tv.stand?.winnaar ? 'Vond de schat' : 'Aan de beurt'}</small>
				<strong>{tv.stand?.winnaar ?? beurt}</strong>
			</span>
		</div>
	{:else if scherm === 'stand' || scherm === 'podium'}
		{#if leeg}
			<div class="tekst"><h4>Nog geen munten</h4></div>
		{:else}
			<Uitslag {lijst} podium={scherm === 'podium'} tekst={munten}>
				{#snippet merk(t)}
					<img class="merk" class:groot={scherm === 'podium'} src={teamBeeld(t.naam)} alt="" />
				{/snippet}
			</Uitslag>
		{/if}
	{:else if mini?.beeld}
		<img class="vol" src="/console/winterberg/mg-{mini.beeld}.jpg" alt="" />
		<div class="tekst onder">
			<img src="/console/winterberg/mi-{mini.beeld}.webp" alt="" />
			<h4>{mini.naam}</h4>
		</div>
	{/if}
</div>

<style>
	.tvb {
		--acc: #ffb865;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		container-type: size;
		width: 100%;
		aspect-ratio: 16/9;
		background: #05040f;
		color: #fff;
		font-family: var(--font-ui);
		line-height: 1.4;
		text-align: left;
	}
	.zwart {
		background: #000;
	}
	.kaal {
		background: none;
	}
	.stil :global(*) {
		animation: none !important;
	}
	.stil :global(.confetti) {
		display: none;
	}
	.achter {
		position: absolute;
		inset: 0;
		z-index: -1;
	}
	/* de donkere rand van Achter hoort bij een tegel, niet bij een heel scherm */
	.achter :global(.beeld::after) {
		display: none;
	}
	.vol,
	.achter > img {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 40%;
	}
	h4 {
		margin: 0;
		font: 800 7.4cqw/1 var(--font-display);
		text-wrap: balance;
		text-shadow: 0 0.3cqw 1.6cqw rgba(5, 3, 20, 0.8);
	}
	.titel {
		position: absolute;
		inset: 0;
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
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.6cqw;
		padding: 4cqw;
		background: rgba(8, 5, 26, 0.55);
		text-align: center;
		animation: komt 0.5s var(--ease-con);
	}
	.onder {
		justify-content: flex-end;
		background: linear-gradient(transparent 30%, rgba(8, 5, 26, 0.88));
	}
	.onder img {
		width: 17cqw;
		height: 17cqw;
		border-radius: 50%;
	}
	.beurt {
		position: absolute;
		left: 3cqw;
		bottom: 3cqw;
		display: flex;
		align-items: center;
		gap: 2.4cqw;
		padding: 1.4cqw 3.4cqw 1.4cqw 1.4cqw;
		border-radius: 2cqw;
		background: rgba(15, 12, 41, 0.88);
	}
	.beurt img {
		height: 12cqw;
		border-radius: 1.2cqw;
	}
	.beurt small {
		display: block;
		color: #cfd8f2;
		font-size: 2.6cqw;
	}
	.beurt strong {
		font: 800 6cqw/1 var(--font-display);
	}
	.merk {
		height: 5.6cqw;
		border-radius: 0.8cqw;
	}
	.merk.groot {
		height: 9cqw;
		border-radius: 1.2cqw;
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
