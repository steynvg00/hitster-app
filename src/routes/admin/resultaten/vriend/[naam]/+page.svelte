<script lang="ts">
	import type { PageData } from './$types';
	import type { Uitslag } from '$lib/server/uitslagen';
	import { dag, punten } from '$lib/console/uitslag';
	import { SPELLEN } from '$lib/console/spellen';
	import Balk from '$lib/components/console/Balk.svelte';
	import Cijfers from '$lib/components/console/Cijfers.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import UitslagRij from '$lib/components/console/UitslagRij.svelte';
	import VriendAvatar from '$lib/components/console/VriendAvatar.svelte';

	let { data }: { data: PageData } = $props();
	const v = $derived(data.vriend);

	const waar = $derived.by(() => {
		const m = {} as Record<string, number>;
		for (const { uitslag, teamId } of v.keren) {
			const i = uitslag.teams.findIndex((t) => t.id === teamId);
			for (const d of uitslag.delen) m[d.naam] = (m[d.naam] ?? 0) + d.punten[i];
		}
		return Object.entries(m)
			.filter(([, n]) => n > 0)
			.sort((a, b) => b[1] - a[1]);
	});
	function tekst(u: Uitslag, teamId: string) {
		const t = u.teams.find((x) => x.id === teamId)!;
		const plek =
			u.stand !== 'afgelopen'
				? `Nog bezig, plek ${t.plek}`
				: t.plek === 1 && t.score > 0
					? 'Gewonnen'
					: `Plek ${t.plek}`;
		return `${dag(u.op)}. ${plek} met ${t.naam}, ${punten(t.score)}`;
	}
</script>

<svelte:head><title>{v.naam} | M!XUP</title></svelte:head>

<div class="con-pg">
	<div class="kop">
		<VriendAvatar naam={v.naam} maat={92} />
		<h1>{v.naam}</h1>
	</div>
	<Cijfers
		lijst={[
			[v.keren.length, 'keer meegedaan'],
			[v.gewonnen, 'keer gewonnen'],
			[v.gespeeld ? Math.round((v.gewonnen / v.gespeeld) * 100) : 0, 'procent gewonnen']
		]}
	/>
	<div class="twee">
		<section>
			<h2>Waar scoort {v.naam}?</h2>
			{#if waar.length}
				<h3>M!XTER, in punten</h3>
				<ul style:--acc={SPELLEN.mixter.kleur}>
					{#each waar as [naam, n] (naam)}
						<li class="deel"><span>{naam}</span><Balk deel={n / waar[0][1]} /><b>{n}</b></li>
					{/each}
				</ul>
				<p class="con-sub">
					Punten tellen per team, dus dit zijn de punten van de teams waar {v.naam} in zat.
				</p>
			{:else}
				<p class="con-leeg">Nog geen punten per onderdeel bewaard.</p>
			{/if}
		</section>
		<section>
			<h2>Gespeelde spellen</h2>
			<ul>
				{#each v.keren as k (k.uitslag.id)}
					<li>
						<UitslagRij u={k.uitslag} tekst={tekst(k.uitslag, k.teamId)}>
							{#snippet eind()}<Icoon naam="right" maat={17} />{/snippet}
						</UitslagRij>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</div>

<style>
	.kop {
		display: flex;
		align-items: center;
		gap: 18px;
		margin: 4px 0 20px;
	}
	h1 {
		font: 800 42px/1 var(--font-display);
		overflow-wrap: anywhere;
	}
	.twee {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 34px;
	}
	h3 {
		margin-bottom: 6px;
		color: var(--color-con-muted);
		font-size: 15px;
		font-weight: 500;
	}
	.deel {
		display: grid;
		grid-template-columns: 110px minmax(0, 1fr) 40px;
		align-items: center;
		gap: 12px;
		min-height: 34px;
		font-size: 15px;
	}
	.deel b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	@media (max-width: 1000px) {
		.twee {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
