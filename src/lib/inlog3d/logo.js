/* eslint-disable */
// @ts-nocheck
// M!XUP-logo in 3D met openingsanimatie. Alles hangt alleen van de tijd t (seconden) af:
//   const L=maakLogo(); await L.klaar; scene.add(L.group); per beeld: L.zet(t); L.camera(cam,t);
// Eenheid: 100 px uit vormen.js = 1. Het logo is circa 14 breed en 5 hoog, midden op (0,0,0), kijkt naar +z.
import * as THREE from 'three';
import { tex as url } from './tex.js';
import { VORM, lijn, KADER } from './vormen.js';
export { THREE };
const { PI, sin, cos, exp, min, max, abs, pow } = Math,
	klem = (x, a = 0, b = 1) => min(b, max(a, x)),
	ss = (a, b, x) => {
		x = klem((x - a) / (b - a));
		return x * x * (3 - 2 * x);
	},
	mix = (a, b, k) => a + (b - a) * k;
const X = (x) => (x - 836) / 100,
	Y = (y) => (330 - y) / 100;

// ---- Draaiboek (seconden) ----
export const TIJD = {
	bal: 0.25,
	hurk: 0.85,
	sprong: 1.15,
	land: 1.8,
	draai: 1.85,
	worp: { M: 2.3, X: 2.62, U: 2.94, P: 3.26 },
	vlucht: 0.95,
	stop: 4.45,
	klaar: 5.2
};
const AS = [-2.06, 0],
	BALY = Y(498),
	BALR = 0.545,
	VOET = Y(414);
const SLOT = {
	// rusthouding: draai om y en x geeft dezelfde zichtbare zijkanten als in het logo
	M: { d: 0.86, ry: 0.13, rx: -0.25, kl: ['#ff1493', '#ff5cc0'] },
	X: { d: 0.8, ry: -0.03, rx: -0.23, kl: ['#b01cf0', '#7a5cff'] },
	U: { d: 0.86, ry: -0.23, rx: -0.25, kl: ['#1b6dff', '#38b6ff'] },
	P: { d: 0.86, ry: -0.2, rx: -0.25, kl: ['#00c8ff', '#4df3ff'] }
};

// ---- Geometrie: vlakken, lichtranden en zijkanten uit een omtrek ----
export function blok(v, D, ox, oy, B = 0.024) {
	let l = lijn(v.p).map(([x, y]) => new THREE.Vector2(X(x) - ox, Y(y) - oy));
	if (THREE.ShapeUtils.area(l) < 0) l.reverse();
	const n = l.length,
		nr = l.map((a, i) => {
			const b = l[(i + 1) % n];
			return new THREE.Vector2(b.y - a.y, a.x - b.x).normalize();
		});
	const hoek = (i) => nr[(i + n - 1) % n].dot(nr[i]) > 0.86,
		punt = l.map((a, i) => {
			const p = nr[(i + n - 1) % n],
				q = nr[i],
				m = p.clone().add(q).normalize();
			return a.clone().addScaledVector(m, -B / max(0.35, m.dot(q)));
		});
	const nv = (i, k) => {
		const j = (i + k) % n;
		return hoek(j) ? nr[(j + n - 1) % n].clone().add(nr[j]).normalize() : nr[i];
	};
	const K = v.kader || KADER(v),
		kx = X(K[0]) - ox,
		ky = Y(K[3]) - oy,
		kw = (K[2] - K[0]) / 100,
		kh = (K[3] - K[1]) / 100,
		h = D / 2,
		zk = v.kip || 0;
	const P = [],
		N = [],
		T = [],
		S = [],
		put = (a, z, nx, ny, nz, s, e) => {
			P.push(a.x, a.y, z + v.z - zk * (a.y - l[0].y + 1));
			N.push(nx, ny, nz);
			T.push((a.x - kx) / kw, (a.y - ky) / kh);
			S.push(s, e);
		};
	const tri = THREE.ShapeUtils.triangulateShape(punt, []);
	if (v.punt) {
		const c = punt.reduce((q, p) => q.add(p), new THREE.Vector2()).divideScalar(n); // kristal: voorvlak loopt naar een punt
		for (let i = 0; i < n; i++) {
			const a = punt[i],
				b = punt[(i + 1) % n],
				e = new THREE.Vector3(b.x - a.x, b.y - a.y, 0)
					.cross(new THREE.Vector3(c.x - a.x, c.y - a.y, v.punt))
					.normalize();
			for (const [p, z] of [
				[a, h],
				[b, h],
				[c, h + v.punt]
			])
				put(p, z, e.x, e.y, e.z, 0, 0);
		}
	}
	for (const [a, b, c] of tri) {
		if (!v.punt) for (const i of [a, b, c]) put(punt[i], h, 0, 0, 1, 0, 0);
		for (const i of [a, c, b]) put(punt[i], -h, 0, 0, -1, 0, 0);
	}
	for (let i = 0; i < n; i++) {
		const j = (i + 1) % n,
			a = nv(i, 0),
			b = nv(i, 1),
			fel = (q) => 0.3 + 0.7 * ss(-0.75, 0.25, q.y + 0.5 * abs(q.x)),
			ea = fel(a),
			eb = fel(b),
			q = 0.7071;
		for (const z of [1, -1]) {
			const V = [
				[punt[i], h * z, a, ea],
				[l[i], (h - B) * z, a, ea],
				[l[j], (h - B) * z, b, eb],
				[punt[j], h * z, b, eb]
			];
			for (const k of z > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
				const [p, zz, m, e] = V[k];
				put(p, zz, m.x * q, m.y * q, z * q, 1, z > 0 ? e : e * 0.55);
			}
		}
		const V = [
			[l[i], h - B, a],
			[l[i], B - h, a],
			[l[j], B - h, b],
			[l[j], h - B, b]
		];
		for (const k of [0, 1, 2, 0, 2, 3]) {
			const [p, zz, m] = V[k];
			put(p, zz, m.x, m.y, 0, 2, zz / D + 0.5);
		}
	}
	const g = new THREE.BufferGeometry(),
		f = (a, k) => new THREE.Float32BufferAttribute(a, k);
	g.setAttribute('position', f(P, 3));
	g.setAttribute('normal', f(N, 3));
	g.setAttribute('uv', f(T, 2));
	g.setAttribute('soort', f(S, 2));
	return g;
}

const RUIS = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;
// Studio: denkbeeldige lichtbakken. In rust valt er niets in het voorvlak, tijdens het draaien schieten ze erover.
const STUDIO = `float bak(vec3 r,vec3 d,float a,float b){return smoothstep(a,b,dot(r,normalize(d)));}
vec3 studio(vec3 r){float s=bak(r,vec3(-.75,.5,.45),.9,.96)*1.1+bak(r,vec3(.85,.25,.45),.93,.97)*.8;s+=smoothstep(.05,.0,abs(r.x*.8+r.y*.35-.62))*step(0.,r.z)*.7;return vec3(s)+vec3(.35,.06,.5)*max(0.,r.y)*.12;}`;
export const VS = `attribute vec2 soort;varying vec2 u,s;varying vec3 n,p,w;void main(){u=uv;s=soort;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*m;}`;
export const FS = `uniform sampler2D map;uniform float gloed,veeg;varying vec2 u,s;varying vec3 n,p,w;${RUIS}${STUDIO}
void main(){vec3 N=normalize(n),V=normalize(-p);float f=max(0.,dot(N,V));vec3 t=texture2D(map,u).rgb;float k=floor(s.x+.5);vec3 c;
 float lijn=exp(-pow((w.x+w.y*.35-veeg)*1.5,2.));
 if(k<.5){vec3 q=vec3(.4);float e=.012,dx=dot(texture2D(map,u+vec2(e,0.)).rgb-texture2D(map,u-vec2(e,0.)).rgb,q),dy=dot(texture2D(map,u+vec2(0.,e)).rgb-texture2D(map,u-vec2(0.,e)).rgb,q);vec3 M=normalize(N-vec3(dx,dy,0.)*.7);t=pow(t,vec3(1.12));c=t*(.3+.72*smoothstep(0.,.85,f))+studio(reflect(-V,M))*mix(vec3(1.),t*2.,.45)*.75;c+=(t+.25)*lijn*.7;}
 else if(k<1.5){vec3 wit=mix(t*1.5+.12,vec3(1.,.86,.98),.72);c=mix(t*.8,wit*1.25,s.y);c+=wit*lijn*2.;}
 else{float q=ns(vec2(u.x*46.+u.y*31.,s.y*1.6))*.6+ns(vec2(u.x*120.-u.y*90.,s.y*.8))*.4;c=t*t*.25+t*(.13+.75*pow(f,1.6))*(.72+.56*q);c*=.75+.35*s.y;c+=studio(reflect(-V,N))*(t+.15)*.55;}
 c+=(t+.12)*gloed;gl_FragColor=vec4(c,1.);}`;
const BALFS = `uniform float gloed,veeg;varying vec2 u;varying vec3 n,p,w;${RUIS}${STUDIO}
void main(){vec3 N=normalize(n),V=normalize(-p);float f=max(0.,dot(N,V));vec3 a=vec3(1.,.0,.2),b=vec3(1.,.02,.36);vec3 c=mix(a,b,smoothstep(-.7,.8,N.y+N.x*.3));
 c*=.62+.5*smoothstep(0.,.9,f);c*=.94+.1*ns(vec2(atan(N.x,N.z)*3.,N.y*5.));float g=pow(max(0.,dot(N,normalize(vec3(.02,.5,.86)))),42.);c+=vec3(1.,.75,.92)*g*.95+vec3(.9,.1,.5)*pow(max(0.,dot(N,normalize(vec3(.0,.5,.86)))),7.)*.28;
 c+=vec3(1.,.4,.7)*smoothstep(.02,.0,abs(length(N.xy-vec2(0.,.04))-.64))*.18;c=mix(c,vec3(1.35,.95,1.2),smoothstep(.33,.22,f));c+=vec3(1.,.4,.8)*(gloed+exp(-pow((w.x-veeg)*1.5,2.))*.5);gl_FragColor=vec4(c,1.);}`;
const LVS = `varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const licht = (uniforms, f, o = {}) =>
	new THREE.ShaderMaterial({
		uniforms,
		vertexShader: LVS,
		fragmentShader: `varying vec2 u;varying vec3 w;${RUIS}${f}`,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
		blending: THREE.AdditiveBlending,
		...o
	});
export const U = (o) =>
	Object.fromEntries(
		Object.entries(o).map(([k, v]) => [
			k,
			{ value: typeof v === 'string' ? new THREE.Color(v) : v }
		])
	);

// Ringen om het uitroepteken: losse geschilderde cirkelbanen in één plat vlak
const ring = (k1, k2, zaad, n, voor = 1) => {
	const m = licht(
		U({ a: k1, b: k2, voor, tijd: 0, kracht: 1, zaad }),
		`uniform vec3 a,b;uniform float tijd,kracht,zaad,voor;
 void main(){float r=length(w.xy),q=atan(w.y,w.x);vec3 c=vec3(0.);float A=0.;for(int i=0;i<${n};i++){float f=float(i),h=h1(f+zaad),R=i==0?1.:.66+.52*h1(f*3.1+zaad),d=(r-R-.02*sin(q*2.+f*2.+zaad))/(i==0?.017:.004+.011*h);
  float ph=q+tijd*(1.1+1.6*h)+h*40.,g=pow(.5+.5*sin(ph),i==0?.7:2.2)*(i==0?1.:.5);float s=exp(-d*d)*g;c+=mix(a,b,pow(.5+.5*sin(ph*1.+1.),3.)*(i==0?1.:.4))*s*(i==0?1.35:.8);}
  float nev=exp(-pow((r-.95)/.16,2.))*.1*(.4+.6*ns(vec2(q*3.+tijd*3.,r*26.)));gl_FragColor=vec4((c+a*nev)*kracht*mix(voor,1.,smoothstep(-.55,.25,w.y)),1.);}`
	);
	return new THREE.Mesh(new THREE.RingGeometry(0.55, 1.3, 160, 1), m);
};
// Penseelveeg langs punten in logo-pixels
function veeg(punten, br, kl, k2 = kl, z = -0.15) {
	const cu = new THREE.CatmullRomCurve3(punten.map(([x, y]) => new THREE.Vector3(X(x), Y(y), 0))),
		n = 48,
		P = [],
		T = [],
		I = [];
	for (let i = 0; i <= n; i++) {
		const u = i / n,
			p = cu.getPointAt(u),
			t = cu.getTangentAt(u);
		for (const s of [-1, 1]) {
			P.push(p.x - (t.y * s * br) / 2, p.y + (t.x * s * br) / 2, z);
			T.push(u, s * 0.5 + 0.5);
		}
		if (i < n) {
			const a = i * 2;
			I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
	g.setIndex(I);
	const m = new THREE.Mesh(
		g,
		licht(
			U({ a: kl, b: k2, open: 0, kracht: 1, tijd: 0, zaad: punten[0][0] * 0.37 + br * 9 }),
			`uniform vec3 a,b;uniform float open,kracht,tijd,zaad;
  void main(){float e=smoothstep(0.,.22,u.x)*smoothstep(1.,.55,u.x),s=0.;for(int i=0;i<6;i++){float f=float(i),h=h1(f+zaad),v=.12+.76*h1(f*2.3+zaad),d=(u.y-v-.05*sin(u.x*4.+h*6.))/(i==0?.045:.018+.03*h);
   s+=exp(-d*d)*(i==0?1.:.5*h)*smoothstep(h*.35,h*.35+.2,u.x)*smoothstep(1.-h*.3,.7-h*.3,u.x);}
   s+=exp(-pow((u.y-.5)*3.6,2.))*.16;float kop=smoothstep(open,open-.12,u.x)*(1.+2.5*exp(-pow((u.x-open)*7.,2.))*step(open,1.2));
   gl_FragColor=vec4(mix(a,b,u.x)*s*e*kop*kracht*(.8+.2*sin(tijd*1.3+zaad)),1.);}`
		)
	);
	m.renderOrder = -1;
	return m;
}

export function maakLogo() {
	const group = new THREE.Group(),
		laad = new THREE.TextureLoader(),
		wacht = [],
		R = {};
	const tex = (n) => {
		const t = laad.load(
			url(n + '.webp'),
			() => {},
			undefined,
			() => {}
		);
		wacht.push(
			new Promise((ok, nee) => {
				laad.load(url(n + '.webp'), ok, undefined, nee);
			})
		);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 8;
		return t;
	};
	const mat = (n) =>
		new THREE.ShaderMaterial({
			uniforms: U({ map: tex(n), gloed: 0, veeg: -99 }),
			vertexShader: VS,
			fragmentShader: FS
		});
	const zetU = (o, k, v) =>
		o.traverse((m) => {
			const u = m.material?.uniforms?.[k];
			if (u) u.value = v;
		});

	// Uitroepteken
	const as = new THREE.Group(),
		kantel = new THREE.Group(),
		stok = new THREE.Group(),
		bal = new THREE.Mesh(
			new THREE.SphereGeometry(BALR, 72, 48),
			new THREE.ShaderMaterial({
				uniforms: U({ gloed: 0, veeg: -99 }),
				vertexShader: VS.replace(
					'attribute vec2 soort;varying vec2 u,s;',
					'varying vec2 u;'
				).replace('s=soort;', ''),
				fragmentShader: BALFS
			})
		);
	as.position.set(AS[0], 0, 0);
	group.add(as);
	as.add(kantel);
	kantel.add(stok, bal);
	stok.add(new THREE.Mesh(blok(VORM.E[0], 0.92, AS[0] + 0.0, VOET, 0.034), mat('E')));
	// Letters
	for (const n of 'MXUP') {
		const s = SLOT[n],
			k = VORM[n].map(KADER),
			x0 = min(...k.map((a) => a[0])),
			x1 = max(...k.map((a) => a[2])),
			y0 = min(...k.map((a) => a[1])),
			y1 = max(...k.map((a) => a[3])),
			ox = X((x0 + x1) / 2),
			oy = Y((y0 + y1) / 2),
			g = new THREE.Group();
		for (const v of VORM[n]) g.add(new THREE.Mesh(blok(v, s.d, ox, oy), mat(v.t)));
		group.add(g);
		R[n] = { g, ox, oy, s };
	}
	// Ringen
	const kap = ring('#ff1f8f', '#ffb8f4', 3.3, 9, 0.12),
		gordel = ring('#ff2fc0', '#e6a8ff', 7.7, 8),
		onder = ring('#ff1f78', '#ff6ab8', 1.9, 8);
	const ringG = new THREE.Group();
	ringG.position.set(X(628), 0, 0);
	group.add(ringG);
	for (const [r, y, s, h] of [
		[kap, Y(150), 1.36, 0.62],
		[gordel, Y(336), 1.24, 0.36],
		[onder, Y(512), 0.9, 0.52]
	]) {
		r.position.y = y;
		r.rotation.x = -PI / 2 + h;
		r.scale.setScalar(s);
		r.userData = { s, h, y };
		ringG.add(r);
	}
	// Wervel tijdens het draaien
	const wervel = new THREE.Mesh(
		new THREE.CylinderGeometry(1.25, 0.72, 3.7, 72, 1, true),
		licht(
			U({ tijd: 0, kracht: 0 }),
			`uniform float tijd,kracht;void main(){float q=u.x*6.2832,s=pow(ns(vec2(u.y*30.+sin(q+tijd*9.)*1.2,cos(q-tijd*14.)*1.2+4.)),4.)*1.5+pow(.5+.5*sin(q*2.-tijd*16.+u.y*9.),14.)*.35;gl_FragColor=vec4(mix(vec3(1.,.04,.42),vec3(.65,.2,1.),u.y)*s*smoothstep(0.,.25,u.y)*smoothstep(1.,.7,u.y)*kracht,1.);}`
		)
	);
	wervel.position.set(AS[0], 0.55, 0);
	group.add(wervel);
	// Penseelvegen uit het origineel
	const r1 = '#ff2a8c',
		r2 = '#c01878',
		p1 = '#7a2bd8',
		b1 = '#1c5cff',
		c1 = '#0fa6e0',
		V = [];
	const vg = (bij, ...a) => {
		const m = veeg(...a);
		m.userData.bij = bij;
		V.push(m);
		group.add(m);
	};
	vg(
		'M',
		[
			[125, 268],
			[180, 250],
			[245, 240]
		],
		0.3,
		r1
	);
	vg(
		'M',
		[
			[122, 238],
			[180, 222],
			[232, 208]
		],
		0.34,
		r2
	);
	vg(
		'M',
		[
			[146, 300],
			[160, 390],
			[176, 470]
		],
		0.24,
		r1
	);
	vg(
		'M',
		[
			[132, 370],
			[146, 440],
			[168, 500]
		],
		0.24,
		r2
	);
	vg(
		'M',
		[
			[304, 250],
			[345, 212],
			[392, 190]
		],
		0.26,
		r1
	);
	vg(
		'M',
		[
			[398, 216],
			[430, 238],
			[458, 278]
		],
		0.3,
		r1
	);
	vg(
		'M',
		[
			[500, 400],
			[520, 440],
			[545, 488]
		],
		0.32,
		r1
	);
	vg(
		'M',
		[
			[200, 470],
			[226, 548],
			[292, 592]
		],
		0.26,
		r1
	);
	vg(
		'M',
		[
			[455, 500],
			[485, 526],
			[492, 570]
		],
		0.3,
		r2
	);
	vg(
		'M',
		[
			[340, 502],
			[380, 500],
			[425, 482]
		],
		0.2,
		r2
	);
	vg(
		'X',
		[
			[722, 440],
			[762, 392],
			[806, 352]
		],
		0.28,
		r1
	);
	vg(
		'X',
		[
			[752, 492],
			[820, 478],
			[866, 446]
		],
		0.24,
		'#ff2fae',
		p1
	);
	vg(
		'X',
		[
			[772, 522],
			[830, 508],
			[880, 476]
		],
		0.3,
		r2,
		p1
	);
	vg(
		'X',
		[
			[902, 192],
			[950, 180],
			[1010, 204]
		],
		0.3,
		p1
	);
	vg(
		'X',
		[
			[935, 340],
			[985, 400],
			[1015, 455]
		],
		0.26,
		'#4a22c8'
	);
	vg(
		'U',
		[
			[975, 462],
			[1040, 510],
			[1120, 540],
			[1200, 540],
			[1275, 505]
		],
		0.3,
		'#d873ff',
		'#2a63ff'
	);
	vg(
		'U',
		[
			[985, 492],
			[1060, 545],
			[1150, 568],
			[1240, 552]
		],
		0.26,
		p1,
		b1
	);
	vg(
		'U',
		[
			[1045, 212],
			[1095, 226],
			[1150, 252]
		],
		0.36,
		'#8a5cff',
		b1
	);
	vg(
		'U',
		[
			[1195, 252],
			[1240, 247],
			[1300, 250]
		],
		0.2,
		b1
	);
	vg(
		'P',
		[
			[1282, 196],
			[1360, 176],
			[1450, 184],
			[1522, 234],
			[1550, 310],
			[1535, 385]
		],
		0.2,
		c1,
		'#35dfff'
	);
	vg(
		'P',
		[
			[1395, 162],
			[1500, 184],
			[1568, 262],
			[1575, 350],
			[1535, 425]
		],
		0.34,
		'#0b5f9a',
		c1
	);
	vg(
		'P',
		[
			[1318, 222],
			[1290, 232],
			[1262, 250]
		],
		0.3,
		'#3fe4ff',
		c1
	);
	vg(
		'P',
		[
			[1282, 506],
			[1350, 520],
			[1430, 484]
		],
		0.34,
		c1,
		'#0b5f9a'
	);
	vg(
		'P',
		[
			[1410, 440],
			[1480, 436],
			[1545, 396]
		],
		0.18,
		c1
	);
	vg(
		'P',
		[
			[1262, 470],
			[1272, 430],
			[1290, 392]
		],
		0.24,
		'#0b6fa8'
	);
	// Lichtspoor achter elke geworpen letter
	const SN = 40,
		spoor = {};
	for (const n of 'MXUP') {
		const g = new THREE.BufferGeometry(),
			I = [],
			T = [];
		g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SN + 1) * 6), 3));
		for (let i = 0; i <= SN; i++) {
			T.push(i / SN, 0, i / SN, 1);
			if (i < SN) {
				const a = i * 2;
				I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
		}
		g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
		g.setIndex(I);
		const m = new THREE.Mesh(
			g,
			licht(
				U({ a: SLOT[n].kl[0], b: SLOT[n].kl[1], kracht: 0, zaad: n.charCodeAt(0) }),
				`uniform vec3 a,b;uniform float kracht,zaad;void main(){float s=.0,m=1.-abs(u.y*2.-1.);for(int i=0;i<7;i++){float f=float(i),v=.08+.84*h1(f*1.7+zaad),d=(u.y-v)/(.012+.035*h1(f+zaad));s+=exp(-d*d)*(.35+.65*h1(f*5.+zaad));}s+=.22*m;gl_FragColor=vec4(mix(a,b,u.x)*s*pow(u.x,1.6)*smoothstep(1.,.9,u.x)*kracht,1.);}`
			)
		);
		m.frustumCulled = false;
		group.add(m);
		spoor[n] = m;
	}
	// Vonken
	const vp = [],
		vv = [],
		vt = [],
		vk = [];
	let zd = 7;
	const rnd = () => {
		zd = (zd * 16807) % 2147483647;
		return zd / 2147483647;
	};
	const vonk = (n, t, p, f, kl) => {
		const c = new THREE.Color();
		for (let i = 0; i < n; i++) {
			vp.push(...p);
			vv.push(...f());
			vt.push(t + rnd() * 0.05, 0.45 + rnd() * 0.75, 0.5 + rnd());
			c.set(kl[(rnd() * kl.length) | 0]);
			vk.push(c.r, c.g, c.b);
		}
	};
	const rond =
		(k, op = 0) =>
		() => {
			const a = rnd() * 6.283,
				b = rnd() * 2 - 1,
				s = k * (0.3 + rnd() * 0.7),
				q = Math.sqrt(1 - b * b);
			return [cos(a) * q * s, b * s + op, sin(a) * q * s];
		};
	vonk(26, TIJD.bal, [AS[0], BALY, 0], rond(2.4), ['#ff5cb0', '#ffffff', '#ff1f78']);
	vonk(
		80,
		TIJD.sprong,
		[AS[0], BALY + 0.3, 0],
		() => {
			const a = rnd() * 6.283,
				s = 0.5 + rnd() * 2.2;
			return [cos(a) * s, 3 + rnd() * 6, sin(a) * s];
		},
		['#ff1f8f', '#ffa6e6', '#ffffff']
	);
	vonk(
		46,
		TIJD.land,
		[AS[0], VOET - 0.1, 0],
		() => {
			const a = rnd() * 6.283,
				s = 2 + rnd() * 4;
			return [cos(a) * s, rnd() * 1.4, sin(a) * s];
		},
		['#ff1f8f', '#ffb8f4']
	);
	for (const n of 'MXUP') {
		const s = n === 'M' ? -1 : 1,
			k = [...SLOT[n].kl, '#ffffff'];
		vonk(
			44,
			TIJD.worp[n] + 0.06,
			[AS[0], 0.7, 0.2],
			() => [s * (2 + rnd() * 6), (rnd() - 0.4) * 4, (rnd() - 0.4) * 5],
			k
		);
		vonk(26, TIJD.worp[n] + TIJD.vlucht * 0.62, [R[n].ox, R[n].oy, 0.2], rond(3), k);
	}
	vonk(
		110,
		TIJD.stop,
		[0, 0, -0.3],
		() => [(rnd() - 0.5) * 17, (rnd() - 0.5) * 6, (rnd() - 0.2) * 3],
		['#ff1f8f', '#9a5cff', '#38b6ff', '#4df3ff']
	);
	const vg3 = new THREE.BufferGeometry(),
		fa = (a, k) => new THREE.Float32BufferAttribute(a, k);
	vg3.setAttribute('position', fa(vp, 3));
	vg3.setAttribute('v', fa(vv, 3));
	vg3.setAttribute('l', fa(vt, 3));
	vg3.setAttribute('k', fa(vk, 3));
	const vonken = new THREE.Points(
		vg3,
		new THREE.ShaderMaterial({
			uniforms: U({ t: 0, h: 500 }),
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			vertexShader: `attribute vec3 v,l,k;uniform float t,h;varying vec4 c;void main(){float d=t-l.x,q=d/l.y;vec3 p=position+v*(1.-exp(-2.6*max(d,0.)))/2.6-vec3(0.,1.3*d*d,0.);c=vec4(k,d<0.||q>1.?0.:(1.-q)*(1.-q));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=c.a>0.?max(1.5,.055*l.z*(1.-.5*q)*h/gl_Position.w*projectionMatrix[1][1]):0.;}`,
			fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(c.a<=0.||d>1.)discard;gl_FragColor=vec4(c.rgb*1.8+.3,1.)*c.a*pow(1.-d,1.5)*1.6;}`
		})
	);
	vonken.frustumCulled = false;
	group.add(vonken);
	// Gloed en schokgolf
	const gloed = (kl, s, voor) => {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(1, 1),
			licht(
				U({ a: kl, kracht: 0 }),
				'uniform vec3 a;uniform float kracht;void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(a*pow(max(0.,1.-d),2.2)*kracht,1.);}',
				{ depthTest: !voor }
			)
		);
		m.scale.setScalar(s);
		m.renderOrder = -3;
		group.add(m);
		return m;
	};
	const halo = gloed('#ff1470', 5),
		flits = gloed('#ff2a90', 5, true);
	flits.renderOrder = 5;
	const lagen = [
		['#d01070', X(330), 6.4],
		['#8020d0', X(885), 5.4],
		['#1040d0', X(1150), 5.2],
		['#0090c0', X(1410), 5.4]
	].map(([k, x, s]) => {
		const g = gloed(k, s);
		g.position.set(x, 0, -1.4);
		return g;
	});
	const golf = [0, 1].map(() => {
		const m = new THREE.Mesh(
			new THREE.RingGeometry(0.01, 1, 96, 1),
			licht(
				U({ kracht: 0 }),
				'uniform float kracht;void main(){float r=length(w.xy);gl_FragColor=vec4(vec3(1.,.25,.7)*(exp(-pow((r-.93)/.022,2.))*1.4+pow(r,9.)*.35*step(r,.93))*kracht,1.);}'
			)
		);
		m.rotation.x = -PI / 2;
		m.position.set(AS[0], BALY + 0.05, 0);
		group.add(m);
		return m;
	});

	// ---- Beweging ----
	const veer = (t, w = 14, d = 6) =>
			t <= 0 ? 0 : 1 - exp(-d * t) * (cos(w * t) + (d / w) * sin(w * t)),
		terug = (u, s = 1.25) => {
			u = klem(u) - 1;
			return 1 + (s + 1) * u * u * u + s * u * u;
		},
		uitk = (u) => 1 - pow(1 - klem(u), 3);
	// toerental als trapezium: op gang komen, doordraaien, uitlopen; eindigt precies aan de voorkant
	const TOER = 4,
		draai = (t) => {
			const T = TIJD.stop - TIJD.draai,
				u = klem((t - TIJD.draai) / T),
				a = 0.2,
				b = 0.36,
				v = 1 / (1 - a / 2 - b / 2);
			const s =
				u < a
					? (v * u * u) / (2 * a)
					: u < 1 - b
						? v * (u - a / 2)
						: 1 - (v * (1 - u) * (1 - u)) / (2 * b);
			const n = t - TIJD.stop;
			return (
				-0.17 +
				2 * PI * TOER * s +
				2 * PI * uitk((t - TIJD.sprong) / 0.72) -
				(n > 0 ? 0.16 * exp(-5 * n) * sin(9 * n) : 0)
			);
		};
	const toerental = (t) => ss(TIJD.draai, TIJD.draai + 0.45, t) * ss(TIJD.stop, TIJD.stop - 0.8, t);
	const baan = (n, t, uit) => {
		const q = R[n],
			u = klem((t - TIJD.worp[n]) / TIJD.vlucht),
			links = n === 'M',
			eind = links ? -PI / 2 : PI / 2,
			a = eind - 2.3 * pow(1 - uitk(u), 1.15),
			r = abs(q.ox - AS[0]) * terug(u, 1.1);
		return uit.set(
			AS[0] + sin(a) * r,
			mix(0.75, q.oy, uitk(u)) + sin(PI * u) * 0.55 * (1 - u * 0.4),
			cos(a) * r * 0.8
		);
	};
	const H = new THREE.Vector3();
	function zet(t) {
		const rust = ss(TIJD.stop, TIJD.klaar + 0.6, t),
			tr = toerental(t),
			dr = draai(t),
			stil = api.stil ? 0 : 1;
		// bal
		const op = veer(t - TIJD.bal, 15, 6.5),
			hurk =
				ss(TIJD.hurk, TIJD.sprong - 0.03, t) * (1 - ss(TIJD.sprong - 0.03, TIJD.sprong + 0.05, t)),
			na = t - TIJD.sprong,
			nl = t - TIJD.land;
		let sy =
			1 -
			0.36 * hurk +
			(na > 0 ? 0.34 * exp(-5.5 * na) * sin(17 * na) : 0) -
			(nl > 0 ? 0.4 * exp(-7 * nl) * sin(16 * nl + 0.3) : 0);
		sy = max(0.45, sy);
		const sx = 1 / Math.sqrt(sy);
		bal.scale.set(sx * op, sy * op, sx * op).addScalar(1e-4);
		bal.position.y = BALY - BALR * (1 - sy) * 0.8 + rust * stil * 0.02 * sin(t * 1.7);
		// stok: springt uit de bal, hangt even, landt en veert na
		const us = klem(na / (TIJD.land - TIJD.sprong)),
			hoog = us < 1 ? mix(BALY, VOET, ss(0, 0.45, us)) + 4 * 0.95 * us * (1 - us) : VOET;
		const plof = nl > 0 ? -0.24 * exp(-6 * nl) * sin(17 * nl) : 0,
			rek = (us > 0 && us < 1 ? 0.26 * sin(PI * klem(us * 1.7)) * (us < 0.59 ? 1 : 0) : 0) + plof,
			groei = na <= 0 ? 0 : ss(0, 0.3, us);
		stok.visible = na > 0;
		stok.position.y = hoog + rust * stil * 0.03 * sin(t * 1.7 + 0.6);
		stok.scale.set(
			max(0.001, mix(0.12, 1, groei) * (1 - rek * 0.45)),
			max(0.001, mix(0.04, 1, ss(0, 0.24, us)) * (1 + rek)),
			max(0.001, mix(0.12, 1, groei) * (1 - rek * 0.45))
		);
		as.rotation.y = dr;
		// slingeren tijdens het draaien, met een terugslag per worp
		let kx = 0,
			flitsk = 0;
		for (const n of 'MXUP') {
			const d = t - TIJD.worp[n];
			if (d > 0 && d < 1.2) {
				const e = exp(-7 * d);
				kx += (n === 'M' ? -1 : 1) * 0.13 * e * sin(13 * d);
				flitsk += exp(-11 * d);
			}
		}
		group.children[0].rotation.set(tr * 0.07 * sin(dr * 0.5), dr, 0, 'YXZ');
		as.rotation.z = 0;
		kantel.rotation.set(0, 0, 0);
		as.position.x = AS[0] - kx * 0.7;
		as.rotation.order = 'ZYX';
		as.rotation.set(tr * 0.07 * sin(dr * 0.5), dr, kx + tr * 0.05 * cos(dr * 0.5));
		zetU(
			as,
			'gloed',
			tr * 0.03 +
				flitsk * 0.3 +
				(na > 0 ? 0.8 * exp(-6 * na) : 0) +
				hurk * 0.35 +
				0.5 * exp(-5 * max(0, t - TIJD.bal)) * (t > TIJD.bal ? 1 : 0)
		);
		// letters
		for (const n of 'MXUP') {
			const q = R[n],
				t0 = TIJD.worp[n],
				u = (t - t0) / TIJD.vlucht;
			q.g.visible = u > 0;
			const w = spoor[n].material.uniforms;
			w.kracht.value = u > 0 ? ss(0, 0.12, u) * (1 - ss(0.72, 1.25, u)) * 1.1 : 0;
			spoor[n].visible = w.kracht.value > 0.003;
			if (u <= 0) continue;
			baan(n, t, q.g.position);
			const k = 1 - uitk(u * 1.02),
				z = n === 'M' ? -1 : 1,
				b = t - t0 - TIJD.vlucht * 0.8,
				s = mix(0.1, 1, ss(0, 0.55, u)),
				v = b > 0 ? 0.085 * exp(-6 * b) * sin(15 * b) : 0;
			q.g.rotation.set(q.s.rx - k * 3.1, q.s.ry + k * 7.4 * 1, k * 2.2 * -z + v * 1.4 * z);
			q.g.scale.set(s * (1 + v), s * (1 - v), s);
			if (rust > 0 && stil) {
				const f = q.ox * 0.9;
				q.g.position.y += rust * 0.035 * sin(t * 1.3 + f);
				q.g.rotation.y += rust * 0.035 * sin(t * 0.9 + f);
				q.g.rotation.x += rust * 0.02 * sin(t * 1.1 + f);
			}
			zetU(q.g, 'gloed', 0.55 * exp(-4.5 * (t - t0)) + (b > 0 ? 0.4 * exp(-8 * b) : 0));
			if (spoor[n].visible) {
				const p = spoor[n].geometry.attributes.position;
				for (let i = 0; i <= SN; i++) {
					baan(n, t - (1 - i / SN) * 0.34, H);
					const br =
						0.75 *
						ss(0, 0.5, (t - (1 - i / SN) * 0.34 - t0) / TIJD.vlucht) *
						(0.25 + (0.75 * i) / SN);
					p.setXYZ(i * 2, H.x, H.y - br, H.z);
					p.setXYZ(i * 2 + 1, H.x, H.y + br, H.z);
				}
				p.needsUpdate = true;
			}
		}
		// lichtveeg na afloop en daarna om de zes seconden
		const na2 = t - TIJD.stop - 0.1,
			lv =
				na2 < 0
					? -99
					: na2 < 1.4
						? mix(-9, 10, na2 / 1.1)
						: stil
							? mix(-9, 40, ((na2 - 1.4) % 6.5) / 2.9 - 1.24)
							: -99;
		zetU(group, 'veeg', lv);
		// ringen
		const rk = [
				[kap, ss(TIJD.land, TIJD.land + 0.5, t)],
				[gordel, ss(TIJD.land + 0.1, TIJD.land + 0.6, t)],
				[onder, ss(TIJD.bal, TIJD.bal + 0.6, t)]
			],
			loop = t * 0.8 * stil + dr * 0.55;
		for (const [r, k] of rk) {
			const d = r.userData,
				m = r.material.uniforms;
			m.tijd.value = loop;
			m.kracht.value = k * (0.85 + tr * 0.9);
			r.scale.setScalar(d.s * mix(0.35, 1, veer(k * 1.2, 7, 4)) * (1 + tr * 0.1 + flitsk * 0.12));
			r.rotation.y = stil * 0.05 * sin(t * 0.8 + d.y);
			r.rotation.x = -PI / 2 + d.h + stil * 0.03 * sin(t * 0.63 + d.y);
			r.visible = k > 0;
		}
		wervel.visible = tr > 0.01;
		wervel.material.uniforms.kracht.value = tr * 0.42;
		wervel.material.uniforms.tijd.value = t;
		for (const v of V) {
			const d = t - TIJD.worp[v.userData.bij] - TIJD.vlucht * 0.62,
				m = v.material.uniforms;
			v.visible = d > 0;
			m.open.value = klem(d / 0.6) * 1.35;
			m.tijd.value = t * stil;
			m.kracht.value = 1.5 + 1.6 * exp(-3 * max(0, d));
		}
		vonken.material.uniforms.t.value = t;
		vonken.visible = t < TIJD.stop + 1.6;
		halo.position.set(AS[0], mix(BALY, 0.3, ss(TIJD.sprong, TIJD.land, t)), -1.2);
		halo.scale.setScalar(mix(3.4, 6.5, ss(TIJD.sprong, TIJD.land, t)));
		halo.material.uniforms.kracht.value = op * (0.2 + tr * 0.2 + hurk * 0.25);
		flits.position.set(AS[0], na < 0.3 ? BALY + 0.2 : 0.7, 1);
		const fl =
			(t > TIJD.bal - 0.12 ? 0.9 * exp(-pow((t - TIJD.bal) / 0.12, 2)) : 0) +
			(na > 0 ? 0.9 * exp(-9 * na) : 0) +
			flitsk * 0.2;
		flits.material.uniforms.kracht.value = fl;
		flits.visible = fl > 0.004;
		lagen.forEach(
			(g, i) =>
				(g.material.uniforms.kracht.value = 0.17 * ss(0, 0.5, t - TIJD.worp['MXUP'[i]] - 0.4))
		);
		golf.forEach((g, i) => {
			const d = t - [TIJD.sprong, TIJD.land][i];
			g.visible = d > 0 && d < 0.9;
			g.scale.setScalar(0.3 + 4.6 * uitk(d / 0.9));
			g.material.uniforms.kracht.value = 1.1 * pow(1 - klem(d / 0.9), 2);
		});
	}
	// ---- Camera: dicht op de bal, mee omhoog, dan achteruit tot het hele logo past ----
	function camera(cam, t, gier = 0, knik = 0) {
		const a = cam.aspect,
			tg = Math.tan((cam.fov * PI) / 360),
			heel = max(7.9 / tg / a, 3.5 / tg),
			dicht = max(3.1 / tg / a, 2.5 / tg),
			midden = max(4.3 / tg / a, 3.75 / tg);
		const k1 = ss(TIJD.hurk - 0.05, TIJD.sprong + 0.12, t),
			k2 = ss(TIJD.worp.M - 0.1, TIJD.worp.P + 0.75, t);
		const d =
				mix(mix(dicht, midden, min(1, k1 * 1.25)), heel, k2) *
				(1 - 0.05 * ss(TIJD.hurk, TIJD.sprong, t) * (1 - k1)),
			cx = mix(AS[0], 0, k2),
			sp = sin(PI * pow(klem((t - TIJD.sprong + 0.06) / (TIJD.land - TIJD.sprong + 0.4)), 0.62)),
			cy = mix(mix(BALY + 0.25, 0.25, k1), 0, k2) + sp * 1.05;
		const st = max(0, 1 - abs(t - TIJD.land - 0.06) / 0.2) * 0.045 * (api.stil ? 0 : 1),
			g = gier + mix(-0.3, 0, ss(0.3, TIJD.stop, t)),
			e = klem(knik + mix(0.13, 0.0, k2), -1.2, 1.2);
		cam.position.set(
			cx + sin(g) * cos(e) * d + st * sin(t * 90),
			cy + sin(e) * d + st * cos(t * 77),
			cos(g) * cos(e) * d
		);
		cam.lookAt(cx, cy, 0);
	}
	const api = {
		group,
		TIJD,
		zet,
		delen: { as, bal, letters: R, ringen: [kap, gordel, onder], vegen: V, gloed: [halo, ...lagen] },
		camera,
		stil: false,
		hoogte: (h) => {
			vonken.material.uniforms.h.value = h / 2;
		},
		klaar: Promise.all(wacht)
	};
	return api;
}
