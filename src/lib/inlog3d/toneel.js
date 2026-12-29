/* eslint-disable */
// @ts-nocheck
// Stuurt het inlogscherm: achtergrond (canvas 1), logo + ontploffing (canvas 2) en het gat naar de pagina eronder.
//
// Twee gebruikers, zelfde toneel:
//   Inlogscherm.svelte  start('intro'): intro > rust > wacht (doorsturen naar Google) [> rust als het misgaat]
//   InlogKnal.svelte    start('knal'):  begin > knal > klaar, bovenop het dashboard na terugkomst
import { THREE, maakLogo, TIJD } from './logo.js';
import { maakOntploffing, KNAL } from './ontploffing.js';
import { Beeld } from './beeld.js';
import { maakStijl } from './stijlen.js';
import * as ACHTER from './achtergronden.js';

const { PI, min, max, pow, exp, sin, cos } = Math;
const ss = (a, b, x) => {
	x = min(1, max(0, (x - a) / (b - a)));
	return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;
const RUST = TIJD.klaar + 1.5;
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
		powerPreference: 'high-performance'
	});
	RA.outputColorSpace = THREE.LinearSRGBColorSpace;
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
	const O = maakOntploffing();
	const B = new Beeld(R);
	sc.add(L.group, O.group);
	L.stil = stil;
	// licht telt op bij de kleur, maar niet bij de dekking: zo blijft de pagina eronder zichtbaar
	sc.traverse((o) => {
		const m = o.material;
		if (m?.blending === THREE.AdditiveBlending)
			Object.assign(m, {
				blending: THREE.CustomBlending,
				blendSrc: THREE.SrcAlphaFactor,
				blendDst: THREE.OneFactor,
				blendSrcAlpha: THREE.ZeroFactor,
				blendDstAlpha: THREE.OneFactor
			});
	});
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
	let res = min(devicePixelRatio || 1, 2);
	let resA = min(devicePixelRatio || 1, 1.5);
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
	function maat() {
		W = innerWidth;
		H = innerHeight;
		RA.setPixelRatio(resA);
		RA.setSize(W, H, false);
		R.setPixelRatio(res);
		R.setSize(W, H, false);
		cam.aspect = W / H;
		if (A?.cam.isPerspectiveCamera) {
			A.cam.aspect = W / H;
			A.cam.updateProjectionMatrix();
		}
		const h = R.domElement.height;
		L.hoogte(h);
		O.hoogte(h);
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

	// tl = tijd van het logo, tk = tijd in de ontploffing (0 = nog niet)
	function logo(tl, tk, spin) {
		const eigen = !!St;
		const heel = !eigen && tk < KNAL.barst;
		const g = L.group;
		g.visible = heel;
		doos.visible = eigen && tk < KNAL.knal;
		g.scale.setScalar(1);
		g.position.set(0, 0, 0);
		if (heel) {
			L.zet(tl);
			uitroep.rotation.y += spin;
			const k = ss(KNAL.laad, KNAL.barst, tk);
			if (k > 0) {
				g.scale.setScalar(1 - 0.055 * k + 0.012 * k * sin(tk * 70));
				g.position.set(k * k * 0.05 * sin(tk * 97), k * k * 0.05 * cos(tk * 83), 0);
				g.traverse((o) => {
					const u = o.material?.uniforms?.gloed;
					if (u) u.value += k * k * 0.55;
				});
			}
		}
		if (doos.visible) {
			St.zet(stil ? 6 : tl);
			const k = ss(KNAL.laad, KNAL.knal, tk);
			doos.scale.setScalar(1 - 0.12 * k + 0.012 * k * sin(tk * 70));
			doos.position.set(k * k * 0.06 * sin(tk * 97), k * k * 0.06 * cos(tk * 83), 0);
		}
		O.zet(tk);
		if (eigen && tk < KNAL.knal) {
			O.group.visible = false;
			St.camera(cam, stil ? 0 : tl, dx * 0.1 * m, -dy * 0.07 * m);
		} else L.camera(cam, min(eigen ? KNAL.knal : tl, KNAL.knal), dx * 0.1 * m, -dy * 0.07 * m);
		const a = tk - KNAL.knal;
		if (a > 0) {
			const e = 0.2 * exp(-6 * a);
			cam.position.x += e * sin(a * 88);
			cam.position.y += e * cos(a * 71);
		}
		kader(m);
		const u = B.fin.uniforms;
		const o = (tk - KNAL.weg) / (KNAL.eind - KNAL.weg);
		const gat = o <= 0 ? -1 : pow(o, 1.35) * (0.62 * max(1, W / H) + 0.75);
		u.gat.value = gat;
		u.rand.value = o <= 0 ? 0 : min(1, o * 8) * (1 - ss(0.45, 0.95, o));
		B.teken(sc, cam, tijd);
		if (gat > 0) {
			const p = gat * H;
			const b = `radial-gradient(circle at 50% 50%,transparent ${max(0, p - H * 0.045)}px,#000 ${p + H * 0.005}px)`;
			wereld.style.maskImage = b;
			wereld.style.webkitMaskImage = b;
		}
	}

	function beeld(dt) {
		tijd += dt;
		ft += dt;
		dx += (mx - dx) * (1 - exp(-3 * dt));
		dy += (my - dy) * (1 - exp(-3 * dt));
		let tk = 0;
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
			t += ft ? dt : 0;
			m = 0;
			tk = KNAL.laad + ft;
			laad = tk < KNAL.knal ? max(0.35, ss(KNAL.laad, KNAL.knal, tk)) : 0;
			k = max(0, tk - KNAL.knal);
			if (tk >= KNAL.vrij && !vrij) {
				vrij = true;
				bij('vrij');
			}
			if (tk >= KNAL.eind) return zetFase('klaar');
		}
		zicht = min(1, zicht + dt * 3);
		voor.style.opacity = zicht;
		if (A) {
			const bodem = plek ? 1 - plek.parentElement.getBoundingClientRect().bottom / H : 0;
			A.zet({ bodem, t: stil ? 20 : tijd + 20, laad, k, as: W / H, mx: dx, my: dy });
			RA.render(A.scene, A.cam);
		}
		logo(t, tk, spin);
	}

	let raf = 0;
	let vorig = 0;
	let traag = 0.016;
	function lus(n) {
		if (fase === 'klaar') return;
		raf = requestAnimationFrame(lus);
		const ruw = vorig ? (n - vorig) / 1000 : 0;
		vorig = n;
		beeld(min(0.05, ruw));
		// te traag apparaat: stap voor stap minder pixels
		if (ruw < 0.5) traag = traag * 0.95 + ruw * 0.05;
		if (traag > 0.027 && resA > 0.6) {
			resA *= 0.82;
			if (res > 0.9) res *= 0.88;
			traag = 0.016;
			maat();
		}
	}
	const wijs = (e) => {
		if (stil || e.pointerType === 'touch') return;
		mx = (e.clientX / W) * 2 - 1;
		my = (e.clientY / H) * 2 - 1;
	};
	addEventListener('resize', maat);
	addEventListener('pointermove', wijs);

	return {
		/** Laadt logo en achtergrond, tekent alles een keer (shaders warm) en begint. */
		async speel(stijl, achtergrond, soort) {
			const [S] = await Promise.all([
				stijl === 'uitroep' ? null : maakStijl(stijl),
				L.klaar,
				O.klaar
			]);
			St = S;
			if (S) doos.add(S.group);
			A = ACHTER[achtergrond]();
			maat();
			m = 0;
			if (soort === 'knal') logo(5, KNAL.knal + 0.1, 0);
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
			removeEventListener('resize', maat);
			removeEventListener('pointermove', wijs);
			for (const r of [RA, R]) {
				r.dispose();
				r.forceContextLoss();
			}
		}
	};
}
