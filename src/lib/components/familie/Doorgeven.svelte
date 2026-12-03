<script lang="ts">
	/**
	 * Doorgeefscherm: schermvullend, in het thema van het team dat NU aan de
	 * beurt is. "Wij zijn het team" claimt de beurt (idempotent op de server)
	 * en opent daarmee de console.
	 */
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import Shield from './Shield.svelte';
	import type { TeamSlug } from '$lib/familie/types';

	type Props = {
		team: { id: string; slug: TeamSlug; name: string; captain_name: string };
		round: number;
		turnNumber: number;
		message?: string | null;
		preview?: boolean;
		/** Lokale demo: claim in het geheugen in plaats van via de server. */
		onClaim?: ((fields: { teamId: string; expectedTurn: number }) => void) | null;
	};
	let {
		team,
		round,
		turnNumber,
		message = null,
		preview = false,
		onClaim = null
	}: Props = $props();

	let pending = $state(false);
	const claim: SubmitFunction = ({ cancel, formData }) => {
		if (preview || pending) {
			cancel();
			return;
		}
		if (onClaim) {
			cancel();
			onClaim({
				teamId: String(formData.get('team_id') ?? ''),
				expectedTurn: Number(formData.get('expected_turn'))
			});
			return;
		}
		pending = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'failure') await invalidateAll();
			pending = false;
		};
	};
</script>

<div class="dg" data-team={team.slug}>
	<div class="wbt-bar-top" aria-hidden="true"></div>

	<main class="dg__main">
		<section class="card">
			<Shield team={team.slug} label={team.name} size={112} />
			<p class="dg__lead">Geef de iPad aan</p>
			<h1 class="wbu-title dg__team">{team.name}</h1>
			{#if team.captain_name}
				<p class="dg__captain">Captain {team.captain_name}</p>
			{/if}
			<p class="dg__meta">Ronde {round} · beurt {turnNumber}</p>

			<form method="POST" action="?/claim" use:enhance={claim}>
				<input type="hidden" name="team_id" value={team.id} />
				<input type="hidden" name="expected_turn" value={turnNumber} />
				<button type="submit" class="wbu-btn dg__btn" disabled={pending}>
					Wij zijn het team
				</button>
			</form>
			{#if message}<p class="dg__msg" role="alert">{message}</p>{/if}
		</section>
	</main>

	<div class="wbt-bar-bottom" aria-hidden="true"></div>
</div>

<style>
	.dg {
		height: var(--familie-screen-h, 100vh);
		display: flex;
		flex-direction: column;
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.6), rgba(14, 10, 8, 0.6)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center 60% / cover no-repeat;
	}
	.dg__main {
		flex: 1;
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.card {
		width: min(640px, 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding: 32px 40px 36px;
		background: var(--wbu-cream);
		color: var(--wbu-ink);
		border: 3px solid var(--wbu-gold);
		border-radius: 14px;
		box-shadow:
			inset 0 0 0 4px var(--wbu-cream),
			inset 0 0 0 6px var(--wbt-mark, var(--wbu-gold-dark)),
			0 6px 0 rgba(0, 0, 0, 0.4);
	}
	.dg__lead {
		margin-top: 18px;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 28px;
		color: var(--wbu-ink-2);
	}
	.dg__team {
		margin-top: 4px;
		font-size: 76px;
		color: var(--wbt-ink, var(--wbu-red));
	}
	.dg__captain {
		margin-top: 6px;
		font-size: 22px;
		font-weight: 800;
	}
	.dg__meta {
		margin-top: 2px;
		font-size: 17px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.dg__btn {
		margin-top: 26px;
		min-width: 360px;
		min-height: 76px;
		font-size: 30px;
		background: var(--wbt-action, var(--wbu-red));
		color: var(--wbt-action-on, #fff8ec);
		border: 3px solid var(--wbu-gold);
		box-shadow:
			inset 0 0 0 2px rgba(0, 0, 0, 0.18),
			0 4px 0 rgba(0, 0, 0, 0.4);
	}
	.dg__btn:disabled {
		opacity: 0.6;
	}
	.dg__btn:focus-visible {
		outline: 3px solid var(--wbu-green-2);
		outline-offset: 3px;
	}
	.dg__msg {
		margin-top: 12px;
		font-weight: 800;
		color: var(--wbu-red);
	}
</style>
