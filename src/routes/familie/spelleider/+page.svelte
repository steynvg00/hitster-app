<script lang="ts">
	import { enhance } from '$app/forms';
	import Shield from '$lib/components/familie/Shield.svelte';
	import FormulierenOverzicht from '$lib/components/familie/FormulierenOverzicht.svelte';
	import { nodeLabel } from '$lib/familie/graph';
	import { FAMILIE_CONFIG } from '$lib/familie/config';
	import { TEAM_NAMES, TEAM_SLUGS } from '$lib/familie/types';

	let { data, form } = $props();

	const STATUS = { lobby: 'Lobby', running: 'Bezig', finished: 'Afgelopen' } as const;
	let busy = $state(false);
	const guard = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<svelte:head><title>Spelleider · Familie-editie</title></svelte:head>

<div class="sl">
	<header class="sl__head">
		<h1 class="wbu-title sl__title">Spelleider</h1>
		<p class="sl__sub">Familie-editie · Winterberg</p>
		<a class="wbu-chip wbu-chip--small" href="/familie/tv" target="_blank" rel="noopener"
			>TV openen</a
		>
	</header>

	{#if data.setupError}
		<p class="wbu-card note note--err">
			De familie-tabellen zijn niet bereikbaar. Is migratie <code>0083_familie_console.sql</code>
			al gedraaid in de Supabase SQL Editor?<br /><small>{data.setupError}</small>
		</p>
	{/if}
	{#if data.challengeError}
		<p class="wbu-card note note--err">
			Challenges zijn niet bereikbaar. Is migratie <code>0084_familie_challenges.sql</code> al
			gedraaid?<br /><small>{data.challengeError}</small>
		</p>
	{/if}
	{#if data.formsError}
		<p class="wbu-card note note--err">
			Formulieren zijn niet bereikbaar. Is migratie <code>0085_familie_formulier.sql</code> al
			gedraaid?<br /><small>{data.formsError}</small>
		</p>
	{/if}
	{#if form?.message}
		<p class="wbu-card note note--err" role="alert">{form.message}</p>
	{/if}

	<div class="sl__grid">
		<section class="wbu-card box">
			<h2 class="box__title">Nieuw spel</h2>
			<form method="POST" action="?/create" use:enhance={guard}>
				<label class="field">
					<span class="field__label">Naam</span>
					<input class="wbu-input" name="name" placeholder="Winterberg" maxlength="60" />
				</label>
				{#each TEAM_SLUGS as slug (slug)}
					<label class="field field--team">
						<Shield team={slug} label={TEAM_NAMES[slug]} size={34} />
						<span class="field__label">{TEAM_NAMES[slug]}</span>
						<input
							class="wbu-input"
							name="captain_{slug}"
							placeholder="Captain"
							maxlength="40"
							autocomplete="off"
						/>
					</label>
				{/each}
				<button class="wbu-btn wbu-btn--secondary" type="submit" disabled={busy}
					>Spel aanmaken</button
				>
			</form>
		</section>

		<section class="games">
			{#each data.games as g (g.game.id)}
				{@const link = `${data.origin}/familie/${g.game.id}/console?code=${g.game.console_code}`}
				<article class="wbu-card box">
					<div class="game__head">
						<h2 class="box__title">{g.game.name}</h2>
						<span class="wbu-chip wbu-chip--small">{STATUS[g.game.status]}</span>
						{#if g.game.status !== 'lobby'}
							<span class="game__meta">Ronde {g.game.round} · beurt {g.game.turn_number}</span>
						{/if}
					</div>
					<ol class="teams">
						{#each g.teams as t (t.id)}
							<li class:current={t.id === g.game.current_team_id}>
								<span class="teams__n">{t.turn_index === null ? '–' : t.turn_index + 1}</span>
								<Shield team={t.slug} label={t.name} size={28} />
								<span class="teams__name">{t.name}</span>
								<span class="teams__cap">{t.captain_name || 'geen captain'}</span>
								{#if g.game.status !== 'lobby'}
									<span class="teams__pos">{nodeLabel(t.position_node)} · {t.coins} munten</span>
								{/if}
							</li>
						{/each}
					</ol>
					<div class="people">
						Familie: <strong>{data.people[g.game.id] ?? 0}</strong> personen
						{#if !data.people[g.game.id]}
							· nog geen challenges mogelijk{/if}
						{#if !data.people[g.game.id] && g.game.status === 'lobby'}
							<form method="POST" action="?/setupFamily" use:enhance={guard}>
								<input type="hidden" name="game_id" value={g.game.id} />
								<button class="wbu-chip wbu-chip--small" type="submit" disabled={busy}
									>Familie en formulierlinks aanmaken</button
								>
							</form>
						{/if}
						{#if data.canSeed}
							<form method="POST" action="?/seedPeople" use:enhance={guard}>
								<input type="hidden" name="game_id" value={g.game.id} />
								<button class="wbu-chip wbu-chip--small" type="submit" disabled={busy}
									>Testfamilie laden (PLACEHOLDER)</button
								>
							</form>
						{/if}
					</div>
					{#if data.forms[g.game.id]?.length}
						<FormulierenOverzicht
							people={data.forms[g.game.id]}
							origin={data.origin}
							open={g.game.status === 'lobby'}
						/>
					{/if}
					<div class="game__actions">
						{#if g.game.status === 'lobby'}
							<form
								method="POST"
								action="?/start"
								use:enhance={({ cancel }) => {
									const n = data.forms[g.game.id]?.length ?? 0;
									const open = n - (data.forms[g.game.id]?.filter((p) => p.ingevuld).length ?? 0);
									const ask =
										open > 0
											? `${open} van ${n} hebben nog niet ingevuld. Toch de formulieren sluiten en het spel starten?`
											: 'Formulieren sluiten en het spel starten? Daarna kan niemand zijn antwoorden nog aanpassen.';
									if (!confirm(ask)) return cancel();
									return guard();
								}}
							>
								<input type="hidden" name="game_id" value={g.game.id} />
								<button class="wbu-btn wbu-btn--primary" type="submit" disabled={busy}>
									Formulieren sluiten
								</button>
							</form>
							<span class="hint">
								Sluit de formulieren en start het spel: de beurtvolgorde wordt één keer geschud,
								iedereen begint in het dorp met {FAMILIE_CONFIG.startCoins} munten.
							</span>
						{:else}
							<a class="wbu-btn wbu-btn--secondary" href="/familie/{g.game.id}/console">Console</a>
							<a class="wbu-chip" href="/familie/tv?game={g.game.id}" target="_blank" rel="noopener"
								>TV</a
							>
						{/if}
					</div>
					<details class="pair">
						<summary>Koppellink voor de iPad · code <strong>{g.game.console_code}</strong></summary>
						<input
							class="wbu-input"
							readonly
							value={link}
							onfocus={(e) => e.currentTarget.select()}
						/>
						<small
							>Open deze link één keer op de iPad. Daarna kan die iPad de console bedienen.</small
						>
					</details>
				</article>
			{:else}
				{#if !data.setupError}<p class="wbu-card note">Nog geen spellen.</p>{/if}
			{/each}
		</section>
	</div>
</div>

<style>
	.sl {
		min-height: 100vh;
		padding: 28px 32px 48px;
		color: #fff8ec;
		background:
			linear-gradient(rgba(14, 10, 8, 0.65), rgba(14, 10, 8, 0.65)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center / cover fixed no-repeat;
	}
	.sl__head {
		display: flex;
		align-items: baseline;
		gap: 16px;
		margin-bottom: 20px;
	}
	.sl__title {
		font-size: 52px;
	}
	.sl__sub {
		font-size: 18px;
		font-weight: 800;
		flex: 1;
	}
	.people {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin: 8px 0 4px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.sl__grid {
		display: grid;
		grid-template-columns: 380px minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.box {
		padding: 18px 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.box form {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.box__title {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 24px;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.field--team {
		display: grid;
		grid-template-columns: auto 120px 1fr;
		align-items: center;
		gap: 10px;
	}
	.field__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
	}
	.field :global(.wbu-input),
	.pair :global(.wbu-input) {
		min-height: 46px;
		font-size: 18px;
	}
	.games {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.game__head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.game__meta {
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	.teams {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.teams li {
		display: grid;
		grid-template-columns: 24px 28px 140px 1fr auto;
		align-items: center;
		gap: 10px;
		padding: 4px 8px;
		border-radius: 6px;
		font-weight: 700;
	}
	.teams li.current {
		background: var(--wbu-cream-2);
		outline: 2px solid var(--wbu-red);
	}
	.teams__n {
		font-weight: 900;
		color: var(--wbu-ink-2);
	}
	.teams__name {
		font-family: var(--wbu-font-label);
		font-size: 18px;
	}
	.teams__cap,
	.teams__pos {
		color: var(--wbu-ink-2);
	}
	.game__actions {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.game__actions .wbu-btn {
		min-height: 50px;
		font-size: 20px;
	}
	.hint {
		font-size: 14px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.pair summary {
		cursor: pointer;
		font-weight: 700;
	}
	.pair small {
		display: block;
		margin-top: 4px;
		color: var(--wbu-ink-2);
	}
	.note {
		padding: 12px 16px;
		margin-bottom: 16px;
		font-weight: 700;
	}
	.note--err {
		border-color: var(--wbu-red);
	}
	.wbu-btn:disabled {
		opacity: 0.6;
	}
</style>
