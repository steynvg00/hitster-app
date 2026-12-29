<script lang="ts">
	import type { PageData, Snapshot } from './$types';
	import { STAND, dag, vrienden, zin } from '$lib/console/uitslag';
	import Balk from '$lib/components/console/Balk.svelte';
	import Cijfers from '$lib/components/console/Cijfers.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import UitslagRij from '$lib/components/console/UitslagRij.svelte';
	import VriendAvatar from '$lib/components/console/VriendAvatar.svelte';

	let { data }: { data: PageData } = $props();

	let spel = $state('');
	let kiezen = $state(false);
	let zoek = $state('');
	export const snapshot: Snapshot<string> = { capture: () => spel, restore: (v) => (spel = v) };

	const lijst = $derived(data.uitslagen.filter((u) => !spel || u.id === spel));
	const mee = $derived(vrienden(lijst));
	const meeste = $derived(Math.max(1, ...mee.map((v) => v.gewonnen)));
	const uren = $derived(Math.round(lijst.reduce((n, u) => n + (u.minuten ?? 0), 0) / 60));
	const naam = $derived(data.uitslagen.find((u) => u.id === spel)?.naam ?? 'Alle spellen');
	const gevonden = $derived(
		data.uitslagen.filter((u) => u.naam.toLowerCase().includes(zoek.trim().toLowerCase()))
	);
	function kies(id: string) {
		spel = id;
		kiezen = false;
	}
</script>

<svelte:head><title>Resultaten | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Resultaten</h1>
	<Cijfers
		lijst={[
			[lijst.length, 'gespeeld'],
			[lijst.filter((u) => u.stand === 'afgelopen').length, 'afgelopen'],
			[mee.length, mee.length === 1 ? 'vriend deed mee' : 'vrienden deden mee'],
			[uren, 'uur gespeeld']
		]}
	/>

	{#if data.uitslagen.length}
		<div class="twee">
			<section>
				<h2>Wie wint het vaakst?</h2>
				{#if mee.length}
					<ul>
						{#each mee as v (v.naam)}
							<li>
								<a class="vriend" href="/admin/resultaten/vriend/{encodeURIComponent(v.naam)}">
									<VriendAvatar naam={v.naam} />
									<span class="midden">
										<strong>{v.naam}</strong>
										<Balk deel={v.gewonnen / meeste} />
									</span>
									<span class="won"><b>{v.gewonnen}</b> van {v.gespeeld}</span>
								</a>
							</li>
						{/each}
					</ul>
					<p class="con-sub">Aantal keer gewonnen, van alle spellen die zijn afgelopen.</p>
				{:else}
					<p class="con-leeg">
						Van deze spellen zijn geen namen bewaard. Vanaf nu gebeurt dat wel, bij elk spel dat je
						afsluit.
					</p>
				{/if}
			</section>
			<section>
				<div class="kop">
					<h2>Gespeelde spellen</h2>
					<button
						type="button"
						class="con-btn2"
						aria-haspopup="dialog"
						onclick={() => {
							zoek = '';
							kiezen = true;
						}}
					>
						<Icoon naam="games" maat={20} /><span>{naam}</span>
					</button>
					{#if spel}
						<button
							type="button"
							class="weg"
							aria-label="Toon weer alle spellen"
							onclick={() => kies('')}><Icoon naam="x" maat={18} /></button
						>
					{/if}
				</div>
				<ul>
					{#each lijst as u (u.id)}
						<li>
							<UitslagRij {u} tekst="{dag(u.op)}. {zin(u)}">
								{#snippet eind()}
									<span class="con-pil {STAND[u.stand][1]}">{STAND[u.stand][0]}</span>
								{/snippet}
							</UitslagRij>
						</li>
					{/each}
				</ul>
				<p class="con-sub">Van elke set zie je de laatste keer dat hij is gespeeld.</p>
			</section>
		</div>
	{:else}
		<p class="con-leeg">Er is nog niets gespeeld. Na je eerste spel staat de uitslag hier.</p>
	{/if}

	{#if kiezen}
		<Paneel titel="Kies een spel" sluit={() => (kiezen = false)}>
			<input
				class="con-in"
				type="search"
				placeholder="Zoek een spel"
				aria-label="Zoek een spel"
				bind:value={zoek}
			/>
			<ul class="keus">
				{#if !zoek.trim()}
					<li>
						<button type="button" aria-pressed={!spel} onclick={() => kies('')}>
							<span class="con-ic"><Icoon naam="list" /></span><strong>Alle spellen</strong>
						</button>
					</li>
				{/if}
				{#each gevonden as u (u.id)}
					<li>
						<button type="button" aria-pressed={spel === u.id} onclick={() => kies(u.id)}>
							<span class="con-ic"><Icoon naam="music" /></span><strong>{u.naam}</strong>
						</button>
					</li>
				{:else}
					<li class="con-leeg">Geen spel gevonden.</li>
				{/each}
			</ul>
		</Paneel>
	{/if}
</div>

<style>
	.twee {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 34px;
	}
	.vriend {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 64px;
		padding: 8px 6px;
		transition: background 0.18s;
	}
	li + li .vriend {
		border-top: 1px solid var(--color-con-line);
	}
	.midden {
		display: grid;
		flex: 1;
		gap: 7px;
		min-width: 0;
	}
	strong {
		font-size: 16px;
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.won {
		min-width: 62px;
		color: var(--color-con-muted);
		font-size: 14.5px;
		text-align: right;
	}
	.won b {
		color: var(--color-con-text);
		font: 800 24px/1 var(--font-display);
	}
	section > .con-sub {
		margin-top: 12px;
	}
	.kop {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 46px;
		margin: 21px 0 4px;
	}
	.kop h2 {
		flex: 1;
		margin: 0;
	}
	.kop .con-btn2 {
		min-width: 0;
		max-width: min(300px, 56vw);
	}
	.kop .con-btn2 span {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.weg {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		cursor: pointer;
	}
	.keus {
		margin-top: 12px;
	}
	.keus button {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		min-height: 62px;
		padding: 8px 10px;
		border-radius: 14px;
		text-align: left;
		cursor: pointer;
	}
	.keus button:hover {
		background: rgba(229, 242, 255, 0.06);
	}
	.keus button[aria-pressed='true'] {
		background: var(--color-con-raised);
	}
	@media (hover: hover) and (pointer: fine) {
		.vriend:hover {
			background: rgba(229, 242, 255, 0.05);
		}
	}
	@media (max-width: 1000px) {
		.twee {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 640px) {
		li .con-pil {
			gap: 0;
			padding: 0 12px;
			font-size: 0;
		}
	}
</style>
