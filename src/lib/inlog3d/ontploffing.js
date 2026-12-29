/* eslint-disable */
// @ts-nocheck
// Slot van de opening: het logo laadt op, barst, ontploft in het shatter-logo en vliegt weg.
import { THREE, TIJD, blok, VS, FS, licht, U } from './logo.js';
import { tex as url } from './tex.js';
import { VORM, KADER } from './vormen.js';
import { SCHERVEN, MAAT } from './scherven.js';
const { PI, sin, cos, exp, min, max, abs, pow } = Math,
	klem = (x, a = 0, b = 1) => min(b, max(a, x)),
	ss = (a, b, x) => {
		x = klem((x - a) / (b - a));
		return x * x * (3 - 2 * x);
	},
	mix = (a, b, k) => a + (b - a) * k;
// laad = spanning opbouwen, barst = scheuren, knal = ontploffing, weg = scherven vertrekken, vrij = console bedienbaar, eind = klaar
export const KNAL = { laad: 6, barst: 6.42, knal: 6.6, weg: 7.85, vrij: 8.4, eind: 8.95 };
const S = 1.84,
	px = (x) => 836 + (x - 413) * S,
	py = (y) => 330 + (y - 223) * S,
	ux = (x) => (x - 836) / 100,
	uy = (y) => (330 - y) / 100;

export function maakOntploffing() {
	const group = new THREE.Group(),
		vak = {},
		doos = (l, g) => {
			const b = (vak[g] ||= [1e9, 1e9, -1e9, -1e9]);
			for (const [x, y] of l) {
				b[0] = min(b[0], x);
				b[1] = min(b[1], y);
				b[2] = max(b[2], x);
				b[3] = max(b[3], y);
			}
		};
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
	});
	let z = 11;
	const rnd = () => {
			z = (z * 16807) % 2147483647;
			return z / 2147483647;
		},
		kader = [px(0), py(0), px(MAAT[0]), py(MAAT[1])];
	const L = SCHERVEN.map((s) => ({ g: s.g, p: s.p.map(([x, y]) => [px(x), py(y)]) }));
	for (const s of L) doos(s.p, s.g);
	// doel per letter: het vak van dezelfde letter in het gewone logo
	const doel = {};
	for (const n of 'MXUP') {
		const k = VORM[n].map(KADER);
		doel[n] = [
			min(...k.map((a) => a[0])),
			min(...k.map((a) => a[1])),
			max(...k.map((a) => a[2])),
			max(...k.map((a) => a[3]))
		];
	}
	doel.E = [539, 107, 692, 552];
	const st = L.map((s) => {
		const x = s.p.map((a) => a[0]),
			y = s.p.map((a) => a[1]),
			x0 = min(...x),
			x1 = max(...x),
			y0 = min(...y),
			y1 = max(...y),
			cx = (x0 + x1) / 2,
			cy = (y0 + y1) / 2,
			m = min(x1 - x0, y1 - y0) / 100,
			los = s.g === 'los';
		const g = blok(
				{ p: s.p, z: 0, kader, punt: los ? 0.12 + m * 0.35 : 0 },
				los ? min(0.3, m * 0.5) : 0.62,
				ux(cx),
				uy(cy),
				los ? 0.014 : 0.02
			),
			o = new THREE.Mesh(g, mat),
			e = new THREE.Vector3(ux(cx), uy(cy), los ? (rnd() - 0.35) * 1.6 : (rnd() - 0.5) * 0.16);
		const v = vak[s.g],
			d = doel[s.g];
		let b, sb;
		if (d) {
			const kx = (d[2] - d[0]) / (v[2] - v[0]),
				ky = (d[3] - d[1]) / (v[3] - v[1]);
			b = new THREE.Vector3(ux(d[0] + (cx - v[0]) * kx), uy(d[1] + (cy - v[1]) * ky), 0);
			sb = [kx, ky, 1];
		} else {
			b = new THREE.Vector3(mix(-1.9, e.x, 0.3), mix(0.3, e.y, 0.25), -0.2);
			sb = [0.04, 0.04, 0.04];
		}
		const r = e.clone().setZ(0);
		if (r.length() < 0.4) r.set(rnd() - 0.5, rnd() - 0.5, 0);
		r.normalize();
		r.z = 0.55 + rnd() * 1.5;
		group.add(o);
		return {
			o,
			b,
			sb,
			e,
			r,
			los,
			as: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.6).normalize(),
			w: (los ? 7 : 4.2) * (0.6 + rnd() * 0.8) * (rnd() < 0.5 ? -1 : 1),
			v: 9 + rnd() * 13,
			d: rnd() * 0.16,
			k: rnd()
		};
	});
	// gruis
	const P = [],
		W = [],
		K = [],
		I = [];
	const kl = ['#ff1f8f', '#ff7ac8', '#9a5cff', '#38b6ff', '#4df3ff', '#ffffff'].map(
		(c) => new THREE.Color(c)
	);
	for (let i = 0; i < 620; i++) {
		const a = rnd() * 6.283,
			q = pow(rnd(), 0.6),
			x = (rnd() - 0.5) * 10;
		P.push(x, (rnd() - 0.5) * 3, 0);
		const sp = 4 + q * 15;
		W.push(cos(a) * sp + x * 0.7, sin(a) * sp * 0.7, (rnd() - 0.25) * 9);
		const c = kl[klem(((x + 6.5) / 12) * 4 + rnd() * 1.6 - 0.4, 0, 5) | 0];
		K.push(c.r, c.g, c.b);
		I.push(0.5 + rnd() * 1.1, 0.4 + rnd() * 1.3);
	}
	const pg = new THREE.BufferGeometry(),
		f = (a, n) => new THREE.Float32BufferAttribute(a, n);
	pg.setAttribute('position', f(P, 3));
	pg.setAttribute('v', f(W, 3));
	pg.setAttribute('k', f(K, 3));
	pg.setAttribute('l', f(I, 2));
	const gruis = new THREE.Points(
		pg,
		new THREE.ShaderMaterial({
			uniforms: U({ t: 0, h: 500 }),
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			vertexShader: `attribute vec3 v,k;attribute vec2 l;uniform float t,h;varying vec4 c;void main(){float q=t/l.x;vec3 p=position+v*(1.-exp(-3.2*t))/3.2;c=vec4(k,t<=0.||q>1.?0.:(1.-q)*(1.-q));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=c.a>0.?max(1.5,.075*l.y*h/gl_Position.w*projectionMatrix[1][1]):0.;}`,
			fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(c.a<=0.||d>1.)discard;gl_FragColor=vec4((c.rgb*2.+.25)*c.a*pow(1.-d,1.4)*1.7,1.);}`
		})
	);
	gruis.frustumCulled = false;
	group.add(gruis);
	// flits, stralen en schokgolf
	const vlak = (maat, z, frag, o) => {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(maat, maat),
			licht(U({ k: 0, s: 0 }), 'uniform float k,s;' + frag, o)
		);
		m.position.z = z;
		group.add(m);
		return m;
	};
	const flits = vlak(
		26,
		2,
		'void main(){vec2 p=(u-.5)*2.;float d=length(p*vec2(1.,1.7));gl_FragColor=vec4((vec3(1.,.12,.5)*pow(max(0.,1.-d),2.)+vec3(1.,.8,1.)*pow(max(0.,1.-d*2.2),3.)*1.6)*k,1.);}',
		{ depthTest: false }
	);
	flits.renderOrder = 9;
	const straal = vlak(
		30,
		-1,
		'void main(){vec2 p=(u-.5)*2.;float d=length(p),a=atan(p.y,p.x),r=pow(ns(vec2(cos(a),sin(a))*9.+40.),5.)*3.+pow(ns(vec2(cos(a),sin(a))*22.+90.),7.)*4.;vec3 c=mix(vec3(1.,.05,.42),vec3(.1,.55,1.),smoothstep(-.35,.45,p.x));gl_FragColor=vec4(c*r*smoothstep(0.,.08,d)*exp(-pow((d-s)*3.2,2.))*smoothstep(1.,.6,d)*k,1.);}'
	);
	const golf = vlak(
		30,
		-0.3,
		'void main(){float d=length((u-.5)*2.);vec3 c=mix(vec3(1.,.2,.65),vec3(.25,.6,1.),u.x);gl_FragColor=vec4(c*(exp(-pow((d-s)/.012,2.))*1.6+exp(-pow((d-s+.03)/.05,2.))*.4)*smoothstep(1.,.78,d)*k,1.);}'
	);
	const q = new THREE.Quaternion(),
		n = new THREE.Vector3();
	function zet(t) {
		group.visible = t >= KNAL.barst;
		if (!group.visible) return;
		const a = t - KNAL.knal,
			u = klem(a / 0.62),
			e = a <= 0 ? 0 : 1 - pow(2, -9 * u) * (1 - u),
			uit = 1 + 0.035 * max(0, a),
			kr = klem((t - KNAL.barst) / (KNAL.knal - KNAL.barst));
		mat.uniforms.gloed.value = a < 0 ? 0.25 + kr * 1.1 : 1.4 * exp(-7 * a);
		for (const s of st) {
			const o = s.o,
				b = max(0, t - KNAL.weg - s.d);
			let sc = 1;
			o.position.lerpVectors(s.b, s.e, e);
			if (a < 0) {
				const w = kr * 0.05;
				o.position.x += s.r.x * w + (s.k - 0.5) * 0.03 * kr;
				o.position.y += s.r.y * w;
			} else {
				o.position.x *= uit;
				o.position.y *= uit;
				o.position.z += sin(PI * pow(u, 0.55)) * (s.los ? 2.4 : 1.1) * s.r.z * 0.6;
			}
			if (b > 0) {
				const g = s.v * (b * b * 0.95 + b * 0.07);
				o.position.addScaledVector(s.r, g);
				sc = 1 - ss(0.55, 0.92, b);
			}
			n.copy(s.as);
			q.setFromAxisAngle(
				n,
				a <= 0
					? 0
					: s.w * 0.75 * sin(PI * pow(klem(a / 0.62), 0.6)) * (1 - e * 0.5) +
							s.w * 0.022 * sin(a * 1.6 + s.k * 6) * e +
							(b > 0 ? s.w * (b * 0.5 + b * b * 2.4) : 0)
			);
			o.quaternion.copy(q);
			o.scale.set(mix(s.sb[0], 1, e) * sc, mix(s.sb[1], 1, e) * sc, mix(s.sb[2], 1, e) * sc);
			o.visible = sc > 0.01 && !(a <= 0 && s.sb[0] < 0.1);
		}
		gruis.material.uniforms.t.value = a;
		gruis.visible = a > 0 && a < 1.7;
		flits.material.uniforms.k.value =
			a < 0 ? 0.35 * exp(-pow((t - KNAL.barst) / 0.07, 2)) : 1.5 * exp(-8.5 * a);
		flits.visible = a < 0.7;
		straal.visible = golf.visible = a > 0 && a < 1.1;
		const w = 1 - pow(1 - klem(a / 1.1), 2.4);
		straal.material.uniforms.s.value = 0.05 + w * 0.75;
		straal.material.uniforms.k.value = 1.1 * pow(1 - klem(a / 0.8), 1.5);
		golf.material.uniforms.s.value = w * 1.05;
		golf.material.uniforms.k.value = pow(1 - klem(a / 1.1), 1.5);
	}
	return {
		group,
		zet,
		klaar,
		hoogte: (h) => {
			gruis.material.uniforms.h.value = h / 2;
		}
	};
}
