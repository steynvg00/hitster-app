/* eslint-disable */
// @ts-nocheck
// Bij elke logostijl een eigen achtergrond. Vorm: {scene,cam,zet(s)}.
import * as THREE from 'three';
import { rnd, tus, U, vul, GL, mat, basis, inst, mesh, nevel } from './achter-basis.js';
const { PI, sin, cos, min, max, abs } = Math;
// schermvullende shader; p = schermplek, hoogte loopt van -.5 tot .5
const vlak = (fs, extra = {}) => {
	const scene = new THREE.Scene(),
		cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
		m = new THREE.ShaderMaterial({
			uniforms: U({ mx: 0, my: 0, bodem: 0, ...extra }),
			depthTest: false,
			vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader: GL + 'uniform float mx,my,bodem;varying vec2 v;\n' + fs
		});
	scene.add(mesh(new THREE.PlaneGeometry(2, 2), m));
	return {
		scene,
		cam,
		zet(s) {
			vul(m, s);
			const u = m.uniforms;
			u.mx.value = s.mx;
			u.my.value = s.my;
			u.bodem.value = s.bodem || 0;
		}
	};
};
const KORREL =
	'c=max(c,0.);c=1.-exp(-c*1.25);gl_FragColor=vec4(c+(h2(v*917.+fract(t))-.5)/160.,1.);';

// Uitroepteken: het balletje stuitert op de vloer en stuurt schokgolven weg, met dezelfde ringen als om het uitroepteken
export const eigenUitroep = () =>
	vlak(`
 float strook(float d,float b){return exp(-d*d/(b*b));}
 void main(){vec2 p=(v-.5)*vec2(as,1.);p+=vec2(mx,-my)*.014;float hz=-.06,u1=1.-exp(-2.6*k),br=max(.30,min(as,1.7)*.62);vec3 c=mix(vec3(.030,.018,.10),vec3(.012,.010,.045),smoothstep(0.,.5,abs(p.y-hz)));
  float midden=exp(-p.x*p.x*5.);vec3 kx=kl(p.x/br*.5+.5);c+=kx*exp(-abs(p.y-hz)*(p.y>hz?7.:16.))*(.20+.25*midden)*(1.+laad*1.5);
  if(p.y<hz){float z=.34/(hz-p.y+.012),x=p.x*z*2.2;vec2 q=vec2(x,(z-1.55)*1.9);float r=length(q),a=atan(q.y,q.x);
   vec3 f=vec3(0.);for(int i=0;i<4;i++){float T=t*.42+float(i)*.25,n=floor(T),w=fract(T),R=w*7.5,af=(1.-w)*(1.-w);float d=r-R;f+=kl(x*.11+.5)*(strook(d,.05+.05*w)*1.5+strook(d+.16,.02)*.6*(.5+.5*sin(a*2.+n*2.+t))+strook(d+.34,.03)*.35*(.5+.5*sin(a*3.-n+t))+smoothstep(-1.6,0.,d)*step(d,0.)*.22)*af;}
   float dr=r-(k*13.);f+=step(.001,k)*mix(kl(x*.11+.5),vec3(1.),.4)*(strook(dr,.35)*2.5)*exp(-k);
   float naad=ns(vec2(x*2.,z*1.4));f*=.8+.35*naad;vec3 sp=vec3(1.,.09,.5)*exp(-pow(p.x/(.05+.10*(hz-p.y)),2.))*(.55+.3*ns(vec2(p.x*30.,p.y*60.-t*1.5)))*exp(-(hz-p.y)*4.);
   c+=(f+sp*(1.+laad))*smoothstep(0.,.05,hz-p.y);}
  // grote ringen om het logo, zoals de geschilderde ringen om het uitroepteken
  for(int i=0;i<3;i++){float f=float(i),dik=.0028+.001*f;vec2 o=p-vec2(0.,.13+.09*(f-1.)*(1.+.2*sin(t*.5+f)));float h=.07*(f-1.)+.03*sin(t*.4+f*2.);o=mat2(cos(h),-sin(h),sin(h),cos(h))*o;o.y/=.20+.03*f;float R=(br*(.80+.13*f))*(1.+u1*2.5)*(1.-laad*.12),r=length(o),a=atan(o.y,o.x);
   for(int j=0;j<4;j++){float g=float(j),h3=h1(f*7.+g*3.1),d=r-R*(1.+.045*(g-1.)*(1.+h3)+.012*sin(a*2.+g+f));float s=pow(.5+.5*sin(a+t*(.5+.6*h3)*(mod(f,2.)<.5?1.:-1.)+h3*40.),j==1?1.2:3.);c+=mix(kx,vec3(1.),j==1?.25:0.)*s*(strook(d,dik*3.2*(j==1?1.3:.7))*(j==1?1.1:.6)+.0035/(abs(d)+.02)*.5)*(1.-u1)*(1.+laad);}}
  // vonken die opstijgen
  for(int i=0;i<2;i++){float sc=i==0?9.:16.;vec2 g=p*sc+vec2(sin(t*.3+float(i))*.3,-t*(i==0?.35:.5)),id=floor(g);vec2 o=vec2(h2(id),h2(id+7.))*.7+.15;float e=length(fract(g)-o);c+=kx*smoothstep(.09,.0,e)*step(.72,h2(id+3.))*(.5+.5*sin(t*2.+h2(id)*40.))*.8;}
  ${KORREL}}`);

// Spiraal: een draaiende tunnel van M!XUP-letters
export function eigenSpiraal() {
	const { scene, cam } = basis(62, 9),
		c = document.createElement('canvas');
	c.width = 1280;
	c.height = 256;
	const x = c.getContext('2d', { willReadFrequently: false }),
		tx = new THREE.CanvasTexture(c);
	tx.anisotropy = 8;
	const teken = () => {
		x.globalCompositeOperation = 'source-over';
		x.fillStyle = '#000';
		x.fillRect(0, 0, 1280, 256);
		x.globalCompositeOperation = 'lighter';
		x.font = '800 236px Rubik,"Arial Black",system-ui,sans-serif';
		x.textAlign = 'center';
		x.textBaseline = 'middle';
		x.lineJoin = 'round';
		x.lineWidth = 9;
		[...'M!XUP'].forEach((l, i) => {
			const b = min(1, 196 / x.measureText(l).width);
			x.save();
			x.translate(i * 256 + 128, 138);
			x.scale(b, 1);
			x.fillStyle = '#f00';
			x.fillText(l, 0, 0);
			x.strokeStyle = '#0f0';
			x.strokeText(l, 0, 0);
			x.restore();
		});
		tx.needsUpdate = true;
	};
	teken();
	document.fonts
		?.load('800 100px Rubik', 'M!XUP')
		.then(teken)
		.catch(() => {});
	const N = 26,
		M = 30,
		a = [];
	for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) a.push(j, (i / M) * 2 * PI, i % 5);
	const m = mat(
		`attribute vec3 p0;varying vec2 u;varying float x,f;void main(){float L=${(N * 2.5).toFixed(1)},z=mod(p0.x*2.5+t*2.1+laad*2.,L)-L+9.,d=9.-z,e=1.-exp(-2.4*k),ri=mod(p0.x,2.)<.5?1.:-1.,R=6.6*(1.+e*1.6);
    float a=p0.y+ri*(t*.16+laad*.35+e*2.5)+z*.05;vec2 q=vec2(sin(a),cos(a)),w=vec2(q.y,-q.x);float s=1.34;vec3 P=vec3(q*R,z)+vec3(w*position.x*s*.82+q*position.y*s,0.);P.xy+=vec2(sin(z*.13+t*.3),cos(z*.11+t*.24))*.028*d*(1.-e);P.z-=position.y*-.55;
    u=vec2((p0.z+uv.x)/5.,uv.y);x=(q.x*.5+.5);f=smoothstep(56.,8.,d)*smoothstep(1.,4.5,d);gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}`,
		`uniform sampler2D map;varying vec2 u;varying float x,f;void main(){vec4 a=texture2D(map,u);if(max(a.r,a.g)<.35)discard;vec3 c=kl(x);float r=smoothstep(.35,.75,a.g);vec3 o=mix(c*(.42+.25*u.y),mix(c,vec3(1.),.42)*1.05,r);gl_FragColor=vec4(mix(vec3(.022,.016,.075),o*(1.+laad*.7),f*f),1.);}`,
		{},
		{ side: THREE.DoubleSide }
	);
	m.uniforms.map = { value: tx };
	scene.add(mesh(inst(new THREE.PlaneGeometry(1, 1), N * M, [['p0', a, 3]]), m));
	return {
		scene,
		cam,
		zet(s) {
			vul(m, s);
			cam.position.set(s.mx * 0.8, -s.my * 0.6, 9);
			cam.lookAt(0, -2.3, -12);
		}
	};
}

// Shatter: een wand van gebroken glas, met breuklijnen die vanuit het logo lopen
export function eigenShatter() {
	const { scene, cam } = basis(38, 15),
		RR = [1.1, 2.3, 3.5, 5, 6.7, 8.8, 11.4, 15, 20],
		S = 20,
		V = RR.map((r, j) =>
			Array.from({ length: S }, (_, i) => {
				const a = ((i + (j % 2) * 0.5 + tus(-0.32, 0.32)) / S) * 2 * PI,
					q = r * tus(0.88, 1.14);
				return [cos(a) * q, sin(a) * q];
			})
		);
	const P = [],
		C = [],
		E = [],
		Q = [],
		stuk = (l) => {
			const n = l.length,
				cx = l.reduce((a, p) => a + p[0], 0) / n,
				cy = l.reduce((a, p) => a + p[1], 0) / n,
				z = [rnd(), rnd(), rnd()],
				D = 0.16,
				in_ = 0.955,
				pt = l.map((p) => [(p[0] - cx) * in_, (p[1] - cy) * in_]),
				put = (x, y, h, e, s) => {
					P.push(x, y, h);
					C.push(cx, cy, e, s);
					Q.push(...z);
				};
			for (let i = 0; i < n; i++) {
				const a = pt[i],
					b = pt[(i + 1) % n];
				put(0, 0, D, 1, 0);
				put(...a, D, 0, 0);
				put(...b, D, 0, 0);
				put(...a, D, 0, 1);
				put(...a, -D, 1, 1);
				put(...b, -D, 1, 1);
				put(...a, D, 0, 1);
				put(...b, -D, 1, 1);
				put(...b, D, 0, 1);
			}
		};
	for (let j = 0; j < RR.length - 1; j++)
		for (let i = 0; i < S; i++) {
			const k = (i + 1) % S,
				o = j % 2,
				a = V[j][i],
				b = V[j][k],
				c = V[j + 1][o ? k : i],
				d = V[j + 1][o ? (k + 1) % S : k];
			const p1 = [a, b, o ? V[j + 1][k] : V[j + 1][i]],
				p2 = o ? [b, V[j + 1][k % S], V[j + 1][(k + 1) % S]] : [b, V[j + 1][i], V[j + 1][k]];
			if (rnd() < 0.35) {
				const m = p1.reduce((q, p) => [q[0] + p[0] / 3, q[1] + p[1] / 3], [0, 0]);
				stuk([p1[0], p1[1], m]);
				stuk([p1[1], p1[2], m]);
				stuk([p1[2], p1[0], m]);
			} else stuk(p1);
			stuk(p2);
		}
	const g = new THREE.BufferGeometry(),
		at = (n, l, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(l, s));
	at('position', P, 3);
	at('c0', C, 4);
	at('q0', Q, 3);
	const m = mat(
		`attribute vec4 c0;attribute vec3 q0;varying vec3 w,vv;varying float e,zij,r,hs;mat3 dr(vec3 a,float g){float s=sin(g),c=cos(g),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.x*a.z-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.x*a.z+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
    void main(){e=c0.z;zij=c0.w;hs=q0.x;r=length(c0.xy);float gf=mod(t*3.4,34.)-6.,st=exp(-pow((r-gf)*.55,2.)),u1=1.-exp(-2.2*k);vec3 as_=normalize(q0-.5+vec3(.001,0.,0.));float g=(.10+.02*r)*sin(t*(.35+.5*q0.y)+q0.z*30.)+.16*(q0.x-.5)*min(r*.25,1.5)+st*.14*(q0.y-.3)+laad*.12*sin(t*45.+q0.z*50.)+u1*(3.+8.*q0.y);
     vec3 p=dr(as_,g)*position;p+=vec3(c0.xy,-3.+sin(t*.4+q0.y*20.)*.22*min(r*.4,2.)-r*.10+st*.45+laad*(1.-u1)*.4*q0.x);p.xy*=1.+.012*sin(t*.5);p.xy+=normalize(c0.xy)*u1*(6.+14.*q0.y);p.z+=u1*13.*(q0.z-.2);w=p;vec4 q=modelViewMatrix*vec4(p,1.);vv=q.xyz;gl_Position=projectionMatrix*q;}`,
		`varying vec3 w,vv;varying float e,zij,r,hs;void main(){vec3 N=normalize(cross(dFdx(vv),dFdy(vv))),V=normalize(-vv);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N),c=kl(w.x/(as*6.2)*.5+.5);float gf=mod(t*3.4,34.)-6.,pu=exp(-pow((r-gf)*.5,2.))*exp(-r*.05),b=fwidth(e),lijn=1.-smoothstep(b*.7,b*2.1,e);
     vec3 o=c*c*.10+c*(.10+.10*hs)+c*.5*pow(max(0.,dot(N,normalize(vec3(-.45,.6,.65)))),10.);o+=vec3(1.,.9,1.)*bak(R,vec3(-.3,.42,.85),.965,.995)*.55+kl(w.x/(as*6.2)*.5+.75)*bak(R,vec3(.32,-.12,.93),.95,.99)*.5;
     o+=c*exp(-e*7.)*(.22+pu*.9+laad*.6);o+=mix(c,vec3(1.),.5)*lijn*(.5+pu*1.2+laad*.8);if(zij>.5)o=c*(.25+.9*(1.-e))*(.6+pu+laad);o*=mix(.30,1.,smoothstep(1.,7.5,r));gl_FragColor=vec4(o,1.);}`,
		{},
		{ side: THREE.DoubleSide }
	);
	const nv = nevel(scene);
	scene.add(mesh(g, m));
	return {
		scene,
		cam,
		zet(s) {
			vul(m, s);
			vul(nv, s);
			cam.position.x = s.mx * 1.3;
			cam.position.y = -s.my * 0.8;
			cam.lookAt(0, -1.15, -3);
		}
	};
}

// Twist: dikke gedraaide linten die door het beeld golven
export function eigenTwist() {
	const { scene, cam } = basis(38, 15),
		a = [],
		b = [];
	//           hoek  hoogte diepte dikte   uitslag golf draai kleur
	for (const l of [
		[0.16, 4.6, -3, 1.05, 1.1, 0.36, 1.5, 0],
		[-0.2, -4.7, -2.5, 1.15, 1.0, 0.33, -1.3, 0.1],
		[0.62, -1.5, -9, 1.0, 2.0, 0.3, 1.2, 0.0],
		[-0.55, 1.2, -10, 1.1, 2.2, 0.27, -1.1, 0.15],
		[1.25, 0, -13, 1.2, 2.6, 0.25, 1.0, 0.0],
		[-0.08, 8.6, -12, 1.2, 1.8, 0.28, 1.3, 0.1],
		[0.1, -9, -12, 1.3, 1.7, 0.3, -1.2, 0.0]
	]) {
		a.push(...l.slice(0, 4));
		b.push(...l.slice(4));
	}
	const m = mat(
		`attribute vec4 p0,p1;varying vec3 n,v;varying float x,diep,gr;
    vec3 lijn(float q){float f=p1.y,h=t*.55,A=p1.x*(1.+laad*.25);vec3 c=vec3(q,p0.y+A*sin(q*f+h+p0.z)+A*.45*sin(q*f*2.1-h*.8+p0.x*9.),p0.z+A*1.1*cos(q*f*1.1+h*.7+p0.y));float s=sin(p0.x),o=cos(p0.x);c.xy=mat2(o,s,-s,o)*c.xy;return c;}
    void main(){float q=(uv.x-.5)*46.,a=uv.y*6.28318;vec3 c=lijn(q),T=normalize(lijn(q+.06)-lijn(q-.06)),N=normalize(cross(T,vec3(.1,.2,1.))),B=cross(T,N);float tw=q*p1.z*.62+t*1.1*sign(p1.z)+laad*2.+k*9.,u1=1.-exp(-2.6*k);
     vec2 e=vec2(cos(a),sin(a)*.42)*p0.w*(1.-u1*.6),ne=normalize(vec2(cos(a)*.42,sin(a)));float ct=cos(tw),st=sin(tw);e=mat2(ct,st,-st,ct)*e;ne=mat2(ct,st,-st,ct)*ne;vec3 w=c+N*e.x+B*e.y;w.xy+=normalize(c.xy+vec2(.01,sign(p0.y+.1)))*u1*16.;
     n=normalize(normalMatrix*(N*ne.x+B*ne.y));gr=a;diep=c.z;x=c.x/((15.-c.z)*.345*as)*.5+.5+p1.w;vec4 z=modelViewMatrix*vec4(w,1.);v=normalize(-z.xyz);gl_Position=projectionMatrix*z;}`,
		`varying vec3 n,v;varying float x,diep,gr;void main(){vec3 N=normalize(n),V=normalize(v);if(dot(N,V)<0.)N=-N;float f=max(0.,dot(N,V)),g=.5+.5*cos(gr*16.);vec3 c=kl(x),R=reflect(-V,N);float d=max(0.,dot(N,normalize(vec3(-.35,.75,.55))));
     vec3 o=c*c*.18+c*(.10+.75*d*d)*(.80+.20*g);o+=kl(x+.3)*pow(max(0.,dot(N,normalize(vec3(.6,-.7,.2)))),2.)*.45;o+=vec3(1.,.92,1.)*(bak(R,vec3(-.35,.8,.5),.9,.985)*.6*(.7+.3*g)+bak(R,vec3(.7,.3,.6),.95,.99)*.25);o+=mix(c,vec3(1.),.35)*pow(1.-f,3.)*.5;o*=1.+laad*.5;
     float q=smoothstep(-20.,0.,diep);gl_FragColor=vec4(mix(vec3(.030,.022,.10),o,.08+.92*q),1.);}`,
		{},
		{ side: THREE.DoubleSide }
	);
	const nv = nevel(scene);
	scene.add(
		mesh(
			inst(new THREE.PlaneGeometry(1, 1, 320, 36), 7, [
				['p0', a, 4],
				['p1', b, 4]
			]),
			m
		)
	);
	return {
		scene,
		cam,
		zet(s) {
			vul(m, s);
			vul(nv, s);
			cam.position.x = s.mx * 1.2;
			cam.position.y = -s.my * 0.8;
			cam.lookAt(0, 0, -4);
		}
	};
}

// Spin: lichtsporen die om het logo draaien, met om de 6,5 seconde een draaigolf van binnen naar buiten
export const eigenSpin = () =>
	vlak(`
 vec3 schijf(vec2 p,vec2 mid,float hoek,float plat,float dicht,float zaad,float ri){p-=mid;p=mat2(cos(hoek),-sin(hoek),sin(hoek),cos(hoek))*p;p.y/=plat;float r=length(p),a=atan(p.y,p.x),u1=1.-exp(-2.8*k);r/=1.+u1*1.8;r*=1.+laad*.18;float q=r*dicht,i=floor(q),f=fract(q);vec3 c=vec3(0.);
  float T=mod(t,6.5)-r*1.1,go=T>0.?1.-pow(max(0.,1.-T/2.2),3.):0.,gl=T>0.?exp(-T*1.5):0.;
  float h=h1(i+zaad),h_=h1(i*1.7+zaad+3.),z=(.16+.34*h)*ri*(1.+.25/(r+.2)),ph=a-ri*go*6.28318-t*z+h_*40.+ri*laad*1.5-ri*u1*5.;
  float s=pow(.5+.5*sin(ph),2.5+5.*h_)+.55*pow(.5+.5*sin(ph*2.+h*9.),7.),pr=smoothstep(.0,.35,f)*smoothstep(1.,.55,f),fijn=.55+.45*ns(vec2(q*7.+1.7*cos(ph),1.7*sin(ph)+9.));s*=pr*fijn*step(.24,h);
  vec3 kk=kl(v.x);c+=kk*s*(.55+gl*1.3+laad*.6)+mix(kk,vec3(1.),.7)*pow(s,3.)*(.35+gl);return c*smoothstep(.20,.42,r)*exp(-r*.55);}
 void main(){vec2 p=(v-.5)*vec2(as,1.);p+=vec2(mx,-my)*.012;p*=mix(1.9,1.,smoothstep(.45,1.3,as));vec3 c=mix(vec3(.034,.022,.11),vec3(.010,.009,.04),smoothstep(0.,.8,length(p)));c+=kl(v.x)*.05;
  c+=schijf(p,vec2(0.,.08),.16,.40,20.,3.,1.)*1.0;c+=schijf(p,vec2(0.,.08),-.34,.62,13.,41.,-1.)*.38;
  vec2 g=p*13.;vec2 id=floor(g),o=vec2(h2(id),h2(id+7.))*.7+.15;c+=vec3(.8,.85,1.)*smoothstep(.05,0.,length(fract(g)-o))*step(.8,h2(id+3.))*(.4+.4*sin(t*1.5+h2(id)*40.));
  ${KORREL}}`);

// Drip: glanzende verf die langs het scherm naar beneden loopt, in een plas
export const eigenDrip = () =>
	vlak(`
 float smin(float a,float b,float q){float h=clamp(.5+.5*(b-a)/q,0.,1.);return mix(b,a,h)-q*h*(1.-h);}
 // afstand tot de verf (negatief = verf); y loopt vanaf de bovenrand naar beneden. Een losse druppel valt
 // vanaf het laagste punt van zijn sliert door tot onder de plas, zodat hij nooit in de lucht verdwijnt
 float verf(vec2 p,float B,float zaad,float lang){float e=p.y-(.055+.022*sin(p.x*7.+zaad)+.014*sin(p.x*17.-t*.25+zaad)+laad*.03),d=e;float ci=floor(p.x/B);
  for(int o=-1;o<=1;o++){float i=ci+float(o),h=h1(i*1.31+zaad),g=h1(i*2.17+zaad+5.);if(g<.16)continue;float x=(i+.5+(h-.5)*.55)*B,rs=smoothstep(.12,.95,abs(x)/(as*.5)),f=fract(t*(.045+.04*h)+g*7.),w=B*(.13+.17*h);
   float L=(.10+.62*g*g+.12*h)*lang*mix(.38,1.,rs)*mix(.55,1.,smoothstep(.5,1.1,as)),l=L*(f<.86?mix(.62,1.,smoothstep(0.,.86,f)):mix(1.,.62,smoothstep(.86,1.,f)))*(1.+laad*.25)+k*(1.5+3.*h);
   vec2 q=vec2(p.x-x+.004*sin(p.y*22.+h*30.),p.y);float y=clamp(q.y,0.,l),taps=w*mix(1.25,.72,smoothstep(0.,.75,y/l)),s=length(q-vec2(0.,y))-taps;s=smin(s,length((q-vec2(0.,l))*vec2(1.,.8))-w*1.28,.018);d=smin(d,s,.034);
   if(f>.86){float v1=(f-.86)/(.045+.04*h),yy=L*(1.+laad*.25)+k*(1.5+3.*h)+.02+v1*v1*.48;d=min(d,length((q-vec2(0.,yy))*vec2(1.,.72))-w*.85);}}
  return d;}
 vec3 glans(vec3 kk,vec3 N,float dn){vec3 R=reflect(vec3(0.,0.,-1.),N);float di=max(0.,dot(N,normalize(vec3(-.4,.55,.7))));vec3 o=kk*kk*.22+kk*(.16+.85*di*di);o+=kl(v.x+.3)*pow(max(0.,dot(N,normalize(vec3(.8,-.45,.25)))),2.)*.5;o+=vec3(1.,.95,1.)*(bak(R,vec3(-.55,.62,.55),.93,.985)*1.1+bak(R,vec3(.75,.2,.6),.95,.99)*.4);return o*dn;}
 vec4 laag(vec2 p,float B,float zaad,float lang,float dn,float dik){float d=verf(p,B,zaad,lang);if(d>.004)return vec4(0.);float e=.0025,gx=verf(p+vec2(e,0.),B,zaad,lang)-d,gy=verf(p+vec2(0.,e),B,zaad,lang)-d;vec2 g=vec2(gx,-gy)/e;float q=clamp(-d/dik,0.,1.),rn=1.-q;
  vec2 rim=vec2(ns(p*vec2(9.,4.)+vec2(0.,-t*.25))-.5,ns(p*vec2(8.,5.)+vec2(9.,-t*.2))-.5)*.7*q;vec3 N=normalize(vec3(g*rn+rim,sqrt(max(.02,1.-rn*rn))));return vec4(glans(kl(v.x+(h1(zaad)-.5)*.12),N,dn),smoothstep(.0015,-.0015,d));}
 void main(){vec2 p=(v-.5)*vec2(as,1.);p+=vec2(mx,-my)*.008;vec3 c=mix(vec3(.040,.026,.13),vec3(.012,.010,.045),smoothstep(-.1,.75,length(p)));c+=kl(v.x)*(.07+.05*laad)*(1.-v.y*.5);vec2 q=vec2(p.x,.5-p.y);
  vec4 a=laag(q*1.25+vec2(.37,0.),.105,17.,.85,.30,.03);c=mix(c,a.rgb,a.a);a=laag(q,.125,3.,1.,1.+laad*.4,.028);
  float sch=verf(q+vec2(-.018,-.022),.125,3.,1.);c*=mix(1.,.55,smoothstep(.03,-.01,sch));c=mix(c,a.rgb,a.a);
  // plas
  float y=p.y+.5-bodem,rand=.085+.012*sin(p.x*6.+t*.5)+.008*sin(p.x*15.-t*.7);if(y<rand){float s=(rand-y);vec2 z=vec2(p.x*4.,s*26.);float w1=ns(z+vec2(t*.22,-t*.35)),w2=ns(z*vec2(1.7,1.4)-vec2(t*.3,t*.25)+5.);vec3 N=normalize(vec3((w1-.5)*.8,mix(1.,.22,smoothstep(0.,.022,s))+(w2-.5)*.65,.75));c=mix(c,glans(kl(v.x+.06*(w1-.5)),N,.75+.35*laad),smoothstep(0.,.003,s));}
  c+=vec3(1.,.6,.95)*exp(-8.*k)*step(.001,k)*.4;c=max(c,0.);gl_FragColor=vec4(c+(h2(v*917.+fract(t))-.5)/160.,1.);}`);
