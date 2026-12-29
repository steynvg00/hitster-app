/* eslint-disable */
// @ts-nocheck
// De entree naar de console: elk logo vertrekt op zijn eigen manier en opent de pagina in zijn eigen vorm.
// Hier staan de tijden en de opening in de achtergrond; hoe het logo zelf vertrekt staat in uit(a, plek) van elke stijl.
import * as THREE from 'three';
import { GL } from './achter-basis.js';

// duur = klaar, vrij = pagina bedienbaar, knal = de achtergrond barst los, open = [begin, eind] van de opening,
// haast = zoveel seconden loopt de achtergrond extra vooruit (alles in seconden na het begin van de entree)
export const ENTREE = {
	uitroep: { duur: 3, vrij: 2.6, knal: 1.95, open: [1.95, 2.95], haast: 0 },
	spiraal: { duur: 3, vrij: 2.6, knal: 1.75, open: [1.7, 2.95], haast: 9 },
	shatter: { duur: 2.95, vrij: 2.4, knal: 0.6, open: [1.45, 2.8], haast: 0 },
	twist: { duur: 3.1, vrij: 2.7, knal: 1.5, open: [1.6, 3.05], haast: 1.5 },
	spin: { duur: 3, vrij: 2.55, knal: 1.55, open: [1.6, 2.9], haast: 3 },
	drip: { duur: 3.3, vrij: 2.9, knal: 0.55, open: [1.3, 3.25], haast: 0 }
};

// Elke vorm vult: d = dekking van de achtergrond (1 dicht, 0 open) en g = licht langs de rand.
const VORM = {
	// de bal zwelt op en springt open: je kijkt door een zeepbel heen
	uitroep: `vec2 q=p-mid*(1.-o);float r=length(q),R=mix(.0,ver,pow(o,1.7))+straal*(1.-o);d=smoothstep(R-.002,R+.002,r);
		float a=atan(q.y,q.x),i=clamp(r/R,0.,1.),b=pow(i,14.)*step(r,R);vec3 c=kl(.5+.5*sin(a+t*1.5));g=c*b*1.1+vec3(1.,.8,.95)*exp(-pow((r-R)/.0035,2.))*.9+c*exp(-abs(r-R)*26.)*.4+vec3(1.)*pow(i,30.)*step(r,R)*smoothstep(.72,1.,sin(a-.9))*.8;`,
	// een draaikolk met drie armen
	spiraal: `float r=length(p),a=atan(p.y,p.x),R=ver*1.25*pow(o,1.5),z=3.*a+4.5*log(r+.04)-t*7.,s=sin(z),e=r-R*(1.+.30*s);d=smoothstep(-.004,.004,e);
		float w=.012+.05*r;g=kl(.5+.5*sin(a+t*2.))*(exp(-pow(e/w,2.))*.75+exp(-pow(e/.004,2.))*1.2)+kl(p.x/as+.5)*exp(-max(e,0.)*9.)*step(0.,e)*.35;`,
	// het glas valt er scherf voor scherf uit
	shatter: `vec2 u=p*5.5+3.,n=floor(u),m0=vec2(0.),c0=vec2(0.);float b=9.;
		for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=n+vec2(i,j),x=k+.12+.76*vec2(h2(k),h2(k+7.3)),y=x-u;if(dot(y,y)<b){b=dot(y,y);m0=y;c0=x;}}
		float rnd_=9.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 k=n+vec2(i,j),x=k+.12+.76*vec2(h2(k),h2(k+7.3)),y=x-u;if(dot(y-m0,y-m0)>1e-4)rnd_=min(rnd_,dot(.5*(m0+y),normalize(y-m0)));}
		float rc=length((c0-3.)/5.5),q=clamp((o*(ver+.55)-rc-.08*h2(c0))/.42,0.,1.),e=rnd_-q*q*.75;d=smoothstep(-.01,.01,e);if(q<=0.)d=1.;
		g=mix(kl(p.x/as+.5),vec3(1.),.35)*(exp(-abs(e)*26.)*.8)*smoothstep(0.,.06,q)*(1.-smoothstep(.75,1.,q));`,
	// linten die een voor een op hun kant draaien, vanaf het uitroepteken naar buiten
	twist: `float B=max(as/9.,.125),x=(p.x+.045*sin(p.y*5.+t*1.6))/B,i=floor(x+.5),f=(x-i)*2.,af=abs(i)/(as/B*.5+1.);
		float q=clamp((o*1.75-af*.55-.2*(.5+p.y*(mod(i,2.)<.5?1.:-1.)))/1.0,0.,1.),h=q*q*(3.-2.*q)*7.854,w=abs(cos(h))*(1.-.35*q),e=abs(f)-w;if(q>=1.)e=1.;if(q<=0.)e=-1.;
		d=1.-smoothstep(-.02,.02,e);vec3 c=kl(p.x/as+.5+.12*sin(h));float rand=exp(-abs(e)*11.)*smoothstep(0.,.05,q)*(1.-smoothstep(.93,1.,q));g=c*rand*1.0+vec3(1.,.9,1.)*exp(-abs(e)*45.)*smoothstep(0.,.05,q)*(1.-smoothstep(.93,1.,q))*.7+c*d*.35*abs(sin(h))*(.5+.5*f);`,
	// een diafragma van zes bladen dat al draaiend opengaat
	spin: `float R=ver*1.06*pow(o,1.45),D=-9.,T=0.,w=-7.*(1.-pow(1.-o,2.2));vec3 lijn=vec3(0.);
		for(int i=0;i<6;i++){float a=float(i)*1.0472+w;vec2 n=vec2(cos(a),sin(a));float k=dot(p,n),z=dot(p,vec2(-n.y,n.x));if(k>D){D=k;T=z;}}
		for(int i=0;i<6;i++){float a=float(i)*1.0472+w;vec2 n=vec2(cos(a),sin(a));float k=dot(p,n)-R,z=dot(p,vec2(-n.y,n.x));lijn+=kl(float(i)/5.)*(exp(-pow(k/.0028,2.))*.9+exp(-max(k,0.)*20.)*step(0.,k)*.28)*step(-R*.578,z)*exp(-max(0.,z)*1.1);}
		d=smoothstep(-.0015,.0015,D-R);g=lijn*mix(.0,1.,d)+kl(p.x/as+.5)*exp(-abs(D-R)*60.)*1.1;`,
	// de verf loopt van het scherm af, met dikke druipers voorop
	drip: `float B=.085,x=p.x/B+20.,i=floor(x),f=fract(x)-.5,y=.5-p.y,top=o*o*.62+o*.6;
		float a1=h1(i),a0=h1(i-1.),a2=h1(i+1.),basis=(top-.12)*1.25+.03*sin(p.x*9.+1.)+.018*sin(p.x*23.);float e=y-basis;
		for(int j=-2;j<=2;j++){float k=i+float(j),h=h1(k),br=B*(.24+.13*h1(k+9.)),L=basis+(.05+.40*h*h)*smoothstep(0.,.35,o)*(1.+o);vec2 z=vec2(p.x-(k-20.+.5+.3*(h1(k+4.)-.5))*B,y);
			float c=z.y<L?abs(z.x)-br*(1.+.25*smoothstep(L-.16,L,z.y)):length(z-vec2(0.,L))-br*1.25;float s=.028,u_=clamp(.5+.5*(e-c)/s,0.,1.);e=mix(e,c,u_)-s*u_*(1.-u_);}
		if(o<=0.)e=1.;d=smoothstep(-.0015,.0015,e);
		// dikke verfrand: bol, met glans
		float dik=.030,b=clamp(e/dik,0.,1.);vec3 c=kl(p.x/as+.5+.05*sin(p.x*13.));verf=step(0.,e)*(1.-smoothstep(.93,1.,b));vec2 gr=vec2(dFdx(e),dFdy(e));gr/=max(length(gr),1e-5);
		vec3 N=normalize(vec3(gr*(b*2.-1.),sqrt(max(0.,1.-pow(b*2.-1.,2.)))+.15));kleur=c*(.30+.75*max(0.,dot(N,normalize(vec3(-.35,.6,.7)))))+vec3(1.,.93,1.)*pow(max(0.,dot(N,normalize(vec3(-.3,.62,.72)))),22.)*.85;g=vec3(0.);`
};

/** Vlakken over de achtergrond heen die hem plaatselijk wegnemen (canvas met dekking, vooraf vermenigvuldigd). */
export function maakOpening(stijl) {
	const u = {
		t: { value: 0 },
		laad: { value: 0 },
		k: { value: 0 },
		as: { value: 1 },
		o: { value: 0 },
		ver: { value: 1 },
		straal: { value: 0 },
		mid: { value: new THREE.Vector2() }
	};
	const groep = new THREE.Group();
	const laag = (uit, blend, orde) => {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(2, 2),
			new THREE.ShaderMaterial({
				uniforms: u,
				vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
				fragmentShader: `${GL}uniform float o,ver,straal;uniform vec2 mid;varying vec2 v;
				void main(){vec2 p=(v-.5)*vec2(as,1.);float d=1.,verf=0.;vec3 g=vec3(0.),kleur=vec3(0.);
				${VORM[stijl]}
				g*=smoothstep(0.,.05,o)*(1.-smoothstep(.8,1.,o));gl_FragColor=${uit};}`,
				depthTest: false,
				depthWrite: false,
				transparent: true,
				blending: THREE.CustomBlending,
				blendSrc: THREE.OneFactor,
				...blend
			})
		);
		m.frustumCulled = false;
		m.renderOrder = orde;
		groep.add(m);
	};
	// achtergrond wegnemen, met licht dat ook boven de pagina optelt
	laag(
		'vec4(g,d)',
		{
			blendDst: THREE.SrcAlphaFactor,
			blendSrcAlpha: THREE.OneFactor,
			blendDstAlpha: THREE.ZeroFactor
		},
		98
	);
	if (stijl === 'drip')
		laag('vec4(kleur*verf,verf)', { blendDst: THREE.OneMinusSrcAlphaFactor }, 99);
	return { groep, u };
}
