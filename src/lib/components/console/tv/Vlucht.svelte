<script lang="ts">
	// Na de start vliegt de camera over de bergen naar de starttegel. De film komt uit Winterberg leeft.
	// Speelt hij niet, dan staat het laatste beeld er even. Zonder geluid.
	import { onMount } from 'svelte';
	import { stil as rustig } from '$lib/console/rustig.svelte';
	let { klaar }: { klaar: () => void } = $props();
	let film: HTMLVideoElement;
	let stil = $state(false);

	onMount(() => {
		let grens: ReturnType<typeof setTimeout>;
		const straks = (doe: () => void, ms: number) => {
			clearTimeout(grens);
			grens = setTimeout(doe, ms);
		};
		const foto = () => {
			stil = true;
			straks(klaar, 2200);
		};
		if (rustig()) foto();
		else {
			straks(foto, 8000);
			film.onplaying = () => straks(klaar, 30_000);
			film.onended = () => straks(klaar, 1100);
			film.onerror = foto;
			film.src = '/console/winterberg/vlucht.mp4';
			film.play().catch(() => film.error && foto());
		}
		return () => clearTimeout(grens);
	});
</script>

<div class="vlucht" class:stil role="img" aria-label="Invlucht naar de start">
	<video bind:this={film} muted playsinline poster="/console/winterberg/vlucht-begin.webp"></video>
</div>

<style>
	.vlucht {
		position: absolute;
		inset: 0;
		background: #05040f;
	}
	video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.stil {
		background: #05040f url('/console/winterberg/vlucht.webp') 50% / cover;
	}
	.stil video {
		display: none;
	}
</style>
