<script lang="ts">
	// Een Winterberg-spel in Create: naam en alle instellingen. Spelen gebeurt in Play.
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { HUNT_PIL } from '$lib/console/hunt';
	import { SPELLEN } from '$lib/console/spellen';
	import Banner from '$lib/components/console/Banner.svelte';
	import HuntInstellingen from '$lib/components/console/hunt/HuntInstellingen.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';

	let { data }: { data: PageData } = $props();
	const spel = $derived(data.spel);
	const bewaar = new Bewaar();
	const pil = $derived(HUNT_PIL[spel.fase]);
	const vast = $derived(spel.fase !== 'klaar' && spel.fase !== 'open');
</script>

<svelte:head><title>{spel.naam} | M!XUP</title></svelte:head>

<div class="con-pg hunt" style:--acc={SPELLEN.hunt.kleur}>
	<h1 class="sr-only">{spel.naam}</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<Banner label="Dit spel" spel="hunt" laag>
		{#if spel.fase !== 'klaar'}<span class="con-pil {pil[1]}">{pil[0]}</span>{/if}
		<form method="POST" action="?/naam" use:enhance={bewaar.stuur()}>
			<input
				class="titel naam"
				name="naam"
				maxlength="80"
				required
				aria-label="Naam van het spel"
				title={vast ? 'De naam ligt vast zodra het spel begonnen is' : undefined}
				readonly={vast}
				value={spel.naam}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			/>
		</form>
		<span class="uitleg">Winterberg, 4 teams</span>
		<span class="knoppen">
			<a class="con-btn" href="/admin/play/hunt/{spel.id}">
				<Icoon naam="play" maat={19} />{vast ? 'Naar het spel' : 'Speel dit spel'}
			</a>
			<a class="con-btn2" href="/spel/{spel.id}/bord" target="_blank">
				<Icoon naam="map" maat={19} />Open het bord
			</a>
		</span>
	</Banner>

	{#key spel.id}<HuntInstellingen {spel} {bewaar} />{/key}
</div>

<style>
	/* ook het menu en de gloed krijgen de kleur van het spel */
	:global(.con:has(.hunt)) {
		--acc: #ffb865;
	}
	form {
		width: 100%;
	}
	.naam {
		width: 100%;
		padding: 0 8px;
		margin-left: -9px;
		border: 1px solid transparent;
		border-radius: 12px;
		background: transparent;
		text-overflow: ellipsis;
	}
	.naam:not(:read-only):hover {
		border-color: rgba(255, 255, 255, 0.22);
	}
	.naam:focus {
		outline: none;
		border-color: var(--acc);
		background: rgba(10, 6, 34, 0.6);
	}
</style>
