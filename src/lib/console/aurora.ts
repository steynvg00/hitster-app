// Het noorderlicht boven Winterberg. Een WebGL-doek tekent, en elke tegel in beeld krijgt daar een kopie van:
// een browser staat maar een handvol WebGL-doeken tegelijk toe.
import { stil } from './rustig.svelte';

const FRAGMENT = `precision mediump float;uniform sampler2D b;uniform float t;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 A(vec2 u){return texture2D(b,vec2(clamp(u.x,.002,.998),clamp(u.y,.004,.985)*.5)).rgb;}
void main(){float x=v.x,y=v.y;
 float zwaai=(n(vec2(x*2.6,t*.13))-.5)*.13+(n(vec2(x*8.+t*.1,t*.21+7.))-.5)*.035,til=(n(vec2(x*3.4-t*.1,t*.09+3.))-.5)*.16;
 vec2 u=vec2(x+zwaai*(.45+.55*(1.-y)),y+til);
 float straal=n(vec2(x*34.+n(vec2(x*6.,t*.17))*7.,t*.32)),golf=smoothstep(.22,.78,n(vec2(x*2.7-t*.2,t*.07+9.)));
 vec3 c=A(u)*.62+A(u+vec2(.004,.05+.05*straal))*.5;
 c*=mix(.5,1.45,golf)*mix(.72,1.3,straal);
 gl_FragColor=vec4(min(c,vec3(1.))*texture2D(b,vec2(x,.5025+y*.495)).r,1.);}`;
const VERTEX =
	'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}';

export const BREED = 600;
export const HOOG = 205;

type Doek = { el: HTMLCanvasElement; zichtbaar: boolean; klaar: boolean };
const doeken = new Set<Doek>();
let bron: HTMLCanvasElement | null = null;
let gl: WebGLRenderingContext | null = null;
let tijd: WebGLUniformLocation | null = null;
let gestart = false;
let loopt = false;
let vorig = 0;

async function start() {
	gestart = true;
	const beeld = new Image();
	beeld.src = '/console/aurora.webp';
	await beeld.decode();
	bron = document.createElement('canvas');
	bron.width = BREED;
	bron.height = HOOG;
	const g = bron.getContext('webgl', { alpha: false, antialias: false });
	const p = g?.createProgram();
	if (!g || !p) return;
	for (const [soort, tekst] of [
		[g.VERTEX_SHADER, VERTEX],
		[g.FRAGMENT_SHADER, FRAGMENT]
	] as const) {
		const s = g.createShader(soort);
		if (!s) return;
		g.shaderSource(s, tekst);
		g.compileShader(s);
		if (!g.getShaderParameter(s, g.COMPILE_STATUS)) return;
		g.attachShader(p, s);
	}
	g.linkProgram(p);
	g.useProgram(p);
	g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
	g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 3, 0, 0, 3]), g.STATIC_DRAW);
	const a = g.getAttribLocation(p, 'p');
	g.enableVertexAttribArray(a);
	g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
	g.bindTexture(g.TEXTURE_2D, g.createTexture());
	g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, beeld);
	for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
		g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
	for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER])
		g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
	tijd = g.getUniformLocation(p, 't');
	bron.addEventListener('webglcontextlost', () => (gl = null));
	gl = g;
	wek();
}

function beeldje(nu: number) {
	const l = [...doeken].filter((d) => d.zichtbaar);
	// bij "Minder beweging" is een stilstaand beeld genoeg
	if (!gl || !bron || !l.length || document.hidden || (stil() && l.every((d) => d.klaar))) {
		loopt = false;
		return;
	}
	if (nu - vorig > 31) {
		vorig = nu;
		gl.uniform1f(tijd, ((nu / 1000) % 4000) + 40);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		for (const d of l) {
			d.el.getContext('2d')?.drawImage(bron, 0, 0);
			d.klaar = true;
		}
	}
	requestAnimationFrame(beeldje);
}
function wek() {
	if (loopt || !gl) return;
	loopt = true;
	requestAnimationFrame(beeldje);
}

/** Laat het noorderlicht golven op dit doek. Lukt WebGL niet, dan blijft het bij de foto. */
export function aurora(el: HTMLCanvasElement) {
	const d: Doek = { el, zichtbaar: false, klaar: false };
	doeken.add(d);
	const kijk = new IntersectionObserver(([z]) => {
		d.zichtbaar = z.isIntersecting;
		wek();
	});
	kijk.observe(el);
	document.addEventListener('visibilitychange', wek);
	if (!gestart) start().catch(() => {});
	return {
		destroy() {
			doeken.delete(d);
			kijk.disconnect();
			document.removeEventListener('visibilitychange', wek);
		}
	};
}
