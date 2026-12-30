<script lang="ts">
	import type { MenuItem } from '$lib/console/nav';
	let { tabs, nu, label }: { tabs: readonly MenuItem[]; nu: string; label: string } = $props();
</script>

<nav aria-label={label}>
	{#each tabs as t (t.href)}
		<a href={t.href} aria-current={t.href === nu ? 'page' : undefined}>{t.label}</a>
	{/each}
</nav>

<style>
	nav {
		display: flex;
		margin-bottom: 22px;
		padding: 4px;
		border-radius: var(--radius-con-btn);
		background: #120e30;
		overflow-x: auto;
		scrollbar-width: none;
	}
	a {
		display: grid;
		flex: 1;
		place-items: center;
		min-height: 44px;
		padding: 0 14px;
		border-radius: calc(var(--radius-con-btn) - 4px);
		color: var(--color-con-muted);
		font-size: 14.5px;
		font-weight: 600;
		white-space: nowrap;
		transition: background 0.2s;
	}
	a[aria-current] {
		background: var(--color-con-raised);
		color: var(--color-con-text);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
	}
	@media (hover: hover) and (pointer: fine) {
		a:hover {
			color: var(--color-con-text);
		}
	}
	@media (max-width: 640px) {
		a {
			padding: 0 9px;
			font-size: 13.5px;
		}
	}
</style>
