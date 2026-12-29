<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import { AVATARS, NAAM_MAX } from '$lib/console/avatars';
	import Avatar from '$lib/components/console/Avatar.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let naam = $derived(data.profiel!.naam);
	let avatar = $derived(data.profiel!.avatar);
	let bezig = $state(false);
	const anders = $derived(naam.trim() !== data.profiel!.naam || avatar !== data.profiel!.avatar);
</script>

<svelte:head><title>Profiel | M!XUP</title></svelte:head>

<form
	class="con-pg"
	method="POST"
	action="?/bewaar"
	use:enhance={() => {
		bezig = true;
		return async ({ update }) => {
			await update({ reset: false });
			bezig = false;
		};
	}}
>
	<h1 class="sr-only">Profiel</h1>
	{#if form?.error}<p class="con-fout" role="alert">{form.error}</p>{/if}

	<div class="kop">
		<span class="ring"><Avatar sleutel={avatar} maat={160} /></span>
		<div class="velden">
			<label class="con-sub" for="naam">Naam</label>
			<input
				id="naam"
				name="naam"
				bind:value={naam}
				maxlength={NAAM_MAX}
				autocomplete="off"
				required
			/>
			<div class="knoppen">
				<button class="con-btn" disabled={bezig || !anders}>
					{!anders && form?.bewaard ? 'Bewaard' : 'Bewaar'}
				</button>
				<!-- geen vooraf laden: dat zou de host al uitloggen als de muis eroverheen gaat -->
				<a
					class="con-btn2"
					href="/admin/logout"
					data-sveltekit-preload-data="off"
					data-sveltekit-reload>Uitloggen</a
				>
			</div>
		</div>
	</div>

	{#each Object.entries(AVATARS) as [groep, lijst] (groep)}
		<h2>{groep}</h2>
		<div class="avs" role="radiogroup" aria-label={groep}>
			{#each lijst as a (a[0])}
				<label title={a[1]}>
					<input class="sr-only" type="radio" name="avatar" value={a[0]} bind:group={avatar} />
					<Avatar sleutel={a[0]} maat={76} />
					<span class="sr-only">{a[1]}</span>
				</label>
			{/each}
		</div>
	{/each}
</form>

<style>
	.kop {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 30px;
		margin-bottom: 36px;
	}
	.ring {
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
		width: 100%;
		max-width: 340px;
		height: 54px;
		margin: 6px 0 16px;
		border: 1px solid var(--color-con-line);
		border-radius: var(--radius-con-sm);
		background: var(--color-con-sunk);
		font-size: 20px;
	}
	.knoppen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.avs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, max-content));
		gap: 16px;
	}
	.avs label {
		position: relative;
		border-radius: 50%;
		cursor: pointer;
		transition: transform 0.26s var(--ease-con);
	}
	.avs label:active {
		transform: scale(0.95);
	}
	.avs label:has(:checked) {
		box-shadow:
			0 0 0 3px var(--color-con-ground),
			0 0 0 6px var(--acc);
	}
	.avs label:has(:focus-visible) {
		outline: 2px solid #fff;
		outline-offset: 7px;
	}
	@media (hover: hover) and (pointer: fine) {
		.avs label:hover {
			transform: translateY(-4px);
		}
	}
</style>
