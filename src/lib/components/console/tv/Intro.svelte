<script lang="ts">
	// Intro van M!XTER: de zes challenge-logo's op de maat, dan een knal en de naam. Zonder geluid, ruim 8 seconden.
	import { onMount } from 'svelte';
	import { CHALLENGE_TYPES, getTypeLogo } from '$lib/variants';
	let { klaar }: { klaar: () => void } = $props();

	const LOGOS = CHALLENGE_TYPES.flatMap((t) => getTypeLogo(t)?.src ?? []);
	const KLEUREN = ['#ff5bbd', '#00e5ff', '#ffc24b', '#8b5cff', '#55e39a', '#ff7a4d'];
	const SLAG = 0.52;
	const BEGIN = 0.5;
	const RING = BEGIN + LOGOS.length * SLAG + 0.15;
	const KNAL = RING + 1.35;
	const DUUR = 8.2;

	let vak: HTMLElement;
	let doek: HTMLCanvasElement;
	let naam: HTMLElement;
	let uitroep: HTMLElement;
	let beelden = $state<HTMLImageElement[]>([]);
	let stil = $state(false);

	const glad = (a: number, b: number, t: number) => {
		const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
		return x * x * (3 - 2 * x);
	};
	const uit = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);

	function teken(g: CanvasRenderingContext2D, t: number, B: number, H: number) {
		const klein = Math.min(B, H);
		const tik = Math.floor((t - BEGIN) / SLAG);
		const slag = t < BEGIN ? 0 : Math.exp(-((t - BEGIN) % SLAG) * 6) * (t < RING ? 1 : 0.55);
		const na = t - KNAL;
		const flits = na > 0 ? Math.exp(-na * 3.4) : 0;
		const kleur = KLEUREN[(t < RING ? Math.max(0, tik) : Math.floor(t * 2)) % KLEUREN.length];
		const my = H * 0.48;

		const bg = g.createRadialGradient(B / 2, my, 0, B / 2, my, Math.max(B, H) * 0.75);
		bg.addColorStop(
			0,
			`rgb(${70 + 60 * slag + 80 * flits},${22 + 20 * flits},${110 + 30 * slag + 40 * flits})`
		);
		bg.addColorStop(0.55, '#231050');
		bg.addColorStop(1, '#0b0b1f');
		g.fillStyle = bg;
		g.fillRect(0, 0, B, H);

		g.save();
		g.translate(B / 2, my);
		g.rotate(t * 0.12);
		g.globalAlpha = 0.05 + 0.1 * slag + 0.16 * flits;
		for (let i = 0; i < 14; i++) {
			g.rotate(Math.PI / 7);
			g.fillStyle = i % 2 ? kleur : '#ffffff';
			g.beginPath();
			g.moveTo(0, 0);
			g.lineTo(B * 1.2, -B * 0.09);
			g.lineTo(B * 1.2, B * 0.09);
			g.fill();
		}
		g.restore();

		// balken onderin, op de maat
		const n = Math.round(Math.max(18, Math.min(46, B / 30)));
		const bw = B / n;
		g.globalAlpha = 0.85;
		for (let i = 0; i < n; i++) {
			const rand = Math.abs(i - (n - 1) / 2) / (n / 2);
			const golf = Math.abs(Math.sin(t * 5.3 + i * 1.7) * Math.sin(t * 3.1 + i * 0.9));
			const h =
				H *
				(0.05 +
					0.3 *
						(1 - rand * 0.6) *
						(0.3 + 0.7 * golf) *
						(0.45 + 0.55 * slag + 0.6 * flits) *
						glad(0, 0.7, t));
			const q = g.createLinearGradient(0, H - h, 0, H);
			q.addColorStop(0, KLEUREN[i % KLEUREN.length]);
			q.addColorStop(1, 'rgba(20,10,50,.2)');
			g.fillStyle = q;
			g.beginPath();
			g.roundRect(i * bw + bw * 0.16, H - h, bw * 0.68, h + 8, 5);
			g.fill();
		}

		// ringen bij elke tik en bij de knal
		const ring = (straal: number) => {
			g.beginPath();
			g.arc(B / 2, my, straal, 0, 7);
			g.stroke();
		};
		g.lineWidth = klein * 0.012;
		for (let i = 0; i <= Math.min(LOGOS.length, tik); i++) {
			const a = t - BEGIN - i * SLAG;
			if (a <= 0 || a >= 0.9) continue;
			g.globalAlpha = (1 - a / 0.9) * 0.8;
			g.strokeStyle = KLEUREN[i % KLEUREN.length];
			ring(klein * (0.2 + 0.75 * uit(a / 0.9)));
		}
		if (na > 0 && na < 1.4)
			for (let i = 0; i < 3; i++) {
				g.globalAlpha = (1 - na / 1.4) * 0.9;
				g.strokeStyle = KLEUREN[i];
				g.lineWidth = klein * 0.03 * (1 - na / 1.4);
				ring(klein * (0.1 + (0.6 + i * 0.35) * uit(na / 1.4)));
			}
		g.globalAlpha = 1;
		if (na > 0 && na < 0.35) {
			g.fillStyle = `rgba(255,255,255,${0.75 * (1 - na / 0.35)})`;
			g.fillRect(0, 0, B, H);
		}

		beelden.forEach((x, i) => {
			const s = t - BEGIN - i * SLAG;
			if (s < 0) {
				x.style.opacity = '0';
				return;
			}
			const erin = uit(s / 0.34);
			const hoek = (i / LOGOS.length) * 6.2832 - 1.57;
			const draai = 1.1 * glad(RING - 0.2, KNAL, t) * 3.2;
			const trek = glad(KNAL - 0.42, KNAL, t);
			const naarRing = glad(SLAG * 0.82, SLAG * 1.5, s);
			const rx = Math.min(B * 0.36, H * 0.62);
			const ry = H * 0.32;
			let schaal = (2.6 - 1.6 * erin) * (1 - 0.66 * naarRing) * (1 - 0.75 * trek);
			let rot = (1 - erin) * (i % 2 ? 14 : -14);
			let X = Math.cos(hoek + draai) * rx * (1 - trek) * naarRing;
			let Y = Math.sin(hoek + draai) * ry * (1 - trek) * naarRing;
			let zicht = Math.min(1, s * 9);
			if (na > 0) {
				const u = uit(na / 0.8);
				X = Math.cos(hoek) * rx * 1.17 * u;
				Y = Math.sin(hoek) * ry * 1.18 * u;
				schaal = 0.1 + 0.24 * u;
				rot = (1 - u) * 200;
				zicht = u;
			}
			x.style.opacity = String(zicht);
			x.style.width = `${Math.min(B * 0.62, H * 1.15)}px`;
			x.style.transform = `translate(-50%,-50%) translate(${X}px,${Y - H * 0.02}px) rotate(${rot}deg) scale(${schaal * (1 + 0.05 * slag * naarRing)})`;
			x.style.zIndex = naarRing < 1 ? '3' : '1';
		});
		const u = uit(na / 0.55);
		naam.style.opacity = String(na > 0 ? Math.min(1, na * 8) : 0);
		naam.style.transform = `translate(-50%,-50%) scale(${1.9 - 0.9 * u + 0.02 * slag})`;
		uitroep.style.transform = `rotate(${na > 0.9 ? 360 * glad(0.9, 2, na) : 0}deg)`;
	}

	onMount(() => {
		let weg = false;
		let frame = 0;
		let wacht: ReturnType<typeof setTimeout> | undefined;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			stil = true;
			wacht = setTimeout(klaar, 2200);
		} else {
			// een logo dat niet laadt, houdt de intro niet tegen
			const laden = Promise.all(beelden.map((b) => b.decode().catch(() => {})));
			const grens = new Promise((ok) => (wacht = setTimeout(ok, 3000)));
			Promise.race([laden, grens]).then(() => {
				if (weg) return;
				const g = doek.getContext('2d')!;
				const start = performance.now();
				const loop = () => {
					const t = (performance.now() - start) / 1000;
					if (t >= DUUR) return klaar();
					const { clientWidth: B, clientHeight: H } = vak;
					const dpr = Math.min(2, devicePixelRatio || 1);
					const b = Math.round(B * dpr);
					const h = Math.round(H * dpr);
					if (doek.width !== b || doek.height !== h) {
						doek.width = b;
						doek.height = h;
					}
					g.setTransform(dpr, 0, 0, dpr, 0, 0);
					teken(g, t, B, H);
					frame = requestAnimationFrame(loop);
				};
				loop();
			});
		}
		return () => {
			weg = true;
			cancelAnimationFrame(frame);
			clearTimeout(wacht);
		};
	});
</script>

<div class="intro" class:stil bind:this={vak} role="img" aria-label="Intro van M!XTER">
	<canvas bind:this={doek}></canvas>
	{#each LOGOS as src, i (src)}<img {src} alt="" bind:this={beelden[i]} />{/each}
	<b bind:this={naam}
		><span>M</span><span class="uit" bind:this={uitroep}>!</span><span>XTER</span></b
	>
</div>

<style>
	.intro {
		position: absolute;
		inset: 0;
		z-index: 5;
		overflow: hidden;
		container-type: size;
		background: #05040f;
		color: #fff;
	}
	.stil {
		background: url('/console/intro-mixter.webp') 50% / cover;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	img {
		position: absolute;
		left: 50%;
		top: 48%;
		max-width: none;
		opacity: 0;
		will-change: transform;
		filter: drop-shadow(0 12px 22px rgba(8, 3, 26, 0.55));
	}
	b {
		position: absolute;
		left: 50%;
		top: 48%;
		z-index: 4;
		display: flex;
		opacity: 0;
		font: 900 min(18cqw, 40cqh) / 0.9 var(--font-display);
		letter-spacing: -0.01em;
		text-shadow:
			0 0.03em 0 #8b1d78,
			0 0.07em 0.16em rgba(8, 3, 26, 0.7);
	}
	.uit {
		display: inline-block;
		color: #ff5bbd;
		text-shadow: none;
	}
</style>
