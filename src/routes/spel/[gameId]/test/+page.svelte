<script lang="ts">
	// Alles van Winterberg los testen: links kies je, rechts draait het. Er wordt niets bewaard.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { BORDTESTS, IN_WERELD, miniLink, minigame } from '$lib/winterberg/gegevens';
	import Icoon from '$lib/components/console/Icoon.svelte';

	let { data } = $props();

	/** `mini-<id>` is een minigame, al het andere een onderdeel van het bord (koppeling-test.js). */
	let deel = $state(untrack(() => page.url.searchParams.get('deel') ?? ''));
	let keer = $state(0);
	let lijst = $state(untrack(() => !page.url.searchParams.has('deel')));

	const src = $derived(
		!deel
			? null
			: deel.startsWith('mini-')
				? miniLink(data.gameId, deel.slice(5), true)
				: `/winterberg/leeft/${data.gameId}?test=${encodeURIComponent(deel)}`
	);
	const plekken = $derived(
		data.locaties.map((l) => {
			const m = minigame(l.spel);
			return {
				l,
				m,
				knoppen: [
					...(m?.beeld ? [[`mini-${m.id}`, 'Minigame']] : []),
					[`plek-${l.id}`, 'Op het bord'],
					...(m && IN_WERELD[m.id] ? [[`wereld-${IN_WERELD[m.id]}`, 'In de wereld']] : [])
				]
			};
		})
	);
	const naam = $derived.by(() => {
		for (const { l, m, knoppen } of plekken) {
			const k = knoppen.find(([id]) => id === deel);
			if (k) return `${deel.startsWith('mini-') ? m?.naam : l.naam}: ${k[1].toLowerCase()}`;
		}
		return BORDTESTS.flatMap((g) => g.tests).find(([id]) => id === deel)?.[1] ?? 'Testen';
	});

	function kies(id: string) {
		deel = id;
		keer++;
		lijst = false;
		const u = new URL(page.url);
		u.searchParams.set('deel', id);
		replaceState(u, {});
	}
</script>

<svelte:head>
	<title>{naam} | Testen</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="test" class:lijst>
	<header>
		<button type="button" class="menu" aria-expanded={lijst} onclick={() => (lijst = !lijst)}>
			<Icoon naam="list" maat={20} />Onderdelen
		</button>
		<h1>{naam}</h1>
		<p>Er wordt niets bewaard</p>
		{#if src}
			<button type="button" onclick={() => keer++}><Icoon naam="terug" maat={18} />Opnieuw</button>
			<a href={src} target="_blank" rel="noopener"><Icoon naam="open" maat={18} />Los venster</a>
		{/if}
	</header>

	<nav aria-label="Onderdelen om te testen">
		<h2>Speciale locaties</h2>
		{#each plekken as { l, m, knoppen } (l.id)}
			<section>
				{#if m?.beeld}<img src="/console/winterberg/mi-{m.beeld}.webp" alt="" />{:else}
					<span class="ic"><Icoon naam="map" maat={20} /></span>
				{/if}
				<div>
					<strong>{l.naam}</strong>
					<small>
						{!m ? 'Nog geen minigame gekozen' : m.beeld ? m.nodig : 'Minigame nog niet speelbaar'}
					</small>
				</div>
				<span class="knoppen">
					{#each knoppen as [id, tekst] (id)}
						<button type="button" aria-pressed={deel === id} onclick={() => kies(id)}
							>{tekst}</button
						>
					{/each}
				</span>
			</section>
		{/each}
		{#each BORDTESTS as g (g.kop)}
			<h2>{g.kop}</h2>
			{#each g.tests as [id, titel, uitleg] (id)}
				<button type="button" class="rij" aria-pressed={deel === id} onclick={() => kies(id)}>
					<strong>{titel}</strong><small>{uitleg}</small>
				</button>
			{/each}
		{/each}
	</nav>

	<main>
		{#if src}
			{#key keer}
				<iframe
					{src}
					title={naam}
					allow="camera; microphone; gamepad; autoplay; fullscreen; screen-wake-lock; clipboard-write; accelerometer; gyroscope"
					onload={(e) => (e.currentTarget as HTMLIFrameElement).contentWindow?.focus()}
				></iframe>
			{/key}
		{:else}
			<p>Kies een onderdeel om te testen.</p>
		{/if}
	</main>
</div>

<style>
	.test {
		--acc: #ffb865;
		position: fixed;
		inset: 0;
		display: grid;
		grid-template: auto minmax(0, 1fr) / 0 minmax(0, 1fr);
		background: #0d0a24;
		color: var(--color-con-text);
		font-family: var(--font-ui);
		line-height: 1.4;
	}
	.lijst {
		grid-template-columns: 350px minmax(0, 1fr);
	}
	header {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		padding-top: max(10px, env(safe-area-inset-top));
		background: var(--color-con-card);
	}
	h1 {
		min-width: 0;
		margin: 0 0 0 6px;
		overflow: hidden;
		font: 800 24px/1.15 var(--font-display);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	header p {
		margin-right: auto;
		color: var(--color-con-muted);
		font-size: 14.5px;
		white-space: nowrap;
	}
	header button,
	header a,
	.knoppen button {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 15px;
		border-radius: 12px;
		background: var(--color-con-raised);
		color: #fff;
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}
	nav {
		overflow: hidden auto;
		visibility: hidden;
		padding: 4px 14px 24px;
		overscroll-behavior: contain;
	}
	.lijst nav {
		visibility: visible;
	}
	h2 {
		margin: 20px 0 8px;
		font: 800 20px/1.1 var(--font-display);
	}
	section {
		display: grid;
		grid-template-columns: 40px minmax(0, 1fr);
		align-items: center;
		gap: 10px 12px;
		padding: 13px 0;
	}
	section + section {
		border-top: 1px solid var(--color-con-line);
	}
	section img,
	.ic {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: var(--color-con-raised);
		color: var(--acc);
		object-fit: cover;
	}
	strong,
	small {
		display: block;
	}
	strong {
		font-size: 16px;
		font-weight: 600;
	}
	small {
		color: var(--color-con-muted);
		font-size: 14px;
	}
	.knoppen {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.knoppen button {
		padding: 0 12px;
		font-size: 14px;
	}
	.rij {
		display: block;
		width: 100%;
		margin-bottom: 7px;
		padding: 10px 14px;
		border-radius: 12px;
		background: var(--color-con-card);
		text-align: left;
		cursor: pointer;
	}
	[aria-pressed='true'],
	.knoppen [aria-pressed='true'] {
		background: var(--acc);
		color: #1a1230;
	}
	.rij[aria-pressed='true'] small {
		color: #3a2a3c;
	}
	button:focus-visible,
	a:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 2px;
	}
	main {
		position: relative;
		display: grid;
		grid-column: 2;
		place-items: center;
		min-width: 0;
		background: #05040f;
		color: var(--color-con-muted);
	}
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	@media (max-width: 760px) {
		header {
			flex-wrap: wrap;
			gap: 8px;
		}
		header p {
			display: none;
		}
		h1 {
			flex: 1;
			font-size: 20px;
		}
		.lijst {
			grid-template-columns: minmax(0, 1fr) 0;
		}
		.lijst main {
			visibility: hidden;
		}
	}
</style>
