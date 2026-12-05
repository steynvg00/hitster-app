<script lang="ts">
	/**
	 * Vaste schermen van het invulformulier, voor
	 * scripts/shoot-familie-form.mjs (geen database, PLACEHOLDER-data):
	 *   ?scherm=formulier                leeg, net geopend
	 *   ?scherm=formulier-fout           opslaan zonder foto
	 *   ?scherm=formulier-ingevuld       na opslaan: de eigen antwoorden
	 *   ?scherm=formulier-aanpassen      "Aanpassen" getikt
	 *   ?scherm=formulier-dicht          het spel is begonnen
	 *   ?scherm=spelleider-formulieren   het overzicht van de spelleider
	 */
	import { page } from '$app/state';
	import FamilieFormulier from '$lib/components/familie/FamilieFormulier.svelte';
	import FormulierenOverzicht from '$lib/components/familie/FormulierenOverzicht.svelte';
	import { DEV_SEED_PEOPLE } from '$lib/familie/challenges/seed-dev';
	import type { FormView } from '$lib/familie/form-fields';

	const scherm = $derived(page.url.searchParams.get('scherm') ?? 'formulier');
	const filled = {
		kinderfoto: { type: 'photo' as const, src: '/familie-placeholder/ff5f54b5.svg' },
		stopzin: { type: 'text' as const, value: '[PLACEHOLDER] Eerst eten, dan praten.' }
	};
	const form = $derived<FormView>({
		name: 'Johan',
		gameName: 'Winterberg',
		open: scherm !== 'formulier-dicht',
		complete: ['formulier-ingevuld', 'formulier-aanpassen', 'formulier-dicht'].includes(scherm),
		answers: ['formulier', 'formulier-fout'].includes(scherm) ? {} : filled
	});

	// Overzicht: 9 van 15 ingevuld (vast patroon), tokens nep.
	const people = DEV_SEED_PEOPLE.map((p, i) => ({
		name: p.name,
		team_slug: p.team_slug,
		token: (i + 1).toString(16).padStart(64, '0'),
		ingevuld: [0, 1, 2, 4, 5, 7, 9, 11, 13].includes(i)
	}));
</script>

<svelte:head><title>Voorbeeld · {scherm}</title></svelte:head>

{#if scherm === 'spelleider-formulieren'}
	<div class="sl">
		<article class="wbu-card box">
			<div class="head">
				<h2 class="title">Winterberg</h2>
				<span class="wbu-chip wbu-chip--small">Lobby</span>
			</div>
			<FormulierenOverzicht {people} origin="https://example.invalid" open={true} />
			<div class="actions">
				<button class="wbu-btn wbu-btn--primary" type="button">Formulieren sluiten</button>
				<span class="hint"
					>Sluit de formulieren en start het spel: de beurtvolgorde wordt één keer geschud.</span
				>
			</div>
		</article>
	</div>
{:else}
	<FamilieFormulier
		{form}
		preview
		startEditing={scherm === 'formulier-aanpassen'}
		message={scherm === 'formulier-fout' ? 'Vul alles in voordat je opslaat.' : null}
		errorField={scherm === 'formulier-fout' ? 'kinderfoto' : null}
	/>
{/if}

<style>
	.sl {
		min-height: 100vh;
		padding: 28px 32px;
		background:
			linear-gradient(rgba(14, 10, 8, 0.65), rgba(14, 10, 8, 0.65)),
			url('/uploads/winterberg/bg-village-night-landscape.jpg') center / cover no-repeat;
	}
	.box {
		max-width: 900px;
		padding: 18px 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		color: var(--wbu-ink);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.title {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 24px;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.hint {
		font-size: 14px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
</style>
