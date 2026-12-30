<script lang="ts">
	import { enhance } from '$app/forms';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { SPELLEN } from '$lib/console/spellen';
	import { SPELNAAM } from '$lib/winterberg/gegevens';
	import Achter from '../Achter.svelte';
	import Tegel from '../Tegel.svelte';

	/** Winterberg staat altijd klaar: de eerste tik maakt het spel en opent het in Create of Play. */
	let { naar, i = 0 }: { naar: 'create' | 'play'; i?: number } = $props();
	const bewaar = new Bewaar();
</script>

{#snippet lucht()}<Achter spel="hunt" />{/snippet}
<form
	class="con-spel"
	method="POST"
	action="/admin/sets/spel/hunt?/maakHunt"
	style:--acc={SPELLEN.hunt.kleur}
	use:enhance={bewaar.stuur()}
>
	<input type="hidden" name="naar" value={naar} />
	<Tegel knop kantel {i} achter={lucht}>
		<b>{SPELNAAM}</b>
		<span class="uitleg" role="status">
			{bewaar.bezig ? 'Het spel wordt geopend' : bewaar.fout || 'Winterberg, 4 teams'}
		</span>
		<button disabled={bewaar.bezig > 0} aria-label="Open {SPELNAAM}"></button>
	</Tegel>
</form>

<style>
	form {
		display: grid;
	}
	button {
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: inherit;
		cursor: pointer;
	}
</style>
