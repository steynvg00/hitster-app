<script lang="ts">
	// Een set in Create: naam, omschrijving en alle instellingen. Spelen gebeurt in Play.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { ververs } from '$lib/console/ververs';
	import { soortVan } from '$lib/console/set-soorten';
	import type { SetData } from './types';
	import Banner from '../Banner.svelte';
	import Icoon from '../Icoon.svelte';
	import Instellingen from './Instellingen.svelte';

	let { data }: { data: SetData } = $props();

	const gs = $derived(data.gameSet);
	const open = $derived(gs.status === 'active');
	const fase = $derived(gs.play_state ?? 'joining');
	const bewaar = new Bewaar();

	onMount(() => {
		const kanaal = supabaseBrowser
			.channel(`set-console-${gs.id}`)
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${gs.id}` },
				(p) => {
					const nieuw = p.new as { play_state?: string; status?: string };
					if (nieuw.play_state !== gs.play_state || nieuw.status !== gs.status) ververs();
				}
			)
			.subscribe();
		return () => {
			supabaseBrowser.removeChannel(kanaal);
		};
	});

	// svelte-ignore state_referenced_locally
	let v = $state({ naam: gs.name, uitleg: gs.description ?? '' });
	let form: HTMLFormElement;
	const bewaarNaam = () => {
		if (!v.naam.trim()) v.naam = gs.name;
		form.requestSubmit();
	};
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
</script>

<div class="con-pg" style:--acc="#ff5bbd">
	<h1 class="sr-only">{gs.name}</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<form
		bind:this={form}
		method="POST"
		action="?/update"
		class="sr-only"
		use:enhance={bewaar.stuur(({ formData }) => {
			formData.set('name', v.naam);
			formData.set('description', v.uitleg);
			formData.set('team_count', String(gs.team_count));
			formData.set('expected_player_count', String(gs.expected_player_count ?? ''));
			formData.set(
				'total_timer_minutes',
				gs.total_timer_seconds ? String(Math.round(gs.total_timer_seconds / 60)) : ''
			);
		})}
	></form>

	<Banner label="Deze set" laag>
		{#if open}
			<span class="con-pil {fase === 'playing' ? 'aan' : 'let-op'}">
				{fase === 'playing' ? 'Spel loopt' : fase === 'recap' ? 'Recap' : 'Spelers kunnen meedoen'}
			</span>
		{/if}
		<input
			class="titel naam"
			aria-label="Naam van de set"
			bind:value={v.naam}
			onchange={bewaarNaam}
			onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
		/>
		<input
			class="uitleg naam"
			aria-label="Omschrijving"
			placeholder="Zet hier een omschrijving"
			bind:value={v.uitleg}
			onchange={bewaarNaam}
			onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
		/>
		<span class="uitleg stand">
			{soortVan(gs.preset_slug).name}, {aantal(gs.team_count, 'team', 'teams')}, {aantal(
				data.setChallenges.length,
				'challenge',
				'challenges'
			)}
		</span>
		<span class="knoppen">
			<a class="con-btn" href="/admin/play/{gs.id}">
				<Icoon naam="play" maat={19} />{open ? 'Naar het spel' : 'Speel dit spel'}
			</a>
		</span>
	</Banner>

	<Instellingen {data} {bewaar} />
</div>

<style>
	.naam {
		width: 100%;
		padding: 0 8px;
		margin-left: -9px;
		border: 1px solid transparent;
		border-radius: 12px;
		background: transparent;
		text-overflow: ellipsis;
	}
	.naam:hover {
		border-color: rgba(255, 255, 255, 0.22);
	}
	.naam:focus {
		outline: none;
		border-color: var(--acc);
		background: rgba(10, 6, 34, 0.6);
	}
	.naam::placeholder {
		color: rgba(223, 232, 255, 0.62);
	}
	.stand {
		font-weight: 500;
	}
</style>
