/* eslint-disable */
// @ts-nocheck
// Nabewerking: gloed, achtergrond en verzadigde kleuren (geen filmcurve, zodat de logokleuren kloppen)
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Beeld {
	constructor(R) {
		this.R = R;
		this.s = new THREE.Scene();
		this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
		this.q.frustumCulled = false;
		this.s.add(this.q);
		const T = () => ({ value: null }),
			mk = (u, f) =>
				new THREE.ShaderMaterial({
					vertexShader: VS,
					fragmentShader: f,
					uniforms: u,
					depthTest: false,
					depthWrite: false,
					blending: THREE.NoBlending
				});
		this.hi = mk(
			{ t: T() },
			'uniform sampler2D t;varying vec2 v;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(4.));float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,2.1,m+min(c.r,min(c.g,c.b))*1.1),1.);}'
		);
		this.bl = mk(
			{ t: T(), d: { value: new THREE.Vector2() } },
			'uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 s=vec3(0.);float n=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);s+=texture2D(t,v+d*float(i)).rgb*g;n+=g;}gl_FragColor=vec4(s/n,1.);}'
		);
		this.fin = mk(
			{
				t: T(),
				b1: T(),
				b2: T(),
				as: { value: 1 },
				tijd: { value: 0 },
				gat: { value: -1 },
				rand: { value: 0 }
			},
			`uniform sampler2D t,b1,b2;uniform float as,tijd,gat,rand;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      // gat: straal van de opening waardoor de pagina eronder zichtbaar wordt (-1 = dicht)
      void main(){vec2 q=(v-.5)*vec2(min(as,1.8),1.);float ho=length((v-.5)*vec2(as,1.)),dicht=gat<0.?1.:smoothstep(gat-.045,gat+.005,ho);vec4 sc=texture2D(t,v);vec3 g=mix(vec3(.0098,.0062,.047),vec3(.0033,.0030,.0135),smoothstep(.1,1.05,length(q)));
      vec3 c=min(sc.rgb,vec3(5.))+g*dicht+rand*(vec3(1.,.12,.55)*exp(-pow((ho-gat)/.016,2.))*1.1+vec3(.8,.08,.6)*exp(-pow((ho-gat)/.06,2.))*.16)+texture2D(b1,v).rgb*.3+texture2D(b2,v).rgb*.35;float m=max(c.r,max(c.g,c.b));if(m>1.){c/=m;c=mix(c,vec3(1.),1.-exp(-max(0.,m-1.25)*.4));}
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v*911.+fract(tijd))-.5)/110.*dicht;c=max(c,0.);gl_FragColor=vec4(c,gat<0.?1.:clamp(max(max(dicht,sc.a),max(c.r,max(c.g,c.b))),0.,1.));}`
		);
	}
	maat(w, h) {
		if (this.w === w && this.h === h) return;
		this.w = w;
		this.h = h;
		Object.values(this.rt || {}).forEach((r) => r.dispose());
		const mk = (k, o = {}) =>
			new THREE.WebGLRenderTarget(Math.max(1, (w / k) | 0), Math.max(1, (h / k) | 0), {
				type: THREE.HalfFloatType,
				depthBuffer: false,
				...o
			});
		this.rt = {
			m: mk(1, { samples: 4, depthBuffer: true }),
			h: mk(3),
			x: mk(3),
			y: mk(3),
			x2: mk(10),
			y2: mk(10)
		};
		this.fin.uniforms.as.value = w / h;
	}
	p(m, o, naar) {
		for (const k in o) {
			const u = m.uniforms[k];
			u.value?.isVector2 ? u.value.set(...o[k]) : (u.value = o[k]);
		}
		this.q.material = m;
		this.R.setRenderTarget(naar);
		this.R.render(this.s, this.c);
	}
	teken(sc, cam, tijd = 0) {
		const r = this.rt,
			R = this.R,
			w = this.w,
			h = this.h,
			k = h / 800;
		R.setRenderTarget(r.m);
		R.render(sc, cam);
		this.p(this.hi, { t: r.m.texture }, r.h);
		this.p(this.bl, { t: r.h.texture, d: [(1.7 * k) / w, 0] }, r.x);
		this.p(this.bl, { t: r.x.texture, d: [0, (1.7 * k) / h] }, r.y);
		this.p(this.bl, { t: r.y.texture, d: [(8 * k) / w, 0] }, r.x2);
		this.p(this.bl, { t: r.x2.texture, d: [0, (8 * k) / h] }, r.y2);
		this.p(this.fin, { t: r.m.texture, b1: r.y.texture, b2: r.y2.texture, tijd }, null);
	}
}
