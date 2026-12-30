<script lang="ts">
	import type { ActivityLogRow } from '$lib/types/database';
	import { activiteit, wanneer } from '$lib/console/activiteit';
	let { log, teams }: { log: ActivityLogRow[]; teams: Record<string, string> } = $props();
</script>

<ul>
	{#each log as a (a.id)}
		<li>
			<time datetime={a.created_at}>{wanneer(a.created_at)}</time>
			<span>
				{#if a.team_id && teams[a.team_id]}<b>{teams[a.team_id]}</b>:&#32;{/if}{activiteit(
					a,
					teams
				)}
			</span>
		</li>
	{:else}
		<li class="con-sub">Nog niets gebeurd</li>
	{/each}
</ul>

<style>
	ul {
		padding: 6px 18px;
		border-radius: var(--radius-con-card);
		background: rgba(11, 11, 31, 0.3);
	}
	li {
		display: flex;
		gap: 14px;
		margin: 0;
		padding: 12px 0;
	}
	li + li {
		border-top: 1px solid var(--color-con-line);
	}
	time {
		flex: none;
		color: var(--color-con-muted);
		font-variant-numeric: tabular-nums;
	}
	b {
		font-weight: 600;
	}
</style>
