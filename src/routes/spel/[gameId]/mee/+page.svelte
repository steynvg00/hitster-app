<script lang="ts">
	// Meedoen met de telefoon: tik je naam aan en je staat in de wachtkamer op de tv. Spelen doe je op de iPad.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { teamBeeld } from '$lib/winterberg/gegevens';

	let { data, form } = $props();
	let team = $state('');
	let bezig = $state(false);

	const gekozen = $derived(data.teams.find((t) => t.naam === team));
	const regel = $derived(
		data.fase === 'afgelopen'
			? data.winnaar
				? `${data.winnaar} heeft de schat gevonden.`
				: 'Het spel is afgelopen.'
			: data.fase === 'klaar'
				? 'Het spel is nog niet open. Laat deze pagina staan, dan kun je zo meedoen.'
				: data.fase === 'open'
					? 'Je staat op de tv. Wacht tot de spelleider het spel start.'
					: data.fase === 'gepauzeerd'
						? 'Het spel staat even stil.'
						: data.beurt
							? data.beurt === data.ik?.team
								? 'Jouw team is aan de beurt. Kijk op de iPad.'
								: `${data.beurt} is aan de beurt.`
							: 'Het spel is begonnen. Kijk op de iPad.'
	);

	const stuur = () => {
		bezig = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			bezig = false;
		};
	};

	onMount(() => {
		const haal = () => {
			if (document.visibilityState === 'visible' && !bezig) invalidate('hunt:mee').catch(() => {});
		};
		const klok = setInterval(haal, 8000);
		document.addEventListener('visibilitychange', haal);
		return () => {
			clearInterval(klok);
			document.removeEventListener('visibilitychange', haal);
		};
	});
</script>

<svelte:head>
	<title>Meedoen met {data.naam}</title>
	<meta name="robots" content="noindex" />
	<meta name="theme-color" content="#0f0c29" />
</svelte:head>

<main>
	<div class="kolom">
		<h1>{data.naam}</h1>

		{#if data.mini}
			<a class="mini" href="/spel/{data.id}/telefoon" data-sveltekit-reload>
				Doe mee met de {data.mini}
			</a>
		{/if}
		{#if data.ik}
			<section class="kaart ik">
				<img src={teamBeeld(data.ik.team)} alt="" />
				<h2>Hoi {data.ik.naam}</h2>
				<p>Je zit in team <strong>{data.ik.team}</strong>.</p>
				<p role="status">{regel}</p>
			</section>
			{#if data.open}
				<form method="POST" action="?/weg" use:enhance={stuur}>
					<button class="stil" disabled={bezig}>Ik ben iemand anders</button>
				</form>
			{/if}
		{:else if !data.open}
			<section class="kaart"><p role="status">{regel}</p></section>
		{:else}
			<p class="uitleg">
				{!gekozen
					? 'Bij welk team hoor je?'
					: gekozen.spelers.length
						? 'Tik je naam aan.'
						: 'Vul je naam in.'}
			</p>
			{#if form?.error}<p class="fout" role="alert">{form.error}</p>{/if}
			{#if !gekozen}
				<div class="teams">
					{#each data.teams as t (t.naam)}
						<button type="button" onclick={() => (team = t.naam)}>
							<img src={teamBeeld(t.naam)} alt="" /><strong>{t.naam}</strong>
						</button>
					{/each}
				</div>
			{:else}
				<section class="kaart">
					<h2>{gekozen.naam}</h2>
					<form method="POST" action="?/kies" use:enhance={stuur} class="namen">
						<input type="hidden" name="team" value={gekozen.naam} />
						{#each gekozen.spelers as s (s.naam)}
							<button name="naam" value={s.naam} disabled={bezig || s.binnen}>
								{s.naam}{#if s.binnen}<small>al binnen</small>{/if}
							</button>
						{/each}
					</form>
					<form method="POST" action="?/kies" use:enhance={stuur} class="eigen">
						<input type="hidden" name="team" value={gekozen.naam} />
						<label for="naam"
							>{gekozen.spelers.length ? 'Staat je naam er niet bij?' : 'Hoe heet je?'}</label
						>
						<input
							id="naam"
							name="naam"
							maxlength="24"
							autocomplete="given-name"
							placeholder="Je naam"
							required
						/>
						<button disabled={bezig}>Doe mee</button>
					</form>
				</section>
				<button type="button" class="stil" onclick={() => (team = '')}>Ander team</button>
			{/if}
		{/if}
	</div>
</main>

<style>
	main {
		min-height: 100dvh;
		padding: max(28px, env(safe-area-inset-top)) 18px max(28px, env(safe-area-inset-bottom));
		background:
			linear-gradient(rgba(15, 12, 41, 0.35), rgba(15, 12, 41, 0.86)),
			#0f0c29 url('/console/winterberg-nacht.webp') center / cover fixed;
		color: #f3f5ff;
		font-size: 17px;
		line-height: 1.45;
	}
	.kolom {
		display: grid;
		gap: 16px;
		max-width: 460px;
		margin: 0 auto;
	}
	h1,
	h2 {
		margin: 0;
		font: 800 44px/1 var(--font-display);
		text-align: center;
		text-wrap: balance;
	}
	h2 {
		font-size: 32px;
	}
	p {
		margin: 0;
		text-align: center;
	}
	.kaart {
		display: grid;
		gap: 14px;
		padding: 20px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 22px;
		background: rgba(24, 20, 58, 0.86);
	}
	.ik img {
		width: 100%;
		border-radius: 14px;
	}
	.teams {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	button {
		min-height: 52px;
		border-radius: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 3px solid #ffb865;
		outline-offset: 2px;
	}
	.teams button {
		overflow: hidden;
		padding-bottom: 12px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(24, 20, 58, 0.9);
	}
	.teams img {
		width: 100%;
		margin-bottom: 10px;
	}
	.namen {
		display: grid;
		gap: 10px;
	}
	.namen button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		background: rgba(255, 255, 255, 0.12);
	}
	small {
		font-size: 14px;
		font-weight: 400;
	}
	.eigen {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 10px;
	}
	.eigen label {
		grid-column: 1 / -1;
		font-size: 15px;
	}
	.eigen input {
		min-width: 0;
		min-height: 52px;
		padding: 0 14px;
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: 14px;
		background: rgba(11, 9, 32, 0.7);
		color: inherit;
		font-size: 17px;
	}
	.eigen button {
		padding: 0 18px;
		background: #ffb865;
		color: #1a1230;
	}
	.mini {
		display: grid;
		place-items: center;
		min-height: 60px;
		padding: 10px 18px;
		border-radius: 16px;
		background: #ffb865;
		color: #1a1230;
		font: 800 26px/1.1 var(--font-display);
		text-align: center;
		text-decoration: none;
	}
	.stil {
		justify-self: center;
		width: 100%;
		color: #d9e1f7;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.fout {
		padding: 12px 14px;
		border-radius: 14px;
		background: #5b1a2c;
	}
</style>
