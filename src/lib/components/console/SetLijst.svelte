<script lang="ts">
	import type { SetRegel } from '$lib/server/sets-lijst';
	import { setPil, setTekst } from '$lib/console/set-tekst';
	import { SPELLEN } from '$lib/console/spellen';
	import Icoon from './Icoon.svelte';
	import Tegel from './Tegel.svelte';
	let { sets }: { sets: SetRegel[] } = $props();
</script>

<ul class="con-lijst" style:--acc={SPELLEN.mixter.kleur}>
	{#each sets as s, i (s.id)}
		{@const [tekst, kleur] = setPil(s)}
		<li>
			<Tegel href="/admin/sets/{s.id}" i={Math.min(i, 8)}>
				<span class="con-ic"><Icoon naam="music" /></span>
				<span class="con-tekst">
					<strong>{s.name}</strong>
					<span class="con-sub">{setTekst(s)}</span>
				</span>
				<span class="con-pil {kleur}">{tekst}</span>
			</Tegel>
		</li>
	{/each}
</ul>
