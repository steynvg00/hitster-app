<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import type { PageData } from './$types';
	import { AVATARS, NAAM_MAX } from '$lib/console/avatars';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import Avatar from '$lib/components/console/Avatar.svelte';

	let { data }: { data: PageData } = $props();

	let naam = $derived(data.profiel!.naam);
	let avatar = $derived(data.profiel!.avatar);
	const bewaar = new Bewaar();
	let kiezen = $state(false);
	let formulier: HTMLFormElement;
	async function kies(sleutel: string) {
		avatar = sleutel;
		await tick();
		formulier.requestSubmit();
	}
</script>

<svelte:head><title>Profiel | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Profiel</h1>
	{#if bewaar.fout}<p class="con-fout" role="alert">{bewaar.fout}</p>{/if}

	<form
		class="kop"
		method="POST"
		action="?/bewaar"
		bind:this={formulier}
		use:enhance={bewaar.stuur()}
	>
		<input type="hidden" name="avatar" value={avatar} />
		<button
			type="button"
			class="ring"
			aria-label="Kies een andere avatar"
			onclick={() => (kiezen = true)}><Avatar sleutel={avatar} maat={168} /></button
		>
		<div class="velden">
			<label class="con-sub" for="naam">Naam</label>
			<input
				class="con-in"
				id="naam"
				name="naam"
				bind:value={naam}
				maxlength={NAAM_MAX}
				autocomplete="off"
				required
				onchange={() => formulier.requestSubmit()}
			/>
			<div class="knoppen">
				<button type="button" class="con-btn" onclick={() => (kiezen = true)}>
					<Icoon naam="users" maat={19} />Kies een avatar
				</button>
				<!-- geen vooraf laden: dat zou de host al uitloggen als de muis eroverheen gaat -->
				<a
					class="con-btn2"
					href="/admin/logout"
					data-sveltekit-preload-data="off"
					data-sveltekit-reload>Uitloggen</a
				>
			</div>
			<p class="con-sub" role="status">
				{bewaar.bezig ? 'Bewaren…' : bewaar.gelukt ? 'Bewaard' : ''}&nbsp;
			</p>
		</div>
	</form>

	{#if kiezen}
		<Paneel titel="Avatar" sluit={() => (kiezen = false)} breed {bewaar}>
			{#each Object.entries(AVATARS) as [groep, lijst] (groep)}
				<h3>{groep}</h3>
				<div class="avs" role="group" aria-label={groep}>
					{#each lijst as a (a[0])}
						<button
							type="button"
							aria-pressed={avatar === a[0]}
							title={a[1]}
							aria-label={a[1]}
							onclick={() => kies(a[0])}><Avatar sleutel={a[0]} maat={76} /></button
						>
					{/each}
				</div>
			{/each}
		</Paneel>
	{/if}
</div>

<style>
	.kop {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 30px;
		margin-bottom: 36px;
	}
	.ring {
		cursor: pointer;
		border-radius: 50%;
		box-shadow:
			0 0 0 4px var(--acc),
			var(--shadow-con-2);
	}
	.velden {
		flex: 1 1 260px;
	}
	#naam {
		display: block;
		max-width: 340px;
		height: 54px;
		margin: 6px 0 16px;
		font-size: 20px;
	}
	.knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.avs {
		padding: 6px;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, max-content));
		gap: 16px;
	}
	.avs button {
		position: relative;
		border-radius: 50%;
		cursor: pointer;
		transition: transform 0.26s var(--ease-con);
	}
	.avs button:active {
		transform: scale(0.95);
	}
	.avs button[aria-pressed='true'] {
		box-shadow:
			0 0 0 3px var(--color-con-ground),
			0 0 0 6px var(--acc);
	}
	@media (hover: hover) and (pointer: fine) {
		.avs button:hover {
			transform: translateY(-4px);
		}
	}
</style>
