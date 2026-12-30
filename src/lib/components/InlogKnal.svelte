<script lang="ts">
	// Speelt één keer na het inloggen: het logo van het inlogscherm vertrekt met zijn eigen entree en opent het dashboard
	// dat er al onder staat. Houdt niemand tegen: lukt laden niet, dan verdwijnt dit vlak vanzelf.
	import { onMount } from 'svelte';
	import { stil } from '$lib/console/rustig.svelte';
	import { huidigScherm } from '$lib/inlog3d/roulatie';

	let klaar = $state(false);
	let speelt = $state(false);
	let vrij = $state(false);
	let wereld: HTMLDivElement | undefined = $state();
	let achter: HTMLCanvasElement | undefined = $state();
	let voor: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		if (stil()) {
			klaar = true;
			return;
		}
		let toneel: { stop: () => void } | undefined;
		let weg = false;
		const stop = () => {
			if (weg) return;
			weg = true;
			klaar = true;
			clearTimeout(klok);
			toneel?.stop();
		};
		let klok = setTimeout(stop, 4000);
		(async () => {
			const { maakToneel } = await import('$lib/inlog3d/toneel.js');
			if (weg || !achter || !voor || !wereld) return;
			const s = huidigScherm();
			const T = maakToneel({
				achter,
				voor,
				wereld,
				bij: (f: string) => {
					if (f === 'vrij') vrij = true;
					if (f === 'klaar') stop();
				}
			});
			toneel = T;
			await T.speel(s.stijl, s.achtergrond, 'knal');
			if (weg) return;
			speelt = true;
			clearTimeout(klok);
			klok = setTimeout(stop, 10000);
		})().catch((e) => {
			console.warn('[inlog] entree overgeslagen:', e);
			stop();
		});
		return stop;
	});
</script>

{#if !klaar}
	<div class="knal" class:speelt class:vrij aria-hidden="true">
		<div class="wereld" bind:this={wereld}><canvas bind:this={achter}></canvas></div>
		<canvas bind:this={voor}></canvas>
	</div>
{/if}

<style>
	.knal,
	.wereld,
	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.knal {
		z-index: 100;
		/* vangnet als JavaScript niet start */
		animation: weg 0s 6s forwards;
	}
	.knal.speelt {
		animation: none;
	}
	.knal.vrij {
		pointer-events: none;
	}
	.wereld {
		background: #07061a;
	}
	canvas {
		opacity: 0;
	}
	.wereld canvas {
		transition: opacity 0.3s;
	}
	.speelt .wereld canvas {
		opacity: 1;
	}
	@keyframes weg {
		to {
			visibility: hidden;
		}
	}
</style>
