<script lang="ts">
	// Het inlogscherm op / en /admin/login: elk bezoek een ander logo met zijn eigen achtergrond.
	// Het formulier staat los van het 3D-beeld: zonder WebGL of bij traag laden kun je gewoon inloggen.
	import { onMount, tick } from 'svelte';
	import HostAuthForm from '$lib/components/HostAuthForm.svelte';
	import { KNAL_COOKIE, volgendScherm } from '$lib/inlog3d/roulatie';

	type FormResult = { error?: string; sent?: boolean; email?: string } | null;
	let { form = null, ingelogd = false }: { form?: FormResult; ingelogd?: boolean } = $props();

	let gestart = $state(false); // JavaScript draait
	let open = $state(false); // formulier in beeld
	let weg = $state(false); // op weg naar Google
	let zichtbaar = $state(false); // het 3D-beeld is klaar om te tonen
	let plat = $state(false); // geen 3D mogelijk
	let hoog = $state(false);
	let rust = $state(0.4);

	let wereld: HTMLDivElement;
	let achter: HTMLCanvasElement;
	let voor: HTMLCanvasElement;
	let plek: HTMLDivElement;
	let toneel: ReturnType<typeof import('$lib/inlog3d/toneel.js').maakToneel> | undefined;

	onMount(() => {
		gestart = true;
		if (form) open = true;
		const s = volgendScherm();
		hoog = s.stijl === 'spiraal';
		rust = s.rust;
		let dood = false;
		const klok = setTimeout(() => (open = true), 4500);

		(async () => {
			const { maakToneel } = await import('$lib/inlog3d/toneel.js');
			if (dood) return;
			toneel = maakToneel({
				achter,
				voor,
				wereld,
				plek,
				stil: matchMedia('(prefers-reduced-motion: reduce)').matches,
				bij: (f: string) => {
					zichtbaar = true;
					if (f === 'formulier') {
						open = true;
						weg = false;
					}
					if (f === 'vertrek') weg = true;
				}
			});
			await toneel.speel(s.stijl, s.achtergrond, 'intro');
		})().catch((e) => {
			console.warn('[inlog] 3D-logo overgeslagen:', e);
			toneel?.stop();
			toneel = undefined;
			plat = true;
			zichtbaar = false;
			open = true;
		});

		// terug met de terugknop vanaf Google: de pagina kan zo uit het geheugen komen
		const terug = (e: PageTransitionEvent) => {
			if (e.persisted) mislukt();
		};
		addEventListener('pageshow', terug);
		return () => {
			dood = true;
			clearTimeout(klok);
			removeEventListener('pageshow', terug);
			toneel?.stop();
		};
	});

	function mislukt() {
		weg = false;
		toneel?.naarRust();
	}
	async function stap() {
		await tick();
		toneel?.meet();
	}
	function naarDashboard() {
		document.cookie = `${KNAL_COOKIE}=1; path=/; max-age=60; samesite=lax`;
		toneel?.vertrekken();
	}
</script>

<div class="inlog" class:zichtbaar class:hoog class:weg style:--r={rust}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="wereld"
		bind:this={wereld}
		onclick={() => toneel?.fase === 'intro' && toneel.naarRust()}
	>
		<canvas bind:this={achter} aria-hidden="true"></canvas>
		<div class="rust"></div>
	</div>
	<canvas class="voor" bind:this={voor} aria-hidden="true"></canvas>

	<main class:dicht={!open} inert={gestart && (!open || weg)}>
		<h1 class="sr-only">Inloggen bij M!XUP</h1>
		<div class="plek" bind:this={plek} role="img" aria-label="M!XUP">
			{#if plat}<img src="/uploads/mixup_spin_clean-v2.webp" alt="" />{/if}
		</div>
		<div class="vorm">
			{#if ingelogd}
				<a class="knop" href="/admin" data-sveltekit-reload onclick={naarDashboard}>
					Naar het dashboard
				</a>
			{:else}
				<HostAuthForm
					{form}
					onstap={stap}
					onvertrek={() => toneel?.vertrekken()}
					onmislukt={mislukt}
				/>
			{/if}
		</div>
	</main>
</div>

<style>
	.inlog {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #07061a;
		color: var(--color-mixup-paper);
		color-scheme: dark;
		font: 400 16px/1.45 var(--font-ui);
	}
	.wereld,
	.wereld > *,
	.voor {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.voor {
		pointer-events: none;
	}
	/* pas tonen als het eerste beeld er echt staat */
	.wereld canvas {
		opacity: 0;
		transition: opacity 0.6s;
	}
	.voor {
		opacity: 0;
	}
	.zichtbaar .wereld canvas {
		opacity: 1;
	}
	/* rustige plek achter logo en knoppen; sterkte per achtergrond */
	.rust {
		background:
			radial-gradient(
				ellipse 62% 60% at 50% 48%,
				rgba(7, 6, 26, var(--r)),
				rgba(7, 6, 26, calc(var(--r) * 0.62)) 45%,
				transparent 100%
			),
			linear-gradient(transparent 55%, rgba(7, 6, 26, 0.55));
		transition: opacity 0.5s;
	}
	.weg .rust {
		opacity: 0;
	}
	main {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: clamp(14px, 4vh, 44px);
		padding: max(16px, env(safe-area-inset-top)) 24px max(16px, env(safe-area-inset-bottom));
		pointer-events: none;
	}
	.plek {
		width: min(720px, 88vw, 86vh);
		aspect-ratio: 15 / 6;
	}
	.hoog .plek {
		width: min(540px, 84vw, 56vh);
		aspect-ratio: 12 / 9.2;
	}
	.plek img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.vorm {
		width: min(360px, 100%);
		pointer-events: auto;
		transition:
			opacity 0.45s ease-out,
			transform 0.6s cubic-bezier(0.23, 1, 0.32, 1);
	}
	.dicht .vorm {
		opacity: 0;
		transform: translateY(22px);
		/* vangnet als JavaScript niet start */
		animation: toch 0s 7s forwards;
	}
	@keyframes toch {
		to {
			opacity: 1;
			transform: none;
		}
	}
	.weg .vorm {
		opacity: 0;
		transform: scale(0.96);
		transition-duration: 0.25s;
	}
	/* gedeeld met HostAuthForm */
	.vorm :global(.knop) {
		display: flex;
		width: 100%;
		min-height: 56px;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 0 22px;
		border-radius: 16px;
		background: #fff;
		color: #16112f;
		font-size: 17px;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
		box-shadow:
			0 1px 1px rgba(6, 3, 24, 0.35),
			0 8px 12px rgba(6, 3, 24, 0.28),
			0 20px 34px rgba(6, 3, 24, 0.4);
		transition:
			background 0.2s,
			transform 0.11s;
	}
	.vorm :global(.knop.tweede) {
		background: #241c50;
		color: inherit;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.24),
			inset 0 0 0 1px rgba(229, 242, 255, 0.1),
			0 8px 18px rgba(6, 3, 24, 0.4);
	}
	@media (hover: hover) {
		.vorm :global(.knop:hover) {
			background: #eaf3ff;
		}
		.vorm :global(.knop.tweede:hover) {
			background: #352a70;
		}
	}
	.vorm :global(.knop:active) {
		transform: scale(0.972);
	}
	.vorm :global(:focus-visible) {
		outline: 3px solid var(--color-mixup-cyan);
		outline-offset: 3px;
	}
	@media (max-height: 560px) and (min-width: 600px) {
		main {
			flex-direction: row;
			gap: 24px;
		}
		.plek,
		.hoog .plek {
			width: min(46vw, 80vh);
		}
		.vorm :global(.knop) {
			min-height: 48px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.vorm,
		.rust,
		.vorm :global(*) {
			transition: none !important;
		}
	}
</style>
