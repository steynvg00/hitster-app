<script lang="ts">
	// Welk scherm doet wat: de tv, het spelbord op de iPad en de telefoons van de spelers.
	import { renderSVG } from 'uqr';
	import { page } from '$app/state';
	import { venster } from '$lib/console/venster';
	import { MET_TELEFOON, minigame } from '$lib/winterberg/gegevens';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import Kopieer from '../play/Kopieer.svelte';

	let { id, bordLink, locaties }: { id: string; bordLink: string; locaties: { spel: string }[] } =
		$props();

	let qr = $state<'ipad' | 'mee' | null>(null);
	const tvLink = $derived(`${page.url.origin}/spel/${id}/tv`);
	const meeLink = $derived(`${page.url.origin}/spel/${id}/mee`);
	const spelletjes = $derived(
		[...new Set(locaties.map((l) => l.spel))].flatMap((s) => minigame(s) ?? [])
	);
	const nodig = $derived([...new Set(spelletjes.filter((m) => m.beeld).map((m) => m.nodig))]);
	const metTelefoon = $derived(
		spelletjes.filter((m) => MET_TELEFOON.includes(m.id)).map((m) => m.naam)
	);
</script>

<div class="con-kaart schermen">
	<div class="con-regel">
		<span class="con-ic"><Icoon naam="tv" /></span>
		<div>
			<strong>Tv</strong>
			<span class="con-sub"
				>Titelscherm, wachtkamer, live bord en podium. Volgt het spel vanzelf.</span
			>
		</div>
		<span class="knoppen">
			<a class="con-btn2" href="/spel/{id}/tv" target="_blank" onclick={venster}>
				<Icoon naam="open" maat={18} />Open in nieuw venster
			</a>
			<a class="con-btn2" href="/spel/{id}/voorbeeld" target="_blank" onclick={venster}>
				<Icoon naam="eye" maat={18} />Preview van alles
			</a>
			<Kopieer tekst={tvLink} label="Kopieer de link" />
		</span>
	</div>
	<div class="con-regel">
		<span class="con-ic"><Icoon naam="tablet" /></span>
		<div>
			<strong>Spelbord op de iPad</strong>
			<span class="con-sub">Hierop spelen de teams hun beurt. Inloggen hoeft niet.</span>
		</div>
		<span class="knoppen">
			<button type="button" class="con-btn2" onclick={() => (qr = 'ipad')}>QR-code</button>
			<Kopieer tekst={bordLink} label="Kopieer de link" />
		</span>
	</div>
	<div class="con-regel">
		<span class="con-ic"><Icoon naam="users" /></span>
		<div>
			<strong>Telefoons van de spelers</strong>
			<span class="con-sub">
				Meedoen in de wachtkamer{metTelefoon.length
					? ` en daarna de controller bij ${metTelefoon.join(' en ')}`
					: ''}
			</span>
		</div>
		<span class="knoppen">
			<button type="button" class="con-btn2" onclick={() => (qr = 'mee')}>QR-code</button>
			<Kopieer tekst={meeLink} label="Kopieer de link" />
		</span>
	</div>
	<div class="con-regel">
		<span class="con-ic"><Icoon naam="games" /></span>
		<div>
			<strong>Klaarleggen voor de minigames</strong>
			<span class="con-sub">{nodig.join(', ') || 'Nog geen minigames gekozen'}</span>
		</div>
	</div>
</div>

{#if qr}
	<Paneel
		titel={qr === 'ipad' ? 'Scan met de iPad' : 'Scan met je telefoon'}
		sluit={() => (qr = null)}
	>
		<p class="con-sub tekst">
			{qr === 'ipad'
				? 'Richt de camera van de iPad op de code en tik op de link. Wie deze link heeft, kan het spel spelen en het bord aanpassen, dus deel hem alleen met wie de iPad beheert.'
				: 'Hiermee tik je je naam aan en sta je daarna in de wachtkamer op de tv.'}
		</p>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- eigen svg van de link hierboven -->
		<div class="qr">{@html renderSVG(qr === 'ipad' ? bordLink : meeLink)}</div>
	</Paneel>
{/if}

<style>
	.schermen {
		padding-block: 8px;
	}
	.con-regel {
		flex-wrap: wrap;
	}
	.con-regel > div {
		flex: 1 1 200px;
	}
	.knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.tekst {
		margin-bottom: 14px;
	}
	.qr {
		width: min(320px, 100%);
		margin: 0 auto;
		padding: 14px;
		border-radius: 18px;
		background: #fff;
	}
</style>
