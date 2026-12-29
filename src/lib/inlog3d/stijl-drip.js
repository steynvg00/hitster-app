/* eslint-disable */
// @ts-nocheck
// Drip: de letters lopen vol met verf, die blijft stromen, uitrekken en druppelen. Reliëf en kleur komen uit het originele drip-logo.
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
	abs,
	klem,
	ss,
	mix,
	uitk,
	toeval,
	RUIS,
	KLEUR,
	attr,
	tex,
	gloedvlak
} from './stijl-gereed.js';
import { DMAAT, DRUP, PLAS } from './druppels.js';
const [BW, BH] = DMAAT,
	MX = 515,
	MY = 160,
	s = 1 / 70,
	ux = (x) => (x - MX) * s,
	uy = (y) => (MY - y) * s,
	VLOER = uy(287),
	N = DRUP.length,
	STAP = 2;
const vs = `attribute vec3 tip;attribute vec3 streng;attribute vec3 plas;uniform float t,front,open,spiegel,leeg,smelt,rek[${N}];varying vec2 u;varying vec3 n,p,w;varying float weg;
float h(float x){return fract(sin(x*91.7)*43758.5);}float g(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){u=uv;vec3 v=position;if(tip.z>0.){int i=int(tip.x+.5);v.y-=rek[i]*tip.z*tip.z;v.x=mix(v.x,tip.y+(v.x-tip.y)*(1.-.35*min(rek[i],1.)),tip.z*(1.-tip.z)*2.);}
 if(streng.y>0.){float q=1.+.7*exp(-pow((v.y-(1.2-mod(t*1.1+streng.z*5.,5.)))*5.,2.))*streng.y;v.x=streng.x+(v.x-streng.x)*q;v.z*=q;}
 if(plas.z>0.){float o=open*(1.+.05*sin(t*1.7+plas.x*3.));v.x=mix(v.x,plas.x+(v.x-plas.x)*max(o,.12),plas.z);}
 float f=front+.75*(g(v.x*1.7+3.)-.5)+.5*(g(v.x*4.3)-.5)-.5*tip.z;weg=f-v.y;if(v.y<f){float d=f-v.y;v.y=f-.2*(1.-exp(-d/.3));v.z+=.12*exp(-d*3.);}
 if(leeg<50.){float hg=smoothstep(${VLOER.toFixed(3)},${uy(20).toFixed(3)},v.y);v.y-=smelt*hg*(.25+1.2*g(v.x*2.1+5.));float l=leeg+.9*(g(v.x*1.3+8.)-.5)+.6*(g(v.x*3.9+2.)-.5),b=v.y-l;if(b>0.){v.y=l+.18*(1.-exp(-b/.3));v.z+=.12*exp(-b*3.);}weg=max(weg,b);}
 v.x+=.012*sin(v.y*3.+t*1.3);n=normalMatrix*normal;if(spiegel>.5)v.y=2.*${VLOER.toFixed(3)}-v.y;w=(modelMatrix*vec4(v,1.)).xyz;vec4 m=modelViewMatrix*vec4(v,1.);p=m.xyz;gl_Position=projectionMatrix*m;}`;
const GLANS = `vec3 glans(vec3 N,vec3 V,float t){vec3 R=reflect(-V,N);float a=pow(max(0.,dot(R,normalize(vec3(-.5+.5*sin(t*.5),.75,.55)))),38.),b=pow(max(0.,dot(R,normalize(vec3(.7,.3+.3*cos(t*.4),.6)))),26.)*.5;return vec3(1.,.9,1.)*(a+b);}`;
const fs = `uniform sampler2D kleur,vorm;uniform float t,spiegel,gloed;varying vec2 u;varying vec3 n,p,w;varying float weg;${RUIS}${GLANS}
vec3 st(vec2 q){return texture2D(kleur,q).rgb;}
void main(){float a=texture2D(vorm,u).b;if(a<.5||weg>.8)discard;float f=fract(t/6.),g=fract(t/6.+.5),k=abs(f*2.-1.);vec2 z=vec2(.0025*sin(u.y*60.+t),0.);
 vec3 c=mix(st(u+z+vec2(0.,f*.075-.0375)),st(u+z+vec2(0.,g*.075-.0375)),k);c=mix(st(u),c,.45);
 float e=.0035;vec3 q=vec3(.4);float l=dot(c,q),dx=dot(st(u+z+vec2(e,f*.075-.0375)),q)-dot(st(u+z+vec2(-e,f*.075-.0375)),q),dy=dot(st(u+z+vec2(0.,e+f*.075-.0375)),q)-dot(st(u+z+vec2(0.,-e+f*.075-.0375)),q);
 vec3 N=normalize(normalize(n)-vec3(dx,dy,0.)*.22*(1.-k)),V=normalize(-p);float fr=pow(1.-max(0.,dot(N,V)),2.5);vec3 b=c/max(.25,max(c.r,max(c.g,c.b)));
 c=pow(c,vec3(.95))*(.8+.55*max(0.,dot(N,normalize(vec3(-.3,.7,.6)))))+glans(N,V,t)*(.35+b*.5)*.75+b*fr*.22+b*gloed;c+=b*exp(-weg*weg*18.)*.5;
 if(spiegel>.5){float d=${VLOER.toFixed(3)}-w.y;c*=.24*exp(-d*2.)*smoothstep(1.,.3,d);gl_FragColor=vec4(c,1.);}else gl_FragColor=vec4(c,1.);}`;
const dvs = `varying vec3 n,p,w;void main(){n=normalMatrix*normal;w=(modelMatrix*vec4(position,1.)).xyz;vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;gl_Position=projectionMatrix*m;}`;
export function maakDrip() {
	const group = new THREE.Group(),
		kleur = tex('drip.webp'),
		vorm = tex('drip-vorm.png', false),
		un = {
			...U({ kleur: kleur.t, vorm: vorm.t, t: 0, front: 9, open: 0, gloed: 0, leeg: 99, smelt: 0 }),
			rek: { value: new Array(N).fill(0) }
		};
	let mesh;
	const klaar = Promise.all([kleur.klaar, vorm.klaar]).then(([, V]) => {
		const c = document.createElement('canvas');
		c.width = BW;
		c.height = BH;
		const x = c.getContext('2d', { willReadFrequently: true });
		x.drawImage(V.image, 0, 0);
		const D = x.getImageData(0, 0, BW, BH).data,
			H = (i, j) => {
				i = klem(i, 0, BW - 1);
				j = klem(j, 0, BH - 1);
				const k = (j * BW + i) * 4;
				return ((D[k] * 256 + D[k + 1]) / 65535) * 40 * s;
			},
			M = (i, j) => i >= 0 && j >= 0 && i < BW && j < BH && D[(j * BW + i) * 4 + 2] > 127;
		const nx = floor(BW / STAP),
			ny = floor(BH / STAP),
			id = new Int32Array((nx + 1) * (ny + 1)).fill(-1),
			pos = [],
			nor = [],
			uv = [],
			tip = [],
			str = [],
			pl = [],
			I = [];
		// Dunne strengen tussen letter en vloer. Per streng één vloeiende middellijn en één fase, anders
		// krijgt elke rij zijn eigen verdikking en rafelt de verf als er een druppel doorheen loopt.
		const strengen = [];
		for (let j = 206; j < 276; j += STAP)
			for (let i = 0; i < BW; i++) {
				if (!M(i, j) || M(i - 1, j)) continue;
				let b = i;
				while (M(b + 1, j)) b++;
				const c = (i + b) / 2;
				if (b - i < 22) {
					const S = strengen.find((S) => S.at(-1).j === j - STAP && abs(S.at(-1).c - c) < 5);
					if (S) S.push({ j, a: i, b, c });
					else strengen.push([{ j, a: i, b, c }]);
				}
				i = b;
			}
		const rijen = {};
		strengen
			.filter((S) => S.length >= 8)
			.forEach((S, nr) =>
				S.forEach((r, i) => {
					const w = S.slice(max(0, i - 5), i + 6);
					const c = w.reduce((q, r) => q + r.c, 0) / w.length;
					// aan beide uiteinden vloeiend naar nul
					const sterk =
						ss(0, 6, i) * ss(0, 6, S.length - 1 - i) * ss(205, 225, r.j) * ss(276, 262, r.j);
					(rijen[r.j] ||= []).push({ a: r.a, b: r.b, v: [ux(c), sterk, (nr * 0.618) % 1] });
				})
			);
		const punt = (gi, gj) => {
			const k = gj * (nx + 1) + gi;
			if (id[k] >= 0) return id[k];
			const i = gi * STAP,
				j = gj * STAP,
				h = H(i, j),
				dx = (H(i + 2, j) - H(i - 2, j)) / (4 * s),
				dy = (H(i, j - 2) - H(i, j + 2)) / (4 * s),
				v = new THREE.Vector3(-dx, -dy, 1).normalize();
			id[k] = pos.length / 3;
			pos.push(ux(i), uy(j), h);
			nor.push(v.x, v.y, v.z);
			uv.push(i / BW, 1 - j / BH);
			let T = [0, 0, 0],
				best = 99;
			DRUP.forEach(([dx, on, af], q) => {
				const w = (j - af) / (on - af);
				if (w > 0 && w < 1.15 && abs(i - dx) < 13 && abs(i - dx) < best) {
					best = abs(i - dx);
					T = [q, ux(dx), min(w, 1)];
				}
			});
			tip.push(...T);
			const S = !T[2] && rijen[j]?.find((r) => i >= r.a - STAP && i <= r.b + STAP);
			str.push(...(S ? S.v : [0, 0, 0]));
			let P = [0, 0, 0];
			if (j > 258)
				for (const [q, y, b] of PLAS) if (abs(i - q) < b + 8) P = [ux(q), uy(y), ss(258, 272, j)];
			pl.push(...P);
			return id[k];
		};
		for (let j = 0; j < ny; j++)
			for (let i = 0; i < nx; i++) {
				let raak = false;
				for (let b = 0; b <= STAP && !raak; b++)
					for (let a = 0; a <= STAP; a++)
						if (M(i * STAP + a, j * STAP + b)) {
							raak = true;
							break;
						}
				if (!raak) continue;
				const a = punt(i, j),
					b = punt(i + 1, j),
					c = punt(i, j + 1),
					d = punt(i + 1, j + 1);
				I.push(a, c, b, b, c, d);
			}
		const g = new THREE.BufferGeometry();
		attr(g, 'position', pos, 3);
		attr(g, 'normal', nor, 3);
		attr(g, 'uv', uv, 2);
		attr(g, 'tip', tip, 3);
		attr(g, 'streng', str, 3);
		attr(g, 'plas', pl, 3);
		g.setIndex(I);
		const mk = (spiegel, o = {}) => {
			const m = new THREE.Mesh(
				g,
				new THREE.ShaderMaterial({
					uniforms: { ...un, spiegel: { value: spiegel } },
					vertexShader: vs,
					fragmentShader: fs,
					side: THREE.DoubleSide,
					...o
				})
			);
			m.frustumCulled = false;
			group.add(m);
			return m;
		};
		mesh = mk(0);
		mk(1, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }).renderOrder =
			-1;
	});
	// vallende druppels en rimpels
	const pr = [];
	for (let i = 0; i <= 24; i++) {
		const v = (i / 24) * PI,
			h = (1 - cos(v)) / 2;
		pr.push(
			new THREE.Vector2(max(0.0001, sin(v) * Math.pow(1 - h * 0.96, 0.62) * 1.22), h * 3.1 - 1)
		);
	}
	const dg = new THREE.LatheGeometry(pr, 24),
		dm = new THREE.ShaderMaterial({
			uniforms: { t: un.t },
			vertexShader: dvs,
			fragmentShader: `uniform float t;varying vec3 n,p,w;${RUIS}${KLEUR}${GLANS}void main(){vec3 N=normalize(n),V=normalize(-p),b=kl(w.x/6.4);float f=max(0.,dot(N,V));gl_FragColor=vec4(b*(.35+.75*pow(f,1.4))+glans(N,V,t)*.9+b*pow(1.-f,2.)*.8,1.);}`
		});
	const rnd = toeval(5),
		PERS = DRUP.map(() => [4.2 + rnd() * 4, rnd() * 9]),
		val = DRUP.map(([x]) => {
			const m = new THREE.Mesh(dg, dm),
				r = new THREE.Mesh(
					new THREE.PlaneGeometry(2, 2),
					licht(
						U({ k: 0, s: 0 }),
						`uniform float k,s;varying float wx;${KLEUR}void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(kl(wx/6.4)*(exp(-pow((d-s)*14.,2.))+.5*exp(-pow((d-s*.55)*16.,2.)))*k*smoothstep(1.,.85,d),1.);}`,
						{
							vertexShader: `varying vec2 u;varying vec3 w;varying float wx;void main(){u=uv;w=position;vec4 q=modelMatrix*vec4(position,1.);wx=q.x;gl_Position=projectionMatrix*viewMatrix*q;}`
						}
					)
				);
			r.rotation.x = -PI / 2 + 0.16;
			r.position.set(ux(x), VLOER, 0.15);
			group.add(m, r);
			return { m, r };
		});
	const achter = [
		['#d01070', -4.6, 6.5],
		['#8020d0', 0, 6],
		['#0a40d0', 2.8, 5.5],
		['#0090c0', 5.4, 6]
	].map(([k, x, q]) => {
		const g = gloedvlak(group, k, q);
		g.position.x = x;
		return g;
	});
	const { floor } = Math;
	const BEGIN = 2.7;
	function zet(t) {
		un.t.value = t;
		un.smelt.value = 0;
		un.leeg.value = 99;
		group.visible = true;
		const k = klem((t - 0.1) / 2.5);
		un.front.value = k >= 1 ? -9 : mix(uy(20) + 0.6, VLOER - 1, Math.pow(k, 1.25));
		un.open.value = uitk((t - 2.15) / 0.9);
		un.gloed.value = 0.25 * exp(-2 * max(0, t - 0.2));
		DRUP.forEach(([x, on, af], i) => {
			const [P, o] = PERS[i],
				a = t - BEGIN,
				q = a < 0 ? -1 : ((a + o) % P) / P,
				eerst = a >= 0 && Math.floor((a + o) / P) === 0 && o / P > 0.6,
				yT = uy(on),
				{ m, r } = val[i];
			const lang = min(0.62, (yT - VLOER) * 0.55),
				e =
					a < 0
						? 0
						: q < 0.6
							? lang * Math.pow(q / 0.6, 2.2)
							: lang * (exp(-9 * (q - 0.6) * P) * cos((q - 0.6) * P * 11));
			un.rek.value[i] = e * ss(0, 0.8, a);
			const v = (q - 0.6) * P,
				y = yT - lang + 0.05 - 4.2 * v * v,
				rd = 0.085 + (0.03 * ((i * 7) % 5)) / 5,
				ty = VLOER + 0.06,
				valt = a > 0 && q > 0.6 && y > ty && !(a + o < P && o / P > 0.6);
			m.visible = valt;
			if (valt) {
				m.position.set(ux(x), y, 0.16);
				const l = 1 + min(0.7, v * 1.6);
				m.scale.set(rd / Math.sqrt(l), rd * l, rd / Math.sqrt(l));
			}
			const tv = Math.sqrt(max(0, yT - lang + 0.05 - ty) / 4.2),
				d = v - tv,
				zie = a > 0 && q > 0.6 && d > 0 && d < 1.1 && !(a + o < P && o / P > 0.6);
			r.visible = zie;
			if (zie) {
				r.scale.set(0.42, 0.42, 1);
				r.material.uniforms.s.value = 0.1 + 0.8 * uitk(d / 1.1);
				r.material.uniforms.k.value = 0.7 * (1 - d / 1.1);
			}
		});
		achter.forEach((g, i) => (g.material.uniforms.kracht.value = 0.16 * ss(0.2, 2, t)));
	}
	// Entree: het logo smelt van boven naar beneden weg en loopt de plas in.
	function uit(a) {
		group.visible = a < 1.6;
		un.smelt.value = 1.5 * ss(0.1, 1.5, a);
		un.leeg.value = mix(uy(20) + 1.1, VLOER - 1.6, Math.pow(klem((a - 0.1) / 1.45), 1.35));
		un.gloed.value += 0.2 * ss(0, 0.5, a);
		DRUP.forEach((_, i) => {
			un.rek.value[i] += ss(0.05 + 0.05 * (i % 5), 1 + 0.05 * (i % 5), a) * 1.1;
			val[i].m.visible = val[i].r.visible = false;
		});
		achter.forEach((g) => (g.material.uniforms.kracht.value *= 1 - ss(0.4, 1.4, a)));
	}
	return { group, zet, uit, klaar, kader: [13.6, 5.2], ymid: -0.05 };
}
const floor = Math.floor;
