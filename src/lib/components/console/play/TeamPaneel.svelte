<script lang="ts">
	// Een team tijdens het spel: wie erin zit, de powerups en per challenge wat ze antwoordden.
	import Icoon from '../Icoon.svelte';
	import Paneel from '../Paneel.svelte';
	import SpelerBeeld from '../SpelerBeeld.svelte';
	import { klokTekst } from '$lib/console/tv';
	import { powerupIcon } from '$lib/mixup-assets';
	import { powerupName } from '$lib/powerups-copy';
	import { antwoorden, cel, inleveringVan, opbouwTekst, VELD, type Live } from './spel';

	let {
		live,
		teamId,
		nu,
		bijsturen,
		sluit
	}: { live: Live; teamId: string; nu: number; bijsturen: () => void; sluit: () => void } =
		$props();
	const team = $derived(live.teams.find((t) => t.id === teamId));
	const spelers = $derived(live.players.filter((p) => p.team_id === teamId));
	const powerups = $derived(live.teamPowerups.filter((p) => p.team_id === teamId));
</script>

{#if team}
	<Paneel titel={team.display_name} {sluit}>
		<div class="kop">
			<b>{team.score}</b><span>{team.score === 1 ? 'punt' : 'punten'}</span>
			<button type="button" class="con-btn2" onclick={bijsturen}>
				<Icoon naam="set" maat={18} />Bijsturen
			</button>
		</div>
		{#if spelers.length}
			<ul class="wie">
				{#each spelers as s (s.id)}
					<li>
						<span class="foto"><SpelerBeeld naam={s.display_name} foto={s.photo_url} /></span
						>{s.display_name}
					</li>
				{/each}
			</ul>
		{:else}<p class="con-sub">Er zit niemand in dit team.</p>{/if}
		{#if powerups.length}
			<h3>Powerups</h3>
			<ul class="wie">
				{#each powerups as p (p.id)}
					{#if p.powerup_types}
						<li>
							<img src={powerupIcon(p.powerup_types.id)} alt="" />{powerupName(
								p.powerup_types.id,
								p.powerup_types.name
							)}{p.status === 'active' ? ', werkt nu' : ''}
						</li>
					{/if}
				{/each}
			</ul>
		{/if}
		<h3>Challenges</h3>
		{#each live.challenges as c (c.id)}
			{@const stand = cel(live, c, teamId, nu)}
			{@const { vakken, opbouw } = antwoorden(inleveringVan(live, c.id, teamId)?.answers)}
			<div class="con-regel ch">
				<strong>{c.title}</strong>
				{#if stand.soort === 'klaar'}<b>{stand.punten}</b>
				{:else if stand.soort === 'bezig'}
					<span class="bezig"
						>Bezig{stand.rest === null ? '' : `, nog ${klokTekst(stand.rest)}`}</span
					>
				{:else}<span class="con-sub">Nog niet begonnen</span>{/if}
				{#if vakken.some((v) => v.waarden.length)}
					<dl>
						{#each vakken as v, i (i)}
							{#if vakken.length > 1}<dt class="nr">Nummer {i + 1}</dt>{/if}
							{#each v.waarden as [veld, antwoord, punten] (veld)}
								<dt>{VELD[veld] ?? veld}</dt>
								<dd>{antwoord || 'Leeg'}<i>{punten}</i></dd>
							{/each}
						{/each}
					</dl>
				{:else if stand.soort === 'klaar'}
					<p class="con-sub vol">Niets ingevuld</p>
				{/if}
				{#if opbouw}<p class="con-sub vol">Opbouw: {opbouwTekst(opbouw).join(', ')}.</p>{/if}
			</div>
		{/each}
	</Paneel>
{/if}

<style>
	.kop {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin-bottom: 14px;
		color: var(--color-con-muted);
	}
	.kop b {
		color: var(--color-con-text);
		font: 800 46px/1 var(--font-display);
	}
	.kop button {
		align-self: center;
		margin-left: auto;
	}
	.wie {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 18px;
	}
	.wie li {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 15px;
	}
	.foto,
	.wie img {
		width: 34px;
		height: 34px;
		object-fit: contain;
	}
	.ch b {
		font: 800 24px/1 var(--font-display);
	}
	.bezig {
		color: var(--color-con-warn);
		font-variant-numeric: tabular-nums;
	}
	dl {
		flex: 1 0 100%;
		display: grid;
		grid-template-columns: minmax(110px, auto) 1fr;
		gap: 4px 16px;
		font-size: 15px;
	}
	dt {
		color: var(--color-con-muted);
	}
	dt.nr {
		grid-column: 1/-1;
		margin-top: 4px;
		font-weight: 600;
	}
	dd {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		overflow-wrap: anywhere;
	}
	dd i {
		color: var(--color-con-muted);
		font-style: normal;
		font-variant-numeric: tabular-nums;
	}
	.vol {
		flex: 1 0 100%;
		margin: 0;
	}
</style>
