/* eslint-disable */
// @ts-nocheck
// Gedeeld gereedschap voor de achtergronden. Elke achtergrond geeft {scene,cam,zet(s)} terug.
// s = {t: seconden, laad: 0..1 (het logo laadt op), k: seconden sinds de knal (0 = nog niet), as: breedte/hoogte, mx,my: muis -1..1, bodem: deel van de hoogte dat onderin bedekt is}
import * as THREE from 'three';
const { PI, sin, cos, min, max, abs, pow, exp } = Math;
let zaad = 5;
const rnd = () => {
		zaad = (zaad * 16807) % 2147483647;
		return zaad / 2147483647;
	},
	tus = (a, b) => a + (b - a) * rnd();
const uitk = (k) => (k <= 0 ? 0 : 1 - exp(-3.2 * k));
const U = (o) =>
	Object.fromEntries(
		Object.entries({ t: 0, laad: 0, k: 0, as: 1.6, ...o }).map(([a, v]) => [a, { value: v }])
	);
const vul = (m, s) => {
	for (const a of ['t', 'laad', 'k', 'as']) m.uniforms[a].value = s[a];
};
// kleurverloop van het logo: roze, paars, blauw, cyaan
const GL = `uniform float t,laad,k,as;
vec3 kl(float x){x=clamp(x,0.,1.)*3.;vec3 a=vec3(1.,.09,.52),b=vec3(.62,.2,1.),c=vec3(.13,.36,1.),d=vec3(.04,.8,1.);return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):mix(c,d,x-2.);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float bak(vec3 r,vec3 d,float a,float b){return smoothstep(a,b,dot(r,normalize(d)));}`;
const DONKER = new THREE.Color('#07061a');
const mat = (vs, fs, u = {}, o = {}) =>
	new THREE.ShaderMaterial({
		uniforms: U(u),
		vertexShader: GL + vs,
		fragmentShader: GL + fs,
		...o
	});
const LICHT = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const basis = (fov, z, y = 0) => {
	const scene = new THREE.Scene(),
		cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 120);
	scene.background = DONKER;
	cam.position.set(0, y, z);
	return { scene, cam };
};
const inst = (g, n, at) => {
	const q = new THREE.InstancedBufferGeometry();
	q.index = g.index;
	for (const a in g.attributes) q.setAttribute(a, g.attributes[a]);
	q.instanceCount = n;
	for (const [a, l, s] of at)
		q.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(l), s));
	return q;
};
const mesh = (g, m) => {
	const o = new THREE.Mesh(g, m);
	o.frustumCulled = false;
	return o;
};

// zachte kleurnevel achterin, zodat het donker nergens dood is
const nevel = (scene) => {
	const m = mat(
			'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}',
			`varying vec2 v;void main(){vec2 p=(v-.5)*vec2(as,1.);float a=ns(p*1.6+vec2(t*.05,-t*.03)),b=ns(p*2.9-vec2(t*.04,t*.02)+9.);vec3 c=vec3(.030,.022,.095)+kl(v.x+.12*(a-.5))*(.03+.17*a*b)*(1.+laad*1.2+2.5*exp(-3.*k)*step(.001,k));gl_FragColor=vec4(c+(h2(v*900.)-.5)/200.,1.);}`,
			{},
			{ depthWrite: false, depthTest: false }
		),
		o = mesh(new THREE.PlaneGeometry(2, 2), m);
	o.renderOrder = -9;
	scene.add(o);
	return m;
};
export { rnd, tus, U, vul, GL, mat, basis, inst, mesh, nevel };
