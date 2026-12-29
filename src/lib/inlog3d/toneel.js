/* eslint-disable */
// @ts-nocheck
// Stuurt het inlogscherm: achtergrond (canvas 1), logo + ontploffing (canvas 2) en het gat naar de pagina eronder.
//
// Twee gebruikers, zelfde toneel:
//   Inlogscherm.svelte  start('intro'): intro > rust > wacht (doorsturen naar Google) [> rust als het misgaat]
//   InlogKnal.svelte    start('knal'):  begin > knal > klaar, bovenop het dashboard na terugkomst
// De knal is de entree van het logo zelf (entree.js en uit() in de stijlen); alleen Shatter ontploft.
import { THREE, maakLogo, TIJD } from './logo.js';
import { Beeld } from './beeld.js';
import { maakStijl } from './stijlen.js';
import * as ACHTER from './achtergronden.js';
import { ENTREE, maakOpening } from './entree.js';

const { PI, min, max, pow, exp, sin, cos } = Math;
const ss = (a, b, x) => {
	x = min(1, max(0, (x - a) / (b - a)));
	return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;
const RUST = TIJD.klaar + 1.5;
// Onthouden binnen dit tabblad, zodat het dashboard na Google meteen op de juiste kwaliteit begint.
const SLEUTEL = 'mixup_inlog_kwaliteit';
const leesKwaliteit = () => {
	try {
		const k = parseFloat(sessionStorage.getItem(SLEUTEL));
		return k > 0.5 && k <= 1 ? k : 1;
	} catch {
		return 1;
	}
};
const bewaarKwaliteit = (k) => {
	try {
		sessionStorage.setItem(SLEUTEL, String(k));
	} catch {
		// geen opslag: dan opnieuw meten
	}
};
const BEGIN = 0.7; // zo lang staat het hele logo er voordat het oplaadt

/**
 * achter, voor: canvassen; wereld: het element waarin het gat valt; plek: waar het logo rust (mag ontbreken);
 * stil: verminder beweging; bij(f): 'formulier' | 'vertrek' | 'vrij' | naam van de nieuwe fase.
 * @param {{ achter: HTMLCanvasElement, voor: HTMLCanvasElement, wereld: HTMLElement, plek?: HTMLElement | null, stil?: boolean, bij: (f: string) => void }} opties
 */
export function maakToneel({ achter, voor, wereld, plek = null, stil = false, bij }) {
	// --- achtergrond ---
	const RA = new THREE.WebGLRenderer({
		canvas: achter,
		antialias: true,
		alpha: true,
		powerPreference: 'high-performance'
	});
	RA.outputColorSpace = THREE.LinearSRGBColorSpace;
	RA.setClearColor(0x07061a, 1);
	let E = null; // tijden van de entree
	let G = null; // de opening in de achtergrond
	let A = null;

	// --- logo ---
	const R = new THREE.WebGLRenderer({
		canvas: voor,
		alpha: true,
		powerPreference: 'high-performance'
	});
	R.toneMapping = THREE.NoToneMapping;
	R.setClearColor(0, 0);
	const sc = new THREE.Scene();
	const cam = new THREE.PerspectiveCamera(26, 1, 0.5, 200);
	const L = maakLogo();
	let O = null; // ontploffing, alleen bij Shatter
	let KNAL = null;
	const B = new Beeld(R);
	sc.add(L.group);
	L.stil = stil;
	// licht telt op bij de kleur, maar niet bij de dekking: zo blijft de pagina eronder zichtbaar
	const licht = (o) => {
		const m = o.material;
		if (m?.blending === THREE.AdditiveBlending)
			Object.assign(m, {
				blending: THREE.CustomBlending,
				blendSrc: THREE.SrcAlphaFactor,
				blendDst: THREE.OneFactor,
				blendSrcAlpha: THREE.ZeroFactor,
				blendDstAlpha: THREE.OneFactor
			});
	};
	sc.traverse(licht);
	// het logo staat hier voor de achtergrond: eigen donkere grond van de nabewerking uit
	B.fin.fragmentShader = B.fin.fragmentShader
		.replace('dicht=gat<0.?1.:smoothstep(gat-.045,gat+.005,ho)', 'dicht=0.')
		.replace('gat<0.?1.:clamp', 'clamp');
	const uitroep = L.group.children[0];
	// St: null = het uitroepteken dat het logo opbouwt, anders een van de vijf stijlen uit stijlen.js
	const doos = new THREE.Group();
	let St = null;
	sc.add(doos);

	let W = 1;
	let H = 1;
	let kwaliteit = leesKwaliteit();
	let doel = { x: 0, y: 0, z: 1 };

	function meet() {
		if (!plek) return;
		const r = plek.getBoundingClientRect();
		const z = St
			? (min(r.width / St.kader[0], (r.height * 1.3) / St.kader[1]) /
					min(W / St.kader[0], H / St.kader[1])) *
				1.1
			: r.width / 15 / min(W / 15.8, H / 7);
		doel = { x: r.left + r.width / 2, y: r.top + r.height / 2, z };
	}
	// Zet de canvassen op maat. Dat wist ze ook: teken er altijd in hetzelfde beeld overheen,
	// anders flitst het scherm een beeld lang zwart.
	function maat() {
		W = achter.clientWidth || innerWidth;
		H = achter.clientHeight || innerHeight;
		// plafond op het aantal pixels: een groot retina-scherm is anders te zwaar
		const dpr = devicePixelRatio || 1;
		const past = (pixels) => Math.sqrt(pixels / (W * H));
		RA.setPixelRatio(min(dpr, 1.5, past(1.8e6)) * kwaliteit);
		RA.setSize(W, H, false);
		R.setPixelRatio(min(dpr, 2, past(3.2e6)) * kwaliteit);
		R.setSize(W, H, false);
		cam.aspect = W / H;
		if (A?.cam.isPerspectiveCamera) {
			A.cam.aspect = W / H;
			A.cam.updateProjectionMatrix();
		}
		const h = R.domElement.height;
		L.hoogte(h);
		O?.hoogte(h);
		St?.hoogte?.(h);
		B.maat(R.domElement.width, h);
		meet();
	}
	// m: 0 = logo beeldvullend, 1 = logo op zijn plek in het inlogscherm
	function kader(m) {
		if (m === 0) return cam.clearViewOffset();
		const z = mix(1, doel.z, m);
		const cx = mix(W / 2, doel.x, m);
		const cy = mix(H / 2, doel.y, m);
		cam.setViewOffset(W, H, W / 2 - cx / z, H / 2 - cy / z, W / z, H / z);
	}

	// --- verloop ---
	let fase = 'rust';
	let t = 0; // tijd van het logo
	let ft = 0; // tijd in deze fase
	let tijd = 0;
	let m = 1;
	let mVan = 1;
	let draaiT = 0;
	let zicht = 1;
	let getoond = false;
	let vertrek = false;
	let vrij = false;
	let mx = 0;
	let my = 0;
	let dx = 0;
	let dy = 0;

	function zetFase(f) {
		fase = f;
		ft = 0;
		mVan = m;
		bij(f);
	}
	const toon = () => {
		if (!getoond) {
			getoond = true;
			bij('formulier');
		}
	};
	function start(soort) {
		getoond = vertrek = vrij = false;
		draaiT = 0;
		if (soort === 'knal') {
			t = RUST;
			m = 0;
			zicht = 0;
			zetFase('begin');
		} else if (stil) {
			t = RUST;
			m = 1;
			zetFase('rust');
			toon();
		} else {
			t = 0;
			m = 0;
			zicht = 0;
			zetFase('intro');
		}
	}
	/** Intro overslaan, of terug naar het formulier als het doorsturen niet lukte. */
	function naarRust() {
		if (fase === 'intro') {
			t = max(t, RUST);
			m = 1;
			zicht = 0;
		} else if (fase === 'wacht') {
			getoond = vertrek = false;
		} else return;
		zetFase('rust');
		toon();
	}
	function vertrekken() {
		if (fase === 'intro') naarRust();
		if (fase === 'rust') zetFase('wacht');
	}

	const punt = new THREE.Vector3();
	// tl = tijd van het logo, a = seconden in de entree (0 = nog niet)
	function logo(tl, a, spin) {
		const g = L.group;
		const tk = O && a > 0 ? KNAL.laad + a : 0; // tijd in de ontploffing
		g.visible = !St;
		doos.visible = !!St && (!O || tk < KNAL.knal);
		doos.scale.setScalar(1);
		doos.position.set(0, 0, 0);
		if (St) {
			St.zet(stil ? 6 : tl);
			St.camera(cam, stil ? 0 : tl, dx * 0.1 * m, -dy * 0.07 * m);
			if (O) {
				const k = ss(KNAL.laad, KNAL.knal, tk);
				doos.scale.setScalar(1 - 0.12 * k + 0.012 * k * sin(tk * 70));
				doos.position.set(k * k * 0.06 * sin(tk * 97), k * k * 0.06 * cos(tk * 83), 0);
				O.zet(tk);
				if (tk < KNAL.knal) O.group.visible = false;
				else {
					L.camera(cam, KNAL.knal, dx * 0.1 * m, -dy * 0.07 * m);
					const e = 0.2 * exp(-6 * (tk - KNAL.knal));
					cam.position.x += e * sin((tk - KNAL.knal) * 88);
					cam.position.y += e * cos((tk - KNAL.knal) * 71);
				}
			} else if (a > 0) St.uit(a, { ver: cam.position.length() });
		} else {
			// Uitroepteken: de opening loopt terug. De letters schieten het uitroepteken weer in, dat zakt in de
			// bal, en de bal zwelt op tot hij openspringt.
			const terug = a > 0 ? terugtijd(a, tl) : tl;
			L.zet(terug);
			uitroep.rotation.y += spin;
			L.camera(cam, terug, dx * 0.1 * m, -dy * 0.07 * m);
			if (a > 0) {
				const { bal } = L.delen;
				const z = ss(1.45, 1.95, a);
				bal.scale.multiplyScalar(
					1 - 0.18 * ss(1.4, 1.58, a) * (1 - ss(1.58, 1.7, a)) + 0.75 * z * z
				);
				bal.position.x = z * 0.05 * sin(a * 95);
				g.traverse((o) => {
					const u = o.material?.uniforms?.gloed;
					if (u) u.value += z * 0.9;
				});
				g.visible = a < E.open[0] + 0.05;
			}
		}
		kader(m);
		B.fin.uniforms.gat.value = -1;
		B.fin.uniforms.rand.value = 0;
		B.teken(sc, cam, tijd);
	}
	// van het hele logo terug naar alleen de bal, met een aanloopje
	const terugtijd = (a, tl) => {
		const van = min(tl, TIJD.klaar + 0.4);
		const q = min(1, a / 1.5);
		return mix(tl, van + (0.78 - van) * (q * q * (1.9 - 0.9 * q)), ss(0, 0.25, a));
	};

	// De opening in de achtergrond; o = 0 dicht, 1 helemaal open.
	function opening(a) {
		const o = min(1, max(0, (a - E.open[0]) / (E.open[1] - E.open[0])));
		G.groep.visible = o > 0;
		if (!o) return;
		wereld.style.background = 'none';
		const u = G.u;
		u.o.value = o;
		u.t.value = tijd;
		u.as.value = W / H;
		u.ver.value = 0.5 * Math.hypot(W / H, 1) + 0.05;
		if (!St) {
			const { bal } = L.delen;
			cam.updateMatrixWorld();
			bal.getWorldPosition(punt);
			const d = punt.distanceTo(cam.position);
			punt.project(cam);
			u.mid.value.set((punt.x * W) / H / 2, punt.y / 2);
			u.straal.value = (0.545 * 1.75) / d / Math.tan((cam.fov * PI) / 360) / 2;
		}
	}

	const haast = (a) => (a > 0 ? E.haast * pow(a / E.duur, 2.2) : 0);
	function beeld(dt) {
		tijd += dt;
		ft += dt;
		dx += (mx - dx) * (1 - exp(-3 * dt));
		dy += (my - dy) * (1 - exp(-3 * dt));
		let a = 0;
		let spin = 0;
		let laad = 0;
		let k = 0;
		if (fase === 'intro') {
			t += dt;
			const a = St ? 1.7 : 2.5;
			m = ss(a, a + 1.2, t);
			if (t > a + 0.2) toon();
			if (t >= RUST) zetFase('rust');
		} else if (fase === 'rust') {
			t += dt;
			m = mix(mVan, 1, ss(0, 0.7, ft));
			draaiT += dt;
			const s = (draaiT - 3.2) % 8;
			if (!stil && draaiT > 3.2 && s < 1.25) {
				const q = s / 1.25;
				spin = 2 * PI * (q < 0.5 ? 2 * q * q : 1 - pow(2 - 2 * q, 2) / 2);
			}
		} else if (fase === 'wacht') {
			// blijft hier staan tot de browser naar Google gaat
			t += dt;
			if (ft > 0.25 && !vertrek) {
				vertrek = true;
				bij('vertrek');
			}
			const q = stil ? 0 : ss(0.3, 0.95, ft);
			m = mVan * (1 - q);
			laad = q * 0.35;
		} else if (fase === 'begin') {
			t += dt;
			m = 0;
			laad = 0.35;
			if (ft >= BEGIN) zetFase('knal');
		}
		if (fase === 'knal') {
			t += dt;
			m = 0;
			a = max(ft, 1e-4);
			laad = a < E.knal ? max(0.35, ss(0, E.knal, a)) : max(0, 1 - (a - E.knal) * 3);
			k = max(0, a - E.knal);
			if (a >= E.vrij && !vrij) {
				vrij = true;
				bij('vrij');
			}
			if (a >= E.duur) return zetFase('klaar');
		}
		zicht = min(1, zicht + dt * 3);
		voor.style.opacity = zicht;
		if (A) {
			const bodem = plek ? 1 - plek.parentElement.getBoundingClientRect().bottom / H : 0;
			A.zet({ bodem, t: stil ? 20 : tijd + 20 + haast(a), laad, k, as: W / H, mx: dx, my: dy });
			logo(t, a, spin);
			opening(a);
			RA.render(A.scene, A.cam);
		}
	}

	let raf = 0;
	let vorig = 0;
	let stap = 1 / 60; // gladgestreken tijd per beeld
	let vuil = false;
	let metingen = [];
	let vorigeMediaan = 0;
	function lus(n) {
		if (fase === 'klaar') return;
		raf = requestAnimationFrame(lus);
		const ruw = vorig ? (n - vorig) / 1000 : stap;
		vorig = n;
		// De animatie volgt de echte tijd, ook op een trager apparaat. Een losse hapering (of een tabblad
		// dat op de achtergrond stond) telt niet mee, zodat het logo niet vooruitspringt.
		if (ruw < 0.25) {
			stap += (ruw - stap) * 0.25;
			metingen.push(ruw);
		}
		pasAan();
		if (vuil) {
			vuil = false;
			maat();
		}
		beeld(min(0.1, stap));
	}
	// Te traag apparaat: hooguit twee keer minder pixels, op basis van de mediaan over 45 beelden. Helpt het
	// niet (bijvoorbeeld omdat de browser zelf op 30 beelden per seconde staat), dan blijft het zo.
	function pasAan() {
		if (metingen.length < 45) return;
		const med = metingen.sort((a, b) => a - b)[22];
		metingen = [];
		if (fase === 'knal' || med < 0.026 || kwaliteit < 0.6) return;
		if (vorigeMediaan && med > vorigeMediaan * 0.9) return;
		vorigeMediaan = med;
		kwaliteit *= 0.75;
		bewaarKwaliteit(kwaliteit);
		vuil = true;
	}
	// Alles een keer tekenen terwijl het nog onzichtbaar is: shaders en texturen staan dan klaar en de
	// animatie hapert niet op het moment dat een onderdeel voor het eerst in beeld komt.
	async function warmdraaien(soort) {
		const kort = () => new Promise((ok) => setTimeout(ok));
		R.setRenderTarget(B.rt.m);
		await Promise.all([R.compileAsync(sc, cam), RA.compileAsync(A.scene, A.cam)]);
		m = 0;
		const stappen = [];
		if (soort === 'intro') for (let i = 0; i < 7; i++) stappen.push([0.3 + i * 1.1, 0]);
		if (soort === 'knal')
			for (let i = 0; i <= 6; i++) stappen.push([RUST, 0.01 + (i / 6) * (E.duur - 0.1)]);
		for (const [tl, a] of stappen) {
			if (fase === 'klaar') return;
			logo(tl, a, 0);
			await kort();
		}
		// er is nog niets te zien, dus de opening mag hier een keer echt getekend worden
		if (soort === 'knal') {
			const bg = wereld.style.background;
			opening(E.duur * 0.7);
			RA.render(A.scene, A.cam);
			wereld.style.background = bg;
			G.groep.visible = false;
			RA.render(A.scene, A.cam);
		}
	}
	const wijs = (e) => {
		if (stil || e.pointerType === 'touch') return;
		mx = (e.clientX / W) * 2 - 1;
		my = (e.clientY / H) * 2 - 1;
	};
	const anders = () => {
		if (achter.clientWidth !== W || achter.clientHeight !== H) vuil = true;
		else meet();
	};
	addEventListener('resize', anders);
	addEventListener('pointermove', wijs);

	return {
		/** Laadt logo en achtergrond, tekent alles een keer (shaders warm) en begint. */
		async speel(stijl, achtergrond, soort) {
			const [S, o] = await Promise.all([
				stijl === 'uitroep' ? null : maakStijl(stijl),
				stijl === 'shatter' ? import('./ontploffing.js') : null,
				L.klaar
			]);
			St = S;
			if (S) doos.add(S.group);
			if (o) {
				KNAL = o.KNAL;
				O = o.maakOntploffing();
				await O.klaar;
				O.group.traverse(licht);
				sc.add(O.group);
			}
			E = ENTREE[stijl];
			G = maakOpening(stijl);
			G.groep.visible = false;
			A = ACHTER[achtergrond]();
			A.scene.add(G.groep);
			maat();
			await warmdraaien(soort);
			if (fase === 'klaar') return; // intussen gestopt
			start(soort);
			beeld(0);
			raf = requestAnimationFrame(lus);
		},
		vertrekken,
		naarRust,
		meet,
		get fase() {
			return fase;
		},
		stop() {
			cancelAnimationFrame(raf);
			fase = 'klaar';
			removeEventListener('resize', anders);
			removeEventListener('pointermove', wijs);
			for (const r of [RA, R]) {
				r.dispose();
				r.forceContextLoss();
			}
		}
	};
}
