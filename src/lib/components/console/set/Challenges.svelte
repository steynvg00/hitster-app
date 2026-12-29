<script lang="ts">
	// Welke challenges in de set zitten, in welke volgorde, hoe zwaar ze tellen en met welke tag ze opengaan.
	import { enhance } from '$app/forms';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import type { SetData } from './types';
	import { getTypeColor, getTypeIcon } from '$lib/variants';
	import Icoon from '../Icoon.svelte';

	let { data, bewaar }: { data: SetData; bewaar: Bewaar } = $props();

	// svelte-ignore state_referenced_locally
	let gekozen = $state(data.setChallenges.map((c) => c.challenge_id));
	// svelte-ignore state_referenced_locally
	let telt = $state<Record<string, number>>(
		Object.fromEntries(data.setChallenges.map((c) => [c.challenge_id, c.challenge_multiplier ?? 1]))
	);
	// svelte-ignore state_referenced_locally
	let tags = $state<Record<string, string>>(
		Object.fromEntries(data.challengeUnlockTags.map((t) => [t.challenge_id, t.slug]))
	);
	let zoek = $state('');
	let sleep = $state<number | null>(null);
	let gekopieerd = $state('');
	let form: HTMLFormElement;

	const alle = $derived(new Map(data.allChallenges.map((c) => [c.id, c])));
	const over = $derived(
		data.allChallenges.filter(
			(c) =>
				!gekozen.includes(c.id) &&
				`${c.title} ${c.variant}`.toLowerCase().includes(zoek.trim().toLowerCase())
		)
	);
	const nogOver = $derived(data.allChallenges.some((c) => !gekozen.includes(c.id)));
	const slot = $derived(data.gameSet.nfc_lock_enabled ?? false);
	const opTag = (id: string) => slot || alle.get(id)?.nfc_lock_override === true;

	// Er loopt maar één verzoek tegelijk: het bewaren vervangt de hele lijst, en twee door elkaar
	// kunnen elkaars NFC-tags wissen. Wat intussen verandert gaat er meteen achteraan.
	let onderweg = false;
	let nogEens = false;
	function bewaarLijst() {
		if (onderweg) nogEens = true;
		else form.requestSubmit();
	}
	function zet(l: string[]) {
		gekozen = l;
		bewaarLijst();
	}
	function verplaats(van: number, naar: number) {
		if (naar < 0 || naar >= gekozen.length || van === naar) return;
		zet(gekozen.toSpliced(van, 1).toSpliced(naar, 0, gekozen[van]));
	}
	const keuzes = (nu: number) => [...new Set([1, 1.5, 2, 2.5, nu])].sort((a, b) => a - b);

	async function kopieer(slug: string) {
		await navigator.clipboard.writeText(`${location.origin}/nfc/${slug}`);
		gekopieerd = slug;
		setTimeout(() => (gekopieerd = ''), 1500);
	}
</script>

<div class="con-regel eerste">
	<div>
		<strong>Openen met een NFC-tag</strong>
		<span class="con-sub">Een team moet eerst de tag van de challenge scannen</span>
	</div>
	<form method="POST" action="?/toggleNfcLock" use:enhance={bewaar.stuur()}>
		<button
			class="con-schuif"
			role="switch"
			aria-checked={slot}
			aria-label="Openen met een NFC-tag"
			disabled={bewaar.bezig > 0}
		></button>
	</form>
</div>

<form
	bind:this={form}
	method="POST"
	action="?/setChallenges"
	class="sr-only"
	use:enhance={bewaar.stuur(
		({ formData }) => {
			onderweg = true;
			formData.set('challenge_ids', gekozen.join(','));
			formData.set('multipliers_json', JSON.stringify(telt));
			formData.set('nfc_slugs_json', JSON.stringify(tags));
		},
		() => {
			onderweg = false;
			if (nogEens) {
				nogEens = false;
				form?.requestSubmit();
			}
		}
	)}
></form>

<h3>In deze set</h3>
{#if gekozen.length}
	<ol>
		{#each gekozen as id, i (id)}
			{@const c = alle.get(id)}
			{@const Beeld = getTypeIcon(c?.variant ?? '')}
			<li
				draggable="true"
				class:sleept={sleep === i}
				ondragstart={() => (sleep = i)}
				ondragend={() => (sleep = null)}
				ondragover={(e) => e.preventDefault()}
				ondrop={() => sleep !== null && verplaats(sleep, i)}
			>
				<span class="ic {getTypeColor(c?.variant ?? '')}"><Beeld size={18} /></span>
				<a href="/admin/challenges/{id}">{c?.title ?? 'Onbekende challenge'}</a>
				<span class="knopjes">
					<select
						class="con-in kort"
						aria-label="Hoe zwaar telt {c?.title}?"
						title="Hoe zwaar telt deze challenge?"
						value={telt[id] ?? 1}
						onchange={(e) => {
							telt[id] = parseFloat(e.currentTarget.value);
							bewaarLijst();
						}}
					>
						{#each keuzes(telt[id] ?? 1) as m (m)}
							<option value={m}>{String(m).replace('.', ',')}×</option>
						{/each}
					</select>
					<button
						type="button"
						aria-label="{c?.title} omhoog"
						disabled={i === 0}
						onclick={() => verplaats(i, i - 1)}><Icoon naam="up" maat={19} /></button
					>
					<button
						type="button"
						aria-label="{c?.title} omlaag"
						disabled={i === gekozen.length - 1}
						onclick={() => verplaats(i, i + 1)}><Icoon naam="down" maat={19} /></button
					>
					<button
						type="button"
						aria-label="{c?.title} uit de set halen"
						onclick={() => zet(gekozen.filter((x) => x !== id))}
						><Icoon naam="x" maat={19} /></button
					>
				</span>
				{#if opTag(id)}
					<span class="tag">
						<Icoon naam="lock" maat={18} />
						<input
							class="con-in"
							placeholder="Naam van de tag, bijvoorbeeld keuken-1"
							aria-label="NFC-tag van {c?.title}"
							value={tags[id] ?? ''}
							onchange={(e) => {
								tags[id] = e.currentTarget.value.trim();
								bewaarLijst();
							}}
						/>
						<button
							type="button"
							class="con-btn2"
							disabled={!tags[id]}
							onclick={() => kopieer(tags[id])}
						>
							{gekopieerd && gekopieerd === tags[id] ? 'Gekopieerd' : 'Kopieer link'}
						</button>
					</span>
				{/if}
			</li>
		{/each}
	</ol>
{:else}
	<p class="leeg">Nog geen challenges. Kies ze hieronder.</p>
{/if}

{#if nogOver}
	<h3>Toevoegen</h3>
	<input
		class="con-in"
		type="search"
		placeholder="Zoek een challenge"
		aria-label="Zoek een challenge"
		bind:value={zoek}
	/>
	<ul>
		{#each over as c (c.id)}
			{@const Beeld = getTypeIcon(c.variant)}
			<li>
				<button
					type="button"
					class="kies"
					onclick={() => {
						telt[c.id] ??= 1;
						zet([...gekozen, c.id]);
					}}
				>
					<span class="ic {getTypeColor(c.variant)}"><Beeld size={18} /></span>
					<span class="naam"
						>{c.title}{#if !c.is_active}<i>staat uit</i>{/if}</span
					>
					<Icoon naam="plus" maat={19} />
				</button>
			</li>
		{:else}
			<li class="leeg">Geen challenge gevonden.</li>
		{/each}
	</ul>
{:else if !data.allChallenges.length}
	<p class="leeg">
		Er zijn nog geen challenges. <a href="/admin/challenges">Maak er een in de bibliotheek</a>
	</p>
{/if}

<style>
	.eerste {
		padding-top: 4px;
		border-top: 0;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
		padding: 10px 0;
		border-top: 1px solid var(--color-con-line);
	}
	ol li {
		cursor: grab;
	}
	.sleept {
		opacity: 0.4;
	}
	ul {
		margin-top: 12px;
	}
	ul li {
		padding: 0;
	}
	.ic {
		flex: none;
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 11px;
	}
	li a,
	.naam {
		flex: 1 1 140px;
		min-width: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	li a:hover {
		color: var(--acc);
	}
	.naam i {
		margin-left: 10px;
		color: var(--color-con-warn);
		font-size: 14px;
		font-style: normal;
		font-weight: 500;
	}
	.knopjes {
		display: flex;
		align-items: center;
		margin-left: auto;
	}
	.knopjes button {
		display: grid;
		place-items: center;
		width: 42px;
		height: 44px;
		border-radius: 11px;
		color: var(--color-con-muted);
		cursor: pointer;
	}
	.knopjes button:disabled {
		opacity: 0.25;
		cursor: default;
	}
	.knopjes button:not(:disabled):hover {
		background: var(--color-con-raised);
		color: #fff;
	}
	.knopjes select {
		width: 82px;
		height: 42px;
		margin-right: 6px;
	}
	.tag {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1 0 100%;
		padding-left: 52px;
		color: var(--color-con-muted);
	}
	.tag .con-in {
		flex: 1;
		min-width: 0;
		height: 44px;
	}
	.tag .con-btn2 {
		height: 44px;
		padding: 0 14px;
		font-size: 14.5px;
	}
	.kies {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		min-height: 58px;
		text-align: left;
		cursor: pointer;
	}
	.kies:hover {
		color: var(--acc);
	}
	.leeg {
		padding: 14px 0;
		color: var(--color-con-muted);
	}
	.leeg a {
		color: var(--acc);
		text-decoration: underline;
	}
	@media (max-width: 640px) {
		.tag {
			flex-wrap: wrap;
			padding-left: 0;
		}
	}
</style>
