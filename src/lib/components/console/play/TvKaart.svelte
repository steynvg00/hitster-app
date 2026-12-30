<script lang="ts">
	// Wat er op de tv staat. Voor de start zie je het verloop, daarna kies je zelf een scherm.
	import { enhance } from '$app/forms';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import {
		faseVan,
		SCHERMEN_VAN,
		TV_NAAM,
		tvScherm,
		type TvScherm,
		type TvStand
	} from '$lib/console/tv';
	import Icoon from '../Icoon.svelte';
	import Intro from '../tv/Intro.svelte';
	import TvBeeld from '../tv/TvBeeld.svelte';

	let { tv, nu, bewaar }: { tv: TvStand; nu: number; bewaar: Bewaar } = $props();

	const fase = $derived(faseVan(tv.set));
	const voor = $derived(fase === 'dicht' || fase === 'joining');
	const scherm = $derived(tvScherm(tv.set));
	const ceremonie = $derived(fase === 'recap' && scherm === 'podium');

	const VERLOOP: [TvScherm, string][] = [
		['titel', 'Nu, zodra de tv aan staat'],
		['intro', 'Als je het spel opent'],
		['mee', 'Meteen na de intro'],
		['klok', 'Als je het spel start']
	];
	const plek = $derived(fase === 'joining' ? 2 : 0);

	let groot = $state<TvScherm | 'nu' | null>(null);
	let venster = $state<HTMLDialogElement>();
	$effect(() => {
		if (groot && venster && !venster.open) venster.showModal();
	});

	let breed = $state(0);
	let forms = $state<HTMLFormElement>();
	let klok: ReturnType<typeof setTimeout> | undefined;
	// na de intro volgt de tv het spel weer; dan hoort de keuze hier ook terug te springen
	function naKeuze(k: TvScherm) {
		clearTimeout(klok);
		if (k === 'intro') klok = setTimeout(() => forms?.requestSubmit(), 9500);
	}
	$effect(() => () => clearTimeout(klok));
</script>

{#snippet live()}
	{#if ceremonie}
		<!-- de ceremonie is een eigen pagina; zo staat hier precies wat er op de tv staat -->
		<div class="mini" bind:clientWidth={breed}>
			<iframe
				src="/sets/{tv.set.id}/podium"
				title="Het podium op de tv"
				tabindex="-1"
				style:transform="scale({breed / 1280})"
			></iframe>
		</div>
	{:else}
		{#key scherm}<TvBeeld {tv} {scherm} {nu} />{/key}
	{/if}
{/snippet}

<section class="kaart">
	<header>
		<div>
			<small>Nu op de tv</small>
			<strong>{TV_NAAM[scherm]}</strong>
		</div>
		<button type="button" class="con-btn2" onclick={() => (groot = 'nu')}>
			<Icoon naam="open" maat={18} />Groot bekijken
		</button>
	</header>
	<div class="rand">{@render live()}</div>

	{#if voor}
		<p class="con-sub">De tv wisselt vanzelf mee. Tik een scherm aan om het alvast te bekijken.</p>
		<ol>
			{#each VERLOOP as [k, wanneer], i (k)}
				<li class:nu={i === plek} class:ok={i < plek}>
					<button type="button" onclick={() => (groot = k)}>
						<span class="klein" aria-hidden="true"><TvBeeld {tv} scherm={k} {nu} stil /></span>
						<b>{TV_NAAM[k]}</b>
						<small>
							{i < plek ? 'Geweest' : i === plek && fase === 'joining' ? 'Nu' : wanneer}
						</small>
					</button>
				</li>
			{/each}
		</ol>
	{:else}
		<form
			class="keuze"
			method="POST"
			action="?/zetTv"
			bind:this={forms}
			use:enhance={bewaar.stuur()}
			aria-label="Zet op de tv"
		>
			{#each SCHERMEN_VAN[fase] as k, i (k)}
				<button
					name="scherm"
					value={i ? k : ''}
					aria-pressed={k === scherm}
					onclick={() => naKeuze(k)}
				>
					<span class="klein" aria-hidden="true"><TvBeeld {tv} scherm={k} {nu} stil /></span>
					{k === 'klok' ? 'Klok' : TV_NAAM[k]}
				</button>
			{/each}
		</form>
	{/if}
</section>

{#if groot}
	<dialog
		bind:this={venster}
		aria-label={groot === 'nu' ? 'Wat er op de tv staat' : `Voorbeeld: ${TV_NAAM[groot]}`}
		onclose={() => (groot = null)}
	>
		<div class="vol">
			{#if groot === 'nu'}{@render live()}
			{:else if groot === 'intro'}<Intro klaar={() => venster?.close()} />
			{:else}<TvBeeld {tv} scherm={groot} {nu} />{/if}
		</div>
		{#if groot !== 'nu'}<p>Voorbeeld van: {TV_NAAM[groot]}</p>{/if}
		<button type="button" class="dicht" aria-label="Sluiten" onclick={() => venster?.close()}>
			<Icoon naam="x" maat={22} />
		</button>
	</dialog>
{/if}

<style>
	.kaart {
		min-width: 0;
		padding: 18px 20px;
		border-radius: var(--radius-con-card);
		background: linear-gradient(180deg, var(--color-con-card-top), var(--color-con-card));
		box-shadow: var(--shadow-con-edge), var(--shadow-con-1);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 16px;
	}
	small {
		display: block;
		color: var(--color-con-muted);
		font-size: 14px;
	}
	header strong {
		font: 800 26px/1.05 var(--font-display);
	}
	.rand {
		padding: 7px;
		border-radius: 14px;
		background: #0b0918;
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.14),
			var(--shadow-con-2);
	}
	.rand > :global(.tvb),
	.rand > .mini {
		border-radius: 8px;
	}
	.mini {
		position: relative;
		overflow: hidden;
		aspect-ratio: 16/9;
		background: #05040f;
	}
	iframe {
		position: absolute;
		inset: 0 auto auto 0;
		width: 1280px;
		height: 720px;
		border: 0;
		transform-origin: 0 0;
		pointer-events: none;
	}
	.kaart > .con-sub {
		margin: 18px 0 14px;
	}
	ol {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 12px;
	}
	.keuze {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: 12px;
		margin-top: 18px;
	}
	ol button,
	.keuze button {
		display: block;
		width: 100%;
		border-radius: 12px;
		color: var(--color-con-muted);
		font-size: 14px;
		text-align: center;
		cursor: pointer;
		transition:
			color 0.2s,
			transform 0.26s var(--ease-con);
	}
	.klein {
		display: block;
		overflow: hidden;
		margin-bottom: 7px;
		border-radius: 8px;
		box-shadow: 0 0 0 1px rgba(229, 242, 255, 0.14);
		transition: box-shadow 0.2s;
	}
	ol b {
		display: block;
		color: #fff;
		font-size: 14.5px;
		font-weight: 600;
		line-height: 1.25;
	}
	ol small {
		margin-top: 2px;
		font-size: 13.5px;
		line-height: 1.3;
	}
	.nu small {
		color: var(--acc);
		font-weight: 600;
	}
	.ok .klein {
		opacity: 0.5;
	}
	.nu .klein,
	[aria-pressed='true'] .klein {
		box-shadow: 0 0 0 2.5px var(--acc);
	}
	.keuze [aria-pressed='true'] {
		color: #fff;
		font-weight: 600;
	}
	ol button:active,
	.keuze button:active {
		transform: scale(0.96);
	}
	@media (hover: hover) and (pointer: fine) {
		ol button:hover,
		.keuze button:hover {
			color: #fff;
			transform: translateY(-3px);
		}
	}
	dialog {
		width: 100vw;
		max-width: none;
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: 0;
		overflow: hidden;
		background: #030208;
		color: #fff;
	}
	dialog[open] {
		display: grid;
		place-items: center;
	}
	.vol {
		position: relative;
		width: min(100vw, 177.78dvh);
		aspect-ratio: 16/9;
	}
	dialog p {
		position: absolute;
		top: 20px;
		left: 20px;
		padding: 8px 14px;
		border-radius: 12px;
		background: rgba(15, 12, 41, 0.75);
		font-size: 15px;
	}
	.dicht {
		position: absolute;
		top: 16px;
		right: 16px;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		background: rgba(15, 12, 41, 0.75);
		cursor: pointer;
	}
	@media (max-width: 640px) {
		.kaart {
			padding: 16px;
		}
		header .con-btn2 {
			height: 46px;
			padding: 0 14px;
			font-size: 14.5px;
		}
		ol {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 18px 14px;
		}
		.keuze {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
