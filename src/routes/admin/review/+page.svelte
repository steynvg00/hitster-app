<script lang="ts">
	// Antwoorden die een team laat nakijken. Goedkeuren geeft de punten erbij.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { ververs } from '$lib/console/ververs';
	import { wanneer } from '$lib/console/activiteit';
	import { teamHex } from '$lib/team-theme';
	import { VELD } from '$lib/components/console/play/spel';
	import Icoon from '$lib/components/console/Icoon.svelte';

	let { data }: { data: PageData } = $props();
	const bewaar = new Bewaar();
	/** Getypte punten per verzoek; blijven staan als er intussen een nieuw verzoek binnenkomt. */
	let punten = $state<Record<string, number | null>>({});

	onMount(() => {
		const kanaal = supabaseBrowser
			.channel('nakijken')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'review_requests' }, ververs)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(kanaal);
		};
	});
</script>

<svelte:head><title>Nakijken | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Nakijken</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}
	{#if data.loadError}<p class="con-fout" role="alert">{data.loadError}</p>{/if}

	{#each data.requests as r (r.id)}
		<section class="con-kaart" aria-label="{r.teamName}, {r.challengeTitle}">
			<header>
				<strong><i style:background={teamHex(r.teamColor)}></i>{r.teamName}</strong>
				<span class="con-sub">{r.challengeTitle}, {wanneer(r.created_at)}</span>
			</header>
			<p class="veld">{VELD[r.field_name] ?? r.field_name}</p>
			<p class="antwoord">{r.submitted || 'Niets ingevuld'}</p>
			{#if r.player_message}<blockquote>{r.player_message}</blockquote>{/if}
			<form method="POST" action="?/approve" use:enhance={bewaar.stuur()}>
				<input type="hidden" name="request_id" value={r.id} />
				<label>
					<span class="con-sub">Punten erbij (nu {r.currentScore})</span>
					<input
						class="con-in kort"
						type="number"
						inputmode="numeric"
						name="award_points"
						min="0"
						max="100"
						required
						bind:value={() => punten[r.id] ?? 5, (w) => (punten[r.id] = w)}
					/>
				</label>
				<span class="knoppen">
					<button class="con-btn2" formaction="?/reject" formnovalidate disabled={bewaar.bezig > 0}
						>Fout</button
					>
					<button class="con-btn" disabled={bewaar.bezig > 0}>
						<Icoon naam="check" maat={19} />Goed
					</button>
				</span>
			</form>
		</section>
	{:else}
		{#if !data.loadError}
			<p class="con-leeg">Er is niets om na te kijken. Vraagt een team erom, dan staat het hier.</p>
		{/if}
	{/each}
</div>

<style>
	section {
		max-width: 760px;
		margin-bottom: 18px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 4px 16px;
	}
	header strong {
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 16.5px;
	}
	i {
		width: 11px;
		height: 11px;
		border-radius: 50%;
	}
	.veld {
		margin-top: 16px;
		color: var(--color-con-muted);
		font-size: 15px;
	}
	.antwoord {
		font: 800 30px/1.15 var(--font-display);
		overflow-wrap: anywhere;
	}
	blockquote {
		margin-top: 12px;
		padding-left: 14px;
		border-left: 3px solid var(--color-con-line);
		color: #dfe8ff;
		overflow-wrap: anywhere;
	}
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		margin-top: 18px;
		padding-top: 16px;
		border-top: 1px solid var(--color-con-line);
	}
	label {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.knoppen {
		display: flex;
		gap: 12px;
	}
</style>
