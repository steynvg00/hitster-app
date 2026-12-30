<script lang="ts">
	// Intro van Winterberg: de marquee gaat aan in de sneeuw, in 3D, ruim 11 seconden en zonder geluid.
	// Lukt 3D niet of duurt laden te lang, dan komt het stilstaande beeld even. De intro houdt het spel nooit tegen.
	import { onMount } from 'svelte';
	import { stil as rustig } from '$lib/console/rustig.svelte';
	let { klaar }: { klaar: () => void } = $props();

	type Weg = { dispose(): void };
	type Verf = Weg & { map?: Weg | null };
	type Ding = { geometry?: Weg; material?: Verf | Verf[] };

	const DUUR = 11.6;
	let vak: HTMLElement;
	let doek: HTMLCanvasElement;
	let stil = $state(false);

	const glad = (a: number, b: number, t: number) => {
		const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
		return x * x * (3 - 2 * x);
	};

	/** Bouwt het bord en geeft terug hoe je een beeld tekent. Gelijk aan het console-artifact. */
	async function bouw(canvas: HTMLCanvasElement) {
		const [{ THREE, maakBord, TIJD }, { maakDecor, nachtstudio, hoogte }, { Beeld }] =
			await Promise.all([
				import('$lib/winterberg/intro/bord.js'),
				import('$lib/winterberg/intro/decor.js'),
				import('$lib/winterberg/intro/beeld.js')
			]);
		type Punt = [x: number, y: number, z: number];
		const V = (p: Punt) => new THREE.Vector3(...p);

		const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		renderer.toneMapping = THREE.NoToneMapping;
		const scene = new THREE.Scene();
		scene.environment = nachtstudio(renderer);
		scene.environmentIntensity = 0.55;

		const maan = new THREE.DirectionalLight('#b9ccff', 1.5);
		maan.position.set(-9, 13, 15);
		maan.castShadow = true;
		maan.shadow.mapSize.set(2048, 2048);
		Object.assign(maan.shadow.camera, {
			left: -15,
			right: 15,
			top: 11,
			bottom: -12,
			near: 1,
			far: 50
		});
		maan.shadow.bias = -0.0008;
		maan.shadow.normalBias = 0.03;
		maan.shadow.radius = 4;
		const rug = new THREE.DirectionalLight('#86a8ff', 3);
		rug.position.set(6, 8, -14);
		const lamp = new THREE.PointLight('#ffb066', 0, 17, 1.5);
		lamp.position.set(0, -3.4, 4.2);
		scene.add(maan, rug, lamp);

		const bord = maakBord(renderer, { vaandels: '/console/winterberg/vaandels.webp' });
		const decor = maakDecor();
		const beeld = new Beeld(renderer);
		const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 420);
		const doel = new THREE.Vector3();
		scene.add(bord.group, decor.group);

		// de camerarit: [tijd, camera, kijkpunt]
		const RIT: [number, Punt, Punt][] = [
			[0, [-10.4, -1.2, 6.6], [-7, 0.5, 0]],
			[1.7, [-8.2, 0.1, 6.4], [-5.6, 0.5, 0]],
			[3.3, [-2.6, 0.2, 6.1], [-1.7, 0.75, 0]],
			[4.75, [3, -0.1, 6.5], [2.5, 0.3, 0]],
			[5.6, [1.3, -1.5, 8.6], [0.5, -1.5, 0]],
			[6.6, [-0.9, -4, 12.2], [0, -3.4, 0]],
			[7.7, [-1.2, -4, 16], [0, -2.2, 0]]
		];
		type Halte = { t: number; p: InstanceType<typeof THREE.Vector3>; k: typeof doel };
		let haltes: Halte[] = [];
		function rij(t: number) {
			let i = 0;
			while (i < haltes.length - 2 && t > haltes[i + 1].t) i++;
			const [a, b] = [haltes[i], haltes[i + 1]];
			const L = b.t - a.t;
			const u = Math.min(1, Math.max(0, (t - a.t) / L));
			const u2 = u * u;
			const u3 = u2 * u;
			const helling = (k: number, w: 'p' | 'k') =>
				k <= 0 || k >= haltes.length - 1
					? new THREE.Vector3()
					: haltes[k + 1][w]
							.clone()
							.sub(haltes[k - 1][w])
							.divideScalar(haltes[k + 1].t - haltes[k - 1].t);
			for (const [w, uit] of [
				['p', camera.position],
				['k', doel]
			] as const)
				uit
					.set(0, 0, 0)
					.addScaledVector(a[w], 2 * u3 - 3 * u2 + 1)
					.addScaledVector(helling(i, w), (u3 - 2 * u2 + u) * L)
					.addScaledVector(b[w], -2 * u3 + 3 * u2)
					.addScaledVector(helling(i + 1, w), (u3 - u2) * L);
			camera.lookAt(doel);
		}

		let begonnen = false;
		return {
			geladen: bord.klaar as Promise<unknown>,
			maat(b: number, h: number, fijn: number) {
				renderer.setPixelRatio(fijn);
				renderer.setSize(b, h, false);
				camera.aspect = b / h;
				// op een smal of staand beeld verder weg, zodat het hele bord erop past
				const k = Math.max(1, 1.52 / camera.aspect);
				const kijk = Math.min(k, 2.1);
				const ver = Math.min(1.6, k / kijk);
				const K = Math.max(1, 0.8 / camera.aspect);
				camera.fov = (2 * Math.atan(Math.tan(Math.PI / 12) * kijk) * 180) / Math.PI;
				camera.updateProjectionMatrix();
				const H = renderer.domElement.height;
				bord.hoogte(H / 2);
				decor.hoogte(H / 2);
				beeld.size(renderer.domElement.width, H);
				haltes = RIT.map(([t, p, d]) => {
					const punt = V(d);
					return { t, p: V(p).sub(punt).multiplyScalar(K).add(punt), k: punt };
				});
				const eind = V([0, -1.05 + 3.4 * glad(1.4, 2, kijk), 0]);
				haltes.push({
					t: 9.6,
					p: V([0, -2.9, 24.5]).sub(eind).multiplyScalar(ver).add(eind),
					k: eind
				});
			},
			teken(t: number, dt: number) {
				if (!begonnen) {
					begonnen = true;
					bord.zet('start');
				}
				bord.update(dt);
				decor.update(
					dt,
					0.12 + 0.88 * glad(0.3, 3.4, t) + 0.5 * Math.exp(-Math.abs(t - TIJD.knal - 0.2) * 2.5)
				);
				lamp.intensity = 17 * bord.licht;
				rij(Math.min(9.6, t));
				camera.position.y = Math.max(
					camera.position.y,
					hoogte(camera.position.x, camera.position.z) + 0.7
				);
				camera.updateMatrixWorld();
				beeld.render(scene, camera, t);
			},
			weg() {
				scene.traverse((o: Ding) => {
					o.geometry?.dispose();
					for (const m of [o.material].flat()) {
						m?.map?.dispose();
						m?.dispose();
					}
				});
				for (const r of Object.values(beeld.rt ?? {}) as (Weg & { depthTexture?: Weg })[]) {
					r.depthTexture?.dispose();
					r.dispose();
				}
				renderer.dispose();
				renderer.forceContextLoss();
			}
		};
	}

	onMount(() => {
		let weg = false;
		let frame = 0;
		let toneel: Awaited<ReturnType<typeof bouw>> | undefined;
		let grens: ReturnType<typeof setTimeout>;
		const foto = (ms: number) => {
			if (weg) return;
			cancelAnimationFrame(frame);
			stil = true;
			clearTimeout(grens);
			grens = setTimeout(klaar, ms);
		};
		if (rustig()) foto(2600);
		else {
			grens = setTimeout(() => foto(2600), 9000);
			(async () => {
				const t0 = await bouw(doek);
				if (weg || stil) return t0.weg();
				toneel = t0;
				await toneel.geladen;
				if (weg || stil) return;
				clearTimeout(grens);
				grens = setTimeout(klaar, 40_000);

				let fijn = Math.min(devicePixelRatio || 1, 2);
				let [b, h, traag, t, vorig] = [0, 0, 0, 0, 0];
				let grover = false;
				const lus = (nu: number) => {
					// een nieuwe maat maakt het doek leeg, dus alleen hier: vlak voor het tekenen
					if (vak.clientWidth !== b || vak.clientHeight !== h || grover) {
						[b, h] = [vak.clientWidth, vak.clientHeight];
						if (grover) fijn *= 0.82;
						grover = false;
						if (b && h) toneel!.maat(b, h, fijn);
					}
					const ruw = vorig ? (nu - vorig) / 1000 : 0;
					vorig = nu;
					const dt = Math.min(0.1, ruw);
					t += dt;
					if (t >= DUUR) return klaar();
					try {
						toneel!.teken(t, dt);
					} catch {
						return foto(2600);
					}
					// haalt het toestel het niet, dan vanaf het volgende beeld iets grover tekenen; 30 beelden
					// per seconde is goed genoeg, zo hard gaat Safari in de energiebesparing
					if (ruw < 0.5) traag = traag * 0.95 + ruw * 0.05;
					if (t > 1.5 && traag > 0.042 && fijn > 0.6) {
						grover = true;
						traag = 0.016;
					}
					frame = requestAnimationFrame(lus);
				};
				frame = requestAnimationFrame(lus);
			})().catch(() => foto(2600));
		}
		return () => {
			weg = true;
			cancelAnimationFrame(frame);
			clearTimeout(grens);
			try {
				toneel?.weg();
			} catch {
				// het 3D-beeld was al weg
			}
		};
	});
</script>

<div class="intro" class:stil bind:this={vak} role="img" aria-label="Intro van Winterberg">
	<canvas bind:this={doek}></canvas>
</div>

<style>
	.intro {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #05040f;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.stil {
		background: #05040f url('/console/winterberg/intro-hunt.webp') 50% / cover;
	}
	.stil canvas {
		display: none;
	}
</style>
