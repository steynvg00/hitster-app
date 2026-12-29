<script lang="ts">
	// Een rij posters van gespeelde spellen: de beste drie en een knop om verder te gaan of terug te kijken.
	import { enhance } from '$app/forms';
	import type { Uitslag } from '$lib/server/uitslagen';
	import { dag, heeftPunten, STAND, zin } from '$lib/console/uitslag';
	import { SPELLEN } from '$lib/console/spellen';
	import Achter from './Achter.svelte';
	import Icoon from './Icoon.svelte';
	import Tegel from './Tegel.svelte';
	let { titel, uitslagen }: { titel: string; uitslagen: Uitslag[] } = $props();
	const id = $props.id();
</script>

{#snippet beeld()}<Achter spel="mixter" />{/snippet}

<h2 {id}>{titel}</h2>
<ul class="posters" aria-labelledby={id} style:--acc={SPELLEN.mixter.kleur}>
	{#each uitslagen as u, i (u.id)}
		<li>
			<Tegel {i} achter={beeld}>
				<span class="con-pil {STAND[u.stand][1]}">{STAND[u.stand][0]}</span>
				<b class="naam">{u.naam}</b>
				<span class="wanneer">{dag(u.op)}</span>
				{#if heeftPunten(u)}<ol>
						{#each u.teams.slice(0, 3) as t (t.id)}
							<li><i>{t.plek}</i><span>{t.naam}</span><b>{t.score}</b></li>
						{/each}
					</ol>{:else}<p class="con-sub">{zin(u)}</p>{/if}
				<span class="knop">
					{#if u.kanVerder}
						<form method="POST" action="/admin?/runLastSet" use:enhance>
							<input type="hidden" name="set_id" value={u.id} />
							<input type="hidden" name="verder" value="1" />
							<button class="con-btn"><Icoon naam="play" maat={19} />Hervat</button>
						</form>
					{:else}
						<a class="con-btn2" href="/admin/resultaten/{u.id}">
							<Icoon naam="kroon" maat={19} />Terugkijken
						</a>
					{/if}
				</span>
			</Tegel>
		</li>
	{/each}
</ul>

<style>
	.posters {
		--marge: clamp(16px, 3vw, 36px);
		display: flex;
		gap: 18px;
		margin: 0 calc(-1 * var(--marge));
		padding: 8px var(--marge) 34px;
		overflow-x: auto;
		scroll-padding: var(--marge);
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.posters > li {
		flex: 0 0 min(340px, 84%);
		display: grid;
		scroll-snap-align: start;
	}
	.posters :global(.vlak) {
		--pad: 22px;
		min-height: 430px;
		justify-content: flex-end;
	}
	.con-pil {
		position: absolute;
		top: 18px;
		left: 18px;
	}
	.naam {
		font: 800 28px/1 var(--font-display);
		overflow-wrap: anywhere;
	}
	.wanneer {
		margin-top: 5px;
		color: #dfe8ff;
		font-size: 15px;
	}
	ol {
		margin-top: 14px;
	}
	ol li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 32px;
		border-top: 1px solid var(--color-con-line);
		font-size: 15px;
	}
	ol span {
		flex: 1;
	}
	ol b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	ol i {
		width: 14px;
		color: var(--color-con-muted);
		font: 800 19px/1 var(--font-display);
	}
	ol li:first-child i {
		color: var(--color-con-warn);
	}
	.knop {
		position: relative;
		z-index: 4;
		display: grid;
		margin-top: 16px;
	}
	.knop :is(.con-btn, .con-btn2) {
		width: 100%;
	}
</style>
