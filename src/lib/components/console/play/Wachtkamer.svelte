<script lang="ts">
	// Wie er binnen is. Tik iemand aan om diegene in een ander team te zetten.
	import { enhance } from '$app/forms';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import SpelerBeeld from '../SpelerBeeld.svelte';
	import Kopieer from './Kopieer.svelte';

	let {
		naam,
		link,
		verwacht,
		teams,
		spelers,
		acties,
		bewaar
	}: {
		/** Naam van het spel, voor in het bericht. */
		naam: string;
		/** Hiermee doen spelers mee. */
		link: string;
		verwacht: number | null;
		teams: { id: string; naam: string; kleur: string }[];
		spelers: { id: string; naam: string; foto?: string | null; team: string | null }[];
		/** Namen van de formulieracties; ze krijgen `player_id` en `team_id`. */
		acties: { zet: string; leeg: string; weg?: string };
		bewaar: Bewaar;
	} = $props();

	const bericht = $derived(`We spelen ${naam}! Doe mee via deze link: ${link}`);
	const n = $derived(spelers.length);
	const teamVan = (s: (typeof spelers)[number]) => teams.find((t) => t.id === s.team);
	let gekozen = $state<string | null>(null);
	const speler = $derived(spelers.find((s) => s.id === gekozen));
</script>

<section class="con-kaart">
	<div class="kop">
		<h3>Wachtkamer</h3>
		<Kopieer tekst={link} label="Kopieer de link" />
	</div>
	<p class="groot" aria-live="polite">
		{n
			? verwacht
				? `${n} van ${Math.max(n, verwacht)} binnen`
				: `${n} binnen`
			: 'Nog niemand binnen'}
	</p>
	{#if n}
		<ul>
			{#each spelers as s (s.id)}
				{@const t = teamVan(s)}
				<li>
					<button type="button" onclick={() => (gekozen = s.id)}>
						<span class="foto"><SpelerBeeld naam={s.naam} foto={s.foto ?? null} /></span>
						{s.naam}
						<small>
							{#if t}<i style:background={t.kleur}></i>{t.naam}{:else}Nog geen team{/if}
						</small>
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="con-sub">Zodra iemand de code op de tv scant, zie je die hier.</p>
	{/if}
	<div class="knoppen">
		<a
			class="con-btn"
			href="https://wa.me/?text={encodeURIComponent(bericht)}"
			target="_blank"
			rel="noopener"><Icoon naam="open" maat={18} />Deel in WhatsApp</a
		>
		{#if n}
			<form method="POST" action={acties.leeg} use:enhance={bewaar.stuur()}>
				<button
					class="con-btn2"
					onclick={(e) => {
						if (!confirm('Iedereen uit de wachtkamer halen? Ze moeten dan opnieuw meedoen.'))
							e.preventDefault();
					}}>Maak leeg</button
				>
			</form>
		{/if}
	</div>
</section>

{#if speler}
	<Paneel titel={speler.naam} {bewaar} sluit={() => (gekozen = null)}>
		<h3>In welk team?</h3>
		<form method="POST" action={acties.zet} use:enhance={bewaar.stuur()}>
			<input type="hidden" name="player_id" value={speler.id} />
			<div class="con-kies">
				{#each teams as t (t.id)}
					<button name="team_id" value={t.id} aria-pressed={t.id === speler.team}>
						<i style:background={t.kleur}></i>{t.naam}
					</button>
				{/each}
			</div>
		</form>
		{#if acties.weg}
			<form
				class="weg"
				method="POST"
				action={acties.weg}
				use:enhance={bewaar.stuur(undefined, (ok) => ok && (gekozen = null))}
			>
				<input type="hidden" name="player_id" value={speler.id} />
				<button class="con-btn2">Uit de wachtkamer</button>
			</form>
		{/if}
	</Paneel>
{/if}

<style>
	.kop {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.groot {
		margin: 8px 0 4px;
		font: 800 32px/1.05 var(--font-display);
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
		gap: 14px 8px;
		margin-top: 14px;
	}
	li {
		animation: erbij 0.5s var(--ease-con);
	}
	ul button {
		width: 100%;
		font-size: 14.5px;
		line-height: 1.25;
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	.foto {
		display: block;
		width: 52px;
		margin: 0 auto 6px;
		transition: transform 0.26s var(--ease-con);
	}
	ul button:hover .foto {
		transform: translateY(-3px);
	}
	small {
		display: block;
		color: var(--color-con-muted);
		font-size: 13px;
	}
	i {
		display: inline-block;
		flex: none;
		width: 9px;
		height: 9px;
		margin-right: 5px;
		border-radius: 50%;
	}
	.knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 20px;
	}
	.weg {
		margin-top: 20px;
	}
	@keyframes erbij {
		from {
			opacity: 0;
			transform: scale(0.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none;
		}
	}
</style>
