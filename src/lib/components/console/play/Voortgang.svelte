<script lang="ts">
	// Elk team tegen elke challenge: punten, bezig of nog niet begonnen.
	import { getChallengeLogo } from '$lib/variants';
	import { klokTekst } from '$lib/console/tv';
	import { cel, type Live } from './spel';
	let { live, nu, open }: { live: Live; nu: number; open: (team: string) => void } = $props();
</script>

<div class="blok">
	<table>
		<thead>
			<tr>
				<th scope="col">Team</th>
				{#each live.challenges as c (c.id)}
					{@const logo = getChallengeLogo(c.variant, c.title)}
					<th scope="col" title={c.title}>
						{#if logo}<img src={logo.src} alt="" />{/if}<span>{c.title}</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each live.teams as t (t.id)}
				<tr>
					<th scope="row"
						><button type="button" onclick={() => open(t.id)}>{t.display_name}</button></th
					>
					{#each live.challenges as c (c.id)}
						{@const s = cel(live, c, t.id, nu)}
						<td class={s.soort}>
							{#if s.soort === 'klaar'}{s.punten}
							{:else if s.soort === 'bezig'}
								Bezig{#if s.rest !== null}<small>{klokTekst(s.rest)}</small>{/if}
							{:else}<span aria-label="Nog niet begonnen">·</span>{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.blok {
		overflow-x: auto;
		padding: 6px 18px;
		border-radius: var(--radius-con-card);
		background: rgba(11, 11, 31, 0.3);
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		height: 45px;
		padding: 4px 8px;
		text-align: right;
		white-space: nowrap;
	}
	tbody tr {
		border-top: 1px solid var(--color-con-line);
	}
	th:first-child {
		position: sticky;
		left: 0;
		padding-left: 0;
		text-align: left;
	}
	thead th {
		padding: 10px 8px;
		color: var(--color-con-muted);
		font-weight: 500;
		vertical-align: bottom;
	}
	thead img {
		width: auto;
		max-width: 92px;
		height: 30px;
		margin-left: auto;
		object-fit: contain;
	}
	thead span {
		display: block;
		overflow: hidden;
		max-width: 110px;
		margin: 4px 0 0 auto;
		font-size: 13px;
		text-overflow: ellipsis;
	}
	tbody button {
		min-height: 44px;
		font-weight: 600;
		cursor: pointer;
	}
	tbody button:hover {
		color: var(--acc);
	}
	td {
		color: var(--color-con-muted);
		font-variant-numeric: tabular-nums;
	}
	td.klaar {
		color: #fff;
		font-weight: 600;
	}
	td.bezig {
		color: var(--color-con-warn);
	}
	small {
		display: block;
		font-size: 13px;
		line-height: 1.1;
	}
</style>
