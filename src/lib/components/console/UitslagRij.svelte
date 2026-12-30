<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Uitslag } from '$lib/server/uitslagen';
	import { SPELLEN } from '$lib/console/spellen';
	import Icoon from './Icoon.svelte';
	let { u, tekst, eind }: { u: Uitslag; tekst: string; eind: Snippet } = $props();
</script>

<a href="/admin/resultaten/{u.id}" style:--acc={SPELLEN.mixter.kleur}>
	<span class="con-ic"><Icoon naam="music" /></span>
	<span class="con-tekst">
		<strong>{u.naam}</strong>
		<span class="con-sub">{tekst}</span>
	</span>
	{@render eind()}
</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 64px;
		padding: 8px 6px;
		transition: background 0.18s;
	}
	:global(li + li) > a {
		border-top: 1px solid var(--color-con-line);
	}
	@media (hover: hover) and (pointer: fine) {
		a:hover {
			background: rgba(229, 242, 255, 0.05);
		}
	}
</style>
