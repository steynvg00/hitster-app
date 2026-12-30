// Winterberg leeft, met de personen en liften uit mensen.js, liften.js en gedrag.js.
// Based on "Winterberg leeft" (Sonnet-versie): a living winter diorama. Geography from real elevation data, game points from the board layout.
// WERELD({a,e}): a = afstand (1 = oude maat, 1.5 = alles anderhalf keer zo ver uit elkaar), e = hoogte (4 = heuvels 4 keer zo hoog als echt).
// Opnieuw aanroepen bouwt alles opnieuw: terrein, pistes, wegen, liften, tegels, dorp en bos volgen vanzelf de nieuwe maten.
window.SCHAAL={a:1.8,e:4.5};
window.WERELD=async function(){
if(window.__stop)window.__stop();
const AF=window.SCHAAL.a,stopT=new AbortController(),sig={signal:stopT.signal};
const $=id=>document.getElementById(id);
const D=window.__data=window.__data||await fetch('data.json').then(r=>r.json());
if(window.__spelVoor)await window.__spelVoor(D);// het spel kan hier zijn eigen indeling klaarzetten in window.__indeling
const V=THREE.Vector3,C=THREE.Color;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;

const MS=1.2;// wereldschaal: 1 meter in de modellen = 1,2 eenheid hier

/* ---------- terrain sampling ---------- */
const dec=s=>new Uint16Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const I=D.inner,O=D.outer,HI=dec(I.b64),HO=dec(O.b64),W=(I.w-1)*AF,Dp=(I.h-1)*AF,EX=window.SCHAAL.e,U=EX/I.mpp,HF=EX/4,BASE=I.base;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
function grid(H,w,h,x,z,k){x=clamp(x,0,w-1.001);z=clamp(z,0,h-1.001);const i=x|0,j=z|0,fx=x-i,fz=z-j,g=(a,b)=>H[b*w+a]*k;
 return lerp(lerp(g(i,j),g(i+1,j),fx),lerp(g(i,j+1),g(i+1,j+1),fx),fz)}
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
function noise(x,y){const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)}
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1,y*2.1)*.3+noise(x*4.3,y*4.3)*.15;
let pond=null;
function hRaw(x,z){x/=AF;z/=AF;const W=I.w-1,Dp=I.h-1;
 const ox=grid(HO,O.w,O.h,(x+O.x)/O.st,(z+O.z)/O.st,.1);
 const d=Math.max(Math.abs(x)-W/2,Math.abs(z)-Dp/2);
 let e=ox;if(d<0){const e2=grid(HI,I.w,I.h,x+W/2,z+Dp/2,.1);e=lerp(ox,e2,ss(0,20,-d))}
 let y=(e-BASE)*U;
 // outside the playing field the mountains rise into real ranges, so the board has no cut edge
 const r=Math.hypot(x/1.35,z),m=ss(230,470,r);
 if(m>0){const n=1-Math.abs(fbm(x*.008+3,z*.008+7)*2-1);y=y*(1+.25*m)+m*(Math.pow(n,2.4)*175+fbm(x*.03,z*.03)*22-22)*AF*.5*(1+HF/AF)}
 return y}
const FLATG=new Map(),LEEG=[],FLAT={push(f){const R=f.r*(f.k||1.5);for(let a=Math.floor((f.x-R)/16);a<=Math.floor((f.x+R)/16);a++)for(let b=Math.floor((f.z-R)/16);b<=Math.floor((f.z+R)/16);b++){const k=a*4096+b;FLATG.has(k)?FLATG.get(k).push(f):FLATG.set(k,[f])}}};// bouwplaatsen: hier is het terrein vlak gemaakt
const LN=[null,null,null,null,null,null,null],LD=[0,0,0,0,0,0,0];
function hAt(x,z){let y=hRaw(x,z),lijn=false;for(const f of FLATG.get(Math.floor(x/16)*4096+Math.floor(z/16))||LEEG){const R=f.r*(f.k||1.5),a=x-f.x,b=z-f.z;if(a<R&&a>-R&&b<R&&b>-R){const d=Math.hypot(a,b);if(f.lijn){if(d<R&&(!LN[f.lijn]||d<LD[f.lijn])){LN[f.lijn]=f;LD[f.lijn]=d;lijn=true}}else if(d<R)y=lerp(f.y+(f.gx||0)*a+(f.gz||0)*b,y,ss(f.r,R,d))}}if(lijn)for(let i=1;i<7;i++){const f=LN[i];if(f){LN[i]=null;y=lerp(f.y+f.gx*(x-f.x)+f.gz*(z-f.z),y,ss(f.r,f.r*f.k,LD[i]))}}if(pond){const d=Math.hypot((x-pond.x)/1.4,z-pond.z);if(d<pond.r*1.5)y=lerp(pond.y,y,ss(pond.r,pond.r*1.5,d))}return y}
const [BN,BS,BW,BE]=D.bbox;
const toW=(la,lo)=>{const x=(lo-BW)/(BE-BW)*W-W/2,z=(BN-la)/(BN-BS)*Dp-Dp/2;return new V(x,hAt(x,z),z)};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[(rnd()*a.length)|0];

/* ---------- renderer ---------- */
const stage=$('stage');
const rd=window.__rd=window.__rd||new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
const PR=Math.min(1.5,devicePixelRatio||1);rd.setPixelRatio(PR);rd.shadowMap.enabled=true;rd.shadowMap.type=THREE.PCFSoftShadowMap;stage.append(rd.domElement);
window.ASSET_ENV=null;
const sc=new THREE.Scene();sc.fog=new THREE.Fog(0xbfe0ff,500,1500);
const cam=new THREE.PerspectiveCamera(36,1,2,8000);cam.position.set(120*AF,240,330*AF);
const oc=new THREE.OrbitControls(cam,rd.domElement);oc.enableDamping=true;oc.maxPolarAngle=1.42;oc.minDistance=30;oc.maxDistance=900*AF;
const hemi=new THREE.HemisphereLight(0xbfd8ff,0x8a7fb0,.6);sc.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d8,1.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-260,right:260,top:200,bottom:-200,near:50,far:2400});sun.shadow.bias=-.0005;sun.shadow.normalBias=.6;sc.add(sun);sc.add(sun.target);

const std=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8},o));
const glow=(c,k=1)=>{const m=new THREE.MeshBasicMaterial({color:c});m.color.multiplyScalar(k);return m};
const mesh=(g,m,x=0,y=0,z=0,shadow=true)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=shadow;return o};
const box=(w,h,d,m,x,y,z,s)=>mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,s);
const dum=new THREE.Object3D();
function inst(geo,mat,n,parent=sc,shadow=true){const im=new THREE.InstancedMesh(geo,mat,n);im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;parent.add(im);return im}
function setI(im,i,x,y,z,ry=0,s=1,rx=0,rz=0,sy){dum.position.set(x,y,z);dum.rotation.set(rx,ry,rz,'YXZ');dum.scale.set(s,sy===undefined?s:sy,s);dum.updateMatrix();im.setMatrixAt(i,dum.matrix)}
// merge coloured parts into one vertex-coloured geometry, so whole people/trees can be instanced
function merge(parts){const pos=[],nor=[],col=[],c=new C();for(const [g0,hex,x=0,y=0,z=0,rx=0,ry=0,rz=0] of parts){const g=g0.index?g0.toNonIndexed():g0.clone();
  dum.position.set(x,y,z);dum.rotation.set(rx,ry,rz,'XYZ');dum.scale.set(1,1,1);dum.updateMatrix();g.applyMatrix4(dum.matrix);c.set(hex);
  const p=g.attributes.position,n=g.attributes.normal,A=new V(),B=new V(),K=new V();for(let i=0;i<p.count;i++){if(i%3===0){A.fromBufferAttribute(p,i);B.fromBufferAttribute(p,i+1).sub(A);K.fromBufferAttribute(p,i+2).sub(A);if(B.cross(K).lengthSq()<1e-12){i+=2;continue}}pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(c.r,c.g,c.b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g}
const vcm=std(0xffffff,{vertexColors:true,roughness:.75});
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s),CO=(r,h,s=7)=>new THREE.ConeGeometry(r,h,s),SP=(r,a=10,b=8)=>new THREE.SphereGeometry(r,a,b);

/* ---------- layout ---------- */
const L0=window.__indeling||D.layout,N={};for(const n of L0.nodes)if(n.type!=='graaf')N[n.id]=Object.assign({},n);
const L={...L0,nodes:Object.values(N),edges:L0.edges.filter(e=>N[e.from]&&N[e.to])};
// ontbreekt een vaste tegel in de indeling, dan blijft zijn plek bekend voor weg, dorp en camera, maar er komt geen tegel
for(const n of D.layout.nodes)if(!N[n.id])Object.defineProperty(N,n.id,{value:{...n},enumerable:false});
{const d=toW(51.1958,8.5262);pond={x:d.x,z:d.z,r:11*Math.sqrt(AF),y:hRaw(d.x,d.z)-.6}}
for(const id of Object.getOwnPropertyNames(N))N[id].p=toW(N[id].lat,N[id].lon);
// onder elke speltegel is de helling vlak gemaakt, zodat paden en pistes er netjes op aansluiten
const busEdges=L.edges.filter(e=>e.type==='bus'),roadIds=['dorp','bus_dorp','bus_vork','bus_sw','l11'];
{const c=new THREE.CatmullRomCurve3(roadIds.map(i=>N[i].p),false,'centripetal'),P=c.getSpacedPoints(Math.ceil(c.getLength()/2.5));for(const p of P)p.y=hAt(p.x,p.z);for(let k=0;k<6;k++)for(let i=1;i<P.length-1;i++)P[i].y=(P[i-1].y+P[i].y*2+P[i+1].y)/4;
 // de ondergrond krijgt onder een tegel dezelfde schuinte als de tegel zelf, tot 17 graden; zo ligt de tegel in de piste en niet erboven
 const vlak=(x,z,y,r,k,gx=0,gz=0)=>FLAT.push({x,z,y,r,k,gx,gz}),bij=[];for(const id in N){const p=N[id].p;let b=1e9,j=0;P.forEach((q,i)=>{const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<b){b=d;j=i}});if(b<9.5){const A=P[Math.max(0,j-2)],Z=P[Math.min(P.length-1,j+2)],dx=Z.x-A.x,dz=Z.z-A.z,l=Math.hypot(dx,dz)||1,g=clamp((Z.y-A.y)/l,-.3,.3);for(const k of [-9.5,9.5])vlak(P[j].x-dz/l*k,P[j].z+dx/l*k,P[j].y,4.8,2,g*dx/l,g*dz/l);p.y=P[j].y;N[id].helling=[g*dx/l,g*dz/l]}else bij.push(N[id])}
 for(const n of bij){const p=n.p,R=6;let gx=(hRaw(p.x+R,p.z)-hRaw(p.x-R,p.z))/(2*R),gz=(hRaw(p.x,p.z+R)-hRaw(p.x,p.z-R))/(2*R);const l=Math.hypot(gx,gz),k=l>.3?.3/l:1;n.helling=[gx*k,gz*k];vlak(p.x,p.z,p.y,4.6,2.3,...n.helling)}for(const p of P)vlak(p.x,p.z,p.y,4.4,1.7)}
const dorp=N.dorp.p;

/* ---------- speciale locaties: ligging en hoogteverloop ---------- */
// De punten staan in data.json (special) als echte coordinaten. Elke baan krijgt een vloeiend dalend verloop en het terrein wordt eronder gevormd.
const BAAN={};
{const vloei=(c,st,dicht)=>{const k=new THREE.CatmullRomCurve3(c.map(q=>{const p=toW(...q);return new V(p.x,0,p.z)}),!!dicht,'centripetal'),n=Math.ceil(k.getLength()/st);return k.getSpacedPoints(n)};
 const glad=(p,n,dicht)=>{for(let k=0;k<n;k++){const y=p.map(q=>q.y),m=p.length;for(let i=dicht?0:1;i<(dicht?m:m-1);i++)p[i].y=(y[(i-1+m)%m]+2*y[i]+y[(i+1)%m])/4}};
 const dalend=(p,mix)=>{const h=p.map(q=>hRaw(q.x,q.z)),n=h.length,lo=[],up=[];h.forEach((v,i)=>lo[i]=i?Math.min(lo[i-1],v):v);for(let i=n-1;i>=0;i--)up[i]=i<n-1?Math.max(up[i+1],h[i]):h[i];p.forEach((q,i)=>q.y=lerp((lo[i]+up[i])/2,lerp(h[0],h[n-1],i/(n-1)),mix));glad(p,60)};
 const vorm=(id,p,r,k,diep,skip)=>p.forEach((q,i)=>{if(skip&&skip(q,i))return;const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,g=(b.y-a.y)/l;FLAT.push({lijn:id,x:q.x,z:q.z,y:q.y-diep,r,k,gx:g*dx/l,gz:g*dz/l})});
 const S=D.special;
 const bob=vloei(S.bob,1.5);dalend(bob,.4);bob.forEach(q=>q.y+=.5);// waar de baan over zichzelf heen gaat (de Kreisel) blijft het terrein bij de onderste baan
 const over=(q,i)=>bob.some((o,j)=>j>i+16&&Math.hypot(o.x-q.x,o.z-q.z)<8);vorm(1,bob,2.8,2.6,.45,over);
 const rod=vloei(S.rodel,1.5);dalend(rod,.35);rod.forEach(q=>q.y+=.4);vorm(2,rod,3.4,2.2,.4);
 const lang=vloei(S.lang,2,true);lang.pop();lang.forEach(q=>q.y=hRaw(q.x,q.z));glad(lang,30,true);lang.push(lang[0].clone(),lang[1].clone());vorm(3,lang,3.4,2,0);
 const [ha,hb]=S.half.map(q=>toW(...q)),hv=vloei(S.half,1.5);const h0=hRaw(ha.x,ha.z),h1=hRaw(hb.x,hb.z);hv.forEach((q,i)=>q.y=lerp(h0,h1,i/(hv.length-1)));vorm(4,hv,11.5,1.7,.6);
 Object.assign(BAAN,{bob:{pts:bob,b:3.4},rodel:{pts:rod,b:4.4},lang:{pts:lang,b:3.6},half:{pts:hv,b:12.5}})}

/* occupancy grid: keeps trees and houses off pistes, roads, lifts and tiles */
const occ=new Set(),ok=(x,z)=>((Math.floor(x/2)+600)*4096+(Math.floor(z/2)+600));
function mark(x,z,r){for(let a=-r;a<=r+1;a+=2)for(let b=-r;b<=r+1;b+=2)if(a*a+b*b<=(r+1.2)**2)occ.add(ok(x+a,z+b))}
const free=(x,z)=>!occ.has(ok(x,z));

/* ---------- paths ---------- */
function curve(pts,step=2){const c=new THREE.CatmullRomCurve3(pts,false,'centripetal'),n=Math.max(2,Math.ceil(c.getLength()/step)),out=c.getSpacedPoints(n);for(const p of out)p.y=hAt(p.x,p.z);return out}
function pathInfo(pts){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
 return {pts,cum,len:cum.at(-1),at(s,o){s=clamp(s,0,this.len);let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;cum[m]<=s?lo=m:hi=m}
   const a=pts[lo],b=pts[hi],f=(s-cum[lo])/((cum[hi]-cum[lo])||1);o=o||{};o.x=lerp(a.x,b.x,f);o.z=lerp(a.z,b.z,f);const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;o.dx=dx/l;o.dz=dz/l;return o}}}
function ribbon(pts,w,mat,lift){const pos=[],idx=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;
  for(const k of [-1,-.5,0,.5,1]){const x=pts[i].x-dz/l*w*k,z=pts[i].z+dx/l*w*k;pos.push(x,hAt(x,z)+lift,z)}
  if(i)for(let k=0;k<4;k++){const a0=(i-1)*5+k,b0=i*5+k;idx.push(a0,a0+1,b0,a0+1,b0+1,b0)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.receiveShadow=true;sc.add(m);return m}
const flatMat=(c,f,o={})=>std(c,Object.assign({side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:f,polygonOffsetUnits:f},o));

const PADPT=e=>[N[e.from].p,...(e.via||[]).map(q=>toW(...q)),N[e.to].p];
/* ---------- pistes (shaped after the real OpenSkiMap runs) ---------- */
const hd=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const RUNS=D.runs.map(r=>{const p=r.c.map(q=>toW(...q));return Object.assign(pathInfo(p),{d:r.u})}).filter(r=>r.pts.length>1);
function proj(r,p){let best=[1e9,0];const pl=r.pts;for(let i=0;i<pl.length-1;i++){const a=pl[i],b=pl[i+1],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz||1,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/l,0,1),d=Math.hypot(a.x+t*dx-p.x,a.z+t*dz-p.z);if(d<best[0])best=[d,r.cum[i]+t*Math.sqrt(l)]}return best}
// wens van Steyn: een lift loopt nooit over hetzelfde spoor als een piste
const LSEG=L.edges.filter(e=>e.type==='lift').map(e=>[N[e.from].p,N[e.to].p]);
const sdist=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(a.x+t*dx-p.x,a.z+t*dz-p.z)};
const under=pts=>pts.filter(p=>LSEG.some(([a,b])=>sdist(p,a,b)<7)).length/(pts.length||1);
function pisteShape(a,b){const st=hd(a,b);let best=null;
 for(const r of RUNS){const [da,sa]=proj(r,a),[db,sb]=proj(r,b);if(da>13*AF||db>13*AF)continue;const len=Math.abs(sb-sa);if(len<st*.6||len>st*1.8)continue;const pr=[],o={};for(let k=1;k<10;k++){r.at(lerp(sa,sb,k/10),o);pr.push({x:o.x,z:o.z})}if(under(pr)>.3)continue;const s=da+db+Math.abs(len-st)*.2;if(!best||s<best.s)best={s,r,sa,sb}}
 let mid=[];if(best){const {r,sa,sb}=best,n=Math.ceil(Math.abs(sb-sa)/10),o={};for(let i=1;i<n;i++){r.at(lerp(sa,sb,i/n),o);mid.push(new V(o.x,0,o.z))}}
 else{const d=b.clone().sub(a),sd=new V(-d.z,0,d.x).normalize();let bu=9;for(const k of [.1,-.1,.18,-.18,.28,-.28,.38,-.38]){const c=[];for(let i=1;i<8;i++){const t=i/8;c.push(a.clone().lerp(b,t).addScaledVector(sd,Math.sin(t*Math.PI)**.7*clamp(st*k,-18*AF,18*AF)))}const u=under(c)+Math.abs(k)*.12;if(u<bu){bu=u;mid=c}}}
 mid=mid.filter(p=>hd(p,a)>4&&hd(p,b)>4);return curve([a.clone(),...mid,b.clone()],1.6)}
const DIFF={blauw:0x1f7dff,rood:0xff3b30,zwart:0x1d1d28};
const pisteMat=flatMat(0xf4fbff,-3,{roughness:.55}),cordMat=flatMat(0xd9ecff,-4,{roughness:.55});
const PISTES=[],WEGLAMP=[];
// kleur naar steilheid: hele afdalingen (bord-stukken achter elkaar) worden gemeten in het echte hoogtemodel, zonder de vergroting van de wereld
const steil=pts=>{const c=[0],y=pts.map(p=>hRaw(p.x,p.z)/EX);for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));const len=c.at(-1),win=Math.min(len,100/I.mpp*AF);let top=0;for(let i=0;i<pts.length;i++){const j=c.findIndex(v=>v>=c[i]+win-.01);if(j<0)break;top=Math.max(top,(y[i]-y[j])/(c[j]-c[i]))}return {gem:Math.round((y[0]-y.at(-1))/len*AF*100),top:Math.round(top*AF*100),lengte:Math.round(len*I.mpp/AF)}};
const PE=L.edges.filter(e=>e.type==='piste').map(e=>{const a=N[e.from].p,b=N[e.to].p;let pts=pisteShape(a,b),van=e.from,naar=e.to;if(pts[0].y<pts.at(-1).y){pts.reverse();[van,naar]=[naar,van]}return {e,pts,van,naar}}),AFD=[];
for(const s0 of PE.filter(s=>!PE.some(o=>o.naar===s.van))){const r=[s0];for(let n;(n=PE.find(o=>o.van===r.at(-1).naar&&!r.includes(o)));)r.push(n);AFD.push({r,...steil(r.flatMap((s,i)=>i?s.pts.slice(1):s.pts))})}
// de grenzen gelden voor de steilste 100 meter van de afdaling: zwart vanaf 35%, rood vanaf 24%, blauw daaronder
for(const a of AFD)a.kleur=a.top>=35?'zwart':a.top>=24?'rood':'blauw';
for(const {kleur,r} of AFD)for(const {pts} of r){const info=pathInfo(pts);info.col=DIFF[kleur];info.kleur=kleur;PISTES.push(info);
 sc.add(WB.piste({pts,height:hAt,color:kleur,width:5.7,scale:MS,lift:.42,band:.8,step:1.35*Math.min(1.5,AF),rnd}).group);
 for(const p of pts)mark(p.x,p.z,6)}

/* ---------- walking paths and bus road ---------- */
const ROAD=pathInfo(curve(roadIds.map(i=>N[i].p),2));
const naastWeg=(x,z)=>ROAD.pts.every(p=>Math.abs(p.x-x)>7||Math.abs(p.z-z)>7);
const dots=[],PADINFO=[],LIJN={};for(const s of PE)LIJN[s.e.id]=s.van===s.e.from?s.pts:[...s.pts].reverse();
for(const e of L.edges.filter(e=>e.type==='pad')){const pts=curve(PADPT(e),1.5),info=pathInfo(pts);PADINFO.push(info);
 LIJN[e.id]=pts;const w=WB.trail({pts,height:hAt,width:1.7,scale:MS,lift:.26,step:1.3*Math.min(1.5,AF),rnd,lanterns:info.len>26,fence:info.len>44,vrij:naastWeg});sc.add(w.group);if(w.lamps)WEGLAMP.push(w.lamps);for(let s=3;s<info.len-2;s+=3.2){const q=info.at(s);dots.push([q.x,q.z]);mark(q.x,q.z,2.5)}}
sc.add(WB.road({pts:ROAD.pts,height:hAt,width:6.4,lift:.6,sign:'Winterberg',step:1.8}).group);
for(const p of ROAD.pts)mark(p.x,p.z,5);
{const bij=p=>{let b=1e9,j=0;ROAD.pts.forEach((q,i)=>{const d=hd(p,q);if(d<b){b=d;j=i}});return j};for(const e of busEdges){const a=bij(N[e.from].p),b=bij(N[e.to].p);LIJN[e.id]=a<=b?ROAD.pts.slice(a,b+1):ROAD.pts.slice(b,a+1).reverse()}}

/* ---------- lifts ---------- */
const steel=std(0x5a6b8c,{metalness:.55,roughness:.4}),cableM=std(0x20243a),redM=std(0xff4236,{roughness:.45}),yelM=std(0xffc53d),darkM=std(0x2a2f45),snowM=std(0xffffff,{roughness:.6}),winM=glow(0xffc15a,1);
const LIFTS=[],hitList=[];
const JACKETS=[0xff3b30,0x1f7dff,0xffc53d,0x2ecc71,0xff5fa2,0x9b59ff,0xff8a1f,0x00c2c7];

const volk=WB.crowd(sc,{near:44,capHi:60,cap:900});
const ACC={stoel:0xd8322a,gondel:0x1f6fe0,sleep:0xf5b52e};
function addLift(pa,pb,name,type,playable){
 // stations staan naast de speltegel, niet erop
 const d=pb.clone().sub(pa).setY(0),len0=d.length();d.normalize();const off=playable?Math.min(6.5,len0*.16):0,g=(p,k)=>{const v=p.clone().addScaledVector(d,k);v.y=hAt(v.x,v.z);return v};
 const l=WB.lift({type,space:Math.sqrt(AF),a:g(pa,off),b:g(pb,-off),height:hAt,scale:MS,accent:ACC[type],rnd,queue:playable?3:0,windowMaterial:winM,cabins:type==='gondel'?[0xe23b32,0xf5f7fb,0x1f6fe0,0xf5b52e]:null});
 sc.add(l.group);l.name=name;l.playable=playable;
 const hit=new THREE.Mesh(B(8,9,l.len+4),new THREE.MeshBasicMaterial({visible:false}));hit.position.copy(l.mid);hit.position.y-=2;hit.lookAt(l.b.x,l.b.y+2.6,l.b.z);hit.userData.lift=l;sc.add(hit);hitList.push(hit);
 for(let s=0;s<l.len;s+=3)mark(l.a.x+l.dir.x*s,l.a.z+l.dir.z*s,4);mark(l.a.x,l.a.z,7);mark(l.b.x,l.b.z,7);LIFTS.push(l);return l}
const NAMES={l11:'Brembergkopf-lift',bus_ka:'Nordhanglift',bl:'Bremberglift',landal:'Landallift',kdal:'Kappelift',l8:'Dal X-Press',aste:'Astenlift',rod:'Rodelhanglift',bure:'Büre-lift'};
for(const e of L.edges.filter(e=>e.type==='lift'))addLift(N[e.from].p,N[e.to].p,NAMES[e.from]||NAMES[e.to]||'Lift '+(e.label||''),[e.from,e.to].includes('l11')?'gondel':['bl','landal','bus_ka','rod'].some(i=>e.from===i||e.to===i)?'sleep':'stoel',true);
// a few lifts on the surrounding mountains, so life continues beyond the board
for(const [x,z,x2,z2] of [[-330,-60,-280,-170],[300,110,370,20],[-120,230,-200,300],[180,-230,110,-310]].map(l=>l.map(v=>v*AF))){addLift(new V(x,hAt(x,z),z),new V(x2,hAt(x2,z2),z2),'Verre lift','stoel',false);
 const top=hAt(x2,z2)>hAt(x,z)?[x2,z2,x,z]:[x,z,x2,z2],mid=[(top[0]+top[2])/2+28*AF,(top[1]+top[3])/2+18*AF];
 const pts=curve([new V(top[0],0,top[1]),new V(mid[0],0,mid[1]),new V(top[2]+8,0,top[3]+8)],3),info=pathInfo(pts);info.col=0x1f7dff;PISTES.push(info);sc.add(WB.piste({pts,height:hAt,width:7,scale:MS,lift:.9,band:1.4,step:2.5*AF,rnd}).group);for(const p of pts)mark(p.x,p.z,8)}

/* ---------- game tiles ---------- */
const tiles=new THREE.Group();sc.add(tiles);const TEGELS=[],TEGEL={},labels=new THREE.Group();sc.add(labels);
for(const n of Object.values(N)){const wt=WB.tileForNode(n,{scale:1.12,sokkel:true,windowMaterial:winM}),a=wt.group;TEGELS.push(wt);TEGEL[n.id]=wt;a.position.copy(n.p);{const q={};let b=1e9,bs=0;for(let s=0;s<ROAD.len;s+=1.5){ROAD.at(s,q);const d=Math.hypot(q.x-n.p.x,q.z-n.p.z);if(d<b){b=d;bs=s}}if(b<9.5){/* naast de weg, zodat de bus erlangs kan */ROAD.at(bs,q);const side=(n.p.x-q.x)*-q.dz+(n.p.z-q.z)*q.dx,at=k=>[q.x-q.dz*9.5*k,q.z+q.dx*9.5*k];let k=side<0?-1:1;if(Math.abs(side)<2&&!free(...at(k))&&free(...at(-k)))k=-k;[a.position.x,a.position.z]=at(k);a.position.y=hAt(a.position.x,a.position.z)}}const tp=a.position;a.position.y+=.42;{const [gx,gz]=n.helling;a.quaternion.setFromUnitVectors(new V(0,1,0),new V(-gx,1,-gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0,1,0),hash(n.p.lat||n.lat,n.lon)*1.2-.6))}tiles.add(a);mark(tp.x,tp.z,7)}
tiles.updateMatrixWorld(true);for(const m of WEGLAMP)m.material=winM;
function label(text,p,w=26){const c=document.createElement('canvas');c.width=512;c.height=112;const g=c.getContext('2d');g.font='800 54px "Alegreya Sans",system-ui,sans-serif';const tw=Math.min(500,g.measureText(text).width+48);
 g.fillStyle='rgba(14,22,50,.82)';g.beginPath();const x=256-tw/2,r=28;g.moveTo(x+r,8);g.arcTo(x+tw,8,x+tw,104,r);g.arcTo(x+tw,104,x,104,r);g.arcTo(x,104,x,8,r);g.arcTo(x,8,x+tw,8,r);g.fill();
 g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,58,470);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true,fog:false}));s.userData.w=w;s.scale.set(w,w*112/512,1);s.position.copy(p);s.renderOrder=10;return s}
for(const [id,t] of [['dorp','Winterberg'],['ka','Kahler Asten'],['br','Bremberg'],['su','Sürenberg'],['po','Poppenberg']])labels.add(label(t,N[id].p.clone().add(new V(0,19,0))));
// graafplekken: een open plekje naast de route met een eigen paadje. Ze gaan voor op gebouwen en bos.
const GRAAF={},graafNr=new THREE.Group();sc.add(graafNr);graafNr.visible=!!window.__graafnr;const EIGEN=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(20261229);
const graafVol=[];let graafZet=()=>{};
{const ML=111320,MO=111320*Math.cos(51.19*Math.PI/180),xy=p=>[p.lon*MO,p.lat*ML],af=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),kr=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0},ll=([lat,lon])=>xy({lat,lon}),lij=[];
 for(const e of L.edges)if(e.type!=='pad'){const p=[xy(N[e.from]),...(e.via||[]).map(ll),xy(N[e.to])];for(let i=1;i<p.length;i++)lij.push([p[i-1],p[i]])}for(const b of L.banen||[])for(let i=1;i<b.pts.length;i++)lij.push([ll(b.pts[i-1]),ll(b.pts[i])]);
 // zelfde keuze als Graaf.tegel in het spel: de dichtstbijzijnde tegel waarvoor het paadje niets kruist
 const tegel=g=>{const p=xy(g),r=L.nodes.filter(n=>n.type!=='start').map(n=>[n,xy(n)]).map(([n,q])=>[n,q,af(p,q)]).sort((a,b)=>a[2]-b[2]);return (r.slice(0,8).find(([n,q])=>{const s=[q[0]+(p[0]-q[0])*.12,q[1]+(p[1]-q[1])*.12];return !lij.some(([a,b])=>kr(s,p,a,b))})||r[0]||[null])[0]};
 const G=(L.graaf||[]).map((g,i)=>({id:g.id,nr:i+1,p:toW(g.lat,g.lon),van:tegel(g)})),n=G.length;
 for(const g of G){FLAT.push({x:g.p.x,z:g.p.z,y:g.p.y,r:3.6,k:1.8});mark(g.p.x,g.p.z,5)}
 for(const g of G){if(!g.van)continue;const t=TEGEL[g.van.id].group.position,dx=g.p.x-t.x,dz=g.p.z-t.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,b=(EIGEN()-.5)*Math.min(7,l*.16);g.ry=Math.atan2(-ux,-uz);if(l<9)continue;
  const pts=curve([new V(t.x+ux*3.7,0,t.z+uz*3.7),new V((t.x+g.p.x)/2-uz*b,0,(t.z+g.p.z)/2+ux*b),new V(g.p.x-ux*3.6,0,g.p.z-uz*3.6)],1.5),info=pathInfo(pts);PADINFO.push(info);LIJN['gp-'+g.id]=pts;sc.add(WB.trail({pts,height:hAt,width:1.05,scale:MS*.9,lift:.24,step:1.3*Math.min(1.5,AF),rnd:EIGEN,lanterns:false,fence:false,vrij:naastWeg}).group);for(const q of pts)mark(q.x,q.z,2.2)}
 if(n){const s=MS*1.1,vorm=WB.plek('graafplek',{rnd:EIGEN}).vorm,im=vorm.map(m=>{const i=inst(m.geometry,m.material,n);return i});graafZet=(g,aan)=>{for(const m of im){setI(m,g.nr-1,g.p.x,g.p.y+.06,g.p.z,g.ry||0,aan?s:.0001);m.instanceMatrix.needsUpdate=true}};
  for(const g of G){graafZet(g,true);const nr=label(String(g.nr),new V(g.p.x,g.p.y+7,g.p.z),16);nr.userData.ver=2.1;graafNr.add(nr);let vol=null;
   GRAAF[g.nr]={id:g.id,nr:g.nr,p:g.p,van:g.van&&g.van.id,get stand(){return vol&&vol.group.visible?vol.state:'dicht'},play(st){if(st==='dicht'){if(vol)vol.group.visible=false;graafZet(g,true);return}if(!vol){vol=WB.plek('graafplek',{scale:s,rnd:EIGEN});vol.group.position.set(g.p.x,g.p.y+.06,g.p.z);vol.group.rotation.y=g.ry||0;sc.add(vol.group);graafVol.push(vol)}graafZet(g,false);vol.group.visible=true;vol.group.updateMatrixWorld(true);vol.play(st)}}}}}
// de vier speciale locaties: eerst meten of de ruimte vrij is, daarna vrijhouden van bos en huizen en de baan neerleggen
const plekken=new THREE.Group();sc.add(plekken);plekken.visible=!!window.__plek;
const PLEK=[['bob','Bobbaan',0x22b8ff],['rodel','Rodelbaan',0xff8a1f],['lang','Langlauf',0x2ecc71],['half','Halfpipe',0xd65cff]].map(([id,naam,kl])=>{const {pts,b}=BAAN[id],n=pts.length;let fout=0,tot=0,len=0;const st=[];
 for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],l=Math.hypot(c.x-a.x,c.z-a.z)||1,dx=(c.x-a.x)/l,dz=(c.z-a.z)/l;if(i)len+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);st.push([dx,dz]);for(const k of [-1,0,1]){tot++;if(!free(pts[i].x-dz*b*k,pts[i].z+dx*b*k))fout++}}
 // ligt de baan ergens te dicht op zichzelf? kruisen mag, langs elkaar schuren niet
 let krap=0;for(let i=0;i<n;i+=2)for(let j=i+12;j<n;j+=2){const d=Math.hypot(pts[i].x-pts[j].x,pts[i].z-pts[j].z);if(d<b*1.7&&Math.abs(st[i][0]*st[j][0]+st[i][1]*st[j][1])>.94&&Math.abs(pts[i].y-pts[j].y)<3&&!(id==='lang'&&j-i>n-14))krap++}
 const m=pts[n>>1],xs=pts.map(p=>p.x),zs=pts.map(p=>p.z),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,R=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))/2,vrij=Math.round((1-fout/tot)*100);
 const pos=[],idx=[],w=b+1.5;pts.forEach((p,i)=>{for(let k=0;k<=4;k++){const o=(k/2-1)*w,X=p.x-st[i][1]*o,Z=p.z+st[i][0]*o;pos.push(X,Math.max(hAt(X,Z),p.y)+(id==='half'?5:2.4),Z);if(i&&k){const q=i*5+k;idx.push(q,q-1,q-6,q,q-6,q-5)}}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);plekken.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:kl,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false})));
 return {id,naam,kl,x,z,y:hAt(x,z),R,vrij,gat:0,past:vrij>=97&&krap<3,krap,len:Math.round(len*I.mpp/AF),val:Math.round((Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y)))/U/ (1)),b}});
for(const id in BAAN)for(const p of BAAN[id].pts)mark(p.x,p.z,BAAN[id].b+1.5);
const bobT=(()=>{const p=BAAN.bob.pts.filter((_,i,a)=>i%3===0||i===a.length-1),b=WB.bobtrack({pts:p,height:hAt,scale:1.05,brug:1.7,portaal:false});sc.add(b.group);return b})();
// alles rond de bobbaan: eerst de plekken vlak maken en vrijhouden, dan neerzetten
const ARENA=(()=>{const plan=WB.bobplan({track:bobT,height:hAt,vrij:free,scale:1.05});for(const p of plan.plekken){FLAT.push({x:p.x,z:p.z,y:p.y,r:p.r*1.15,k:1.6});mark(p.x,p.z,p.r+1.5)}for(const p of bobT.pts)mark(p.x,p.z,5.5);const a=WB.bobarena({track:bobT,plan,height:hAt,scale:1.05,windowMaterial:winM,rnd});sc.add(a.group);a.plan=plan;return a})();
const legR=()=>WB.rodelbaan({pts:BAAN.rodel.pts,height:hAt,scale:MS,kaal:true}),legL=()=>WB.loipe({pts:BAAN.lang.pts,height:hAt,scale:MS,lift:.35,kaal:true}),legH=()=>{const p=BAAN.half.pts;return WB.halfpipe({a:p[0],b:p[p.length-1],height:hAt,scale:MS,kaal:true})};
// aankleding: eerst plekken zoeken, daar het terrein vlak maken en vrijhouden, en dan pas banen en gebouwen neerzetten
const SPEL=(()=>{const vraag=[['rodel',legR()],['lang',legL()],['half',legH()]].map(([id,baan])=>{const pts=id==='lang'?baan.pts.map(p=>({x:p.x,z:p.z,y:hAt(p.x,p.z)})):baan.pts,b={...baan,pts},plan=WB.locatieplan(id,{baan:b,height:hAt,vrij:free,scale:MS});for(const p of plan.plekken){FLAT.push({x:p.x,z:p.z,y:p.y-.04,r:p.r*1.08,k:1.6});mark(p.x,p.z,p.r+1.5)}if(plan.tapijt)for(const [i,p] of plan.tapijt.entries()){const C=plan.tapijt,a=C[Math.max(0,i-1)],e=C[Math.min(C.length-1,i+1)],dx=e.x-a.x,dz=e.z-a.z,l2=dx*dx+dz*dz||1,g=(e.y-a.y)/l2;FLAT.push({lijn:5,x:p.x,z:p.z,y:p.y-.12,r:2.4,k:2,gx:g*dx,gz:g*dz});mark(p.x,p.z,3)}return [id,b,plan]});
 const uit={};for(const [id,baan,plan] of vraag){const a=WB[id+'arena']({baan,plan,height:hAt,scale:MS,windowMaterial:winM,rnd});sc.add(a.group);uit[id]=a}return uit})();
const rodelB=legR(),loipeB=legL(),pipeB=legH();sc.add(rodelB.group,loipeB.group,pipeB.group);
for(const p of PLEK){const q=BAAN[p.id].pts,m=p.id==='bob'?q[q.length*.55|0]:p.id==='lang'?new V(p.x,0,p.z):q[q.length>>1];const l=label(p.naam,new V(m.x,hAt(m.x,m.z)+17,m.z),24);l.userData.ver=2.1;labels.add(l)}
// wat is er verschoven: rode paal op de oude plek, lijn met pijl naar de nieuwe plek
const verschil=new THREE.Group();sc.add(verschil);verschil.visible=!!window.__verschil;
for(const n of Object.values(N))if(n.was){const a=toW(...n.was),b=n.p,h=Math.max(a.y,b.y)+16,k=new THREE.QuadraticBezierCurve3(new V(a.x,a.y+6,a.z),new V((a.x+b.x)/2,h+Math.hypot(a.x-b.x,a.z-b.z)*.22,(a.z+b.z)/2),new V(b.x,b.y+9,b.z)),rood=glow(0xff4a3d,1),geel=glow(0xffc53d,1);
 verschil.add(mesh(new THREE.TubeGeometry(k,40,.9,8),geel,0,0,0,false));const t=k.getTangent(1),pijl=mesh(new THREE.ConeGeometry(3,7,12),geel,b.x,b.y+9,b.z,false);pijl.quaternion.setFromUnitVectors(new V(0,1,0),t);verschil.add(pijl);
 const ring=mesh(new THREE.TorusGeometry(4,.5,8,32),rood,a.x,a.y+1.4,a.z,false);ring.rotation.x=Math.PI/2;verschil.add(ring,mesh(CY(.35,.35,7),rood,a.x,a.y+3.5,a.z,false));const l=label('Was: '+n.name.split(' ')[0],new V(a.x,a.y+36,a.z),19);l.userData.ver=2.1;verschil.add(l);verschil.userData.l=(verschil.userData.l||[]).concat(l)}
// gebouwen: de toren op de Kahler Asten, skihutten op de toppen en de après-ski op de Bremberg
const HUIZEN=[];
function bouw(type,p,scale,rmin=11){const probe=WB.building(type,{scale,windowMaterial:winM}),R=probe.r;let best=null;
 for(let r=rmin;r<60;r+=2.5)for(let a=0;a<6.28;a+=.3){const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;let ok=true,lo=1e9,hi=-1e9;for(let b=0;b<6.28&&ok;b+=.5)for(const k of [0,.5,1,1.3]){const X=x+Math.cos(b)*R*k,Z=z+Math.sin(b)*R*k;if(!free(X,Z)){ok=false;break}if(k>1)continue;const y=hAt(X,Z);lo=Math.min(lo,y);hi=Math.max(hi,y)}if(!ok)continue;const cost=(hi-lo)*2.2+r*.35;if(!best||cost<best.cost)best={cost,x,z,y:(lo+hi)/2}}
 if(!best)return null;const g=probe.group,{x,z,y}=best;FLAT.push({x,z,r:R*1.02,k:1.25,y});g.position.set(x,y+.05,z);
 // voorkant naar de open kant, zodat de deur niet tegen de helling staat
 let ry=0,m=1e9;for(let a=0;a<6.28;a+=.2){const f=hAt(x+Math.sin(a)*R*2.2,z+Math.cos(a)*R*2.2)-Math.cos(a)*2.5;if(f<m){m=f;ry=a}}g.rotation.y=ry;sc.add(g);g.updateMatrixWorld();
 mark(x,z,Math.ceil(R*1.25+3));mark(x+Math.sin(ry)*R*1.3,z+Math.cos(ry)*R*1.3,Math.ceil(R));HUIZEN.push(probe);return probe}
mark(dorp.x+13,dorp.z-11,10);mark(dorp.x-9,dorp.z+9,6);bouw('toren',N.ka.p,1.05);const FEEST=bouw('apres',N.br.p,1.05);bouw('skihut',N.su.p,1.05);bouw('skihut',N.po.p,1.05);bouw('vakwerk',dorp,1,16);

/* ---------- feesthut, skislalom, mijn en boswachtershuisje: elk zoekt een vrije plek naast zijn tegel ---------- */
const EXTRA={};
{const wat=n=>n.type!=='speciaal'?null:['slalom','feesthut','mijn','boswachter'].includes(n.spel)?n.spel:/slalom/i.test(n.name)?'slalom':/feest/i.test(n.name)?'feesthut':/\bmijn\b/i.test(n.name)?'mijn':/boswacht/i.test(n.name)?'boswachter':null,VAN={};for(const n of L.nodes){const k=wat(n);if(k&&!VAN[k])VAN[k]=n}
 const NAAM={slalom:['Skislalom',0xff4236],feesthut:['Feesthut',0xffc53d],mijn:['Mijn',0x3fd6b0],boswachter:['Boswachtershuisje',0x7ad06a]};
 const klaar=(id,o,p,h)=>{const [naam,kl]=NAAM[id];EXTRA[id]=Object.assign(o,{id,naam,kl,p,tegel:VAN[id].id});const l=label(naam,new V(p.x,p.y+h,p.z),24);l.userData.ver=2.1;labels.add(l)};
 // een paadje van de tegel naar de ingang, alleen als daar niets in de weg ligt
 const loop=(n,x,z,mis)=>{const t=TEGEL[n.id].group.position,l=Math.hypot(x-t.x,z-t.z);if(l<11)return;const ux=(x-t.x)/l,uz=(z-t.z)/l,pts=curve([new V(t.x+ux*3.7,0,t.z+uz*3.7),new V(x,0,z)],1.5);let fout=0;for(const q of pts)if(Math.hypot(q.x-t.x,q.z-t.z)>10&&!free(q.x,q.z)&&!mis(q))fout++;if(fout>1)return;const info=pathInfo(pts);PADINFO.push(info);sc.add(WB.trail({pts,height:hAt,width:1.7,scale:MS,lift:.26,step:1.95,rnd:EIGEN,lanterns:info.len>26,fence:false,vrij:naastWeg}).group);for(const q of pts)mark(q.x,q.z,3)};
 if(VAN.slalom){const n=VAN.slalom,t=n.p,LEN=70,HB=15.5,O={};let best=null;
  for(let ox=-78;ox<=78;ox+=6)for(let oz=-78;oz<=78;oz+=6)for(let k=0;k<24;k++){const a=k*Math.PI/12,dx=Math.sin(a),dz=Math.cos(a),x=t.x+ox,z=t.z+oz;if(Math.max(Math.abs(x),Math.abs(x+dx*LEN))>W/2-22||Math.max(Math.abs(z),Math.abs(z+dz*LEN))>Dp/2-22)continue;
   const y0=hRaw(x,z),y1=hRaw(x+dx*LEN,z+dz*LEN),g=(y0-y1)/LEN;if(g<.16||g>.5)continue;let ok=true;for(let s=-10;s<=LEN+12&&ok;s+=6)for(let b=-HB;b<=HB;b+=5.1)if(!free(x+dx*s-dz*b,z+dz*s+dx*b)){ok=false;break}if(!ok)continue;
   let bult=0,kant=0;for(let s=0;s<=LEN;s+=10){bult=Math.max(bult,Math.abs(hRaw(x+dx*s,z+dz*s)-(y0-g*s)));kant=Math.max(kant,Math.abs(hRaw(x+dx*s-dz*12,z+dz*s+dx*12)-hRaw(x+dx*s+dz*12,z+dz*s-dx*12))/24)}
   const ver=Math.min(Math.hypot(ox+dx*LEN,oz+dz*LEN),Math.hypot(ox+dx*LEN*.5,oz+dz*LEN*.5)),c=bult*.8+kant*9+Math.abs(g-.3)*8+ver*.09;if(!best||c<best.c)best={c,x,z,dx,dz,y0,y1,g}}
  if(best){const {x,z,dx,dz,y0,g}=best,pts=[];for(let s=-12;s<=LEN+13;s+=3){const h=s<0?0:s>LEN?LEN:s,m=(hRaw(x+dx*h,z+dz*h)+hRaw(x+dx*Math.max(0,h-8),z+dz*Math.max(0,h-8))+hRaw(x+dx*Math.min(LEN,h+8),z+dz*Math.min(LEN,h+8)))/3;pts.push({x:x+dx*s,z:z+dz*s,y:lerp(y0-g*h,m,.35),h:s<0||s>LEN})}
   pts.forEach((q,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],G=q.h?0:(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z);FLAT.push({lijn:6,x:q.x,z:q.z,y:q.y,r:16,k:1.45,gx:G*dx,gz:G*dz});mark(q.x,q.z,17)});
   const e=WB.slalom({a:new V(x,0,z),b:new V(x+dx*LEN,0,z+dz*LEN),height:(X,Z)=>hAt(X,Z)+.12,scale:1.05,poorten:7,windowMaterial:winM,rnd:EIGEN});sc.add(e.group);const m=new V(x+dx*LEN*.5,0,z+dz*LEN*.5);m.y=hAt(m.x,m.z);klaar('slalom',e,m,18);e.vast=true;const zij=((t.x-m.x)*-dz+(t.z-m.z)*dx)<0?-1:1,fx=x+dx*(LEN+11)-dz*zij*9,fz=z+dz*(LEN+11)+dx*zij*9;loop(n,fx,fz,q=>Math.hypot(q.x-fx,q.z-fz)<14)}else console.warn('geen plek voor de skislalom')}
 for(const [id,s,h] of [['feesthut',1,22],['boswachter',1.05,14],['mijn',1.05,17]]){const n=VAN[id];if(!n)continue;const e=WB.plek(id,{scale:s,windowMaterial:winM,rnd:EIGEN});if(Math.abs(e.group.scale.x-s)>.01)e.group.scale.setScalar(s);const R=id==='feesthut'?Math.max(e.r,19):e.r*s,t=TEGEL[n.id].group.position;let best=null;
  for(let r=R+5;r<R+48;r+=3)for(let a=0;a<6.28;a+=.2){const x=t.x+Math.cos(a)*r,z=t.z+Math.sin(a)*r;if(Math.abs(x)>W/2-R-3||Math.abs(z)>Dp/2-R-3)continue;let ok=true,lo=1e9,hi=-1e9;for(const k of [0,.35,.7,1,1.12]){for(let b=0;b<6.28;b+=k<.5?.7:.26){const X=x+Math.cos(b)*R*k,Z=z+Math.sin(b)*R*k;if(!free(X,Z)){ok=false;break}if(k>1)continue;const y=hAt(X,Z);lo=Math.min(lo,y);hi=Math.max(hi,y)}if(!ok)break}if(!ok)continue;
   const naar=Math.atan2(t.x-x,t.z-z),gx=hAt(x-R,z)-hAt(x+R,z),gz=hAt(x,z-R)-hAt(x,z+R),dal=Math.atan2(gx,gz),mis=Math.abs(Math.atan2(Math.sin(naar-dal),Math.cos(naar-dal))),c=(hi-lo)*1.6+(r-R)*.75+(id==='mijn'?mis*4:mis*1.2);if(!best||c<best.c)best={c,x,z,y:lerp(lo,hi,.48),ry:naar+Math.atan2(Math.sin(dal-naar),Math.cos(dal-naar))*.35,hoog:hi-lo}}
  if(!best){console.warn('geen plek voor '+id);continue}const {x,z,y,ry}=best;FLAT.push({x,z,y,r:R*1.02,k:1.4});mark(x,z,Math.ceil(R*1.1));e.group.position.set(x,y+.04,z);e.group.rotation.y=ry;sc.add(e.group);e.group.updateMatrixWorld(true);e.plaats=best;klaar(id,e,new V(x,y,z),h);const k=R*(id==='feesthut'?.95:.8),fx=x+Math.sin(ry)*k,fz=z+Math.cos(ry)*k;loop(n,fx,fz,q=>Math.hypot(q.x-x,q.z-z)<R*1.25)}}

/* ---------- village: colourful chalets, church, lamps ---------- */
const smokeSrc=[],partyLights=[],KRAMEN=[];
const WALL=[0xfff0d6,0xe8543e,0xf2a93b,0x3f8fd8,0x4fae73,0xd978a8,0xa9673a,0x7a4a2a,0xf6d76b],ROOF=[0xc0392b,0x2c5f8a,0x2f7d5d,0x5b4a8a,0x9c4a2c,0x3c4a63];
{const DORP=WB.village();const houses=[];
 const cluster=(p,R,n,sc0)=>{let made=0,tries=0;while(made<n&&tries++<n*40){const a=rnd()*6.283,r=Math.sqrt(rnd())*R,x=p.x+Math.cos(a)*r*1.3,z=p.z+Math.sin(a)*r;
   if(!free(x,z)||!free(x+2.5,z)||!free(x-2.5,z)||(pond&&Math.hypot(x-pond.x,z-pond.z)<pond.r*1.7))continue;houses.push([x,z,Math.round(rnd()*3)*Math.PI/2+(rnd()-.5)*.5,sc0*(.75+rnd()*.45)]);mark(x,z,4);made++}};
 // kerstkraampjes: eerst de vrije plekken rond de kerstboom vastleggen, daarna pas de huizen
 {const tx=dorp.x-9,tz=dorp.z+9;for(let i=0;i<200&&KRAMEN.length<4;i++){const a=i*.42,r=7.5+i*.06,x=tx+Math.sin(a)*r,z=tz+Math.cos(a)*r;if(!free(x,z))continue;mark(x,z,4);KRAMEN.push({x,z,y:hAt(x,z)+.17,ry:Math.atan2(tx-x,tz-z),col:KRAMEN.length%2?0x2f6b4c:0xb8312b})}}
 cluster(dorp,52*Math.sqrt(AF),150,1);cluster(N.bus_dorp.p,26,26,.9);cluster(N.br.p,20,8,.85);cluster(N.kdal.p,22,12,.8);cluster(N.bure.p,20,9,.8);cluster(N.l11.p,22,9,.8);
 cluster(new V(-290*AF,0,70*AF),26,30,.9);cluster(new V(270*AF,0,-80*AF),26,30,.9);cluster(new V(40*AF,0,240*AF),30,30,.9);cluster(new V(-60*AF,0,-240*AF),24,22,.9);
 const winMat=glow(0xffc15a,1);// tussen de vakwerkhuizen staan chalets, een bakker, pensions, schuren en boshutten
 const SOORT=['chalet','bakker','chalet','pension','schuur','boshut','chalet','bakker'],KL=[0xf7f0e2,0xf6d08e,0xf2c3a0,0xcfe0d6],bij={};for(let i=houses.length-1,k=0;i>=0;i--)if(i%6===2){const t=SOORT[k++%SOORT.length],key=t+'|'+(['chalet','bakker','pension'].includes(t)?KL[k%4]:'');(bij[key]=bij[key]||[]).push(houses.splice(i,1)[0])}
 for(const key in bij){const [t,k]=key.split('|'),h=WB.houseParts(t,k?{color:+k}:{}),l=bij[key],a=inst(h.walls,WB.liftMaterials.body,l.length),b=inst(h.windows,winMat,l.length,sc,false);l.forEach(([x,z,ry,s0],i)=>{const y=hAt(x,z)-.25,s=s0*.8;for(const m of [a,b])setI(m,i,x,y,z,ry,s);if(h.smoke){const [p,u,q]=h.smoke;smokeSrc.push([x+(Math.cos(ry)*p+Math.sin(ry)*q)*s,y+u*s,z+(-Math.sin(ry)*p+Math.cos(ry)*q)*s])}})}
 const H=houses.length,im=[inst(DORP.walls,WB.liftMaterials.body.clone(),H),inst(DORP.windows,winMat,H,sc,false)],c=new C(),TINT=[0xffffff,0xfffaf3,0xf6f3ee,0xfff6ea,0xf1f5fb];
 houses.forEach(([x,z,ry,s0],i)=>{const y=hAt(x,z)-.35,s=s0*.84;for(const m of im)setI(m,i,x,y,z,ry,s);im[0].setColorAt(i,c.set(pick(TINT)));
  if(rnd()<.22){const [a,h,b]=DORP.smoke;smokeSrc.push([x+(Math.cos(ry)*a+Math.sin(ry)*b)*s,y+h*s,z+(-Math.sin(ry)*a+Math.cos(ry)*b)*s])}});
 window.__winMat=winMat;
 const ch=makeAsset('kerk'),cx=dorp.x+13,cz=dorp.z-11;ch.position.set(cx,hAt(cx,cz),cz);ch.scale.setScalar(2.6);ch.rotation.y=.3;sc.add(ch);mark(cx,cz,10);
 // christmas tree on the market square + string lights
 const tx=dorp.x-9,tz=dorp.z+9,ty=hAt(tx,tz);{const k=WB.treeGroup('kerstboom',{scale:1.55});k.group.position.set(tx,ty,tz);sc.add(k.group)}
 for(const k of KRAMEN){const h=WB.house('kraam',{scale:1.05,windowMaterial:winMat,color:k.col});h.group.position.set(k.x,k.y-.17,k.z);h.group.rotation.y=k.ry;sc.add(h.group)}
 mark(tx,tz,6);
 const lights=[];
 for(let k=0;k<5;k++){const a=k*1.256,x2=tx+Math.cos(a)*16,z2=tz+Math.sin(a)*16,y2=hAt(x2,z2)+5;for(let i=1;i<14;i++){const t=i/14;lights.push([lerp(tx,x2,t),lerp(ty+9,y2,t)-Math.sin(t*Math.PI)*1.6,lerp(tz,z2,t)])}}
 const li=inst(SP(.26,6,4),glow(0xffffff,1.6),lights.length,sc,false);lights.forEach((p,i)=>{setI(li,i,...p);li.setColorAt(i,c.set(JACKETS[i%5]))});partyLights.push(li);
}

/* ---------- frozen pond with skaters ---------- */
const skaters=[];
{const ice=mesh(new THREE.CircleGeometry(1,48),std(0x7fd8ff,{roughness:.12,metalness:.3}),pond.x,pond.y+.12,pond.z);ice.rotation.x=-Math.PI/2;ice.scale.set(pond.r*1.4,pond.r,1);ice.castShadow=false;sc.add(ice);mark(pond.x,pond.z,pond.r*1.5);
 for(let i=0;i<16;i++)skaters.push({r:.25+rnd()*.65,a:rnd()*6.28,v:(.35+rnd()*.5)*(rnd()<.8?1:-1)})}

/* ---------- mountains: terrain mesh, forests, distant peaks ---------- */
const terrMat=std(0xffffff,{vertexColors:true,roughness:.92,flatShading:true});
// onder pistes, paden en weg zakt het terrein iets, zodat er nergens sneeuw doorheen steekt
const GOOT=new Set(),gk=(x,z)=>Math.round(x)*8192+Math.round(z);for(const [l,R] of [[PISTES,3],[PADINFO,1],[[ROAD],3],[[BAAN.lang],2]])for(const p of l)for(const q of p.pts)for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++)if(a*a+b*b<=R*R+1)GOOT.add(gk(q.x+a,q.z+b));
function terrain(x0,x1,z0,z1,st,skip,drop){const nx=Math.round((x1-x0)/st),nz=Math.round((z1-z0)/st),pos=[],col=[],idx=[],c=new C(),snow=new C(0xeef5ff),shade=new C(0x8fb8f2),rock=new C(0x7b7fa6),lil=new C(0xdfe6ff);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*st,z=z0+j*st,y=hAt(x,z)-(drop||0)-(GOOT.has(gk(x,z))?.4:0);pos.push(x,y,z);
  const gx=(hAt(x+3,z)-hAt(x-3,z))/6,gz=(hAt(x,z+3)-hAt(x,z-3))/6,sl=Math.hypot(gx,gz);
  c.copy(snow).lerp(lil,fbm(x*.05,z*.05)).lerp(shade,ss(.25,.9,sl));if(Math.hypot(x/1.35,z)>250*AF)c.lerp(rock,ss(1.0,1.7,sl));col.push(c.r,c.g,c.b)}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){if(skip&&skip(x0+i*st,z0+j*st,st))continue;const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+1,a+1,b,b+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,terrMat);m.receiveShadow=true;sc.add(m)}
{const st=AF>1.7?2.5:2,f=v=>Math.round(v*AF/st)*st,S=8*AF;terrain(f(-208),f(208),f(-144),f(144),st);
terrain(-760*AF,760*AF,-600*AF,600*AF,S,(x,z,s)=>x>=-200*AF-.01&&x+s<=200*AF+.01&&z>=-136*AF-.01&&z+s<=136*AF+.01,.35)}
{const pts=[];for(let i=0;i<70;i++){const a=i/70*6.283+rnd()*.06,r=(780+rnd()*260)*AF,x=Math.cos(a)*r*1.2,z=Math.sin(a)*r,h=(90+rnd()*190)*AF;pts.push([x,z,h,70+rnd()*110])}
 const peak=merge([[CO(1,1,7),0x8fa6e8,0,.5,0],[CO(.46,.46,7),0xffffff,0,.775,0]]),im=inst(peak,std(0xffffff,{vertexColors:true,flatShading:true}),pts.length,sc,false);
 pts.forEach(([x,z,h,w],i)=>{dum.position.set(x,-60,z);dum.rotation.set(0,i,0);dum.scale.set(w,h,w);dum.updateMatrix();im.setMatrixAt(i,dum.matrix)})}
{
 const T=[],add=(n,xr,zr,dens,test)=>{let made=0,tries=0;while(made<n&&tries++<n*5){const x=(rnd()-.5)*xr,z=(rnd()-.5)*zr;if(!test(x,z)||fbm(x*.022+11,z*.022+5)<dens||!free(x,z))continue;T.push([x,z]);made++}};
 add(Math.round(9000*Math.min(1.35,AF)),W+16,Dp+16,.5,()=>true);
 add(9500,1100*AF,820*AF,.47,(x,z)=>(Math.abs(x)>W/2+8||Math.abs(z)>Dp/2+8)&&hAt(x,z)<95*AF*.5*(1+HF/AF));
 const bos=T.map(([x,z])=>{const f=fbm(x*.03+4,z*.03+9),k=rnd();return {type:k<.6?'rond':'rondsneeuw',x,y:hAt(x,z)-.3,z,s:.62+rnd()*.62}});// alleen het bos in het midden werpt schaduw, de rest valt buiten de zon-camera
 const dicht=b=>Math.hypot(b.x,b.z)<300*AF;WB.forest(sc,bos.filter(dicht),{rnd});for(const m of [].concat(WB.forest(sc,bos.filter(b=>!dicht(b)),{rnd})))m.castShadow=false;
 // aankleding langs de paden: struiken, rotsen, stronken, sneeuwpoppen, boshutten en een iglo
 const D=[],kinds=['struik','rots','struik','berk','stronk','sneeuwpop','struik','berk'];let nh=0;for(let i=0;i<900&&D.length<150;i++){const p=pick(PADINFO),q=p.at(rnd()*p.len),k=(rnd()<.5?-1:1)*(4.5+rnd()*5),x=q.x-q.dz*k,z=q.z+q.dx*k;if(!free(x,z))continue;if(nh<7&&free(x+4,z)&&free(x-4,z)&&free(x,z+4)&&free(x,z-4)&&rnd()<.25){const h=WB.house(nh%4===3?'iglo':'boshut',{scale:1.05,windowMaterial:winM});h.group.position.set(x,Math.min(hAt(x,z),hAt(x+2,z),hAt(x-2,z),hAt(x,z+2),hAt(x,z-2))+.1,z);h.group.rotation.y=Math.atan2(q.x-x,q.z-z);sc.add(h.group);mark(x,z,6);nh++;continue}mark(x,z,2);D.push({type:kinds[D.length%kinds.length],x,y:hAt(x,z)-.05,z,s:.95+rnd()*.5})}WB.forest(sc,D,{light:false,rnd})}

/* ---------- skiërs, snowboarders, wandelaars, kinderen en de boswachter ---------- */
const skin=0xffd2a8;
const DROP=(x,z)=>hAt(x,z)+.55;// de piste ligt iets boven het terrein
const SKIPAD=PISTES.map(p=>WB.trim(p,5.5)),dodge=new Map();
for(const p of SKIPAD){const c=[],o={};for(const id in N){const n=N[id].p;let best=[1e9,0];for(let s=4;s<p.len-4;s+=.8){p.at(s,o);const d=Math.hypot(o.x-n.x,o.z-n.z);if(d<best[0])best=[d,s]}if(best[0]<5){p.at(best[1],o);c.push({s:best[1],lat:(n.x-o.x)*-o.dz+(n.z-o.z)*o.dx,r:4})}}dodge.set(p,c)}
const afdaling=WB.riders({paths:SKIPAD,height:DROP,scale:MS,rnd,width:1.9,dodge}).add(230);
$('nSki').textContent=afdaling.list.length;
const PADEN=[],padPts=[];for(const e of L.edges.filter(e=>e.type==='pad')){const p=pathInfo(curve(PADPT(e),1.5));if(p.len>16)PADEN.push(WB.trim(p,4.5))}
const PADH=(x,z)=>hAt(x,z)+.3,wandelen=WB.walkers({paths:PADEN,height:PADH,scale:MS,rnd}).add('walker',46).add('kid',12);
{const near=[...PADEN].sort((a,b)=>hd(a.at(a.len/2,{}),N.ka.p)-hd(b.at(b.len/2,{}),N.ka.p))[0];wandelen.add('ranger',1,near)}
const boswachter=wandelen.list[wandelen.list.length-1];

/* ---------- particles ---------- */
function dot(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);return t}
const DOT=dot();
// pooled soft particles with their own size and alpha
function pool(n,add){const g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),sz=new Float32Array(n),al=new Float32Array(n),P=Array.from({length:n},()=>({life:0}));
 for(const [k,a,s] of [['position',pos,3],['col',col,3],['sz',sz,1],['al',al,1]])g.setAttribute(k,new THREE.BufferAttribute(a,s));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{map:{value:DOT},k:{value:600}},
  vertexShader:'attribute vec3 col;attribute float sz,al;uniform float k;varying vec3 c;varying float a;void main(){c=col;a=al;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*k/-p.z;gl_Position=projectionMatrix*p;}',
  fragmentShader:'uniform sampler2D map;varying vec3 c;varying float a;void main(){float m=texture2D(map,gl_PointCoord).a;if(m*a<.01)discard;gl_FragColor=vec4(c,m*a);}'});
 const pts=new THREE.Points(g,m);pts.frustumCulled=false;sc.add(pts);let nx=0;
 return {m,emit(o){const p=P[nx=(nx+1)%n];Object.assign(p,{vx:0,vy:0,vz:0,g:0,grow:0,a:1,max:o.life},o)},
  step(dt){for(let i=0;i<n;i++){const p=P[i];if(p.life>0){p.life-=dt;p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const k=Math.max(0,p.life/p.max);pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;col[i*3]=p.c[0];col[i*3+1]=p.c[1];col[i*3+2]=p.c[2];sz[i]=p.s+p.grow*(1-k);al[i]=p.a*Math.min(1,k*2)}else al[i]=0}
   for(const k of ['position','col','sz','al'])g.attributes[k].needsUpdate=true}}}
const spray=pool(1800),smoke=pool(1400),sparks=pool(2500,true);

/* ---------- snowfall ---------- */
const SN=7000,snow=(()=>{const g=new THREE.BufferGeometry(),a=new Float32Array(SN*3);for(let i=0;i<SN;i++){a[i*3]=(rnd()-.5)*700*AF;a[i*3+1]=rnd()*230-40;a[i*3+2]=(rnd()-.5)*520*AF}g.setAttribute('position',new THREE.BufferAttribute(a,3));
 const p=new THREE.Points(g,new THREE.PointsMaterial({size:1.4,map:DOT,transparent:true,depthWrite:false,opacity:.85}));p.frustumCulled=false;sc.add(p);return p})();

/* ---------- traffic, groomers, balloons, bob, sledders, helicopter, birds ---------- */
const vehicle=(col,len,h)=>{const g=new THREE.Group();g.add(box(2.6,h,len,std(col,{roughness:.4}),0,h/2+.7,0),box(2.66,.9,len*.82,std(0x1c2b52,{roughness:.15,metalness:.4}),0,h*.75+.7,0),box(2.7,.3,len+.05,snowM,0,h+.85,0));
 for(const x of [-1.2,1.2])for(const z of [-len*.32,len*.32]){const w=mesh(CY(.6,.6,.5,10),darkM,x,.6,z);w.rotation.z=Math.PI/2;g.add(w)}
 for(const x of [-.8,.8]){g.add(box(.5,.35,.1,glow(0xfff1b0,3),x,1.4,len/2+.03,false),box(.5,.35,.1,glow(0xff2a2a,2),x,1.4,-len/2-.03,false))}sc.add(g);return g};
const cars=[];[[0xe8453c,4,1.5],[0x2f8fe0,4,1.5],[0x3ecf8e,4,1.5],[0xf4f4f4,4,1.5],[0x9b59ff,4,1.5],[0xff8a1f,4,1.5]].forEach(([c,l,h],i)=>cars.push({o:vehicle(c,l,h),s:i/8*ROAD.len,d:i%2?1:-1,v:l>6?11:15+rnd()*7}));
const bussen=[0xc8262b,0xc8262b].map((paint,i)=>{const v=WB.vehicle('bus',{paint,rnd,sign:i?'Winterberg':'Kahler Asten'});sc.add(v.group);return {v,s:ROAD.len*(i?.75:.2),d:i?-1:1,sp:9,stop:0}});
const HALTES=roadIds.map(id=>{let b=[1e9,0];const o={};for(let s=0;s<ROAD.len;s+=2){ROAD.at(s,o);const d=Math.hypot(o.x-N[id].p.x,o.z-N[id].p.z);if(d<b[0])b=[d,s]}return clamp(b[1],10,ROAD.len-10)});
const groomers=[...PISTES].filter(p=>p.len>40).sort((a,b)=>b.len-a.len).slice(0,3).map(p=>{const v=WB.vehicle('pistenbully',{scale:MS*.9,rnd});sc.add(v.group);return {v,p:WB.trim(p,8),s:3,d:1}});
const scooters=[...PADEN].filter(p=>p.len>30).sort((a,b)=>b.len-a.len).slice(0,3).map((p,i)=>{const v=WB.vehicle('sneeuwscooter',{scale:MS,rnd,paint:[0x1f6fe0,0xf07a24,0x27a567][i]});sc.add(v.group);return {v,p,s:rnd()*p.len,d:1,sp:0}});
{const s=WB.treasure('slee',{scale:.8});s.group.position.set(0,.02,-3);if(scooters[0])scooters[0].v.group.add(s.group)}
const balloons=[[0xff3b30,0xffc53d],[0x1f7dff,0xffffff],[0x2ecc71,0xff5fa2]].map(([paint,paint2],i)=>{const v=WB.vehicle('luchtballon',{scale:1.5,paint,paint2,rnd});sc.add(v.group);return {v,R:[140,240,330][i]*AF,a:i*2.2,h:[163,193,173][i]*(.35+.65*HF),w:[.02,-.014,.01][i]}});
const bobs=[0xd8322a,0x1f6fe0].map((paint,i)=>{const v=WB.vehicle('bobslee',{scale:1.05,paint,rnd,number:String(i+1)});sc.add(v.group);return {v,s:-6-i*(bobT.len+70),nr:i+1,t:0}});
// snelheid van de bob: aanduwen, versnellen, na de finish (90%) remmen in de uitloop
const BOBL=bobT.len,ZIEL=BOBL*.9,bobV=s=>s<0?6:s<ZIEL?Math.min(24,4+s*.75):Math.max(1.2,24*Math.sqrt(Math.max(0,(BOBL-3-s)/(BOBL-3-ZIEL))));let BOBK=1;{let t=0;for(let s=0;s<ZIEL;s+=bobV(s)*.02)t+=.02;BOBK=55.4/t}// de klok toont tijden als op de echte baan (rond 55 seconden)
const RIT={rodel:rodelB,lang:loipeB,half:pipeB};for(const id in RIT)RIT[id]=WB.rijders(id,{baan:RIT[id],height:hAt,scale:MS,rnd});


const heli=WB.vehicle('helikopter',{scale:1.5,rnd});sc.add(heli.group);const HP=new THREE.CatmullRomCurve3([[-150,95,70],[-60,85,105],[60,70,95],[150,80,40],[130,95,-50],[20,105,-90],[-90,110,-70]].map(([x,h,z])=>[x*AF,h*(.4+.6*HF),z*AF]).map(([x,h,z])=>new V(x,Math.max(hAt(x,z)+34,h),z)),true),hv=new V(),hd2=new V();
const birds=inst(merge([[B(1.5,.08,.45),0x22263a,-.7,0,0,0,0,.35],[B(1.5,.08,.45),0x22263a,.7,0,0,0,0,-.35]]),vcm,24,sc,false);
// Apres-ski party at the Bremberg hut
const party=[];{const p=N.br.p;for(let i=0;i<26;i++){const a=rnd()*6.28,r=7+rnd()*5;party.push([p.x+Math.cos(a)*r,p.z+Math.sin(a)*r,rnd()*6])}}
if(FEEST){party.length=0;const w=new V();for(const [k,l] of [['s',FEEST.spots],['b',FEEST.bar]])for(const f of l){FEEST.world(f,w);party.push(Object.assign([w.x,w.z,rnd()*6],{y:w.y,ry:(f[3]||0)+FEEST.group.rotation.y}))}for(let i=0;i<16;i++){const a=rnd()*6.28,r=FEEST.r*(.5+rnd()*.45);FEEST.world([Math.cos(a)*3.6,.3,4.2+Math.sin(a)*1.1],w);party.push(Object.assign([w.x+(rnd()-.5)*2,w.z+(rnd()-.5),rnd()*6],{y:w.y}))}}
for(const p of party){p.k=rnd()<.7?'walker':'boarder';p.look=WB.look('walker',rnd,{f:rnd()<.4?1:rnd()<.5?8:0})}
const disco=[0xff2fd0,0x22d3ff,0xffd23f].map((c,i)=>{const m=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const g=CO(3,42,16).translate(0,-21,0),o=new THREE.Mesh(g,m);o.position.copy(FEEST?FEEST.group.position:N.br.p);o.position.y+=7;o.rotation.z=Math.PI;sc.add(o);return o});
// floodlights along the pistes + searchlights over the village, visible at night
const floods=[];for(const p of PISTES.slice(0,L.edges.filter(e=>e.type==='piste').length))for(let s=10;s<p.len;s+=26){const q=p.at(s);floods.push([q.x-q.dz*5.5,q.z+q.dx*5.5,q.x,q.z])}
const floodPoleIM=inst(CY(.18,.25,6,5).translate(0,3,0),steel,floods.length),floodLampIM=inst(B(1,.5,.5),glow(0xfff2c8,1),floods.length,sc,false);
const poolMat=new THREE.MeshBasicMaterial({map:DOT,color:0xffd99a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8});
const poolIM=inst(new THREE.PlaneGeometry(13,13).rotateX(-Math.PI/2),poolMat,floods.length,sc,false);poolIM.receiveShadow=false;
floods.forEach(([x,z,px,pz],i)=>{const y=hAt(x,z);setI(floodPoleIM,i,x,y,z);setI(floodLampIM,i,x,y+6.2,z,Math.atan2(px-x,pz-z));setI(poolIM,i,px,hAt(px,pz)+1,pz)});
const search=[[-12,8],[16,-6]].map(([x,z],i)=>{const m=new THREE.MeshBasicMaterial({color:i?0x8ab4ff:0xff8ae0,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
 const o=new THREE.Mesh(CO(9,190,20).rotateX(Math.PI).translate(0,95,0),m);o.position.set(dorp.x+x,dorp.y+2,dorp.z+z);sc.add(o);return o});

/* ---------- broken lifts ---------- */
const FX={spray,smoke,sparks,tone:.35};const lantaarn=new THREE.PointLight(0xffb45a,0,26,2);sc.add(lantaarn);
const alarm=new THREE.PointLight(0xff3020,0,60,2);sc.add(alarm);
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),3800)}
function count(){$('nLift').textContent=LIFTS.filter(l=>!l.broken).length+'/'+LIFTS.length}
function setBroken(l,b){if(l.broken===b)return;l.setBroken(b);
 if(b){const w=label('⚠ '+l.name+' kapot',l.mid.clone().add(new V(0,13,0)),34);l.warn=w;sc.add(w);toast(l.name+' is kapot. Klik er nog eens op om te repareren.')}
 else{sc.remove(l.warn);l.warn=null;toast(l.name+' draait weer.')}count()}
count();

/* ---------- time of day ---------- */
const KF=[ // hour, zenith, horizon, sun colour, sun power, sky light, ground light, hemi power, night
 [7,0x39469c,0xff9e8a,0xffb08a,.8,0xa9a0ff,0x6a4a7a,.55,.45],[9,0x2f86f0,0xcdeaff,0xffe9c8,1.35,0xbfdcff,0x8d8fc0,.58,0],[13,0x1f74ec,0xbfe6ff,0xfff6e6,1.5,0xcfe4ff,0x9aa0c8,.62,0],
 [15.5,0x3a78e0,0xffe3c0,0xffdca0,1.45,0xc8d4ff,0x9a82a8,.56,0],[16.8,0x5a52c8,0xffa45c,0xff9a48,1.35,0xc9a0ea,0x8a4a6a,.55,.15],[18,0x3b1e8c,0xff4f9a,0xff6ab0,.75,0x9a6ae0,0x5a2a70,.6,.6],
 [19.5,0x120c46,0x5b2a9c,0x8ea2ff,.55,0x5a63d0,0x2a2050,.55,.92],[24,0x050a2c,0x1d2a72,0x9db4ff,.55,0x4a5cc0,0x1c1a44,.5,1]];
const cz=new C(),ch=new C(),ca=new C();let night=0,hour=10,playing=!still,storm=0,stormT=0;
const sky=new THREE.Mesh(new THREE.SphereGeometry(2600,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{z:{value:new C()},h:{value:new C()},s:{value:new V()},sc:{value:new C()},n:{value:0},t:{value:0},st:{value:0}},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 z,h,s,sc;uniform float n,t,st;varying vec3 d;
float H(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=H(vec3(i,1.)),b=H(vec3(i+vec2(1,0),1.)),c=H(vec3(i+vec2(0,1),1.)),e=H(vec3(i+1.,1.));return mix(mix(a,b,f.x),mix(c,e,f.x),f.y);}
void main(){vec3 v=normalize(d);vec3 c=mix(h,z,pow(clamp(v.y*1.5,0.,1.),.6));
 float k=max(dot(v,s),0.);c+=sc*(pow(k,900.)*5.+pow(k,12.)*.25)*(1.-st);
 if(v.y>.02){vec2 p=v.xz/(v.y+.12)*2.+vec2(t*.01,0.);float cl=smoothstep(.55,.85,N(p)*.6+N(p*2.3)*.4);c=mix(c,mix(h,vec3(1.),.6*(1.-n)),cl*.55*(1.-n*.7));
  vec3 q=floor(v*330.);float r=H(q);c+=vec3(step(.996,r))*n*(1.2+.8*sin(t*3.+r*900.))*smoothstep(.02,.25,v.y);
  float au=smoothstep(.08,.25,v.y)*smoothstep(.55,.25,v.y)*smoothstep(0.,-.6,v.z);c+=mix(vec3(.1,1.,.6),vec3(.7,.3,1.),smoothstep(.2,.45,v.y))*au*pow(N(vec2(atan(v.x,v.z)*14.+t*.3,t*.15)),2.)*n*n*.8;}
 c=mix(c,vec3(dot(c,vec3(.33))),st*.8);gl_FragColor=vec4(c,1.);}`}));
sky.frustumCulled=false;sc.add(sky);
function applyTime(){let i=1;while(i<KF.length-1&&KF[i][0]<hour)i++;const a=KF[i-1],b=KF[i],f=clamp((hour-a[0])/(b[0]-a[0]),0,1),col=(k,o)=>o.set(a[k]).lerp(ca.set(b[k]),f),num=k=>lerp(a[k],b[k],f);
 night=num(8);const u=sky.material.uniforms;col(1,u.z.value);col(2,u.h.value);col(3,u.sc.value);u.n.value=night;u.st.value=storm;
 const th=clamp((hour-7)/(17.6-7),0,1)*Math.PI,el=Math.max(.06,Math.sin(th)),sd=new V(Math.cos(th)*.9,el*.75+.05,.45).normalize(),moon=new V(-.4,.65,.5).normalize();
 const ld=sd.lerp(moon,ss(17.6,19,hour)).normalize();u.s.value.copy(ld);// de schaduw volgt de camera: dichtbij scherp, van ver af de hele kaart
 {const d=cam.position.distanceTo(oc.target),h=[90,135,200,300,450,640].find(v=>v>=d*.85)||640,g=h/1024*8,s=sun.shadow.camera;sun.target.position.set(Math.round(oc.target.x/g)*g,0,Math.round(oc.target.z/g)*g);if(s.right!==h){s.left=-h;s.right=h;s.top=h;s.bottom=-h;s.updateProjectionMatrix();sun.shadow.normalBias=.25+h/600}}
 sun.position.copy(ld).multiplyScalar(1000).add(sun.target.position);col(3,sun.color);sun.intensity=num(4)*lerp(.66,1,night)*(1-storm*.65);
 col(5,hemi.color);col(6,hemi.groundColor);hemi.intensity=num(7)*lerp(.74,1,night)+storm*.15;
 bloom.strength=lerp(.12,.7,ss(.05,.8,night));bloom.threshold=lerp(1.05,.85,night);
 sc.fog.color.copy(u.h.value).lerp(cz.set(0xaab4cc),storm*.8);if(storm>0)u.h.value.copy(sc.fog.color);
 const w=ss(.05,.7,night);winM.color.set(0xffc15a).multiplyScalar(.5+w*2.3);__winMat.color.copy(winM.color);
 poolMat.opacity=w*.55;floodLampIM.material.color.set(0xfff2c8).multiplyScalar(.6+w*4);
 search.forEach((o,k)=>{o.material.opacity=ss(.55,.95,night)*.13*(1-storm);o.rotation.set(Math.sin(T*.4+k*2)*.5,0,Math.cos(T*.31+k*3)*.5)});
 disco.forEach((o,k)=>{o.material.opacity=ss(.3,.8,night)*.16;o.rotation.set(Math.PI+Math.sin(T*1.7+k*2.1)*.55,0,Math.cos(T*1.3+k*2.1)*.55)});
 const hh=Math.floor(hour)%24,mm=Math.floor((hour%1)*6)*10;$('clock').textContent=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')}

/* ---------- fireworks ---------- */
const rockets=[];
function firework(){const x=dorp.x+(rnd()-.5)*130-20,z=dorp.z+(rnd()-.5)*90;rockets.push({x,y:hAt(x,z),z,top:hAt(x,z)+55+rnd()*45,c:pick([[4,.6,.6],[.6,2.6,4],[4,3,.5],[.8,4,1.2],[3.5,.8,4],[4,1.8,.4]])})}
function stepFireworks(dt){for(let i=rockets.length-1;i>=0;i--){const r=rockets[i];r.y+=60*dt;sparks.emit({x:r.x,y:r.y,z:r.z,c:[2.5,2,1],s:1.6,life:.35});
 if(r.y>=r.top){for(let k=0;k<110;k++){const u=rnd()*2-1,a=rnd()*6.283,q=Math.sqrt(1-u*u),v=20+rnd()*6;sparks.emit({x:r.x,y:r.y,z:r.z,vx:q*Math.cos(a)*v,vy:u*v,vz:q*Math.sin(a)*v,g:9,c:r.c,s:2.2,life:1.3+rnd()*.7})}rockets.splice(i,1)}}}

/* ---------- camera ---------- */
let mode='tour',shot=null,shotT=0;const from={p:new V(),l:new V()};let blend=1;
const orbit=(c,r,h,a0,sw,dur,ly=0)=>({dur,at(t,p,l){const a=a0+sw*t/dur;p.set(c.x+Math.cos(a)*r,c.y+h,c.z+Math.sin(a)*r);l.set(c.x,c.y+ly,c.z)}});
const fly=(pts,looks,dur)=>{const a=new THREE.CatmullRomCurve3(pts),b=new THREE.CatmullRomCurve3(looks);return {dur,at(t,p,l){const k=ss(0,1,t/dur)*.6+clamp(t/dur,0,1)*.4;a.getPoint(k,p);b.getPoint(k,l)}}};
const up=(p,x,y,z)=>new V(p.x+x,Math.max(p.y+y,hAt(p.x+x,p.z+z)+9),p.z+z);
const overview=()=>orbit(new V(-5*AF,62*HF,0),318*AF,215*AF,1.15+Math.sin(T*.1)*.3,.35,22,-10);
const dive=()=>fly([up(dorp,70,90,130),up(dorp,45,30,55),up(dorp,8,16,34),up(dorp,-35,18,14),up(N.bus_vork.p,6,20,32),up(N.br.p,26,28,40)],[dorp,dorp.clone().add(new V(0,4,0)),up(dorp,-12,4,-8),up(N.bus_vork.p,30,4,0),N.bus_vork.p.clone(),N.br.p.clone()],24);
const pano=()=>{const a=.9+rnd()*1.4;return orbit(new V(0,62*HF,0),400*AF,95*AF,a,.45,18,4)};
const SHOTS=[overview,pano,dive,...['bob','half','lang','rodel'].map(id=>()=>{const k=plek(id);return orbit(k.l,Math.hypot(k.p.x-k.l.x,k.p.z-k.l.z)*.8,(k.p.y-k.l.y)*.8,Math.atan2(k.p.z-k.l.z,k.p.x-k.l.x)-.3,.6,13)}),()=>orbit(FEEST?FEEST.group.position:N.br.p,24,12,.2+rnd(),.7,12,3),()=>orbit(bobT.pts[bobT.pts.length>>1],30,18,rnd()*6,.8,12,1),()=>orbit(N.ka.p,85,42,rnd()*6,.7,14,8),()=>{const l=pick(LIFTS.filter(l=>l.playable));return orbit(l.a,19,13,rnd()*6,.7,11,3)},()=>{const r=pick(wandelen.list);return orbit(new V(r.x,r.y,r.z),12,12,rnd()*6,.6,9,1.5)},()=>{const l=LIFTS.find(l=>l.broken)||pick(LIFTS.filter(l=>l.playable));return orbit(l.mid,52,24,rnd()*6,.8,11,-2)},
 ...Object.keys(EXTRA).map(id=>()=>{const k=plek(id);return orbit(k.l,Math.hypot(k.p.x-k.l.x,k.p.z-k.l.z),k.p.y-k.l.y,Math.atan2(k.p.z-k.l.z,k.p.x-k.l.x)-.3,.6,13)}),
 ()=>{const p=pick(PISTES.slice(0,12));const q=(s,y,b)=>{const o=p.at(s);return new V(o.x-o.dx*b,hAt(o.x,o.z)+y,o.z-o.dz*b)};return fly([q(0,18,26),q(p.len*.35,13,24),q(p.len*.7,12,24)],[q(p.len*.2,0,0),q(p.len*.6,0,0),q(p.len,0,0)],12)},
 overview,()=>orbit(new V(pond.x,pond.y,pond.z),48,30,rnd()*6,.7,11),()=>orbit(dorp,80,40,rnd()*6,.8,15,4)];
const plek=id=>{const E=EXTRA[id];if(E){let k=E.kijk.geheel;if(typeof k==='function')k=k();const f=q=>{const v=new V(...q);return E.vast?v:v.applyMatrix4(E.group.matrixWorld)},p=f(k[0]),l=f(k[1]),m=Math.max(1.15,1.05/Math.max(.45,cam.aspect));p.sub(l).multiplyScalar(m).add(l);p.y=Math.max(p.y,hAt(p.x,p.z)+6);return {p,l}}const p=PLEK.find(p=>p.id===id),B=BAAN[id].pts,a=B[0],b=B[B.length-1];let dx=b.x-a.x,dz=b.z-a.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;if(id==='lang'){dx=.25;dz=.97}const r=p.R*(id==='half'?2.9:id==='lang'?2.5:2.6)*Math.max(1,.95/Math.max(.45,cam.aspect)),h=r*(id==='lang'?.95:id==='half'?.42:.72),k=id==='half'?.38:.7;// van de dalkant af kijken, iets van opzij
 const vx=dx-dz*k,vz=dz+dx*k,m=Math.hypot(vx,vz),X=p.x+vx/m*r,Z=p.z+vz/m*r;return {p:new V(X,Math.max(p.y+h,hAt(X,Z)+12),Z),l:new V(p.x,p.y,p.z)}};
const naarPlek=(id,vlieg)=>{const k=plek(id);if(vlieg&&window.__kaart){const x=k.p.x-k.l.x,y=k.p.y-k.l.y,z=k.p.z-k.l.z,h=Math.hypot(x,z);__kaart.vlieg({x:k.l.x,z:k.l.z,hoog:k.l.y,d:Math.hypot(h,y),a:Math.atan2(x,z),k:Math.atan2(h,y)});return}setMode('free');cam.position.copy(k.p);oc.target.copy(k.l);oc.update()};window.__naarPlek=naarPlek;window.__rijMee=id=>rijMee(id);
let shotI=0;
function go(s){from.p.copy(cam.position);from.l.copy(oc.target);blend=0;shot=s;shotT=0}
const P1=new V(),L1=new V();
// meerijden: camera vlak achter de bob, na de uitloop weer los boven de baan
const RITEN=id=>RIT[id]||(EXTRA[id]&&EXTRA[id].mee?EXTRA[id]:null);let ritId='bob',ritT=0;const rijMee=(id='bob')=>{setMode('bob');ritId=id;ritT=0;if(id==='bob'){bobs[0].s=0;bobs[0].t=0;bobs[0].wacht=0;bobs[1].s=-(BOBL+76);bobs[1].wacht=0}if(RITEN(id))RITEN(id).mee(0)};
// camera voor slee, langlaufer en boarder; geeft true als de rit klaar is
const ritCam=(id,dt)=>{ritT+=dt;if(RITEN(id).camera(dt,P1,L1))return true;const k=ritT<.1?1:Math.min(1,dt*(id==='rodel'||id==='slalom'?14:7));cam.position.lerp(P1,k);oc.target.lerp(L1,k);cam.lookAt(oc.target)};
const bA={},bB={};
function camStep(dt){grade.uniforms.tilt.value=mode==='bob'?0:1;if(mode==='bob'&&ritId!=='bob'){if(ritCam(ritId,dt))naarPlek(ritId);return}if(mode==='bob'){const b=bobs[0];if(b.s<0||b.wacht>3){naarPlek('bob');return}bobT.at(Math.max(.2,b.s-4.8),b.sp*.3,bA);bobT.at(Math.min(BOBL-.5,b.s+4.5),b.sp*.5,bB);P1.set(bA.x,bA.y+2.45,bA.z);L1.set(bB.x,bB.y+.6,bB.z);const k=b.s<.6?1:Math.min(1,dt*14);cam.position.x=P1.x;cam.position.z=P1.z;cam.position.y=lerp(cam.position.y,P1.y,k);oc.target.lerp(L1,k);cam.lookAt(oc.target);return}if(mode!=='tour'){if(window.__kaart){__kaart.stap(dt);grade.uniforms.tilt.value=__kaart.tilt()}oc.update();cam.position.y=Math.max(cam.position.y,hAt(cam.position.x,cam.position.z)+3);return}if(!shot||shotT>shot.dur){go(SHOTS[shotI++%SHOTS.length]())}shotT+=dt;blend=Math.min(1,blend+dt/3);shot.at(shotT,P1,L1);const k=ss(0,1,blend);
 cam.position.lerpVectors(from.p,P1,k);oc.target.lerpVectors(from.l,L1,k);cam.position.y=Math.max(cam.position.y,hAt(cam.position.x,cam.position.z)+8);cam.lookAt(oc.target)}
function setMode(m){mode=m;if(m!=='bob')for(const id in RIT)RIT[id].los&&RIT[id].los();if(m!=='bob'&&EXTRA.slalom)EXTRA.slalom.los();$('bTour').setAttribute('aria-pressed',m==='tour');shot=null}

/* ---------- post: bloom, colour, miniature tilt-shift ---------- */
const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});// 24-bits diepte: anders schemert het terrein van ver door wegen en pistes heen

const comp=new THREE.EffectComposer(rd,rt);comp.addPass(new THREE.RenderPass(sc,cam));
const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(512,512),.5,.45,.95);comp.addPass(bloom);
const grade=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null},px:{value:new THREE.Vector2()},tilt:{value:1}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 px;uniform float tilt;varying vec2 v;
void main(){float b=smoothstep(.2,.52,abs(v.y-.47))*tilt;vec3 c=texture2D(tDiffuse,v).rgb;
 if(b>.01){vec3 s=c;float n=1.;for(int i=0;i<12;i++){float a=float(i)*2.399,r=sqrt((float(i)+.5)/12.)*b*5.;s+=texture2D(tDiffuse,v+vec2(cos(a),sin(a))*r*px).rgb;n+=1.;}c=s/n;}
 c=mix(c,vec3(1.)-exp(-(c-.8)*2.2)*.2,step(.8,c));
 float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.25),0.);
 c=pow(c,vec3(1./2.2));c*=1.-.28*pow(length(v-.5)*1.25,3.);gl_FragColor=vec4(c,1.);}`});
comp.addPass(grade);
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;rd.setSize(w,h,false);comp.setPixelRatio(PR);comp.setSize(w,h);cam.aspect=w/h;cam.fov=w<h?52:36;cam.updateProjectionMatrix();grade.uniforms.px.value.set(1/w,1/h);
 for(const p of [spray,smoke,sparks])p.m.uniforms.k.value=h*PR*.9}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();

/* ---------- controls ---------- */
const press=(id,v)=>$(id).setAttribute('aria-pressed',v);
document.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{hour=+b.dataset.h;$('time').value=hour;playing=false;press('bPlay',false)});
$('time').oninput=e=>{hour=+e.target.value;playing=false;press('bPlay',false)};
$('bPlay').onclick=()=>{playing=!playing;press('bPlay',playing)};press('bPlay',playing);
const bovenaf=()=>{cam.position.set(20*AF,62*HF+308*AF,290*AF);oc.target.set(-5*AF,62*HF,8*AF)};
$('bTour').onclick=()=>setMode(mode==='tour'?'free':'tour');
$('bDive').onclick=()=>{setMode('tour');go(dive())};
$('bTop').onclick=()=>{if(window.__kaart)__kaart.alles();else{setMode('free');bovenaf()}};
$('bBreak').onclick=()=>{const l=pick(LIFTS.filter(l=>l.playable&&!l.broken));if(!l)return;setBroken(l,true);setMode('tour');go(orbit(l.mid,48,22,rnd()*6,.9,12,-2))};
$('bFix').onclick=()=>LIFTS.forEach(l=>setBroken(l,false));
$('bSnow').onclick=()=>{stormT=stormT?0:1;press('bSnow',!!stormT)};
$('bTiles').onclick=()=>{tiles.visible=labels.visible=!tiles.visible;press('bTiles',tiles.visible)};
$('bFire').onclick=()=>{if(night<.5){hour=21.5;$('time').value=hour;playing=false;press('bPlay',false)}for(let i=0;i<7;i++)setTimeout(firework,i*350)};
const hideUI=()=>{const c=document.body.classList.toggle('clean');$('show').textContent=c?'Knoppen tonen (H)':'Knoppen verbergen (H)';press('show',c)};
$('show').onclick=hideUI;addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&e.target.tagName!=='INPUT')hideUI()},sig);
let down=null,tik=0,vorig=0;const ray=new THREE.Raycaster();
rd.domElement.addEventListener('pointerdown',e=>{clearTimeout(tik);down=e.isPrimary&&!e.button?[e.clientX,e.clientY]:null},sig);
rd.domElement.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>6&&mode==='bob')naarPlek(ritId)},sig);// filmcamera loslaten gebeurt in kaart.js
addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6&&e.target===rd.domElement&&!document.body.classList.contains('playing')){ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);const h=ray.intersectObjects(hitList)[0];const nu=performance.now(),dubbel=nu-vorig<340;vorig=nu;if(h&&!dubbel)tik=setTimeout(()=>setBroken(h.object.userData.lift,!h.object.userData.lift.broken),340)}down=null},sig);

/* ---------- animation ---------- */
let T=0,fwT=2,acc=0;const q={},clk=new THREE.Clock();
function step(dt){T+=dt;
 if(playing){hour+=dt*(night>.9?.09:.13);if(hour>=24)hour=7;$('time').value=hour}
 storm+=(stormT-storm)*Math.min(1,dt*.8);applyTime();
 sky.material.uniforms.t.value=T;sky.position.copy(cam.position);
 // lifts
 volk.begin(cam);let ai=null;for(const l of LIFTS){l.update(dt,T,volk,FX);if(l.broken){ai=ai||l;l.warn.material.opacity=.7+.3*Math.sin(T*6)}}
 if(ai){alarm.position.set(ai.a.x,ai.a.y+9,ai.a.z);alarm.intensity=Math.sin(T*9)>0?1.6:.1}else alarm.intensity=0;
 if(tiles.visible)for(const t of TEGELS)t.update(dt,T,volk,FX);for(const k of KRAMEN)volk.put('walker',k.x,k.y,k.z,k.ry,MS*.95,'wave',WB.at('walker','wave',T+k.x),k.look=k.look||WB.look('walker',rnd,{f:0}));
 afdaling.update(dt,T,volk,FX,1-storm*.35);wandelen.update(dt,T,volk);
 lantaarn.position.set(boswachter.x||0,(boswachter.y||0)+3,boswachter.z||0);lantaarn.intensity=ss(.3,.8,night)*.9;
 for(let i=0;i<skaters.length;i++){const k=skaters[i];k.a+=k.v*dt;const x=pond.x+Math.cos(k.a)*pond.r*1.3*k.r,z=pond.z+Math.sin(k.a)*pond.r*.92*k.r;k.look=k.look||WB.look('walker',rnd,{f:rnd()<.5?8:1});volk.put('walker',x,pond.y+.15,z,Math.atan2(-Math.sin(k.a)*1.4*k.v,Math.cos(k.a)*k.v),MS*(i%4?1:.72),'walk',(T*.55+i*.37)%1,k.look,0,Math.sin(T*3.4+i)*.12)}
 // traffic drives on the right and turns at the ends
 for(const c of cars){// afstand houden: niemand rijdt door de bus of door elkaar
  let vrij=99;for(const o of [...cars,...bussen])if(o!==c&&o.d===c.d){const a=(o.s-c.s)*c.d-(o.v&&o.v.group?4:0);if(a>0&&a<vrij)vrij=a}const mag=clamp((vrij-7)*1.6,0,c.v);c.nu=lerp(c.nu===undefined?c.v:c.nu,mag,Math.min(1,dt*3));if(vrij<6)c.nu=0;c.s+=c.nu*dt*c.d;if(c.s>ROAD.len){c.s=ROAD.len;c.d=-1}if(c.s<0){c.s=0;c.d=1}ROAD.at(c.s,q);const x=q.x+q.dz*1.5*-c.d,z=q.z-q.dx*1.5*-c.d;c.o.position.set(x,hAt(x,z)+.55,z);c.o.rotation.y=Math.atan2(q.dx*c.d,q.dz*c.d)}
 // rijdende modellen volgen de helling van het terrein
 const zet=(v,x,z,ry,up,roll=0)=>{const h=v.len*.3,a=hAt(x+Math.sin(ry)*h,z+Math.cos(ry)*h),b=hAt(x-Math.sin(ry)*h,z-Math.cos(ry)*h);v.place(x,Math.max((a+b)/2,hAt(x,z))+up,z,ry,Math.atan2(b-a,2*h),roll);v.lights(night>.25)};
 const draai=(o,ry,k)=>{if(o.ry===undefined)o.ry=ry;let d=ry-o.ry;d=Math.atan2(Math.sin(d),Math.cos(d));o.ry+=d*Math.min(1,dt*k);return d};
 for(const b of bussen){if(b.stop>0)b.stop-=dt;else{const p0=b.s;b.s+=b.sp*dt*b.d;for(const h of HALTES)if((p0-h)*(b.s-h)<0){b.stop=4;b.s=h;break}if(b.s>ROAD.len-7){b.s=ROAD.len-7;b.d=-1}if(b.s<7){b.s=7;b.d=1}if(b.stop>0)b.s+=b.d*.01}
  ROAD.at(b.s,q);const dr=draai(b,Math.atan2(q.dx*b.d,q.dz*b.d),3);b.v.steer(dr*2).doors(b.stop>.8?1:0);zet(b.v,q.x-q.dz*1.5*b.d,q.z+q.dx*1.5*b.d,b.ry,.6);b.v.update(dt,b.stop>0?0:b.sp,T,volk)}
 for(const g of groomers){const on=night>.35;g.v.group.visible=on;if(!on)continue;g.s+=5*dt*g.d;if(g.s>g.p.len-1)g.d=-1;if(g.s<1)g.d=1;g.p.at(g.s,q);draai(g,Math.atan2(q.dx*g.d,q.dz*g.d),1.6);zet(g.v,q.x,q.z,g.ry,.55);g.v.update(dt,5,T,volk)}
 for(const g of scooters){g.s+=11*dt*g.d;if(g.s>g.p.len-2)g.d=-1;if(g.s<2)g.d=1;g.p.at(g.s,q);const dr=draai(g,Math.atan2(q.dx*g.d,q.dz*g.d),4);g.v.steer(dr*2);zet(g.v,q.x+q.dz*3.5,q.z-q.dx*3.5,g.ry,.05,-dr*.6);g.v.update(dt,11,T,volk);if(rnd()<dt*16)spray.emit({x:q.x+q.dz*3.5-Math.sin(g.ry)*1.6,y:hAt(q.x,q.z)+.5,z:q.z-q.dx*3.5-Math.cos(g.ry)*1.6,vy:2.5,g:7,c:[.9,.95,1],s:.6,grow:1.5,a:.7,life:.6})}
 for(const g of HUIZEN)g.update(dt,T,night>.4,FX);
 for(const b of balloons){b.a+=b.w*dt;const u=Math.sin(T*.5+b.R);b.v.brander(u>.2?1:0);b.v.place(Math.cos(b.a)*b.R*1.2,b.h+Math.sin(T*.3+b.R)*6,Math.sin(b.a)*b.R,T*.05+b.R,Math.sin(T*.6+b.R)*.02,Math.sin(T*.5+b.R)*.03);b.v.nacht(night);b.v.update(dt,0,T,volk)}
 {let run={tijd:null};for(const b of bobs){if(b.s>=BOBL-3.2){b.wacht=(b.wacht||0)+dt;if(b.wacht>4){b.wacht=0;b.s=-(BOBL+76);b.t=0;b.k=BOBK*(.985+rnd()*.03)}}else{const v=bobV(b.s);b.s+=dt*v;b.sp=v;if(b.s>0&&b.s<ZIEL)b.t+=dt*(b.k||BOBK)}const on=b.s>0;b.v.group.visible=on;if(!on)continue;bobT.at(b.s,b.sp,q);b.v.pushing=b.s<9;b.v.place(q.x,q.y+.02,q.z,q.ry,q.rx,q.rz);b.v.update(dt,b.wacht?0:b.sp,T,volk);run={tijd:b.t,klaar:b.s>=ZIEL,nr:b.nr,p:{x:q.x,z:q.z}};if(b.sp>14&&b.s>12&&rnd()<dt*22)spray.emit({x:q.x-Math.sin(q.ry)*1.7,y:q.y+.15,z:q.z-Math.cos(q.ry)*1.7,vy:1,g:5,c:[.92,.96,1],s:.25,grow:.9,a:.7,life:.5})}ARENA.update(dt,T,volk,ss(.3,.8,night),run)}
 // sleeën, langlaufers en boarders met hun publiek en borden
 for(const id in RIT)SPEL[id].update(dt,T,volk,ss(.3,.8,night),RIT[id].update(dt,T,volk,spray));
 for(const id in EXTRA)EXTRA[id].update(dt,T,volk,ss(.3,.8,night),FX);for(const g of graafVol)if(g.group.visible)g.update(dt,T,volk,ss(.3,.8,night),FX);
 {const u=(T/62)%1;HP.getPointAt(u,hv);HP.getTangentAt(u,hd2);const ry=Math.atan2(hd2.x,hd2.z);let d=ry-(heli.ry===undefined?ry:heli.ry);d=Math.atan2(Math.sin(d),Math.cos(d));heli.ry=ry;heli.rol=lerp(heli.rol||0,clamp(-d/dt*.9,-.4,.4),Math.min(1,dt*2));heli.place(hv.x,hv.y,hv.z,ry,.13,heli.rol).lights(night>.25);heli.lier(u>.3&&u<.5?9:0);heli.group.visible=storm<.5;if(heli.group.visible)heli.update(dt,12,T,volk)}
 for(let i=0;i<24;i++){const a=T*.14+i*.09+(i%5)*.05,r=70+(i%7)*5;setI(birds,i,N.ka.p.x+60+Math.cos(a)*r,N.ka.p.y+44+Math.sin(T*.7+i)*4+(i%4)*2,N.ka.p.z-20+Math.sin(a)*r,-a,1,0,Math.sin(T*9+i)*.35)}birds.instanceMatrix.needsUpdate=true;birds.visible=night<.6&&storm<.4;
 const amp=.15+ss(.2,.7,night)*.8;for(const p of party){const [x,z,ph]=p,c=amp>.5?(ph>3?'dance':'cheer'):(ph>4.5?'wave':ph>3?'dance':'idle');volk.put('walker',x,p.y===undefined?hAt(x,z)+.2:p.y,z,p.ry===undefined?ph+Math.sin(T*.6+ph)*.5:p.ry,MS*.95,c,WB.at('walker',c,T+ph),p.look)}
 volk.end();
 // smoke, fireworks, snow
 acc+=dt*smokeSrc.length*1.1;while(acc>1){acc--;const s=smokeSrc[(rnd()*smokeSrc.length)|0],k=lerp(.75,.22,night);smoke.emit({x:s[0],y:s[1],z:s[2],vx:1.2+rnd(),vy:2.4,vz:(rnd()-.5),c:[k,k,k*1.15],s:.8,grow:2.6,a:.34,life:3})}
 if(night>.85&&!still){fwT-=dt;if(fwT<0){fwT=1.5+rnd()*5;firework()}}
 stepFireworks(dt);spray.step(dt);smoke.step(dt);sparks.step(dt);
 {const a=snow.geometry.attributes.position.array,n=Math.round(SN*(.16+storm*.84));snow.geometry.setDrawRange(0,n);snow.material.size=1.4+storm*.9;
  for(let i=0;i<n;i++){const j=i*3;a[j+1]-=dt*(7+(i%7)+storm*14);a[j]+=dt*(Math.sin(T*.7+i)*2+storm*34);if(a[j+1]<-45){a[j+1]=190;a[j+2]=(Math.random()-.5)*520*AF}if(a[j]>350*AF)a[j]-=700*AF}snow.geometry.attributes.position.needsUpdate=true}
 camStep(dt);
 for(const s of [...labels.children,...graafNr.children,...(verschil.userData.l||[]),...LIFTS.filter(l=>l.warn).map(l=>l.warn)]){const k=clamp(cam.position.distanceTo(s.position)/260,.22,s.userData.ver||1.15)*s.userData.w;s.scale.set(k,k*112/512,1)}
 // fog follows the viewing distance so the board stays crisp and the far ranges stay hazy
 {const n=clamp((cam.position.y-hAt(cam.position.x,cam.position.z))*.18,1.5,16);if(Math.abs(n-cam.near)>cam.near*.1){cam.near=n;cam.updateProjectionMatrix()}}
 const d=cam.position.distanceTo(oc.target);sc.fog.near=lerp(d*.9+190*AF,40,storm);sc.fog.far=lerp(d+1250*AF,d+330,storm)}
function frame(){comp.render()}
// één foto van recht boven voor het kaartje, bij daglicht en zonder de rest van het beeld te storen
function kaartFoto(){const w=1024,h=Math.round(w*Dp/W),t=new THREE.WebGLRenderTarget(w,h,{samples:4}),k=new THREE.OrthographicCamera(-W/2,W/2,Dp/2,-Dp/2,10,3000),u=hour,f=[sc.fog.near,sc.fog.far],s=sun.shadow.camera,o=[s.left,s.right,s.top,s.bottom],weg=[sky,snow,labels,graafNr,birds,heli.group,...balloons.map(b=>b.v.group)],zag=weg.map(q=>q.visible);
 k.position.set(0,1500,0);k.up.set(0,0,-1);k.lookAt(0,0,0);hour=11;applyTime();sc.fog.near=1e5;sc.fog.far=2e5;for(const q of weg)q.visible=false;const R=Math.max(W,Dp)*.62;s.left=s.bottom=-R;s.right=s.top=R;s.updateProjectionMatrix();sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();
 const b=new Uint8Array(w*h*4);rd.setRenderTarget(t);rd.clear();rd.render(sc,k);rd.readRenderTargetPixels(t,0,0,w,h,b);rd.setRenderTarget(null);t.dispose();
 hour=u;applyTime();[sc.fog.near,sc.fog.far]=f;[s.left,s.right,s.top,s.bottom]=o;s.updateProjectionMatrix();weg.forEach((q,i)=>q.visible=zag[i]);
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4,j=(y*w+x)*4;for(let q=0;q<3;q++)d.data[j+q]=255*Math.pow(b[i+q]/255,1/2.2);d.data[j+3]=255}g.putImageData(d,0,0);return c}
window.__w={EXTRA,graaf:GRAAF,graafNr,toW,lijn:LIJN,tegel:TEGEL,spray,indeling:L0,maat:{w:W,d:Dp,af:AF},kaart:{pistes:[],weg:[],foto:null},ARENA,SPEL,RIT,modus:()=>mode,rijMee,sc,plekken,verschil,BAAN,rodelB,loipeB,pipeB,labels,HUIZEN,TEGELS,heli,KRAMEN,bussen,bobs,bobT,groomers,scooters,AFD,balloons,PLEK,bovenaf,hRaw,hAt,free,PISTES,ROAD,pond,volk,rd,boswachter,pano,step,frame,setMode,go,orbit,dive,overview,N,LIFTS,setBroken,firework,cam,oc,set hour(v){hour=v;playing=false}};
// meetwaarden bij deze schaal: steilheid in beeld, ruimte tussen tegels, zicht op de tegels van bovenaf en ruimte voor de banen
const METING=(()=>{const g=v=>Math.round(Math.atan(v*EX/AF/100)*180/Math.PI),n=TEGELS.map(t=>t.group.position);let kort=1e9;for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++)kort=Math.min(kort,hd(n[i],n[j]));const oud=cam.position.clone();bovenaf();const c=cam.position.clone();cam.position.copy(oud);let z=0;for(const p of n){let ok=true;for(let t=.02;t<.97&&ok;t+=.01){const x=lerp(p.x,c.x,t),y=lerp(p.y+1.5,c.y,t),q=lerp(p.z,c.z,t);if(hAt(x,q)>y)ok=false}if(ok)z++}
 const hs=n.map(p=>p.y),max=k=>Math.max(...AFD.filter(a=>a.kleur===k).map(a=>a.top));return {a:AF,e:EX,zwart:g(max('zwart')),rood:g(max('rood')),blauw:g(max('blauw')),tussen:+(kort/6.4/1.12).toFixed(1),zicht:Math.round(z/n.length*100),hoog:Math.round(Math.max(...hs)-Math.min(...hs)),plek:PLEK.map(p=>[p.naam,!!p.past,p.vrij,p.krap,p.len,p.val])}})();window.__M=METING;if(window.__paneel)window.__paneel(METING);
const S0=window.__cam;shot=overview();shot.at(0,cam.position,oc.target);from.p.copy(cam.position);from.l.copy(oc.target);shotI=1;
if(S0){hour=S0.hour;playing=false;press('bPlay',false);setMode('free');bovenaf()}
step(.016);{const K=__w.kaart,lijst=(p,n)=>Array.from({length:n+1},(_,i)=>{const o=p.at(p.len*i/n);return {x:o.x,z:o.z}});K.weg=lijst(ROAD,60);K.pistes=PISTES.map(p=>({k:p.kleur,p:lijst(p,24)}));try{K.foto=kaartFoto()}catch(e){console.warn('kaartje zonder foto',e.message)}if(window.__kaart)__kaart.nieuw(__w);if(window.__spel&&window.__spel.nieuw)window.__spel.nieuw(__w)}
frame();$('load').classList.add('off');
if(!window.__manual)rd.setAnimationLoop(()=>{{const dt=Math.min(.05,clk.getDelta());step(dt);if(window.__kaart)__kaart.beeld(dt);if(window.__spel&&window.__spel.beeld)window.__spel.beeld(dt)}frame()});
window.__stop=()=>{stopT.abort();ro.disconnect();oc.dispose();rd.setAnimationLoop(null);sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose()});comp.renderTarget1.dispose();comp.renderTarget2.dispose();bloom.dispose();sun.shadow.map&&sun.shadow.map.dispose()};
};
