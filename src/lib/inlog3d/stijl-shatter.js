/* eslint-disable */
// @ts-nocheck
// Shatter: scherven vliegen samen tot het logo en spatten uiteen. Rust: ademt, trekt om de 7 s samen en barst opnieuw.
import { tex as url } from './tex.js';
import { blok, VS, FS } from './logo.js';
import { SCHERVEN, MAAT } from './scherven.js';
import {
	THREE,
	U,
	licht,
	PI,
	sin,
	cos,
	exp,
	min,
	max,
	pow,
	klem,
	ss,
	mix,
	uitk,
	toeval,
	gloedvlak
} from './stijl-gereed.js';
const S = 1.84,
	ux = (x) => ((x - 413) * S) / 100,
	uy = (y) => ((223 - y) * S) / 100,
	px = (x) => 836 + (x - 413) * S,
	py = (y) => 330 + (y - 223) * S,
	HART = [-0.05, -0.55],
	SLAG = 1.35,
	PER = 7;
export function maakShatter() {
	const group = new THREE.Group(),
		rnd = toeval(23);
	let tex;
	const klaar = new Promise((ok, nee) => {
		tex = new THREE.TextureLoader().load(url('shatter.webp'), ok, undefined, nee);
	});
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 8;
	const mat = new THREE.ShaderMaterial({
			uniforms: U({ map: tex, gloed: 0, veeg: -99 }),
			vertexShader: VS,
			fragmentShader: FS,
			side: THREE.DoubleSide
		}),
		kader = [px(0), py(0), px(MAAT[0]), py(MAAT[1])];
	const mid = {},
		tel = {};
	const D = SCHERVEN.map((s) => {
		const x = s.p.map((a) => a[0]),
			y = s.p.map((a) => a[1]),
			b = [min(...x), min(...y), max(...x), max(...y)],
			cx = (b[0] + b[2]) / 2,
			cy = (b[1] + b[3]) / 2;
		const m = (mid[s.g] ||= [0, 0]);
		m[0] += ux(cx);
		m[1] += uy(cy);
		tel[s.g] = (tel[s.g] || 0) + 1;
		return { s, b, cx, cy };
	});
	for (const g in mid) {
		mid[g][0] /= tel[g];
		mid[g][1] /= tel[g];
	}
	const st = D.map(({ s, b, cx, cy }) => {
		const los = s.g === 'los',
			m = (min(b[2] - b[0], b[3] - b[1]) * S) / 100,
			o = new THREE.Mesh(
				blok(
					{ p: s.p.map(([x, y]) => [px(x), py(y)]), z: 0, kader, punt: los ? 0.12 + m * 0.35 : 0 },
					los ? min(0.3, m * 0.5) : 0.62,
					ux(cx),
					uy(cy),
					los ? 0.014 : 0.02
				),
				mat
			);
		group.add(o);
		const e = new THREE.Vector3(ux(cx), uy(cy), los ? (rnd() - 0.35) * 1.6 : (rnd() - 0.5) * 0.16),
			a = rnd() * 2 * PI,
			f = rnd() * 9;
		return {
			o,
			e,
			los,
			m: mid[s.g],
			van: new THREE.Vector3(cos(a) * f * 1.5, sin(a) * f * 0.8, -45 - rnd() * 40),
			as: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.5).normalize(),
			w: (rnd() < 0.5 ? -1 : 1) * (3 + rnd() * 5),
			k: rnd(),
			d: rnd() * 0.4
		};
	});
	const golf = new THREE.Mesh(
		new THREE.PlaneGeometry(30, 30),
		licht(
			U({ k: 0, s: 0 }),
			'uniform float k,s;void main(){vec2 p=(u-.5)*2.;float d=length(p),a=atan(p.y,p.x);vec3 c=mix(vec3(1.,.08,.45),vec3(.1,.5,1.),smoothstep(-.3,.35,p.x));float r=pow(ns(vec2(cos(a),sin(a))*11.+40.),5.)*3.;gl_FragColor=vec4(c*(exp(-pow((d-s)/.012,2.))*.9+r*smoothstep(0.,.08,d)*exp(-pow((d-s*.9)*4.,2.)))*smoothstep(1.,.45,length(w.xy/vec2(7.4,3.7)))*k,1.);}'
		)
	);
	golf.position.set(HART[0], HART[1], -0.8);
	group.add(golf);
	const flits = gloedvlak(group, '#ff2a90', 6.6, 1.5);
	flits.material.depthTest = false;
	flits.renderOrder = 6;
	flits.position.set(HART[0], HART[1], 1.5);
	const achter = [
		['#d01070', -3.8, 7],
		['#8020d0', 1.4, 6],
		['#0a50d0', 4.6, 6]
	].map(([k, x, s]) => {
		const g = gloedvlak(group, k, s);
		g.position.x = x;
		return g;
	});
	function zet(t) {
		const a = t - SLAG,
			p = a < 0 ? 0 : a % PER,
			zuig = a < 0 ? 0 : ss(PER - 1.15, PER - 0.12, p),
			open =
				a < 0
					? 0
					: (1 - pow(2, -10 * klem(p / 0.7))) * (1 - zuig) +
						0.16 * exp(-3.2 * p) * sin(PI * min(1, p * 1.6)) +
						0.012 * min(p, 5.8) * (1 - zuig),
			tril = a < 0 ? ss(SLAG - 0.4, SLAG, t) : zuig;
		mat.uniforms.gloed.value = tril * tril * 0.5 + (a < 0 ? 0 : 0.9 * exp(-6 * p));
		mat.uniforms.veeg.value = a > 1 ? mix(-9, 12, klem((p - 2.4) / 1.5)) : -99;
		for (const s of st) {
			const o = s.o,
				k = uitk((t - s.d) / 0.95),
				schud = tril * tril * 0.035;
			if (s.los) {
				o.position.set(mix(HART[0], s.e.x, open), mix(HART[1], s.e.y, open), s.e.z * open);
				o.scale.setScalar(max(0.001, klem(open * 1.1)));
				o.visible = open > 0.02;
			} else {
				const b = 0.9 + 0.1 * open;
				o.position.set(s.m[0] + (s.e.x - s.m[0]) * b, s.m[1] + (s.e.y - s.m[1]) * b, s.e.z * open);
				if (k < 1) o.position.lerpVectors(s.van, o.position.clone(), k);
				o.scale.setScalar(max(0.001, ss(0, 0.3, t / 0.95 - s.d * 0.5)));
				o.visible = true;
			}
			o.position.x += schud * sin(t * 91 + s.k * 40);
			o.position.y += schud * cos(t * 83 + s.k * 70) + 0.025 * open * sin(t * 1.2 + s.k * 6.3);
			o.quaternion.setFromAxisAngle(
				s.as,
				(1 - k) * s.w * (s.los ? 0 : 1) +
					(s.los
						? s.w * (0.05 * sin(t * 0.9 + s.k * 6) + 0.35 * exp(-3 * p) * (a > 0 ? 1 : 0))
						: 0.03 * sin(t * 1.1 + s.k * 6) * open)
			);
		}
		const q = a < 0 ? 2 : p;
		golf.visible = q < 1.2;
		golf.material.uniforms.s.value = 0.03 + 0.8 * uitk(q / 1.2);
		golf.material.uniforms.k.value = pow(1 - klem(q / 1.2), 1.6) * 0.9;
		flits.material.uniforms.kracht.value = (a < 0 ? 0 : 1.1 * exp(-9 * p)) + tril * tril * 0.25;
		achter.forEach((g) => (g.material.uniforms.kracht.value = 0.16 * ss(0.4, 1.3, t)));
	}
	return { group, zet, klaar, kader: [14.8, 8] };
}
