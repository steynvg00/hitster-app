<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';

	type FormResult = { error?: string; sent?: boolean; email?: string } | null;

	let {
		form = null,
		onstap,
		onvertrek,
		onmislukt
	}: {
		form: FormResult;
		/** andere stap in beeld: de hoogte van het formulier verandert */
		onstap?: () => void;
		/** het doorsturen naar Google begint */
		onvertrek?: () => void;
		/** doorsturen ging niet door */
		onmislukt?: () => void;
	} = $props();

	let showEmail = $state(false);
	let loading = $state(false);
	let fout = $state('');
	let adres: HTMLInputElement | undefined = $state();

	const melding = $derived(fout || (form?.error ? `Inloggen lukte niet: ${form.error}` : ''));

	$effect(() => {
		// alles wat de hoogte verandert
		void [showEmail, melding, form?.sent];
		onstap?.();
	});

	const GEEN_VERBINDING = 'Geen verbinding. Probeer het nog een keer.';

	const google: SubmitFunction = () => {
		loading = true;
		fout = '';
		onvertrek?.();
		return async ({ result, update }) => {
			if (result.type === 'redirect') return update(); // de browser gaat naar Google
			if (result.type === 'error') fout = GEEN_VERBINDING;
			else await update();
			loading = false;
			onmislukt?.();
		};
	};

	const email: SubmitFunction = ({ cancel }) => {
		if (!adres?.value.trim() || !adres.checkValidity()) {
			fout = 'Vul een geldig e-mailadres in.';
			adres?.focus();
			return cancel();
		}
		loading = true;
		fout = '';
		return async ({ result, update }) => {
			if (result.type === 'error') fout = GEEN_VERBINDING;
			else await update({ reset: false });
			loading = false;
		};
	};

	async function wissel(naarEmail: boolean) {
		showEmail = naarEmail;
		fout = '';
		await tick();
		if (naarEmail) adres?.focus();
	}
</script>

<!-- terug met de terugknop vanaf Google: knop weer bruikbaar -->
<svelte:window onpageshow={(e) => e.persisted && (loading = false)} />

{#if form?.sent}
	<p class="status" role="status">
		We hebben een inloglink gestuurd naar <strong>{form.email}</strong>. Kijk in je inbox.
	</p>
{:else if !showEmail}
	<div class="stap">
		<form method="POST" action="?/google" use:enhance={google}>
			<button type="submit" disabled={loading} class="knop">
				<svg class="g" class:draait={loading} aria-hidden="true" viewBox="0 0 24 24">
					<path
						fill="#4285F4"
						d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
					/>
					<path
						fill="#34A853"
						d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
					/>
					<path
						fill="#FBBC05"
						d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
					/>
					<path
						fill="#EA4335"
						d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
					/>
				</svg>
				{loading ? 'Doorsturen naar Google…' : 'Doorgaan met Google'}
			</button>
		</form>
		<button type="button" disabled={loading} class="knop tweede" onclick={() => wissel(true)}>
			Doorgaan met e-mail
		</button>
		<p class="fout" role="alert">{melding}</p>
	</div>
{:else}
	<form method="POST" action="?/email" novalidate use:enhance={email} class="stap">
		<label for="host-email">E-mailadres</label>
		<input
			bind:this={adres}
			id="host-email"
			name="email"
			type="email"
			autocomplete="email"
			inputmode="email"
			required
			placeholder="naam@voorbeeld.nl"
			aria-describedby="host-email-fout"
			aria-invalid={melding ? 'true' : undefined}
		/>
		<p class="fout" id="host-email-fout" role="alert">{melding}</p>
		<button type="submit" disabled={loading} class="knop">
			{loading ? 'Versturen…' : 'Stuur inloglink'}
		</button>
		<button type="button" class="terug" onclick={() => wissel(false)}>Terug</button>
	</form>
{/if}

<style>
	.stap {
		display: grid;
		gap: 12px;
	}
	.g {
		width: 22px;
		height: 22px;
		flex: none;
	}
	.draait {
		animation: rond 0.8s linear infinite;
	}
	@keyframes rond {
		to {
			rotate: 360deg;
		}
	}
	label {
		font-weight: 500;
	}
	input {
		width: 100%;
		height: 56px;
		padding: 0 18px;
		border: 0;
		border-radius: 16px;
		background: #0f0c29;
		box-shadow: inset 0 0 0 1.5px rgba(229, 242, 255, 0.28);
		color: inherit;
		font-size: 17px;
	}
	input::placeholder {
		color: #8e98c4;
	}
	input[aria-invalid='true'] {
		box-shadow: inset 0 0 0 2px #ff8a94;
	}
	.fout {
		color: #ffa3ab;
		font-size: 15px;
		text-shadow: 0 1px 8px #07061a;
		overflow-wrap: anywhere;
	}
	.fout:empty {
		display: none;
	}
	.terug {
		min-height: 44px;
		color: #c9d2f2;
		font-weight: 500;
		cursor: pointer;
	}
	.status {
		text-align: center;
		font-size: 17px;
		overflow-wrap: anywhere;
		text-shadow: 0 1px 8px #07061a;
	}
	@media (prefers-reduced-motion: reduce) {
		.draait {
			animation: none;
		}
	}
</style>
