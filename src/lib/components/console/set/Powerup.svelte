<script lang="ts">
	// Eén powerup: aan of uit, en de instellingen die deze soort heeft.
	import { enhance } from '$app/forms';
	import type { PowerupTypeConsoleRow, ResolvedSetting } from '$lib/types';
	import type { Bewaar } from '$lib/console/bewaar.svelte';

	let { p, bewaar }: { p: PowerupTypeConsoleRow; bewaar: Bewaar } = $props();

	const AS = { position: 'plaats', performance: 'prestatie' };
	const pct = (n: number) => Math.round(n * 100);
	/** Leeg zolang er niets eigens is ingevuld; de grijze waarde is dan wat het spel gebruikt. */
	const waarde = (s: ResolvedSetting<number>, maal = 1) =>
		s.source === 'default' ? '' : String(maal === 1 ? s.value : Math.round(s.value * maal));
	const stuurOp = (e: Event) => (e.currentTarget as HTMLInputElement).form?.requestSubmit();

	const sterkte = $derived(
		(
			[
				{ veld: 'dice_min', t: 'Laagste worp', s: p.dice_min, min: 1 },
				{ veld: 'dice_max', t: 'Hoogste worp', s: p.dice_max, min: 1 },
				{ veld: 'reveal_budget', t: 'Aantal onthullingen', s: p.reveal_budget, min: 1 },
				{
					veld: 'tier_s_chance',
					t: 'Kans op een powerup uit groep S (0 tot 1)',
					s: p.tier_s_chance,
					min: 0,
					max: 1,
					stap: 0.01
				}
			] as {
				veld: string;
				t: string;
				s: ResolvedSetting<number> | null;
				min: number;
				max?: number;
				stap?: number;
			}[]
		).filter((k): k is typeof k & { s: ResolvedSetting<number> } => k.s !== null)
	);
	const net = $derived(p.modifier_endpoint === 'weight' ? p.weight_modifier : p.chance_modifier);
	const genegeerd = $derived(
		[
			p.weight,
			p.min_score_pct,
			p.max_score_pct,
			...(p.is_inverse ? [p.chance] : []),
			...sterkte.map((k) => k.s)
		].some((s) => s.source === 'invalid')
	);
</script>

{#snippet getal(
	veld: string,
	t: string,
	s: ResolvedSetting<number>,
	o: { min: number; max?: number; stap?: number; maal?: number; leegmaken?: boolean }
)}
	<label>
		<span>{t}</span>
		<input
			class="con-in kort"
			type="number"
			name={veld}
			min={o.min}
			max={o.max}
			step={o.stap ?? 1}
			placeholder={String(o.maal ? Math.round(s.fallback * o.maal) : s.fallback)}
			value={waarde(s, o.maal)}
			onchange={(e) => {
				// een leeg vak wist de eigen waarde, behalve bij de sterkte: daar kan de server dat niet
				if (o.leegmaken === false && !e.currentTarget.value) e.currentTarget.value = waarde(s);
				else stuurOp(e);
			}}
		/>
	</label>
{/snippet}

<li class:uit={!p.effective_enabled || p.coming_soon}>
	<div class="kop">
		<span class="beeld" aria-hidden="true">{p.icon ?? ''}</span>
		<div class="tekst">
			<strong
				>{p.name}{#if p.has_override && !p.coming_soon}<i>aangepast</i>{/if}</strong
			>
			{#if p.description}<span class="con-sub">{p.description}</span>{/if}
		</div>
		{#if p.coming_soon}
			<span class="con-pil">Komt later</span>
		{:else}
			<form method="POST" action="?/saveTypeConfig" use:enhance={bewaar.stuur()}>
				<input type="hidden" name="type_id" value={p.id} />
				<input type="hidden" name="enabled" value={String(!p.effective_enabled)} />
				<button
					class="con-schuif"
					role="switch"
					aria-checked={p.effective_enabled}
					aria-label={p.name}
				></button>
			</form>
		{/if}
	</div>

	{#if !p.coming_soon}
		<details>
			<summary>Instellen</summary>
			<form
				method="POST"
				action="?/saveTypeConfig"
				class="velden"
				use:enhance={bewaar.stuur()}
				novalidate
			>
				<input type="hidden" name="type_id" value={p.id} />
				{@render getal('min_score_pct', 'Te verdienen vanaf (%)', p.min_score_pct, {
					min: 0,
					max: 100
				})}
				{@render getal('max_score_pct', 'Te verdienen tot en met (%)', p.max_score_pct, {
					min: 0,
					max: 100
				})}
				{#if p.is_inverse}
					{@render getal('chance', 'Kans (%)', p.chance, { min: 0, max: 100, maal: 100 })}
				{:else}
					{@render getal('weight', 'Hoe vaak hij wordt getrokken', p.weight, { min: 0, stap: 0.1 })}
				{/if}
				<button class="sr-only">Bewaar</button>
			</form>
			<p class="nu">
				{#if p.min_score_pct.value > p.max_score_pct.value}
					<em>Zo is deze powerup nooit te verdienen: vanaf is hoger dan tot en met.</em>
				{:else if p.is_inverse}
					Nu: bij een score van {p.min_score_pct.value} tot en met {p.max_score_pct.value} procent, met
					{pct(p.chance.value)} procent kans. Dit is er een voor lage scores.
				{:else}
					Nu: bij een score van {p.min_score_pct.value} tot en met {p.max_score_pct.value} procent, met
					gewicht {String(p.weight.value).replace('.', ',')}.
				{/if}
				{#if genegeerd}<em>Een ingevulde waarde klopt niet, dus het spel gebruikt de standaard.</em
					>{/if}
				Groep {p.tier}{#if p.immediate_use}, werkt meteen bij het verdienen{:else if !p.holdable},
					niet te bewaren{/if}.
				{#if net}
					Vangnet: ×{net.factor} bij {net.conditions
						.map((c) =>
							[
								AS[c.axis],
								c.gte != null && `vanaf ${c.gte}`,
								c.lte != null && `tot en met ${c.lte}`
							]
								.filter(Boolean)
								.join(' ')
						)
						.join(net.combine === 'or' ? ' of ' : ' en ')}.
				{/if}
			</p>

			{#if sterkte.length}
				<!-- Samen in één formulier: het spel negeert een laagste worp zonder hoogste worp, en andersom. -->
				<form
					method="POST"
					action="?/saveTypeConfig"
					class="velden"
					use:enhance={bewaar.stuur(({ formData }) => {
						for (const k of sterkte)
							if (!formData.get(k.veld)) formData.set(k.veld, String(k.s.value));
					})}
					novalidate
				>
					<input type="hidden" name="type_id" value={p.id} />
					{#each sterkte as k (k.veld)}
						{@render getal(k.veld, k.t, k.s, { ...k, leegmaken: false })}
					{/each}
					<button class="sr-only">Bewaar</button>
				</form>
			{/if}
			{#if p.show_scores}
				<form method="POST" action="?/saveTypeConfig" class="velden" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="type_id" value={p.id} />
					<input type="hidden" name="show_scores" value={String(!p.show_scores.value)} />
					<label>
						<span>Laat ook de scores zien</span>
						<button
							class="con-schuif"
							role="switch"
							aria-checked={p.show_scores.value}
							aria-label="Laat ook de scores zien"
						></button>
					</label>
				</form>
			{/if}
			{#if p.score_mode}
				<form method="POST" action="?/saveTypeConfig" class="velden" use:enhance={bewaar.stuur()}>
					<input type="hidden" name="type_id" value={p.id} />
					<label>
						<span>Welke score telt na de herkansing</span>
						<select
							class="con-in"
							name="score_mode"
							value={p.score_mode.value}
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						>
							<option value="replace">De nieuwe</option>
							<option value="best">De beste</option>
						</select>
					</label>
				</form>
			{/if}
		</details>
	{/if}
</li>

<style>
	li {
		padding: 12px 0;
		border-top: 1px solid var(--color-con-line);
	}
	.kop {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.beeld {
		width: 34px;
		font-size: 25px;
		line-height: 1;
		text-align: center;
	}
	.uit .beeld,
	.uit .tekst {
		opacity: 0.5;
	}
	.tekst {
		flex: 1;
		min-width: 0;
	}
	strong {
		font-size: 16.5px;
		font-weight: 600;
	}
	strong i {
		margin-left: 10px;
		color: var(--color-con-warn);
		font-size: 13.5px;
		font-style: normal;
		font-weight: 500;
	}
	details {
		margin: 4px 0 0 48px;
	}
	summary {
		display: inline-block;
		padding: 8px 0;
		color: var(--acc);
		font-size: 14.5px;
		font-weight: 600;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.velden {
		display: grid;
		gap: 8px;
		margin-top: 8px;
	}
	label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		font-size: 15px;
	}
	label .con-in {
		flex: none;
		width: 92px;
		height: 44px;
	}
	label select.con-in {
		width: 150px;
	}
	.nu {
		margin: 10px 0 4px;
		color: var(--color-con-muted);
		font-size: 14.5px;
	}
	.nu em {
		color: var(--color-con-danger);
		font-style: normal;
	}
	@media (max-width: 640px) {
		details {
			margin-left: 0;
		}
	}
</style>
