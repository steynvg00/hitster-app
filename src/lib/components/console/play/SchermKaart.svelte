<script lang="ts" generics="S extends string">
	// Wat er op de tv staat, voor elk spel. Voor de start zie je het verloop, daarna kies je zelf een scherm.
	import type { Snippet } from 'svelte';
	import { enhance } from '$app/forms';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import Icoon from '../Icoon.svelte';

	let {
		scherm,
		naam,
		beeld,
		live,
		film,
		verloop = [],
		plek = 0,
		voor,
		keuzes,
		actie,
		duur = {},
		bewaar
	}: {
		/** Wat er nu op de tv staat. */
		scherm: S;
		naam: (s: S) => string;
		/** Een scherm; stil = klein en zonder beweging. */
		beeld: Snippet<[scherm: S, stil: boolean]>;
		/** Precies wat er nu op de tv staat, als dat meer is dan `beeld`. */
		live?: Snippet;
		/** Speelt een film af in het voorbeeld, voor de schermen in `duur`. */
		film: Snippet<[scherm: S, klaar: () => void]>;
		verloop?: [scherm: S, wanneer: string][];
		/** De stap van het verloop die nu bezig is. */
		plek?: number;
		/** Is het spel nog niet begonnen? */
		voor: boolean;
		/** Het eerste scherm komt vanzelf. */
		keuzes: readonly S[];
		/** De actie die de keuze bewaart, met het veld `scherm`; leeg volgt het spel. */
		actie: string;
		/** Hoelang een film duurt in ms. Daarna springt de keuze terug. */
		duur?: Partial<Record<S, number>>;
		bewaar: Bewaar;
	} = $props();

	let groot = $state<S | 'nu' | null>(null);
	let venster = $state<HTMLDialogElement>();
	$effect(() => {
		if (groot && venster && !venster.open) venster.showModal();
	});

	let formulier = $state<HTMLFormElement>();
	let klok: ReturnType<typeof setTimeout> | undefined;
	// na een film volgt de tv het spel weer; dan hoort de keuze hier ook terug te springen
	function naKeuze(k: S) {
		clearTimeout(klok);
		if (duur[k]) klok = setTimeout(() => formulier?.requestSubmit(), duur[k]);
	}
	$effect(() => () => clearTimeout(klok));
</script>

{#snippet nu()}
	{#if live}{@render live()}{:else}{#key scherm}{@render beeld(scherm, false)}{/key}{/if}
{/snippet}

<section class="kaart">
	<header>
		<div>
			<small>Nu op de tv</small>
			<strong>{naam(scherm)}</strong>
		</div>
		<button type="button" class="con-btn2" onclick={() => (groot = 'nu')}>
			<Icoon naam="open" maat={18} />Groot bekijken
		</button>
	</header>
	<div class="rand">{@render nu()}</div>

	{#if voor}
		<p class="con-sub">De tv wisselt vanzelf mee. Tik een scherm aan om het alvast te bekijken.</p>
		<ol style:--k={verloop.length}>
			{#each verloop as [k, wanneer], i (k)}
				<li class:nu={i === plek} class:ok={i < plek}>
					<button type="button" onclick={() => (groot = k)}>
						<span class="klein" aria-hidden="true">{@render beeld(k, true)}</span>
						<b>{naam(k)}</b>
						<small>{i < plek ? 'Geweest' : i === plek && plek ? 'Nu' : wanneer}</small>
					</button>
				</li>
			{/each}
		</ol>
	{:else}
		<form
			class="keuze"
			method="POST"
			action={actie}
			bind:this={formulier}
			use:enhance={bewaar.stuur()}
			aria-label="Zet op de tv"
		>
			{#each keuzes as k, i (k)}
				<button
					name="scherm"
					value={i ? k : ''}
					aria-pressed={k === scherm}
					onclick={() => naKeuze(k)}
				>
					<span class="klein" aria-hidden="true">{@render beeld(k, true)}</span>
					{naam(k)}
				</button>
			{/each}
		</form>
	{/if}
</section>

{#if groot}
	<dialog
		bind:this={venster}
		aria-label={groot === 'nu' ? 'Wat er op de tv staat' : `Voorbeeld: ${naam(groot)}`}
		onclose={() => (groot = null)}
	>
		<div class="vol">
			{#if groot === 'nu'}{@render nu()}
			{:else if duur[groot]}{@render film(groot, () => venster?.close())}
			{:else}{@render beeld(groot, false)}{/if}
		</div>
		{#if groot !== 'nu'}<p>Voorbeeld van: {naam(groot)}</p>{/if}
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
	.rand > :global(*) {
		border-radius: 8px;
	}

	.kaart > .con-sub {
		margin: 18px 0 14px;
	}
	ol {
		display: grid;
		grid-template-columns: repeat(var(--k, 4), minmax(0, 1fr));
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
