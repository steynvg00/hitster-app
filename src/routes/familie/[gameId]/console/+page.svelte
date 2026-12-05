<script lang="ts">
	import FamilieConsole from '$lib/components/familie/FamilieConsole.svelte';
	import Doorgeven from '$lib/components/familie/Doorgeven.svelte';
	import FamilieChallenge from '$lib/components/familie/FamilieChallenge.svelte';
	import FamilieChallengeResult from '$lib/components/familie/FamilieChallengeResult.svelte';

	let { data, form } = $props();
	const message = $derived(form && 'message' in form ? (form.message as string) : null);
</script>

<svelte:head><title>Console · {data.game.name}</title></svelte:head>

{#if data.game.status === 'lobby'}
	<div class="wait">
		<section class="wbu-card wait__card">
			<h1 class="wbu-title wait__title">{data.game.name}</h1>
			<p>Wachten tot de spelleider het spel start.</p>
		</section>
	</div>
{:else if data.game.status === 'finished' || !data.team}
	<div class="wait">
		<section class="wbu-card wait__card">
			<h1 class="wbu-title wait__title">{data.game.name}</h1>
			<p>Het spel is afgelopen.</p>
		</section>
	</div>
{:else if !data.game.turn_claimed}
	<Doorgeven
		team={data.team}
		round={data.game.round}
		turnNumber={data.game.turn_number}
		{message}
	/>
{:else if data.challenge?.phase === 'play'}
	{#key data.challenge.runId}
		<FamilieChallenge
			challenge={data.challenge}
			team={data.team}
			round={data.game.round}
			turnNumber={data.game.turn_number}
			{message}
		/>
	{/key}
{:else if data.challenge?.phase === 'result'}
	<FamilieChallengeResult result={data.challenge} team={data.team} reward={data.reward} />
{:else}
	<FamilieConsole
		game={data.game}
		team={data.team}
		moves={data.moves}
		positionLabel={data.positionLabel}
		positionKind={data.positionKind}
		challengeReward={data.reward}
		hintsTotal={data.hintsTotal}
		message={message ?? data.challengeError}
	/>
{/if}

<style>
	.wait {
		height: 100vh;
		display: grid;
		place-items: center;
		background:
			linear-gradient(rgba(14, 10, 8, 0.6), rgba(14, 10, 8, 0.6)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center / cover no-repeat;
	}
	.wait__card {
		padding: 32px 48px;
		text-align: center;
		font-size: 22px;
		font-weight: 800;
	}
	.wait__title {
		font-size: 56px;
		color: var(--wbu-red);
		margin-bottom: 8px;
	}
</style>
