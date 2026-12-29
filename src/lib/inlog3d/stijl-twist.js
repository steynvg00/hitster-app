/* eslint-disable */
// @ts-nocheck
// Twist: elke letter is een lint dat zichzelf tekent. Rust: om de paar seconden loopt een volledige draai door het hele woord.
import {
	THREE,
	U,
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
	terug,
	RUIS,
	KLEUR,
	attr,
	gloedvlak
} from './stijl-gereed.js';
const W = [886, 305],
	P = (x, y, z = 0) => new THREE.Vector3((x - W[0]) / 100, (W[1] - y) / 100, z);
// middellijnen in pixels van twist-origineel.png op 1700 breed: x, y, diepte
const LINT = [
	{
		b: 0.98,
		start: 0.1,
		duur: 1.5,
		eind: [0.07, 0.09],
		p: [
			[655, 478, -0.62],
			[560, 470, -0.55],
			[475, 405, -0.1],
			[410, 285, 0.35],
			[345, 165, 0.3],
			[262, 133, 0],
			[212, 215, 0.1],
			[225, 345, 0.4],
			[232, 440, 0.4],
			[186, 497, 0.2],
			[143, 452, -0.15],
			[172, 385, -0.5],
			[285, 402, -0.62],
			[415, 300, -0.62],
			[520, 165, -0.5],
			[590, 103, 0],
			[622, 175, 0.3],
			[592, 320, 0.4],
			[600, 420, 0.4],
			[660, 474, 0.35],
			[775, 425, -0.1]
		]
	},
	{
		b: 0.86,
		start: 0.95,
		duur: 0.9,
		eind: [0.1, 0.2],
		p: [
			[835, 100, -0.1],
			[925, 108, -0.1],
			[985, 190, -0.25],
			[1025, 305, -0.4],
			[1070, 420, -0.2],
			[1140, 505, 0.05],
			[1225, 533, 0.05],
			[1310, 517, -0.2]
		]
	},
	{
		b: 0.9,
		start: 1.15,
		duur: 1,
		eind: [0.12, 0.14],
		p: [
			[1040, 425, -0.75],
			[985, 500, -0.45],
			[918, 495, 0.1],
			[900, 415, 0.35],
			[960, 325, 0.5],
			[1060, 250, 0.5],
			[1140, 175, 0.4],
			[1158, 122, 0.1],
			[1105, 135, -0.2],
			[1048, 205, -0.6]
		]
	},
	{
		b: 0.84,
		start: 1.55,
		duur: 0.8,
		eind: [0.2, 0.26],
		p: [
			[1178, 245, -0.1],
			[1212, 222, 0.05],
			[1238, 275, 0.2],
			[1215, 370, 0.25],
			[1248, 455, 0.25],
			[1322, 472, 0.2],
			[1368, 400, 0.1],
			[1358, 290, 0],
			[1368, 205, -0.1],
			[1405, 160, -0.2]
		]
	},
	{
		b: 0.86,
		start: 1.8,
		duur: 1,
		eind: [0.2, 0.16],
		p: [
			[1380, 492, -0.2],
			[1435, 508, -0.3],
			[1490, 475, -0.4],
			[1488, 385, -0.45],
			[1450, 290, -0.35],
			[1446, 195, -0.1],
			[1500, 120, 0.1],
			[1580, 122, 0.25],
			[1622, 200, 0.3],
			[1585, 285, 0.4],
			[1505, 345, 0.45],
			[1470, 425, 0.35]
		]
	}
];
const DOORSNEE = [
	[0.5, 0],
	[0.14, 0.24],
	[-0.2, 0.2],
	[-0.5, 0],
	[-0.14, -0.24],
	[0.2, -0.2]
];
function lint(d, i) {
	const cu = new THREE.CatmullRomCurve3(
			d.p.map((a) => P(...a)),
			false,
			'centripetal'
		),
		len = cu.getLength(),
		n = Math.round(len * 26),
		C = [],
		Sd = [],
		Nd = [],
		AB = [],
		NB = [],
		UF = [],
		E = [],
		I = [],
		pts = [];
	for (let j = 0; j <= n; j++) {
		const f = j / n,
			c = cu.getPointAt(f),
			t = cu.getTangentAt(f),
			s = new THREE.Vector3(t.y, -t.x, 0).normalize(),
			m = new THREE.Vector3().crossVectors(t, s).normalize();
		if (m.z < 0) m.negate();
		pts.push(c);
		const tp = sqrtk(min(ss2(f / d.eind[0]), ss2((1 - f) / d.eind[1])));
		DOORSNEE.forEach((a, k) => {
			const b = DOORSNEE[(k + 1) % 6],
				nx = (b[1] - a[1]) * 1.9,
				ny = a[0] - b[0],
				l = Math.hypot(nx, ny),
				z = nx * (a[0] + b[0]) + ny * (a[1] + b[1]) < 0 ? -1 : 1;
			for (const q of [a, b]) {
				C.push(c.x, c.y, c.z);
				Sd.push(s.x, s.y, s.z);
				Nd.push(m.x, m.y, m.z);
				AB.push(q[0] * d.b * tp, q[1] * d.b * tp);
				NB.push((z * nx) / l, (z * ny) / l);
				UF.push(f * len, f);
				E.push(q === a ? 0 : 1, k);
			}
			if (j < n) {
				const o = (j * 6 + k) * 2,
					p = o + 12;
				I.push(o, p, o + 1, o + 1, p, p + 1);
			}
		});
	}
	const g = new THREE.BufferGeometry();
	attr(g, 'position', C, 3);
	attr(g, 'zij', Sd, 3);
	attr(g, 'dik', Nd, 3);
	attr(g, 'ab', AB, 2);
	attr(g, 'nb', NB, 2);
	attr(g, 'uf', UF, 2);
	attr(g, 'e', E, 2);
	g.setIndex(I);
	g.userData = { cu, len };
	return g;
}
const ss2 = (x) => ss(0, 1, x),
	sqrtk = (x) => Math.pow(x, 0.6);
const FSL = `uniform float gloed,veeg;varying vec3 n,p,w,tg;varying vec2 q,e;${RUIS}${KLEUR}
void main(){vec3 N=normalize(n),V=normalize(-p),T=normalize(tg);N=normalize(N-V*min(0.,dot(N,V)-.02));float X=w.x/7.6;vec3 b=kl(X-.15*smoothstep(-.25,.1,X)*smoothstep(.5,.3,X)+.12*smoothstep(.6,.95,X));
 vec3 L=normalize(vec3(-.55,.6,.62)),H=normalize(L+V);float df=.5+.5*dot(N,L),th=dot(T,H),glans=pow(max(0.,1.-th*th),20.)*pow(max(0.,dot(N,H)),2.);
 float dr=ns(vec2((e.x+e.y*3.)*26.,q.x*1.1))*.6+ns(vec2((e.x+e.y*3.)*60.,q.x*2.3))*.4;
 float diep=mix(.22,1.,smoothstep(-.7,.3,w.z));vec3 c=b*(.03+1.35*pow(df,3.6))*(.8+.28*dr)*(.5+.85*smoothstep(.15,.8,ns(vec2(q.x*.75,e.y*2.3+4.))));
 c+=(b*1.9+vec3(.08,.03,.08))*glans*(.4+.7*dr)*.62;
 float r=min(e.x,1.-e.x),rand=smoothstep(fwidth(e.x)*1.6,0.,r);bool vlak=e.y>.5&&e.y<1.5||e.y>3.5&&e.y<4.5;c+=(b*1.3+.12)*rand*(vlak?.0:.5)*df;
 c*=diep;float v=exp(-pow((q.x-veeg)*.6,2.));c+=(b*1.2+.08)*v*.55+b*gloed;gl_FragColor=vec4(c,1.);}`;
const VSL = `attribute vec3 zij,dik;attribute vec2 ab,nb,uf,e;varying vec2 vE;uniform float groei,golf,zaad,tijd,af;varying vec3 n,p,w,tg;varying vec2 q;
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){vE=e;q=uf;float a=.62*sin(uf.x*.85+zaad)+.16*sin(uf.x*1.3-tijd*1.1+zaad)+6.28318*smoothstep(-2.6,2.6,golf-uf.x);
 float k=smoothstep(groei,groei-.09,uf.y)*smoothstep(af,af+.09,uf.y);vec2 m=r2(a)*ab*k,o=r2(a)*nb;vec3 v=position+zij*m.x+dik*m.y;v.y+=.05*sin(tijd*1.2+position.x*.8);
 n=normalMatrix*(zij*o.x+dik*o.y);tg=normalMatrix*cross(zij,dik);w=(modelMatrix*vec4(v,1.)).xyz;vec4 z=modelViewMatrix*vec4(v,1.);p=z.xyz;gl_Position=projectionMatrix*z;}`;
// zuurstok: strepen als lint om een taps lichaam
const FSS = `uniform float fase,gloed,groei;varying vec3 n,p,w,o;varying vec2 q;${RUIS}${KLEUR}
void main(){if(q.y<1.-groei)discard;vec3 N=normalize(n),V=normalize(-p);float a=atan(o.x,o.z),s=fract((a+fase)/3.14159-o.y*1.05),d=min(s,1.-s)*2.,ro=smoothstep(.40,.44,s)*smoothstep(1.,.96,s),lp=ro>.5?(s-.42)/.56:s/.42;
 N=normalize(N+vec3(.12,.55,0.)*(lp-.5)*(ro>.5?.9:.3));float df=.5+.5*dot(N,normalize(vec3(-.25,.75,.6))),st=ns(vec2(lp*16.,a*3.+o.y*3.));
 vec3 b=mix(vec3(.3,.0,.24),vec3(1.,.0,.3),ro);vec3 c=b*(.1+1.15*pow(df,2.2))*(.75+.45*st);float g=pow(max(0.,dot(N,normalize(vec3(-.15,.45,.88)))),18.);c+=vec3(1.,.55,.85)*g*.5;
 float rn=smoothstep(.035,.0,abs(s-.43))+smoothstep(.035,.0,1.-s);c+=vec3(1.,.35,.65)*rn*.5*df;c*=.35+.65*smoothstep(.0,.55,dot(normalize(n),V));c+=b*gloed;gl_FragColor=vec4(c,1.);}`;
const VSS = `varying vec3 n,p,w,o;varying vec2 q;void main(){o=position;q=uv;n=normalMatrix*normal;w=(modelMatrix*vec4(position,1.)).xyz;vec4 z=modelViewMatrix*vec4(position,1.);p=z.xyz;gl_Position=projectionMatrix*z;}`;
export function maakTwist() {
	const group = new THREE.Group(),
		PER = 6.5,
		delen = [];
	LINT.forEach((d, i) => {
		const g = lint(d, i),
			m = new THREE.Mesh(
				g,
				new THREE.ShaderMaterial({
					side: THREE.DoubleSide,
					uniforms: U({
						groei: 0,
						golf: -9,
						zaad: i * 1.9 + 0.4,
						tijd: 0,
						gloed: 0,
						veeg: -99,
						af: -1
					}),
					vertexShader: VSL.replace('varying vec2 vE;', '')
						.replace('attribute vec2 ab,nb,uf,e;', 'attribute vec2 ab,nb,uf,e;varying vec2 ee;')
						.replace('vE=e;', 'ee=e;'),
					fragmentShader: FSL.replace('varying vec2 q,e;', 'varying vec2 q,ee;')
						.replaceAll('e.x', 'ee.x')
						.replaceAll('e.y', 'ee.y')
						.replaceAll('eee.', 'ee.')
				})
			);
		m.frustumCulled = false;
		group.add(m);
		const kop = gloedvlak(
			group,
			['#ff2a90', '#c040ff', '#b050ff', '#3a80ff', '#30d0ff'][i],
			1.5,
			0
		);
		kop.renderOrder = 4;
		delen.push({ d, m, kop, ...g.userData });
	});
	const e = new THREE.Group();
	e.position.set((778 - W[0]) / 100, 0, 0.15);
	group.add(e);
	const mt = () =>
		new THREE.ShaderMaterial({
			uniforms: U({ fase: 0, gloed: 0, groei: 1 }),
			vertexShader: VSS,
			fragmentShader: FSS
		});
	const prof = [];
	for (let i = 0; i <= 60; i++) {
		const v = i / 60,
			y = -1.24 + v * 2.5,
			r = mix(0.3, 0.57, v),
			kap = min(
				Math.sqrt(klem(1 - Math.pow(klem(1 - v / 0.09), 2))),
				Math.sqrt(klem(1 - Math.pow(klem(1 - (1 - v) / 0.13), 2)))
			);
		prof.push(new THREE.Vector2(max(0.001, r * kap), y));
	}
	const stok = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), mt()),
		bal = new THREE.Mesh(new THREE.SphereGeometry(0.47, 64, 48), mt());
	stok.position.y = (W[1] - 198) / 100;
	stok.rotation.z = 0.035;
	bal.position.set(-0.12, (W[1] - 403) / 100, 0);
	e.add(stok, bal);
	const achter = [
		['#d01070', -5, 6.5],
		['#8020d0', 1, 6],
		['#0a40d0', 4.4, 5],
		['#0090c0', 6.6, 5]
	].map(([k, x, s]) => {
		const g = gloedvlak(group, k, s);
		g.position.x = x;
		return g;
	});
	function zet(t) {
		// terug naar heel, voor het geval uit() al eens liep
		for (const { m } of delen) m.material.uniforms.af.value = -1;
		stok.visible = true;
		e.position.x = (778 - W[0]) / 100;
		stok.material.uniforms.gloed.value = bal.material.uniforms.gloed.value = 0;
		const g = t - 3.2,
			p = g < 0 ? -1 : g % PER;
		let off = 0;
		for (const [i, { d, m, kop, cu, len }] of delen.entries()) {
			const u = m.material.uniforms,
				f = klem((t - d.start) / d.duur),
				k = 1 - Math.pow(1 - f, 1.8);
			u.groei.value = k * 1.1;
			u.tijd.value = t;
			const vs = [0, 0.9, 1, 1.5, 1.8][i],
				loop = p < 0 ? 0 : (p - 1.4 - vs) * (len / 1.5) - 2.6;
			u.golf.value = p < 0 ? -9 : loop;
			u.veeg.value = p < 0 ? -99 : loop;
			u.gloed.value = 0.5 * exp(-3 * max(0, t - d.start)) * (f > 0 ? 1 : 0);
			m.visible = f > 0;
			kop.visible = f > 0 && t < d.start + d.duur + 0.4;
			if (kop.visible) {
				cu.getPointAt(k, kop.position);
				kop.position.z += 0.5;
				kop.material.uniforms.kracht.value =
					1.1 * (1 - ss(d.duur * 0.8, d.duur + 0.35, t - d.start));
			}
		}
		const a = t - 0.75,
			q = p < 0 ? 0 : ss(1.9, 3.6, p) * 4 * PI;
		stok.scale.setScalar(max(0.001, terug(a / 0.55)));
		bal.scale.setScalar(max(0.001, terug((a - 0.3) / 0.45, 2.4)));
		stok.material.uniforms.fase.value = -t * 0.7 - q - 6 * (1 - uitk(a / 1.6));
		bal.material.uniforms.fase.value = t * 0.7 + q;
		stok.position.y = (W[1] - 198) / 100 + 0.04 * sin(t * 1.5);
		bal.position.y = (W[1] - 403) / 100 + 0.03 * sin(t * 1.5 + 1);
		achter.forEach(
			(x, i) => (x.material.uniforms.kracht.value = 0.15 * ss(0.3 + i * 0.4, 1.4 + i * 0.4, t))
		);
	}
	// Entree: een volle draai door het woord, dan lopen de linten achter hun eigen staart aan weg en
	// boort het uitroepteken zich uit tot een lijn, precies waar de pagina opengaat.
	function uit(a) {
		for (const [i, { d, m, kop, cu }] of delen.entries()) {
			const u = m.material.uniforms,
				q = klem((a - 0.35 - [0.1, 0.35, 0.1, 0.25, 0][i]) / (0.65 + d.duur * 0.25)),
				k = q * q * (2 - q);
			u.af.value = k > 0 ? mix(-0.09, 1.05, k) : -1;
			u.gloed.value += 0.35 * ss(0, 0.5, a);
			u.golf.value = u.veeg.value = -2.6 + a * 9;
			m.visible = q < 1;
			kop.visible = q > 0 && q < 1;
			if (kop.visible) {
				cu.getPointAt(klem(k), kop.position);
				kop.position.z += 0.5;
				kop.material.uniforms.kracht.value = 1.2 * ss(0, 0.1, q) * ss(1, 0.85, q);
			}
		}
		const w = 26 * a * a * 0.5,
			l = ss(1.05, 1.75, a),
			b = ss(0.7, 1.15, a);
		stok.material.uniforms.fase.value -= w;
		bal.material.uniforms.fase.value += w;
		stok.material.uniforms.gloed.value = bal.material.uniforms.gloed.value = 0.5 * b + 1.5 * l;
		const dun = mix(1 + 0.12 * b, 0.02, l);
		stok.scale.set(dun, 1 + 26 * l * l, dun);
		stok.position.y = mix(stok.position.y, 0, l);
		stok.visible = a < 1.85;
		bal.scale.setScalar(max(0.001, 1 - ss(0.95, 1.4, a)));
		bal.position.y += 0.7 * ss(0.95, 1.4, a);
		e.position.x = mix((778 - W[0]) / 100, 0, ss(0.5, 1.4, a));
		achter.forEach((g) => (g.material.uniforms.kracht.value *= 1 - ss(0.8, 1.6, a)));
	}
	return { group, zet, uit, klaar: Promise.resolve(), kader: [15.9, 5.6] };
}
