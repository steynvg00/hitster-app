<script lang="ts">
	// De teams: naam, foto en score. Punten tijdens een spel kunnen ook in Play, bij Bijsturen.
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { teamHex } from '$lib/team-theme';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Tegel from '$lib/components/console/Tegel.svelte';

	let { data }: { data: PageData } = $props();
	const bewaar = new Bewaar();
	let open = $state<string | null>(null);
	const team = $derived(data.teams.find((t) => t.id === open));
	let v = $state({ naam: '', delta: null as number | null, reden: '' });
	function kies(t: (typeof data.teams)[number]) {
		v = { naam: t.display_name, delta: null, reden: '' };
		bewaar.fout = '';
		open = t.id;
	}
	const vraagt = (tekst: string) => (e: Event) => {
		if (!confirm(tekst)) e.preventDefault();
	};
	const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
</script>

<svelte:head><title>Teams | M!XUP</title></svelte:head>

{#snippet beeld(t: (typeof data.teams)[number])}
	<span class="foto" style:--k={teamHex(t.color)}>
		{#if t.photo_url}<img src={t.photo_url} alt="" />{:else}{t.display_name[0]?.toUpperCase()}{/if}
	</span>
{/snippet}

<div class="con-pg">
	<h1 class="sr-only">Teams</h1>
	{#if bewaar.fout && !team}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<div class="con-rij">
		{#each data.teams as t, i (t.id)}
			<Tegel {i} knop kantel>
				<button type="button" onclick={() => kies(t)}>
					{@render beeld(t)}
					<strong>{t.display_name}</strong>
					<span class="con-sub">
						{aantal(t.score, 'punt', 'punten')}, {aantal(
							t.submissionCount,
							'keer ingeleverd',
							'keer ingeleverd'
						)}
					</span>
				</button>
			</Tegel>
		{/each}
	</div>

	<h2>Opnieuw beginnen</h2>
	<div class="con-kaart">
		<div class="con-regel">
			<div>
				<strong>Alles wissen</strong>
				<span class="con-sub">
					Alle scores, antwoorden, beurten en de activiteit van alle spellen. Sets, challenges en
					teams blijven staan.
				</span>
			</div>
			<form method="POST" action="?/resetEverything" use:enhance={bewaar.stuur()}>
				<button
					class="con-btn2 gevaar"
					disabled={bewaar.bezig > 0}
					onclick={vraagt(
						'Alle scores, antwoorden en beurten van alle spellen wissen? Dit kun je niet terugdraaien.'
					)}>Wis alles</button
				>
			</form>
		</div>
	</div>
</div>

{#if team}
	<Paneel titel={team.display_name} {bewaar} sluit={() => (open = null)}>
		<form
			class="con-regel eerste"
			method="POST"
			action="?/updateDisplayName"
			use:enhance={bewaar.stuur()}
		>
			<strong>Naam</strong>
			<input type="hidden" name="team_id" value={team.id} />
			<input
				class="con-in naam"
				name="display_name"
				aria-label="Naam van het team"
				required
				maxlength="60"
				bind:value={v.naam}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			/>
		</form>
		<form
			class="con-regel"
			method="POST"
			action="?/uploadPhoto"
			enctype="multipart/form-data"
			use:enhance={bewaar.stuur()}
		>
			<div>
				<strong>Foto</strong>
				<span class="con-sub">Hoogstens 2 MB</span>
			</div>
			<input type="hidden" name="team_id" value={team.id} />
			{@render beeld(team)}
			<label class="con-btn2">
				<Icoon naam="plus" maat={18} />Kies een foto
				<input
					class="sr-only"
					type="file"
					name="photo"
					accept="image/*"
					onchange={(e) => e.currentTarget.files?.length && e.currentTarget.form?.requestSubmit()}
				/>
			</label>
		</form>
		<h3>Score aanpassen</h3>
		<form
			class="score"
			method="POST"
			action="?/adjustScore"
			use:enhance={bewaar.stuur(undefined, (ok) => {
				if (ok) v = { ...v, delta: null, reden: '' };
			})}
		>
			<input type="hidden" name="team_id" value={team.id} />
			<label>
				<span class="con-sub">Erbij of eraf (nu {team.score})</span>
				<input
					class="con-in"
					type="number"
					name="delta"
					placeholder="-5"
					required
					bind:value={v.delta}
				/>
			</label>
			<label>
				<span class="con-sub">Waarom?</span>
				<input class="con-in" name="reason" maxlength="80" required bind:value={v.reden} />
			</label>
			<button class="con-btn" disabled={bewaar.bezig > 0}>Pas aan</button>
		</form>
		<form class="nul" method="POST" action="?/resetScore" use:enhance={bewaar.stuur()}>
			<input type="hidden" name="team_id" value={team.id} />
			<button
				class="con-btn2 gevaar"
				disabled={bewaar.bezig > 0 || !team.score}
				onclick={vraagt(`De score van ${team.display_name} op nul zetten?`)}
				>Zet de score op nul</button
			>
		</form>
	</Paneel>
{/if}

<style>
	.con-rij {
		--c: 3;
	}
	.con-rij :global(.vlak) {
		--pad: 0;
	}
	.con-rij button {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		width: 100%;
		min-height: 158px;
		padding: 18px;
		border-radius: var(--radius-con-card);
		text-align: left;
		cursor: pointer;
	}
	.con-rij strong {
		margin-top: auto;
		font-size: 17.5px;
		font-weight: 600;
	}
	.foto {
		display: grid;
		place-items: center;
		overflow: hidden;
		width: 54px;
		height: 54px;
		margin-bottom: 12px;
		border: 2.5px solid var(--k);
		border-radius: 50%;
		background: color-mix(in srgb, var(--k) 25%, transparent);
		font: 800 24px/1 var(--font-display);
	}
	.con-regel .foto {
		margin: 0;
	}
	.foto img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.naam {
		flex: 1 1 240px;
	}
	.eerste {
		border-top: 0;
	}
	.score {
		display: grid;
		grid-template-columns: 1fr 1.4fr;
		align-items: end;
		gap: 12px;
	}
	.score button {
		grid-column: 1/-1;
	}
	.score label {
		display: grid;
		gap: 6px;
	}
	.nul {
		margin-top: 18px;
		padding-top: 18px;
		border-top: 1px solid var(--color-con-line);
	}
	@media (max-width: 700px) {
		.con-rij {
			--c: 2;
		}
		.con-rij button {
			padding: 15px;
		}
	}
	label.con-btn2:has(:focus-visible) {
		outline: 2px solid var(--acc);
		outline-offset: 3px;
	}
</style>
