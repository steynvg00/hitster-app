// @ts-nocheck: letterlijk uit het console-artifact (intro/hunt/), niet hier aanpassen
// Nabewerking: hoekschaduw, gloed en kleur (zelfde recept als de bioscoop, zonder scherptediepte)
import * as THREE from 'three';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Beeld{
  constructor(R){this.R=R;this.s=new THREE.Scene();this.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.s.add(this.q);
    const T=()=>({value:null}),V=()=>({value:new THREE.Vector2()}),mk=(u,f)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
    this.ao=mk({d:T(),ip:T(),pr:T()},`uniform sampler2D d;uniform mat4 ip,pr;varying vec2 v;vec3 vp(vec2 u){vec4 p=ip*vec4(u*2.-1.,texture2D(d,u).r*2.-1.,1.);return p.xyz/p.w;}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 p=vp(v),n=normalize(cross(dFdx(p),dFdy(p)));if(-p.z>70.){gl_FragColor=vec4(1.);return;}float ao=0.,a0=h(gl_FragCoord.xy)*6.283;
      for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=a0+float(i)*2.39996,r=sqrt(f)*.3;vec3 q=p+n*.012+vec3(cos(a)*r,sin(a)*r,(h(gl_FragCoord.xy+f)-.5)*r);vec4 c=pr*vec4(q,1.);vec3 di=vp(c.xy/c.w*.5+.5)-p;float l=length(di);ao+=max(0.,dot(n,di/(l+1e-4))-.12)*smoothstep(.5,.04,l);}
      gl_FragColor=vec4(vec3(clamp(1.-ao/14.*3.,0.,1.)),1.);}`);
    this.hi=mk({t:T()},'uniform sampler2D t;varying vec2 v;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(5.));float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.5,1.4,m),1.);}');
    this.bl=mk({t:T(),d:V()},'uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 s=vec3(0.);float n=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);s+=texture2D(t,v+d*float(i)).rgb*g;n+=g;}gl_FragColor=vec4(s/n,1.);}');
    this.fin=mk({t:T(),a:T(),b1:T(),b2:T(),apx:V(),tijd:{value:0}},`uniform sampler2D t,a,b1,b2;uniform vec2 apx;uniform float tijd;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=min(texture2D(t,v).rgb,vec3(6.));float s=0.;for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++)s+=texture2D(a,v+(vec2(x,y)-.5)*apx).r;s/=16.;
       c*=mix(mix(vec3(.1,.05,.08),vec3(1.),s),vec3(1.),smoothstep(.5,1.1,max(c.r,max(c.g,c.b))));
       c+=texture2D(b1,v).rgb*.2+texture2D(b2,v).rgb*.13;
       c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.08),0.);
       c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v*911.+fract(tijd))-.5)/120.;gl_FragColor=vec4(c,1.);}`)}
  size(w,h){if(this.w===w&&this.h===h)return;this.w=w;this.h=h;Object.values(this.rt||{}).forEach(r=>{r.depthTexture?.dispose();r.dispose()});
    const mk=(k,o={})=>new THREE.WebGLRenderTarget(Math.max(1,w/k|0),Math.max(1,h/k|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
    this.rt={m:mk(1,{samples:4,depthBuffer:true,depthTexture:new THREE.DepthTexture(w,h)}),a:mk(2,{type:THREE.UnsignedByteType}),h:mk(4),x:mk(4),y:mk(4),x2:mk(12),y2:mk(12)}}
  p(m,o,to){for(const k in o){const u=m.uniforms[k];u.value?.isVector2?u.value.set(...o[k]):u.value=o[k]}this.q.material=m;this.R.setRenderTarget(to);this.R.render(this.s,this.c)}
  render(sc,cam,tijd=0){const r=this.rt,R=this.R,w=this.w,h=this.h,k=h/800;R.setRenderTarget(r.m);R.render(sc,cam);
    this.p(this.ao,{d:r.m.depthTexture,ip:cam.projectionMatrixInverse,pr:cam.projectionMatrix},r.a);
    this.p(this.hi,{t:r.m.texture},r.h);this.p(this.bl,{t:r.h.texture,d:[2.2*k/w,0]},r.x);this.p(this.bl,{t:r.x.texture,d:[0,2.2*k/h]},r.y);
    this.p(this.bl,{t:r.y.texture,d:[9*k/w,0]},r.x2);this.p(this.bl,{t:r.x2.texture,d:[0,9*k/h]},r.y2);
    this.p(this.fin,{t:r.m.texture,a:r.a.texture,b1:r.y.texture,b2:r.y2.texture,apx:[2/w,2/h],tijd},null)}
}
