<script lang="ts">
	import type { HuntRegel } from '$lib/server/winterberg/opslag';
	import { HUNT_PIL } from '$lib/console/hunt';
	import { SPELLEN } from '$lib/console/spellen';
	import Icoon from '../Icoon.svelte';
	import Tegel from '../Tegel.svelte';
	let { spellen }: { spellen: HuntRegel[] } = $props();
</script>

<ul class="con-lijst" style:--acc={SPELLEN.hunt.kleur}>
	{#each spellen as s, i (s.id)}
		{@const [tekst, kleur] = HUNT_PIL[s.fase]}
		<li>
			<Tegel href="/admin/sets/hunt/{s.id}" i={Math.min(i, 8)}>
				<span class="con-ic"><Icoon naam="map" /></span>
				<span class="con-tekst">
					<strong>{s.naam}</strong>
					<span class="con-sub">{s.uitleg}</span>
				</span>
				<span class="con-pil {kleur}">{tekst}</span>
			</Tegel>
		</li>
	{/each}
</ul>
