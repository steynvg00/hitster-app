<script lang="ts">
	// Achtergrond van M!XTER: codeletters waar de logo's van de challenges een voor een uit komen.
	import { onMount } from 'svelte';
	import { stil } from '$lib/console/rustig.svelte';

	/** Smal = tegel met het logo boven; breed = banner met het logo rechts. */
	let { breed = false }: { breed?: boolean } = $props();
	let doek: HTMLCanvasElement;

	const LOGOS = ['hitster1', 'anthems', 'icons', 'fragments', 'mashups', 'effects'];
	const LETTERS = '01アイウエオカキクケコサシスタチツ!MXUP10';
	const letter = () => LETTERS[(Math.random() * LETTERS.length) | 0];
	const KOLOM = 12;
	const REGEL = 14;

	onMount(() => {
		const x = doek.getContext('2d');
		if (!x) return;
		const beelden = LOGOS.map((l) => {
			const b = new Image();
			b.src = `/uploads/${l}-v2.webp`;
			return b;
		});
		let b = 0;
		let h = 0;
		let kolommen = 0;
		let regels = 0;
		let druppels: number[][] = [];
		let tekens: string[] = [];
		let licht = new Float32Array(0);
		let loop: number[] = [];
		let welk = 0;
		let begin = performance.now();
		let vorig = 0;
		let frame = 0;
		let zichtbaar = true;

		function val() {
			for (let i = 0; i < licht.length; i++) licht[i] *= 0.9;
			druppels.forEach((d, i) => {
				d[0] += d[1];
				if (d[0] > regels + 4) {
					d[0] = -Math.random() * 9;
					d[1] = 0.28 + Math.random() * 0.5;
				}
				const j = d[0] | 0;
				if (j >= 0 && j < regels) {
					licht[i + j * kolommen] = 1;
					tekens[i + j * kolommen] = letter();
				}
			});
		}
		function meet() {
			b = doek.clientWidth;
			h = doek.clientHeight;
			const r = Math.min(2, devicePixelRatio || 1);
			doek.width = b * r;
			doek.height = h * r;
			x!.setTransform(r, 0, 0, r, 0, 0);
			kolommen = Math.ceil(b / KOLOM);
			regels = Math.ceil(h / REGEL) + 1;
			druppels = Array.from({ length: kolommen }, () => [
				Math.random() * regels,
				0.28 + Math.random() * 0.5
			]);
			tekens = Array.from({ length: kolommen * regels }, letter);
			licht = new Float32Array(kolommen * regels);
			loop = Array.from({ length: kolommen }, Math.random);
			for (let i = 0; i < 90; i++) val();
		}
		function teken(nu: number) {
			if (!b || !h) return;
			const rustig = stil();
			if (!rustig) val();
			x!.clearRect(0, 0, b, h);
			x!.font = '600 13px ui-monospace,Menlo,monospace';
			x!.textBaseline = 'top';
			for (let i = 0; i < kolommen; i++) {
				const u = i / kolommen;
				const kleur =
					u < 0.5
						? `rgb(${255 - u * 240},${70 + u * 60},${185 + u * 120})`
						: `rgb(${135 - (u - 0.5) * 230},${100 + (u - 0.5) * 250},255)`;
				for (let j = 0; j < regels; j++) {
					const l = licht[i + j * kolommen];
					if (l < 0.06) continue;
					x!.globalAlpha = Math.min(1, l * 0.62);
					x!.fillStyle = l > 0.93 ? '#fff' : kleur;
					x!.fillText(tekens[i + j * kolommen], i * KOLOM, j * REGEL);
				}
			}
			// het logo komt per kolom uit de code, en gaat zo ook weer weg
			let e = (nu - begin) / 1000;
			if (rustig) e = 2.5;
			if (e > 4.9) {
				welk = (welk + 1) % beelden.length;
				begin = nu;
				e = 0;
			}
			const L = beelden[welk];
			if (L.complete && L.naturalWidth) {
				const banner = breed && b > 640;
				// in een lage banner staan de knoppen rechtsonder, dus dan alleen de bovenste helft
				const laag = banner && h < 230;
				const maxB = b * (laag ? 0.24 : banner ? 0.44 : 0.8);
				const maxH = h * (laag ? 0.48 : banner ? 0.76 : breed ? 0.34 : 0.46);
				const z = Math.min(maxB / L.naturalWidth, maxH / L.naturalHeight);
				const lb = L.naturalWidth * z;
				const lh = L.naturalHeight * z;
				const lx = banner ? b * 0.96 - lb : (b - lb) / 2;
				const ly = banner && !laag ? (h - lh) / 2 : h * 0.07 + (maxH - lh) / 2;
				for (let px = 0; px < lb; px += KOLOM) {
					const v = loop[(px / KOLOM) | 0] * 0.7;
					const a = Math.min(1, Math.max(0, (e - v) / 0.8));
					const o = Math.min(1, Math.max(0, (e - 3.5 - v) / 0.7));
					const y0 = lh * o;
					const y1 = lh * a;
					if (y1 <= y0) continue;
					const w = Math.min(KOLOM, lb - px);
					x!.globalAlpha = 1;
					x!.drawImage(L, px / z, y0 / z, w / z, (y1 - y0) / z, lx + px, ly + y0, w + 0.4, y1 - y0);
					if (a < 1 || o > 0) {
						x!.fillStyle = '#fff';
						x!.globalAlpha = 0.95;
						x!.fillText(letter(), lx + px, ly + (o > 0 ? y0 : y1) - 6);
					}
				}
			}
			x!.globalAlpha = 1;
		}
		function loopt(nu: number) {
			frame = requestAnimationFrame(loopt);
			if (!zichtbaar || nu - vorig < 46) return;
			vorig = nu;
			teken(nu);
		}
		const maat = new ResizeObserver(meet);
		maat.observe(doek);
		const kijk = new IntersectionObserver(([z]) => (zichtbaar = z.isIntersecting));
		kijk.observe(doek);
		meet();
		frame = requestAnimationFrame(loopt);
		return () => {
			cancelAnimationFrame(frame);
			maat.disconnect();
			kijk.disconnect();
		};
	});
</script>

<span class="mb" class:breed aria-hidden="true"><canvas bind:this={doek}></canvas></span>

<style>
	.mb {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		background: linear-gradient(200deg, #2b0d4a, #0b0a26 65%);
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.mb::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, transparent 38%, rgba(18, 9, 46, 0.93) 74%);
	}
	@media (min-width: 900px) {
		.breed::after {
			background: linear-gradient(90deg, rgba(18, 9, 46, 0.9) 22%, transparent 62%);
		}
	}
</style>
