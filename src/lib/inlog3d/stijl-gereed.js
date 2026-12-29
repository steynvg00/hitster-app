/* eslint-disable */
// @ts-nocheck
// Gedeeld gereedschap voor de logostijlen: verloopkleur van het logo, ruis en rekenhulpjes.
import { THREE, licht, U } from './logo.js';
import { tex as url } from './tex.js';
export { THREE, licht, U };
export const { PI, sin, cos, exp, min, max, abs, pow, sqrt, floor } = Math;
export const klem = (x, a = 0, b = 1) => min(b, max(a, x)),
	ss = (a, b, x) => {
		x = klem((x - a) / (b - a));
		return x * x * (3 - 2 * x);
	},
	mix = (a, b, k) => a + (b - a) * k,
	uitk = (u) => 1 - pow(1 - klem(u), 3),
	inuit = (u) => {
		u = klem(u);
		return u < 0.5 ? 4 * u * u * u : 1 - pow(2 - 2 * u, 3) / 2;
	},
	terug = (u, s = 1.5) => {
		u = klem(u) - 1;
		return 1 + (s + 1) * u * u * u + s * u * u;
	};
export const toeval = (z) => () => {
	z = (z * 16807) % 2147483647;
	return z / 2147483647;
};
export const RUIS = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;
// Het logoverloop van links (-1) naar rechts (1): roze, paars, blauw, cyaan. Lineaire kleuren.
export const KLEUR = `vec3 kl(float x){vec3 a=vec3(1.,.0,.21),b=vec3(.88,.0,.55),c=vec3(.34,.03,.85),d=vec3(.02,.09,.95),e=vec3(.0,.5,.95);x=clamp(x,-1.,1.);
 return x<-.3?mix(a,b,(x+1.)/.7):x<.08?mix(b,c,(x+.3)/.38):x<.45?mix(c,d,(x-.08)/.37):mix(d,e,(x-.45)/.55);}`;
export const gloedvlak = (groep, kl, maat, z = -1.5) => {
	const m = new THREE.Mesh(
		new THREE.PlaneGeometry(1, 1),
		licht(
			U({ a: kl, kracht: 0 }),
			'uniform vec3 a;uniform float kracht;void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(a*pow(max(0.,1.-d),2.2)*kracht,1.);}'
		)
	);
	m.scale.set(...[].concat(maat, maat).slice(0, 2), 1);
	m.position.z = z;
	m.renderOrder = -3;
	groep.add(m);
	return m;
};
export const attr = (g, n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
export const tex = (naam, srgb = true) => {
	let t;
	const klaar = new Promise((ok, nee) => {
		t = new THREE.TextureLoader().load(url(naam), ok, undefined, nee);
	});
	if (srgb) t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return { t, klaar };
};
