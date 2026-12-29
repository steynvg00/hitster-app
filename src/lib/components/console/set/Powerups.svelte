<script lang="ts">
	// Doen er powerups mee, hoe verdien je ze, en welke.
	import { enhance } from '$app/forms';
	import type { PowerupMode, ThresholdConfig, TokenShopConfig } from '$lib/types';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import type { SetData } from './types';
	import Icoon from '../Icoon.svelte';
	import Powerup from './Powerup.svelte';

	let { data, bewaar }: { data: SetData; bewaar: Bewaar } = $props();

	const aan = $derived(data.gameSet.powerups_enabled ?? false);
	const MANIEREN: [PowerupMode, string][] = [
		['threshold', 'Bij een goede score'],
		['token_shop', 'Token shop']
	];
	const SOORTEN = [
		['offensive', 'Aanvallen'],
		['defensive', 'Verdedigen'],
		['information', 'Informatie'],
		['social', 'Samen'],
		['self', 'Voor jezelf'],
		['punishment', 'Straf']
	] as const;

	// De config kan van de andere manier zijn of van voor een sleutel bestond, dus alles met een terugval.
	// Wat je intypt blijft staan als de pagina intussen ververst.
	const cfg = $derived(
		data.powerupSetConfig as unknown as Partial<ThresholdConfig & TokenShopConfig>
	);
	// svelte-ignore state_referenced_locally
	let grenzen = $state<number[]>([...(cfg.thresholds_percent ?? [25, 50, 75])]);
	// svelte-ignore state_referenced_locally
	let reeksen = $state(
		(
			cfg.streak_bonuses ?? [
				{ streak: 3, bonus: 2 },
				{ streak: 5, bonus: 5 }
			]
		).map((r) => ({ ...r }))
	);
</script>

<div class="con-regel eerste">
	<div>
		<strong>Powerups in deze set</strong>
		<span class="con-sub">Teams verdienen kaarten die ze kunnen inzetten</span>
	</div>
	<form method="POST" action="?/toggle_powerups_enabled" use:enhance={bewaar.stuur()}>
		<button
			class="con-schuif"
			role="switch"
			aria-checked={aan}
			aria-label="Powerups in deze set"
			disabled={bewaar.bezig > 0}
		></button>
	</form>
</div>

{#if aan}
	<div class="con-regel">
		<div>
			<strong>Hoe verdien je ze?</strong>
			<span class="con-sub">
				{data.powerupMode === 'threshold'
					? 'Een team krijgt een willekeurige powerup als de score hoog genoeg is'
					: 'Teams verdienen tokens en kopen zelf een powerup'}
			</span>
		</div>
		<form method="POST" action="?/set_powerup_mode" use:enhance={bewaar.stuur()}>
			<span class="con-keuze">
				{#each MANIEREN as [w, t] (w)}
					<button name="mode" value={w} aria-pressed={data.powerupMode === w}>{t}</button>
				{/each}
			</span>
		</form>
	</div>

	{#if data.powerupMode === 'threshold'}
		<form method="POST" action="?/saveThresholds" class="velden" use:enhance={bewaar.stuur()}>
			<div class="veld">
				<span id="grenzen">Bij welke score (%)</span>
				<span class="rij" role="group" aria-labelledby="grenzen">
					{#each grenzen as g, i (i)}
						<span class="grens">
							<input
								class="con-in kort"
								type="number"
								name="threshold_{i}"
								min="1"
								max="100"
								aria-label="Grens {i + 1}"
								value={g}
								oninput={(e) => (grenzen = grenzen.with(i, e.currentTarget.valueAsNumber))}
							/>
							{#if grenzen.length > 1}
								<button
									type="button"
									aria-label="Grens {i + 1} weghalen"
									onclick={() => (grenzen = grenzen.toSpliced(i, 1))}
								>
									<Icoon naam="x" maat={16} />
								</button>
							{/if}
						</span>
					{/each}
					<button
						type="button"
						class="con-btn2 rond"
						aria-label="Grens toevoegen"
						onclick={() => (grenzen = [...grenzen, 90])}><Icoon naam="plus" maat={18} /></button
					>
				</span>
			</div>
			<label class="veld">
				<span>Waarover telt de score</span>
				<select class="con-in" name="threshold_mode" value={data.powerupConfigV2.threshold_mode}>
					<option value="per_challenge">Per challenge</option>
					<option value="cumulative">Over de hele set</option>
				</select>
			</label>
			<label class="veld">
				<span>Meer grenzen in één keer gehaald</span>
				<select class="con-in" name="band_mode" value={data.powerupConfigV2.band_mode}>
					<option value="all_bands">Voor elke grens een powerup</option>
					<option value="highest_band">Alleen de hoogste telt</option>
				</select>
			</label>
			<button class="con-btn">Bewaar deze regels</button>
		</form>
	{:else}
		<form method="POST" action="?/save_powerup_config" class="velden" use:enhance={bewaar.stuur()}>
			<input type="hidden" name="mode" value="token_shop" />
			<label class="veld">
				<span>Tokens bij de start</span>
				<input
					class="con-in kort"
					type="number"
					name="starting_tokens"
					min="0"
					value={cfg.starting_tokens ?? 0}
				/>
			</label>
			<label class="veld">
				<span>Tokens per goede challenge</span>
				<input
					class="con-in kort"
					type="number"
					name="per_correct_challenge"
					min="0"
					value={cfg.per_correct_challenge ?? 1}
				/>
			</label>
			<label class="veld">
				<span>Om de zoveel minuten tokens (leeg is uit)</span>
				<input
					class="con-in kort"
					type="number"
					name="time_tick_minutes"
					min="1"
					placeholder="Uit"
					value={cfg.time_tick_minutes ?? ''}
				/>
			</label>
			<label class="veld">
				<span>Hoeveel tokens dan</span>
				<input
					class="con-in kort"
					type="number"
					name="tokens_per_tick"
					min="1"
					value={cfg.tokens_per_tick ?? 1}
				/>
			</label>
			{#each reeksen as r, i (i)}
				<div class="veld">
					<span class="reeks">
						<input
							class="con-in kort"
							type="number"
							name="streak_streak_{i}"
							min="1"
							aria-label="Aantal op rij"
							value={r.streak}
							oninput={(e) =>
								(reeksen = reeksen.with(i, { ...r, streak: e.currentTarget.valueAsNumber }))}
						/>
						op rij goed geeft
						<input
							class="con-in kort"
							type="number"
							name="streak_bonus_{i}"
							min="0"
							aria-label="Extra tokens"
							value={r.bonus}
							oninput={(e) =>
								(reeksen = reeksen.with(i, { ...r, bonus: e.currentTarget.valueAsNumber }))}
						/>
						extra
					</span>
					<button
						type="button"
						class="weg"
						aria-label="Deze bonus weghalen"
						onclick={() => (reeksen = reeksen.toSpliced(i, 1))}><Icoon naam="x" maat={18} /></button
					>
				</div>
			{/each}
			<span class="rij">
				<button class="con-btn">Bewaar deze regels</button>
				<button
					type="button"
					class="con-btn2"
					onclick={() => (reeksen = [...reeksen, { streak: 3, bonus: 2 }])}
					>Bonus voor een reeks toevoegen</button
				>
			</span>
		</form>
	{/if}

	{#each SOORTEN as [soort, naam] (soort)}
		{@const rijen = data.powerupTypeRows.filter((p) => p.category === soort)}
		{@const werkt = rijen.filter((p) => !p.coming_soon)}
		{#if rijen.length}
			{@const groepAan = data.powerupConfigV2.categories[soort] ?? true}
			<div class="groep">
				<h3>{naam}</h3>
				{#if werkt.length}
					<span class="con-sub">
						{werkt.filter((p) => p.effective_enabled).length} van {werkt.length} aan
					</span>
					<form method="POST" action="?/toggleCategory" use:enhance={bewaar.stuur()}>
						<input type="hidden" name="category" value={soort} />
						<input type="hidden" name="enabled" value={String(!groepAan)} />
						<button
							class="con-schuif"
							role="switch"
							aria-checked={groepAan}
							aria-label="Alles bij {naam}"
							disabled={bewaar.bezig > 0}
						></button>
					</form>
				{/if}
			</div>
			<ul>
				{#each rijen as p (p.id)}<Powerup {p} {bewaar} />{/each}
			</ul>
		{/if}
	{/each}
{/if}

<style>
	.eerste {
		padding-top: 4px;
		border-top: 0;
	}
	.velden {
		display: grid;
		gap: 12px;
		padding: 18px;
		border-radius: var(--radius-con-btn);
		background: color-mix(in srgb, #120e30 55%, transparent);
	}
	.velden > .con-btn {
		justify-self: start;
		margin-top: 4px;
	}
	.veld {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 16px;
		font-size: 15.5px;
	}
	.veld select {
		width: min(100%, 270px);
	}
	.rij,
	.reeks {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.grens {
		position: relative;
	}
	.grens .con-in {
		padding-right: 30px;
	}
	.grens button {
		position: absolute;
		inset: 0 0 0 auto;
		display: grid;
		place-items: center;
		width: 32px;
		color: var(--color-con-muted);
		cursor: pointer;
	}
	.reeks .con-in {
		width: 72px;
	}
	.rond {
		width: 48px;
		min-width: 0;
		height: 48px;
		padding: 0;
	}
	.weg {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		color: var(--color-con-muted);
		cursor: pointer;
	}
	.groep {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-top: 26px;
		padding-bottom: 10px;
	}
	.groep h3 {
		flex: 1;
		margin: 0;
	}
	.groep .con-sub {
		margin: 0;
	}
	/* de getallen hebben hun eigen knoppen niet nodig; er staat al een kruisje */
	.grens input {
		appearance: textfield;
	}
	.grens input::-webkit-inner-spin-button {
		display: none;
	}
</style>
