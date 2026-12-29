<script lang="ts">
	import { BOUWSTENEN, GROEPEN, VOORTGANG } from '$lib/console/bouwstenen';
	import Icoon from '$lib/components/console/Icoon.svelte';
</script>

<svelte:head><title>Bouwstenen | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Bouwstenen</h1>
	<p class="con-sub intro">
		Alle spellen worden van deze onderdelen gemaakt. Bij elk onderdeel zie je hoe ver het is.
	</p>
	<div class="legenda">
		{#each Object.values(VOORTGANG) as [tekst, kleur] (tekst)}
			<span class="con-pil {kleur}">{tekst}</span>
		{/each}
	</div>
	{#each GROEPEN as [g, titel] (g)}
		<h2>{titel}</h2>
		<ul class="con-rij">
			{#each BOUWSTENEN.filter((b) => b.groep === g) as b (b.naam)}
				{@const [tekst, kleur] = VOORTGANG[b.stand]}
				<li>
					<span class="con-ic"><Icoon naam={b.icoon} maat={20} /></span>
					<div>
						<strong>{b.naam}</strong>
						<span class="con-sub">{b.uitleg}</span>
						<span class="con-pil {kleur}">{tekst}</span>
					</div>
				</li>
			{/each}
		</ul>
	{/each}
</div>

<style>
	.intro {
		max-width: 62ch;
		margin: 0;
	}
	.legenda {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 14px;
	}
	.blauw {
		color: #9cc4ff;
	}
	.con-rij {
		--c: 3;
	}
	li {
		display: flex;
		gap: 14px;
		padding: 16px;
		border-radius: var(--radius-con-card);
		background: rgba(36, 28, 80, 0.75);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
	}
	strong {
		font-size: 16.5px;
		font-weight: 600;
	}
	li .con-pil {
		height: 28px;
		margin-top: 10px;
		font-size: 13.5px;
	}
	@media (max-width: 1000px) {
		.con-rij {
			--c: 2;
		}
	}
	@media (max-width: 640px) {
		.con-rij {
			--c: 1;
			gap: 12px;
		}
	}
</style>
