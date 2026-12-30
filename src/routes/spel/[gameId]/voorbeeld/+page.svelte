<script lang="ts">
	// Het hele verloop op de tv, om doorheen te klikken. Alles is een voorbeeld: de echte tv en het spel
	// merken er niets van. De beelden komen uit Toneel, net als op de tv.
	import { tick } from 'svelte';
	import { minigame, TEAMS } from '$lib/winterberg/gegevens';
	import type { HuntScherm, HuntTv } from '$lib/winterberg/tv';
	import Toneel from '$lib/components/console/tv/Toneel.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';

	let { data } = $props();
	const { tv: echt, tegels, minis } = $derived(data);

	const volgorde = $derived(
		echt.volgorde.length === TEAMS.length ? echt.volgorde : TEAMS.map((t) => t.naam)
	);
	let gekozenMini = $state('');
	const mini = $derived(gekozenMini || minis[0]);

	const namen = $derived(
		Array.from({ length: echt.verwacht || 14 }, (_, i) => ({
			id: `voorbeeld-${i}`,
			naam: `Speler ${i + 1}`
		}))
	);
	/** Zoveel spelers zijn er in de wachtkamer van het voorbeeld al binnen. */
	let binnen = $state(3);

	const stand = (verder: boolean, klaar = false): HuntTv['stand'] => ({
		ronde: klaar ? 9 : verder ? 4 : 1,
		beurt: volgorde[verder ? 1 : 0],
		klaar,
		winnaar: klaar ? volgorde[1] : null,
		teams: volgorde.map((naam, i) => ({
			naam,
			munten: [6, 9, 4, 7][i],
			tegel: verder ? (tegels[(i * 2 + 1) % tegels.length] ?? 'dorp') : 'dorp'
		}))
	});

	type Stap = {
		naam: string;
		wanneer: string;
		fase: HuntTv['fase'];
		kies?: HuntScherm;
		film?: 'intro' | 'vlucht';
		stand?: HuntTv['stand'];
	};
	const stappen = $derived<Stap[]>([
		{ naam: 'Titelscherm', wanneer: 'Zodra de tv aan staat', fase: 'klaar' },
		{ naam: 'Intro', wanneer: 'Als je het spel opent', fase: 'open', film: 'intro' },
		{ naam: 'Wachtkamer', wanneer: 'Meteen na de intro', fase: 'open' },
		{
			naam: 'Invlucht',
			wanneer: 'Als je het spel start',
			fase: 'bezig',
			film: 'vlucht',
			stand: stand(false)
		},
		{ naam: 'Spelbord', wanneer: 'Meteen na de invlucht', fase: 'bezig', stand: stand(false) },
		{
			naam: 'Volgende beurt',
			wanneer: 'De pionnen lopen mee',
			fase: 'bezig',
			stand: stand(true)
		},
		...(mini
			? [
					{
						naam: 'Minigame',
						wanneer: 'Als jij hem op de tv zet',
						fase: 'bezig' as const,
						kies: `mini-${mini}` as const,
						stand: stand(true)
					}
				]
			: []),
		{
			naam: 'Tussenstand',
			wanneer: 'Als jij hem op de tv zet',
			fase: 'bezig',
			kies: 'stand',
			stand: stand(true)
		},
		{
			naam: 'Podium',
			wanneer: 'Als een team de schat vindt',
			fase: 'bezig',
			stand: stand(true, true)
		}
	]);

	let nu = $state(0);
	let film = $state<'intro' | 'vlucht' | null>(null);
	const stap = $derived(stappen[nu]);
	const tv = $derived<HuntTv>({
		...echt,
		fase: stap.fase,
		keuze: stap.kies ? { scherm: stap.kies, fase: stap.fase } : null,
		spelers: stap.fase === 'open' ? namen.slice(0, binnen) : [],
		volgorde,
		stand: stap.stand ?? null
	});

	async function naar(i: number) {
		if (i < 0 || i >= stappen.length) return;
		nu = i;
		binnen = 3;
		// eerst weg, zodat dezelfde film ook opnieuw kan beginnen
		film = null;
		await tick();
		film = stappen[nu].film ?? null;
	}
	// in de wachtkamer komt er steeds iemand bij
	$effect(() => {
		if (stap.naam !== 'Wachtkamer') return;
		const klok = setInterval(() => (binnen = Math.min(binnen + 1, namen.length)), 900);
		return () => clearInterval(klok);
	});
	let balk = $state<HTMLElement>();
	$effect(() => {
		balk?.children[nu]?.scrollIntoView({ block: 'nearest', inline: 'center' });
	});
</script>

<svelte:head>
	<title>Preview van de tv | {echt.naam}</title>
	<meta name="robots" content="noindex" />
</svelte:head>
<svelte:window
	onkeydown={(e) => {
		if (e.target instanceof HTMLSelectElement) return;
		const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
		if (d) {
			e.preventDefault();
			naar(nu + d);
		}
	}}
/>

<div class="preview">
	<h1 class="sr-only">Preview van de tv</h1>
	<main>
		<Toneel {tv} {film} filmKlaar={() => naar(nu + 1)} test />
	</main>
	<footer>
		<p aria-live="polite">
			<strong>{stap.naam}</strong>
			<span>{stap.wanneer}</span>
		</p>
		{#if stap.naam === 'Minigame'}
			<label>
				<span class="sr-only">Welke minigame</span>
				<select bind:value={() => mini, (v) => (gekozenMini = v)}>
					{#each minis as id (id)}<option value={id}>{minigame(id)?.naam}</option>{/each}
				</select>
			</label>
		{/if}
		<ol bind:this={balk}>
			{#each stappen as s, i (s.naam)}
				<li>
					<button type="button" aria-current={i === nu ? 'step' : undefined} onclick={() => naar(i)}
						>{s.naam}</button
					>
				</li>
			{/each}
		</ol>
		<div class="pijlen">
			<button type="button" disabled={nu === 0} onclick={() => naar(nu - 1)}>
				<Icoon naam="left" maat={20} />Vorige
			</button>
			<button
				type="button"
				class="door"
				disabled={nu === stappen.length - 1}
				onclick={() => naar(nu + 1)}
			>
				Volgende<Icoon naam="right" maat={20} />
			</button>
		</div>
	</footer>
</div>

<style>
	.preview {
		position: fixed;
		inset: 0;
		display: grid;
		grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
		background: #05040f;
		color: var(--color-con-text);
		font-family: var(--font-ui);
		line-height: 1.35;
	}
	main {
		position: relative;
	}
	footer {
		display: flex;
		align-items: center;
		gap: 12px 18px;
		padding: 10px 14px max(10px, env(safe-area-inset-bottom));
		background: var(--color-con-card);
	}
	p {
		flex: none;
		width: 216px;
	}
	p strong {
		display: block;
		font: 800 22px/1.1 var(--font-display);
	}
	p span {
		color: var(--color-con-muted);
		font-size: 14px;
	}
	ol {
		display: flex;
		flex: 1;
		gap: 6px;
		min-width: 0;
		padding: 4px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	button,
	select {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 12px;
		background: var(--color-con-raised);
		color: #fff;
		font-size: 15px;
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}
	ol button {
		background: none;
		color: var(--color-con-muted);
	}
	[aria-current] {
		background: var(--color-con-raised);
		color: #fff;
	}
	.pijlen {
		display: flex;
		flex: none;
		gap: 8px;
	}
	.door {
		background: #ffb865;
		color: #1a1230;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	button:focus-visible,
	select:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 2px;
	}
	@media (max-width: 900px) {
		footer {
			flex-wrap: wrap;
		}
		p {
			flex: 1;
			width: auto;
		}
		ol {
			order: 3;
			flex: 1 0 100%;
		}
	}
</style>
