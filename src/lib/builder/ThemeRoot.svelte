<script lang="ts">
	/**
	 * Zet een thema als --b-*-variabelen op een wrapper en laadt de lettertypen.
	 * Alles wat erin staat (rad, formulier) leest die variabelen.
	 */
	import type { Snippet } from 'svelte';
	import { themeStyle, type Theme } from './theme';

	let {
		theme,
		children,
		fill = true
	}: { theme: Theme; children: Snippet; fill?: boolean } = $props();
</script>

<svelte:head>
	{#if theme.fonts.href}
		<link rel="stylesheet" href={theme.fonts.href} />
	{/if}
</svelte:head>

<div class="b-theme" class:b-theme--fill={fill} data-theme={theme.id} style={themeStyle(theme)}>
	{@render children()}
</div>

<style>
	.b-theme {
		color: var(--b-text);
		font-family: var(--b-font-body);
	}
	.b-theme--fill {
		min-height: 100svh;
		background: var(--b-bg);
	}
</style>
