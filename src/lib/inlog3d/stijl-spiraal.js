/* eslint-disable */
// @ts-nocheck
// Spiraal: drie ringen met M!XUP rond het uitroepteken. Kleur hangt aan de plek, dus letters verkleuren terwijl ze rondgaan.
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
	klem,
	ss,
	mix,
	uitk,
	inuit,
	terug,
	RUIS,
	KLEUR,
	attr,
	gloedvlak
} from './stijl-gereed.js';
const boog = (x, y, rx, ry, a, b, n = 14) =>
	Array.from({ length: n + 1 }, (_, i) => {
		const q = ((a + ((b - a) * i) / n) * PI) / 180;
		return [x + cos(q) * rx, y + sin(q) * ry];
	});
// rechtopstaande letters, hoogte 1
const LET = {
	M: {
		b: 1.22,
		v: [
			{
				p: [
					[0, 0],
					[0, 1],
					[0.36, 1],
					[0.61, 0.55],
					[0.86, 1],
					[1.22, 1],
					[1.22, 0],
					[0.88, 0],
					[0.88, 0.5],
					[0.69, 0.16],
					[0.53, 0.16],
					[0.34, 0.5],
					[0.34, 0]
				]
			}
		]
	},
	'!': {
		b: 0.42,
		v: [
			{
				p: [
					[0, 1],
					[0.42, 1],
					[0.35, 0.36],
					[0.07, 0.36]
				]
			},
			{ p: boog(0.21, 0.15, 0.165, 0.155, 0, 340, 18) }
		]
	},
	X: {
		b: 1.1,
		v: [
			{
				p: [
					[0, 0],
					[0.35, 0.51],
					[0.02, 1],
					[0.42, 1],
					[0.555, 0.75],
					[0.69, 1],
					[1.08, 1],
					[0.75, 0.51],
					[1.1, 0],
					[0.7, 0],
					[0.55, 0.26],
					[0.4, 0]
				]
			}
		]
	},
	U: {
		b: 0.98,
		v: [
			{
				p: [
					[0, 1],
					...boog(0.49, 0.42, 0.49, 0.43, 180, 360, 18),
					[0.98, 1],
					[0.64, 1],
					...boog(0.49, 0.43, 0.15, 0.15, 360, 180, 10),
					[0.34, 1]
				]
			}
		]
	},
	P: {
		b: 0.92,
		v: [
			{
				p: [[0, 0], [0, 1], ...boog(0.52, 0.655, 0.4, 0.345, 90, -90, 18), [0.34, 0.31], [0.34, 0]],
				g: [[0.34, 0.75], [0.34, 0.56], ...boog(0.5, 0.655, 0.1, 0.095, -90, 90, 8)]
			}
		]
	}
};
const fijn = (l, m = 0.09) =>
	l.flatMap((a, i) => {
		const b = l[(i + 1) % l.length],
			n = max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / m));
		return Array.from({ length: n }, (_, k) => [
			a[0] + ((b[0] - a[0]) * k) / n,
			a[1] + ((b[1] - a[1]) * k) / n
		]);
	});
const omkeer = (pts, cw) => {
	const v = pts.map((p) => new THREE.Vector2(...p));
	if (THREE.ShapeUtils.isClockWise(v) !== cw) v.reverse();
	return v;
};
function vorm(L, buig, D, B) {
	const gs = L.v.map((v) => {
		const s = new THREE.Shape(omkeer(fijn(v.p).map(buig), false));
		if (v.g) s.holes.push(new THREE.Path(omkeer(fijn(v.g).map(buig), true)));
		const g = new THREE.ExtrudeGeometry(s, {
			depth: D,
			bevelEnabled: true,
			bevelThickness: B,
			bevelSize: B,
			bevelOffset: -B,
			bevelSegments: 1,
			curveSegments: 1
		});
		g.translate(0, 0, -D);
		return g;
	});
	return gs;
}
const mat = () =>
	new THREE.ShaderMaterial({
		uniforms: U({ gloed: 0, golf: -9, k: 1, vast: 9 }),
		vertexShader: `varying vec3 n,p,w,o;void main(){o=normal;n=normalMatrix*normal;w=(modelMatrix*vec4(position,1.)).xyz;vec4 z=modelViewMatrix*vec4(position,1.);p=z.xyz;gl_Position=projectionMatrix*z;}`,
		fragmentShader: `uniform float gloed,golf,k,vast;varying vec3 n,p,w,o;${RUIS}${KLEUR}
 void main(){vec3 N=normalize(n),V=normalize(-p),b=kl(vast<5.?vast:w.x/5.2);float f=max(0.,dot(N,V));vec3 c;float z=o.z;
  if(z>.9){c=b*(.78+.3*smoothstep(-3.5,3.5,w.y))+studioz(reflect(-V,N))*.0;c*=.93+.1*ns(w.xy*vec2(1.5,3.));}
  else if(z>.2)c=mix(b*1.6+.06,vec3(1.,.7,1.),.22)*(.25+.9*smoothstep(-.3,.8,N.y));
  else{float s=ns(vec2(atan(w.y,w.x)*40.,length(w.xy)*22.))*.5+.5;c=b*(.05+.42*pow(f,1.3))*s;}
  float g=exp(-pow((length(w.xy)-golf)*1.6,2.));c+=(b*1.2+.12)*g*.8+b*gloed;gl_FragColor=vec4(c*k,1.);}`.replace(
			'+studioz(reflect(-V,N))*.0',
			''
		)
	});
export function maakSpiraal() {
	const group = new THREE.Group(),
		plat = new THREE.Group();
	plat.rotation.set(-0.76, 0, -0.1, 'ZXY');
	group.add(plat);
	const RING = [
		{ r0: 1.05, r1: 1.5, n: 3, D: 0.16 },
		{ r0: 1.72, r1: 2.68, n: 3, D: 0.34 },
		{ r0: 3.02, r1: 5.02, n: 3, D: 0.62 }
	].map((R, i) => {
		const g = new THREE.Group(),
			woord = 'M!XUP',
			tus = 0.17,
			tot = [...woord].reduce((s, c) => s + LET[c].b + tus, 0),
			per = (2 * PI) / (R.n * tot),
			m = mat(),
			L = [];
		plat.add(g);
		const geo = {};
		for (const c of woord)
			geo[c] = vorm(
				LET[c],
				([x, y]) => {
					const a = PI / 2 - (x - LET[c].b / 2) * per,
						r = R.r0 + (R.r1 - R.r0) * y;
					return [cos(a) * r, sin(a) * r];
				},
				R.D,
				0.012 + 0.006 * i
			);
		let a = 0;
		for (let w = 0; w < R.n; w++)
			for (const c of woord) {
				const h = (a + LET[c].b / 2) * per;
				a += LET[c].b + tus;
				const q = new THREE.Group();
				for (const x of geo[c]) q.add(new THREE.Mesh(x, m));
				q.rotation.z = -h + 1.02;
				g.add(q);
				L.push({ q, h });
			}
		return { g, L, m, R };
	});
	const em = mat();
	em.uniforms.vast.value = -0.62;
	const e = new THREE.Group();
	for (const x of vorm(LET['!'], ([x, y]) => [(x - 0.21) * 1.9, (y - 0.5) * 1.85], 0.34, 0.03))
		e.add(new THREE.Mesh(x, em));
	group.add(e);
	// snelheidsvegen tussen de ringen
	const veeg = new THREE.Mesh(
		new THREE.RingGeometry(0.9, 6, 120, 1),
		licht(
			U({ tijd: 0, k: 0 }),
			`uniform float tijd,k;${KLEUR}void main(){float r=length(w.xy),a=atan(w.y,w.x);vec2 d=vec2(cos(a+tijd*.5+r*.5),sin(a+tijd*.5+r*.5));float s=pow(ns(vec2(r*13.,ns(d*2.+3.)*3.+d.x*1.4)),4.)*1.6*pow(.5+.5*sin(a*2.+r*1.5+tijd),2.);gl_FragColor=vec4(kl(w.x/5.2)*s*smoothstep(.9,1.6,r)*smoothstep(6.,4.6,r)*k,1.);}`
		)
	);
	veeg.position.z = -0.75;
	plat.add(veeg);
	const achter = [
		['#d01070', -3, 8],
		['#0a50d0', 3, 8],
		['#8020d0', 0, 7]
	].map(([k, x, s]) => {
		const g = gloedvlak(group, k, s, -5);
		g.position.x = x;
		return g;
	});
	function zet(t) {
		const g = t - 2.6;
		RING.forEach(({ g: rg, L, m, R }, i) => {
			const s = 0.15 + (2 - i) * 0.22,
				u = klem((t - (2 - i) * 0.0 - i * 0.28 - 0.1) / 1.35),
				k = uitk(u),
				z = i % 2 ? -1 : 1;
			rg.position.z = -(1 - k) * (16 - i * 3);
			rg.scale.setScalar(mix(0.25, 1, k));
			rg.rotation.z = z * (t * 0.22 * [1.5, 1.15, 0.75][i] - 3.4 * (1 - k));
			rg.visible = u > 0;
			m.uniforms.k.value = ss(0, 0.5, u);
			m.uniforms.gloed.value =
				0.5 * exp(-4 * max(0, t - 1.3 - i * 0.28)) * (u >= 0.8 ? 1 : ss(0.3, 0.8, u));
			const q = g < 0 ? -9 : g % 5.5;
			m.uniforms.golf.value = q < 0 ? -9 : -1 + q * 3.6;
			for (const l of L) {
				const d = (R.r0 + R.r1) / 2,
					b = q < 0 ? 0 : exp(-pow2((d + 1 - q * 3.6) * 1.1));
				l.q.position.z = b * 0.55 + 0.07 * sin(t * 1.4 + l.h * 2 + i) * k;
			}
		});
		const u = klem((t - 1.15) / 0.7),
			q = g < 0 ? 0 : g % 5.5;
		e.visible = u > 0;
		e.position.set(0, 0.12 + (1 - uitk(u)) * 6 + 0.06 * sin(t * 1.6), 0.9);
		e.scale.setScalar(
			1 +
				(g < 0 ? 0 : 0.16 * exp(-5 * q) * sin(PI * min(1, q * 5))) +
				(u >= 1 ? 0.18 * exp(-7 * (t - 1.85)) * sin(18 * (t - 1.85)) : 0)
		);
		e.rotation.y = 0.32 * sin(t * 0.7) + (1 - uitk(u)) * 5;
		e.rotation.x = -0.16;
		em.uniforms.gloed.value = g < 0 ? 0 : 0.5 * exp(-5 * q);
		em.uniforms.golf.value = -9;
		veeg.material.uniforms.tijd.value = t;
		veeg.material.uniforms.k.value = 0.5 * ss(0.8, 2.2, t);
		achter.forEach((a) => (a.material.uniforms.kracht.value = 0.13 * ss(0.3, 1.6, t)));
	}
	const pow2 = (x) => x * x;
	// Entree: de ringen draaien op en schieten een voor een langs je heen, het uitroepteken duikt de diepte in.
	function uit(a, { ver }) {
		const span = ss(0, 0.45, a);
		RING.forEach(({ g: rg, m }, i) => {
			const z = i % 2 ? -1 : 1,
				b = max(0, a - 0.55 - (2 - i) * 0.3),
				q = klem(b / 0.85);
			rg.rotation.z +=
				z * (-0.35 * span * (1 - ss(0.4, 0.8, a)) + 7 * pow2(max(0, a - 0.4)) * (1 + 0.25 * i));
			rg.position.z += -0.8 * span * (1 - q) + ver * 1.08 * q * q * q;
			rg.visible = q < 1;
			m.uniforms.gloed.value += 0.25 * span + 0.35 * q;
		});
		const w = max(0, a - 0.75),
			q = klem(w / 0.95);
		e.rotation.y += 9 * w * w;
		e.scale.multiplyScalar(max(0.0001, (1 + 0.18 * span) * (1 - q * q * q)));
		e.position.z += 1.2 * span * (1 - q) - 14 * q * q;
		e.position.y *= 1 - ss(0, 1, q);
		e.visible = q < 1;
		em.uniforms.gloed.value += 1.3 * q * q;
		const weg = 1 - ss(0.5, 1.5, a);
		veeg.material.uniforms.k.value *= 1 + 2 * span * weg;
		if (a > 1.3) veeg.material.uniforms.k.value *= 1 - ss(1.3, 1.9, a);
		achter.forEach((g) => (g.material.uniforms.kracht.value *= weg));
	}
	return { group, zet, uit, klaar: Promise.resolve(), kader: [12, 9.2], ymid: -0.35 };
}
