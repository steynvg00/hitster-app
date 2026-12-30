// @ts-nocheck: letterlijk uit het console-artifact (intro/hunt/), niet hier aanpassen
// Marquee "Winterberg 2027" als 3D-object. three r170.
// Bord 11,5 breed, midden op (0,0,0), kijkt naar +z; de palen staan op y=-6.6. Gebruik:
//   const m=maakBord(renderer,{vaandels:'vaandels.png'}); await m.klaar; scene.add(m.group);  per beeld: m.update(dt)
//   m.zet('aan'|'loop'|'start'|'uit')
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {GLYPH} from './letters.js';
export {THREE};
export const STANDEN={start:'Opstarten',aan:'Aan',loop:'Looplicht',uit:'Uit'};
// draaiboek van de opstart, in seconden
export const TIJD={lantaarn:[.9,1.5],letters:2.2,perLetter:.24,jaar:4.9,perCijfer:.17,vaandel:5.95,perVaandel:.22,lampen:6.6,knal:8.4,eind:10.4};
export const TEAMS=['Kahler Asten','Bremberg','Sürenberg','Poppenberg'];
export const GROND=-6.6;

const C=s=>new THREE.Color(s),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
let zaad=7;const rnd=()=>(zaad=(zaad*16807)%2147483647)/2147483647,tus=(a,b)=>a+rnd()*(b-a);
const hs=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
export const ruis=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v};

// ---------- texturen ----------
function doek(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.colorSpace=THREE.SRGBColorSpace;return t}
const hout=(basis,nerf,licht)=>doek(1024,256,(g,w,h)=>{g.fillStyle=basis;g.fillRect(0,0,w,h);
  for(let i=0;i<1000;i++){const y=rnd()*h,a=2+rnd()*6,f=1+Math.floor(rnd()*2),p=rnd()*6.28;g.strokeStyle=(rnd()<.62?nerf:licht)+(.05+rnd()*.2)+')';g.lineWidth=.4+rnd()*1.5;g.beginPath();for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x/w*6.283*f+p)*a);g.stroke()}
  for(let i=0;i<7;i++){const x=80+rnd()*(w-160),y=30+rnd()*(h-60);for(let r=13;r>0;r-=2.5){g.strokeStyle=nerf+(.25+.03*(13-r))+')';g.lineWidth=1.4;g.beginPath();g.ellipse(x,y,r*1.9,r*.8,0,0,6.3);g.stroke()}}});

// ---------- vormen ----------
const V2=(x,y)=>new THREE.Vector2(x,y);
const M4=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(s,s,s));
const los=g=>{const q=g.index?g.toNonIndexed():g;for(const k of Object.keys(q.attributes))if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);q.clearGroups?.();return q};
const trek=(s,z0,z1,b=.02)=>los(new THREE.ExtrudeGeometry(s,{depth:z1-z0-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:2,curveSegments:10})).applyMatrix4(M4(0,0,z0+b));
const veel=p=>new THREE.Shape(p.map(q=>V2(...q)));
// houtnerf loopt met de balk mee: uv langs de langste as
const nerf=(g,lang,s=.16)=>{const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,du=rnd(),dv=rnd();for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)],a=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))],L=lang==='x'?0:lang==='y'?1:2,o=[0,1,2].filter(k=>k!==L),d=a[o[0]]>a[o[1]]?o[1]:o[0];u.setXY(i,q[L]*s+du,q[d]*s*3+dv)}return g};
const balk=(x0,y0,x1,y1,z0,z1,r=.05)=>{const w=x1-x0,h=y1-y0,d=z1-z0;return nerf(los(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.45,h*.45,d*.45))).applyMatrix4(M4((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)),w>=h?'x':'y')};
// balk tussen twee punten in het vlak
const schuin=(ax,ay,bx,by,d,z0,z1)=>{const l=Math.hypot(bx-ax,by-ay);return balk(-l/2,-d/2,l/2,d/2,z0,z1,.03).applyMatrix4(M4((ax+bx)/2,(ay+by)/2,0,0,0,Math.atan2(by-ay,bx-ax)))};
const staaf=(p,r,dicht=false,n=40)=>los(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a=>new THREE.Vector3(...a)),dicht),n,r,8,dicht));
const draai=(p,n=24)=>los(new THREE.LatheGeometry(p.map(q=>V2(...q)),n));
// sneeuwlaag over een lijn y=f(x), bol van boven en met een overhangend randje
function sneeuw(f,x0,x1,z0,z1,h,k=1,lip=.1){const nx=Math.ceil((x1-x0)*12),nv=16,p=[],ix=[];
  for(let i=0;i<=nx;i++){const u=i/nx,x=x0+(x1-x0)*u,e=Math.pow(clamp(Math.min(u,1-u)*(x1-x0)/(h*1.6)),.45),T=h*(.62+.75*ruis(x*1.3*k+9,2))*e;
    for(let j=0;j<=nv;j++){const a=j/nv*Math.PI,c=Math.cos(a),s=Math.sin(a),zc=(z0+z1)/2,hz=(z1-z0)/2*(.93+.13*ruis(x*2.1*k,c>0?5:11)),z=zc+Math.sign(c)*Math.pow(Math.abs(c),.45)*hz;
      const l=j===0||j===nv?-lip*(.3+1.1*ruis(x*2.6*k,j+3))*e:0;p.push(x,f(x)+Math.pow(s,.6)*T*(.86+.28*ruis(x*1.9*k,z*1.7+4))+l,j===0||j===nv?zc+(z-zc)*.97:z)}}
  for(let i=0;i<nx;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;ix.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();
  // de kant met de normaal naar boven is de buitenkant
  if(g.attributes.normal.getY((nv+1)*(nx>>1)+(nv>>1))<0){for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];g.setIndex(ix);g.computeVertexNormals()}return los(g)}
const vlok=(r,d)=>{const L=[];for(let i=0;i<6;i++){const a=i*Math.PI/3,R=(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];L.push([R(0,0),R(r,0)]);for(const[q,l]of[[.42,.26],[.68,.2]])for(const s of[-1,1])L.push([R(r*q,0),R(r*(q+l*.75),s*r*l)])}
  return L.map(([a,b])=>los(new THREE.CapsuleGeometry(d,Math.hypot(b[0]-a[0],b[1]-a[1]),4,8)).applyMatrix4(M4((a[0]+b[0])/2,(a[1]+b[1])/2,0,0,0,Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2)))};
const glyph=(c,x,y,e)=>{const p=new THREE.ShapePath(),d=GLYPH[c].d;for(let i=0;i<d.length;){const k=d[i++],n=k==='Q'?4:2,a=[];for(let j=0;j<n;j+=2)a.push(x+d[i+j]*e,y+d[i+j+1]*e);i+=n;if(k==='M')p.moveTo(...a);else if(k==='L')p.lineTo(...a);else p.quadraticCurveTo(...a)}return p.toShapes()};

export function maakBord(R,opt={}){
  zaad=7;const group=new THREE.Group();group.name='Winterberg-marquee';
  // ---------- strooilicht: lampen en letters kleuren hout, sneeuw en vaandels ----------
  const VX=[-8.5,-6.8,17,12],rt=new THREE.WebGLRenderTarget(512,362,{type:THREE.HalfFloatType,depthBuffer:false});
  const U={uG:{value:rt.texture},uV:{value:new THREE.Vector4(...VX)}},gs=new THREE.Scene(),gc=new THREE.OrthographicCamera(VX[0],VX[0]+VX[2],VX[1]+VX[3],VX[1],-1,1),bronnen=[];
  const strooi=(m,extra=0,meer)=>{m.customProgramCacheKey=()=>'strooi'+extra+(meer?.sleutel||'');m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,meer?.u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lP,lN;').replace('#include <begin_vertex>','#include <begin_vertex>\nlP=position;lN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 lP,lN;uniform sampler2D uG;uniform vec4 uV;vec3 gl(vec2 p){return texture2D(uG,(p-uV.xy)/uV.zw).rgb;}${meer?.kop||''}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec3 a=gl(lP.xy),N=normalize(lN);if(!gl_FrontFacing)N=-N;const vec3 w=vec3(.4,.4,.2);float e=.07;
       vec2 gr=vec2(dot(gl(lP.xy+vec2(e,0.))-gl(lP.xy-vec2(e,0.)),w),dot(gl(lP.xy+vec2(0.,e))-gl(lP.xy-vec2(0.,e)),w))/(dot(a,w)+.05);
       vec3 L=normalize(vec3(gr*2.2,.8));float d=max(dot(N,L),0.)*smoothstep(-1.1,-.15,lP.z);
       totalEmissiveRadiance+=a*d*(diffuseColor.rgb*(1.-metalnessFactor*.35)+metalnessFactor*.05)+a*${extra.toFixed(3)};}${meer?.romp||''}`)};return m};
  const std=(o,...a)=>strooi(new THREE.MeshStandardMaterial(o),...a);
  const tH=hout('#65452f','rgba(34,15,7,','rgba(205,140,90,'),tB=hout('#1d2a5c','rgba(6,9,30,','rgba(110,135,215,'),goudK='#d9a441';
  const mat={
    hout:std({map:tH,roughness:.72,name:'hout'}),
    donker:std({map:tH,color:'#8d7a72',roughness:.8,name:'donker hout'}),
    blauw:std({map:tB,roughness:.7,name:'blauwe planken'}),
    pleister:std({color:'#b98d5e',roughness:.95,name:'pleister'}),
    goud:std({color:goudK,roughness:.3,metalness:.9,name:'goud'},.02),
    ijzer:std({color:'#2b2a30',roughness:.5,metalness:.7,name:'smeedijzer'}),
    emaille:std({color:'#101c4a',roughness:.25,metalness:.1,name:'emaille'}),
    sneeuw:std({color:'#e9f1ff',roughness:.85,name:'sneeuw'},.012),
    ijs:std({color:'#a9cdf2',roughness:.08,metalness:.1,envMapIntensity:1.8,name:'ijspegels'},.05)
  };
  const D={},bij=(k,...g)=>(D[k]??=[]).push(...g);

  // ---------- staanders, lijst en planken ----------
  const DAK=x=>4.42-.3*Math.abs(x);
  for(const s of[-1,1]){bij('hout',balk(s*6.08-.31,GROND-.6,s*6.08+.31,DAK(6.08)-.1,-.62,.02,.07));
    for(const y of[-5.35,-2.5,2.08])bij('ijzer',los(new RoundedBoxGeometry(.7,.13,.72,1,.02)).applyMatrix4(M4(s*6.08,y,-.3)));
    // schoor achter het bord
    bij('donker',nerf(los(new RoundedBoxGeometry(.3,7.6,.3,1,.04)).applyMatrix4(M4(s*6.08,-3.4,-2,.42)),'y'))}
  bij('hout',balk(-5.78,1.74,5.78,2.28,-.42,0),balk(-5.78,-2.28,5.78,-1.74,-.42,0),balk(-5.78,-1.78,-5.24,1.78,-.42,-.012),balk(5.24,-1.78,5.78,1.78,-.42,-.012));
  for(let i=0;i<7;i++){const y=-1.78+i*.51;bij('blauw',balk(-5.3,y+.006,5.3,y+.504,-.38,-.2+tus(-.012,.012),.022))}
  // gouden bies met hoekstukken
  const rand=(d,b,z0,z1)=>{const s=veel([[-5.24+d,-1.74+d],[5.24-d,-1.74+d],[5.24-d,1.74-d],[-5.24+d,1.74-d]]);s.holes.push(new THREE.Path([[-5.24+d+b,-1.74+d+b],[-5.24+d+b,1.74-d-b],[5.24-d-b,1.74-d-b],[5.24-d-b,-1.74+d+b]].map(q=>V2(...q))));return trek(s,z0,z1,.012)};
  bij('goud',rand(0,.05,-.2,.02),rand(.13,.025,-.2,-.17));
  for(const x of[-1,1])for(const y of[-1,1]){bij('goud',los(new THREE.SphereGeometry(.05,12,8)).applyMatrix4(M4(x*4.96,y*1.46,-.17)));}
  bij('hout',balk(-5.78,-2.92,5.78,-2.44,-.5,-.02));bij('ijzer',...[-4.9,-1.65,1.65,4.9].map(x=>los(new THREE.CylinderGeometry(.045,.045,.3,8)).applyMatrix4(M4(x,-2.36,-.2))));
  // achterkant
  for(let i=0;i<8;i++)bij('hout',balk(-5.76,-2.26+i*.566,5.76,-1.7+i*.566,-.56+tus(-.01,.01),-.4,.02));for(const x of[-3.6,0,3.6])bij('hout',balk(x-.18,-2.25,x+.18,2.26,-.74,-.53));

  // ---------- topgevel met dak ----------
  bij('pleister',trek(veel([[-6.2,2.24],[6.2,2.24],[6.2,DAK(6.2)-.2],[0,DAK(0)-.2],[-6.2,DAK(6.2)-.2]]),-.75,-.16,.01));
  bij('hout',balk(-6.36,2.2,6.36,2.5,-.8,.04));for(const s of[-1,1]){bij('hout',schuin(s*.9,2.5,s*1.7,3.7,.17,-.3,-.07),schuin(s*2.35,2.4,s*2.35,3.55,.2,-.3,-.07),schuin(s*2.45,2.5,s*3.7,3.15,.16,-.3,-.075),schuin(s*3.9,2.4,s*3.9,3.1,.18,-.3,-.07));
    // windveer, dakplank en gouden kopstuk
    bij('hout',trek(veel(s>0?[[0,DAK(0)-.36],[7.62,DAK(7.62)-.36],[7.78,DAK(7.78)-.02],[0,DAK(0)]]:[[0,DAK(0)],[-7.78,DAK(7.78)-.02],[-7.62,DAK(7.62)-.36],[0,DAK(0)-.36]]),.3,.46,.025));
    bij('donker',trek(veel(s>0?[[0,DAK(0)-.13],[7.7,DAK(7.7)-.13],[7.7,DAK(7.7)],[0,DAK(0)]]:[[0,DAK(0)],[-7.7,DAK(7.7)],[-7.7,DAK(7.7)-.13],[0,DAK(0)-.13]]),-1.4,.34,.02));
    for(const x of[2.2,4.6,6.8])bij('donker',balk(-.09,-.34,.09,-.12,-1.3,.33,.03).applyMatrix4(M4(s*x,DAK(x),0)))}
  bij('sneeuw',sneeuw(x=>4.42-.3*(Math.sqrt(x*x+.12)-.02),-7.98,7.98,-1.6,.66,.5,1,.2));
  for(let i=0;i<78;i++){const s=i%2?1:-1,x=s*(.4+7.3*rnd()),l=.1+.62*Math.pow(ruis(x*1.4+40,1),2.2)*tus(.5,1.2),g=los(new THREE.ConeGeometry(.018+l*.07,l,7,3));bij('ijs',g.applyMatrix4(M4(x,DAK(x)-.04-l/2,.56+tus(-.02,.04),Math.PI,0,tus(-.04,.04))))}
  bij('sneeuw',sneeuw(()=>-1.72,-5.1,5.1,-.2,-.04,.1,1.7,.01),sneeuw(()=>-2.45,-5.7,5.7,-.47,-.02,.1,1.3,.02));
  for(const s of[-1,1])bij('sneeuw',sneeuw(()=>GROND-.12,s*6.08-1.15,s*6.08+1.15,-1.2,.85,.52,1.1,.1));
  // medaillon met sneeuwkristal
  const MY=3.22;bij('goud',los(new THREE.TorusGeometry(.72,.065,14,72)).applyMatrix4(M4(0,MY,.06)),los(new THREE.TorusGeometry(.6,.016,8,64)).applyMatrix4(M4(0,MY,.075)));bij('emaille',los(new THREE.CylinderGeometry(.72,.72,.2,64)).applyMatrix4(M4(0,MY,-.03,Math.PI/2)));
  const mKris=new THREE.MeshStandardMaterial({color:'#9fc9e6',roughness:.3,emissive:'#7fe6ff',name:'sneeuwkristal'}),kris=new THREE.Mesh(mergeGeometries(vlok(.5,.032)),mKris);kris.name='sneeuwkristal';kris.position.set(0,MY,.1);group.add(kris);

  // ---------- letters ----------
  const letters=[],verloop=doek(4,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);[[0,'#ffe9b8'],[.45,'#ffc765'],[1,'#ff9a35']].forEach(a=>q.addColorStop(...a));g.fillStyle=q;g.fillRect(0,0,w,h)});verloop.wrapS=verloop.wrapT=THREE.ClampToEdgeWrapping;
  const kop='float r3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));vec4 a=fract(sin(vec4(n,n+1.,n+57.,n+58.))*43758.5453),b=fract(sin(vec4(n,n+1.,n+57.,n+58.)+113.)*43758.5453);a=mix(a,b,f.z);return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);}uniform float uD;uniform vec2 uX;';
  const romp=`{float n=r3(lP*5.)*.6+r3(lP*13.)*.4,q=uD*2.1-(lP.x-uX.x)/uX.y*.7;if(n<q)discard;totalEmissiveRadiance+=vec3(1.,.55,.16)*smoothstep(.16,0.,n-q)*step(.01,uD)*1.6;}`;
  const zetTekst=(tekst,e,mx,y,t0,dt)=>{const W=[...tekst].reduce((a,c)=>a+GLYPH[c].w*e,0);let x=mx-W/2;[...tekst].forEach((c,i)=>{const w=GLYPH[c].w*e,sh=glyph(c,x,y,e),uD={value:0};
      const body=los(new THREE.ExtrudeGeometry(sh,{depth:.26,bevelEnabled:true,bevelSize:.034,bevelThickness:.03,bevelSegments:3,curveSegments:5})).applyMatrix4(M4(0,0,-.2));bij('goud',body);
      const vg=new THREE.ShapeGeometry(sh,5),p=vg.attributes.position,u=vg.attributes.uv;for(let j=0;j<p.count;j++)u.setXY(j,.5,clamp((p.getY(j)-y+.15*e)/(e*.95)));vg.translate(0,0,.0935);
      const mv=new THREE.MeshStandardMaterial({color:'#77664c',roughness:.35,emissive:'#fff',emissiveMap:verloop,name:'letter '+c}),v=new THREE.Mesh(vg,mv);v.name='letter '+c;
      const kg=los(new THREE.ExtrudeGeometry(sh,{depth:.27,bevelEnabled:true,bevelSize:.065,bevelThickness:.07,bevelSegments:3,curveSegments:4})).applyMatrix4(M4(0,0,-.2)),k=kg.attributes.position;for(let j=0;j<k.count;j++){const n=ruis(k.getX(j)*4,k.getY(j)*4);k.setXYZ(j,k.getX(j),k.getY(j)+n*.03,k.getZ(j)+n*.05)}
      const ks=new THREE.Mesh(kg,std({color:'#e9f1ff',roughness:.9,side:THREE.DoubleSide,name:'sneeuw op letter'},.012,{sleutel:'dooi',u:{uD,uX:{value:V2(x,w)}},kop,romp}));ks.name='sneeuw op '+c;
      group.add(v,ks);
      // randje sneeuw op elke richel van de letter
      for(const S of sh)for(const[pad,gat]of[[S.getPoints(5),false],...S.getPointsHoles(5).map(h=>[h,true])]){const P=pad.filter((a,j)=>!j||a.distanceTo(pad[j-1])>1e-4);let q=[];const klaar=()=>{if(q.length>1){q.reverse();const a=q[0].x,b=q.at(-1).x;if(b-a>.1)bij('sneeuw',sneeuw(X=>{let n=1;while(n<q.length-1&&q[n].x<X)n++;const u=clamp((X-q[n-1].x)/(q[n].x-q[n-1].x));return q[n-1].y+(q[n].y-q[n-1].y)*u+.022},a,b,-.19,.115,.075,3,.006))}q=[]};
        // buitenrand linksom, gaten rechtsom: dan ligt de letter altijd links van de lijn
        const O=THREE.ShapeUtils.isClockWise(P)===gat?P:[...P].reverse();
        for(let j=0;j<=O.length;j++){const a=O[j%O.length],b=O[(j+1)%O.length],dx=b.x-a.x,l=Math.hypot(dx,b.y-a.y);if(l<1e-5)continue;if(-dx/l>.72){if(!q.length)q.push(a);q.push(b)}else klaar()}klaar()}const l={c,mv,uD,k:1,d:1,t:t0+i*dt,x:x+w/2,y:y+e*.3,w,e};letters.push(l);
      for(const[r,s]of[[.5*e,.55],[1.15*e,.2]])bronnen.push({x:l.x,y:l.y,r,k:C('#ffb04d').multiplyScalar(s),i:()=>l.k});x+=w})};
  zetTekst('Winterberg',1.98,0,.12,TIJD.letters,TIJD.perLetter);zetTekst('2027',1.42,0,-1.42,TIJD.jaar,TIJD.perCijfer);
  for(const s of[-1,1]){bij('goud',staaf([[s*1.62,-1.01,-.16],[s*4.3,-1.01,-.16]],.02,false,4),...vlok(.17,.016).map(g=>g.applyMatrix4(M4(s*4.62,-1.02,-.15))));for(const x of[1.62,2.95,4.3])bij('goud',los(new THREE.OctahedronGeometry(.06)).applyMatrix4(M4(s*x,-1.01,-.15)))}

  // ---------- gloeilampen: rij rond het bord vanaf onder het midden, daarna het dak op ----------
  const lampen=[],N=[];const lijn=(ax,ay,bx,by,n,z)=>{for(let i=0;i<n;i++)N.push([ax+(bx-ax)*i/n,ay+(by-ay)*i/n,z])};
  lijn(0,-2.01,5.51,-2.01,10,0);lijn(5.51,-2.01,5.51,2.01,8,0);lijn(5.51,2.01,-5.51,2.01,20,0);lijn(-5.51,2.01,-5.51,-2.01,8,0);lijn(-5.51,-2.01,0,-2.01,10,0);
  N.forEach(([x,y,z],i)=>lampen.push({x,y,z,d:Math.min(i,N.length-i)/(N.length/2),i}));
  for(const s of[-1,1])for(let i=0;i<13;i++){const x=7.35-i*.58;lampen.push({x:s*x,y:DAK(x)-.19,z:.46,d:1.05+i/13*.55,i:i*s+100})}
  const glas=new THREE.LatheGeometry([[.043,.05],[.046,.075],[.056,.1],[.076,.135],[.093,.175],[.099,.21],[.094,.25],[.075,.285],[.043,.307],[0,.315]].map(p=>V2(...p)),18).applyMatrix4(M4(0,0,0,Math.PI/2));
  const mGlas=new THREE.MeshStandardMaterial({color:'#4a3420',roughness:.12,name:'lampglas'});mGlas.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','').replace('#include <emissivemap_fragment>',`{float v=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);
     vec3 h=mix(vec3(1.,.36,.1)*.3,vec3(1.,.52,.2)*.75,smoothstep(.15,.7,v));h=mix(h,vec3(1.,.74,.42)*2.6,smoothstep(.72,1.,v));totalEmissiveRadiance+=h*vColor.r;}`)};
  const iG=new THREE.InstancedMesh(glas,mGlas,lampen.length);iG.name='lampen';lampen.forEach((l,i)=>{l.k=1;iG.setMatrixAt(i,M4(l.x,l.y,l.z,tus(-.06,.06),tus(-.06,.06)));iG.setColorAt(i,C('#fff'));
    bij('goud',los(new THREE.CylinderGeometry(.078,.095,.03,16)).applyMatrix4(M4(l.x,l.y,l.z+.012,Math.PI/2)),los(new THREE.TorusGeometry(.047,.013,6,14)).applyMatrix4(M4(l.x,l.y,l.z+.045)));
    bronnen.push({x:l.x,y:l.y,r:.5,k:C('#ffc083').multiplyScalar(1.15),i:()=>l.k},{x:l.x,y:l.y,r:1.5,k:C('#ffb26a').multiplyScalar(.06),i:()=>l.k})});group.add(iG);

  // ---------- lantaarns ----------
  const lantaarns=[];for(const s of[-1,1]){const X=s*7.28,Y=1.02;
    bij('ijzer',staaf([[s*6.35,1.15,-.3],[s*6.9,1.2,-.3],[s*7.3,1.14,-.3],[s*7.42,1.2,-.3],[s*7.36,1.3,-.3]],.04),staaf([[s*6.36,.35,-.3],[s*6.62,.5,-.3],[s*6.9,.85,-.3],[s*6.98,1.17,-.3]],.032),los(new RoundedBoxGeometry(.06,1.1,.24,1,.02)).applyMatrix4(M4(s*6.42,.78,-.3)),los(new THREE.TorusGeometry(.09,.022,8,20)).applyMatrix4(M4(s*6.72,.86,-.3)));
    bij('sneeuw',sneeuw(()=>1.18,Math.min(s*6.42,s*7.3),Math.max(s*6.42,s*7.3),-.38,-.22,.08,2,.01));
    const g=new THREE.Group();g.name='lantaarn';g.position.set(X,Y+.12,-.3);const Q=[],zes=(p,n=6)=>Q.push(draai(p,n));
    for(let i=0;i<3;i++)Q.push(los(new THREE.TorusGeometry(.055,.016,6,14)).applyMatrix4(M4(0,-.06-i*.085,0,0,i%2*1.57)));
    zes([[0,-.3],[.06,-.31],[.08,-.36],[.05,-.38],[.12,-.42],[.2,-.5],[.36,-.6],[.44,-.66],[.42,-.7],[.33,-.71],[0,-.71]]);zes([[0,-1.36],[.24,-1.36],[.27,-1.4],[.25,-1.45],[.14,-1.52],[.06,-1.6],[.07,-1.65],[0,-1.71]]);
    for(let i=0;i<6;i++){const a=i*Math.PI/3,p=(r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];Q.push(staaf([p(.34,-.69),p(.3,-1),p(.25,-1.38)],.02,false,6),los(new THREE.SphereGeometry(.03,8,6)).applyMatrix4(M4(...p(.44,-.66))))}
    const metaal=new THREE.Mesh(mergeGeometries(Q),new THREE.MeshStandardMaterial({color:'#b8832f',roughness:.34,metalness:.85,name:'lantaarngoud'}));
    const mRuit=new THREE.MeshStandardMaterial({color:'#5b3a18',roughness:.2,emissive:'#ff9d3c',transparent:true,opacity:.62,side:THREE.DoubleSide,depthWrite:false,name:'ruit'}),ruit=new THREE.Mesh(los(new THREE.CylinderGeometry(.325,.24,.67,6,1,true)).applyMatrix4(M4(0,-1.03,0)),mRuit);
    const mVlam=new THREE.MeshBasicMaterial({color:'#fff',name:'vlam'}),vlam=new THREE.Mesh(draai([[0,-.09],[.045,-.05],[.055,0],[.035,.08],[0,.18]],12),mVlam);vlam.position.y=-1.04;
    const kaars=new THREE.Mesh(new THREE.CylinderGeometry(.075,.08,.2,14),new THREE.MeshStandardMaterial({color:'#f0dcb0',emissive:'#a8622a',emissiveIntensity:.6}));kaars.position.y=-1.24;
    const muts=new THREE.Mesh(draai([[0,-.33],[.1,-.35],[.17,-.42],[.3,-.51],[.42,-.6],[.43,-.655],[.36,-.63]].reverse(),18),mat.sneeuw.clone());muts.material.onBeforeCompile=()=>{};muts.scale.set(1.03,1,1.03);
    const pl=new THREE.PointLight('#ffa04a',0,11,1.6);pl.position.set(0,-1,.55);g.add(metaal,kaars,vlam,ruit,muts,pl);group.add(g);
    const l={g,mRuit,mVlam,vlam,pl,k:1,t:TIJD.lantaarn[lantaarns.length],f:lantaarns.length*3.7};lantaarns.push(l);
    for(const[r,q]of[[1.1,.5],[2.8,.16]])bronnen.push({x:X,y:.1,r,k:C('#ff9d48').multiplyScalar(q),i:()=>l.k})}

  // ---------- vaandels ----------
  const tV=new THREE.TextureLoader(),mV=std({roughness:.8,side:THREE.DoubleSide,alphaTest:.5,name:'vaandel'},0),vaandels=[];
  const klaar=new Promise((ok,nee)=>tV.load(opt.vaandels||'vaandels.png',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;mV.map=t;mV.needsUpdate=true;ok()},undefined,nee));
  const BV=1.92,HV=BV*960/640,TOP=-3.2,ny=34,nx=12;
  TEAMS.forEach((naam,k)=>{const X=(k-1.5)*2.72,g=new THREE.PlaneGeometry(BV,HV,nx,ny),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,(k+u.getX(i))/4);const m=new THREE.Mesh(g,mV);m.name='vaandel '+naam;m.frustumCulled=false;group.add(m);vaandels.push({g,X,k:1,t:TIJD.vaandel+k*TIJD.perVaandel,f:k*1.9,oud:-1});
    bij('goud',los(new THREE.CylinderGeometry(.045,.045,2.16,14)).applyMatrix4(M4(X,TOP+.05,.08,0,0,Math.PI/2)));
    for(const s of[-1,1]){bij('goud',los(new THREE.SphereGeometry(.085,14,10)).applyMatrix4(M4(X+s*1.1,TOP+.05,.08)),los(new THREE.TorusGeometry(.12,.018,8,20)).applyMatrix4(M4(X+s*.72,TOP+.14,.08,0,Math.PI/2)));bij('ijzer',staaf([[X+s*.72,-2.7,-.03],[X+s*.72,-2.72,.12],[X+s*.72,-2.88,.16],[X+s*.72,-2.96,.08]],.024,false,12))}});
  // uitrollen: stof voorbij de lengte L zit nog om de rol
  const hang=(v,L,tijd,waai)=>{const p=v.g.attributes.position,w=nx+1;for(let j=0;j<=ny;j++){const d=j/ny*HV,over=d-L;for(let i=0;i<w;i++){const q=i/nx-.5;let y,z;
      if(over<=0){y=TOP-d;z=.13+Math.sin(d*2.1-tijd*1.7+v.f+q*2)*.055*waai*d/HV+Math.sin(d*1.1-tijd*.9+v.f)*.09*waai*(d/HV)+Math.cos(q*15)*.018*(1-d/HV*.6)}
      else{const r0=.045+.021*Math.sqrt(HV-L+.01)*2.2,a=over/r0,r=r0*(1-.035*Math.min(a,14));y=TOP-L-Math.sin(a)*r;z=.13+r0-Math.cos(a)*r}p.setXYZ(j*w+i,v.X+q*BV,y,z)}}p.needsUpdate=true;v.g.computeVertexNormals()};

  // ---------- poeder en vonken van de opstart ----------
  const P={p:[],v:[],t:[],k:[]};const deel=(x,y,z,vx,vy,vz,t,s,life,goud)=>{P.p.push(x,y,z);P.v.push(vx,vy,vz);P.t.push(t,s,life,goud)};
  for(const l of letters)for(let i=0;i<150;i++){const u=rnd();deel(l.x+(u-.5)*l.w,l.y+tus(-.35,.45)*l.e,.15,tus(.4,3.6),tus(-.2,1.9),tus(.5,3.2),l.t+u*.35,tus(.03,.1),tus(.8,1.9),0)}
  for(let i=0;i<1300;i++){const x=tus(-7.7,7.7);deel(x,DAK(x)+tus(0,.4),tus(.3,.7),tus(-.5,.5)+x*.1,tus(-.6,1.6),tus(.4,2.6),TIJD.knal+tus(0,.25),tus(.04,.15),tus(1.2,2.8),0)}
  for(let i=0;i<520;i++){const a=tus(0,Math.PI),v=tus(3,9);deel(Math.cos(a)*1.5,3.6+Math.sin(a)*.6,-1.3,Math.cos(a)*v*1.5,Math.sin(a)*v+1,tus(-1,1),TIJD.knal+tus(0,.12),tus(.06,.15),tus(1.1,2.4),1)}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(P.p,3));pg.setAttribute('v',new THREE.Float32BufferAttribute(P.v,3));pg.setAttribute('q',new THREE.Float32BufferAttribute(P.t,4));
  const uP={uT:{value:-1},uH:{value:800}},poeder=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:uP,transparent:true,depthWrite:false,vertexShader:`attribute vec3 v;attribute vec4 q;uniform float uT,uH;varying float a,g;void main(){float t=uT-q.x,l=t/q.z;g=q.w;a=(t<0.||l>1.)?0.:(1.-l)*min(1.,t*14.);
      vec3 p=position+v*(1.-exp(-1.9*t))/1.9+vec3(sin(t*3.+q.y*90.)*.12*t,-.5*mix(1.1,2.2,g)*t*t,0.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=a>0.?projectionMatrix*m:vec4(2.,2.,2.,1.);gl_PointSize=min(uH*.12,q.y*(1.+(1.-g)*l*1.6)*uH*projectionMatrix[1][1]/-m.z);}`,
    fragmentShader:'varying float a,g;void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;gl_FragColor=vec4(mix(vec3(.62,.74,.95),vec3(2.6,1.35,.4),g),a*mix((1.-d)*.55,1.-d*d,g));}'}));poeder.frustumCulled=false;poeder.visible=false;poeder.name='poeder';group.add(poeder);

  for(const k in D){const m=new THREE.Mesh(mergeGeometries(D[k].map(los)),mat[k]);m.name=mat[k].name;group.add(m)}
  group.traverse(o=>{if(o.isMesh){o.castShadow=!/letter|kristal/.test(o.name)&&!o.material.transparent;o.receiveShadow=!o.material.transparent}});

  // ---------- strooilicht tekenen ----------
  const gq=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({vertexShader:'varying vec2 v;varying vec3 c;void main(){v=position.xy;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;varying vec3 c;void main(){float r=dot(v,v);if(r>1.)discard;float a=1.-r;gl_FragColor=vec4(c*a*a*(.35+.65*a*a),1.);}',blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false}),0+bronnen.length+1);
  const aK={k:1};bronnen.push({x:0,y:MY,r:1.5,k:C('#5fdcff').multiplyScalar(.5),i:()=>aK.k});
  gq.frustumCulled=false;const k0=new THREE.Color();bronnen.forEach((b,i)=>{gq.setMatrixAt(i,new THREE.Matrix4().makeScale(b.r,b.r,1).setPosition(b.x,b.y,0));gq.setColorAt(i,b.k)});gs.add(gq);

  // ---------- standen ----------
  let stand='aan',t=0,tijd=0;const naar=(o,k,d,dt,op=20,af=9)=>{o[k]+=(d-o[k])*(dt?1-Math.exp(-dt*(d>o[k]?op:af)):1)};
  const flits=()=>stand==='start'&&t>TIJD.knal?Math.exp(-(t-TIJD.knal)*2.6):0,veer=x=>x<=0?0:1-Math.exp(-4.2*x)*Math.cos(9*x);
  const aanslaan=(x,s)=>x<0?0:x<.42?(Math.sin(x*37+s)*Math.sin(x*21+s*3)>.05?.9:.1):1+1.1*Math.exp(-(x-.42)*3.2);
  function reken(dt){const F=flits(),st=stand==='start',uit=stand==='uit';
    for(const l of lampen){let d;if(uit)d=0;else if(stand==='loop'){const p=(((l.i/4-t*1.6)%1)+1)%1;d=.14+1.05*ss(0,.14,p)*(1-ss(.5,.74,p))}else if(st){const kopp=(t-TIJD.lampen)/1.55*1.6;d=kopp>l.d?1+1.2*Math.exp(-(kopp-l.d)*7)+1.3*F:0}else d=1+.04*Math.sin(tijd*2.1+l.i*1.7);naar(l,'k',d,dt)}
    letters.forEach((l,i)=>{const x=t-l.t;l.d=st?clamp(x/.75):1;l.uD.value=l.d;naar(l,'k',uit?0:st?aanslaan(x-.22,i*7)+.5*F:1+.02*Math.sin(tijd*1.3+i*2),dt,40,14)});
    for(const l of lantaarns){naar(l,'k',uit?0:st?(t<l.t?0:1+.8*Math.exp(-(t-l.t)*3)+.3*F):1,dt,12,6);const fl=l.k*(1+.09*Math.sin(tijd*11+l.f)*Math.sin(tijd*7.3+l.f*2)+.05*Math.sin(tijd*23+l.f));l.mRuit.emissiveIntensity=.62*fl;l.mVlam.color.setRGB(4.2*fl,2.5*fl,.95*fl);l.vlam.visible=l.k>.03;l.vlam.scale.set(1,.9+.16*Math.sin(tijd*9+l.f),1);l.pl.intensity=15*fl;l.g.rotation.z=.035*Math.sin(tijd*1.15+l.f);l.g.rotation.x=.03*Math.sin(tijd*.93+l.f)}
    naar(aK,'k',uit?0:st?(t>TIJD.knal-.15?1+2.2*F:0):1+.12*Math.sin(tijd*1.4),dt,30);mKris.emissiveIntensity=1.15*aK.k;kris.rotation.z+=dt*(.12+5*F);
    for(const v of vaandels){const L=st?HV*clamp(.05+.95*veer((t-v.t)*1.0),0,1.0):HV,waai=1+(st?3.2*Math.exp(-Math.max(0,t-v.t-.25)*1.6)*(t>v.t+.25):0)+2.2*F;hang(v,L,m.stil?1.3:tijd,waai)}
    group.position.y=F?Math.sin((t-TIJD.knal)*46)*.045*Math.exp(-(t-TIJD.knal)*7):0;poeder.visible=st;uP.uT.value=t;
    if(st&&t>TIJD.eind){stand='aan';m.bijStand?.('aan')}}
  function schrijf(){lampen.forEach((l,i)=>iG.setColorAt(i,k0.setScalar(l.k)));iG.instanceColor.needsUpdate=true;for(const l of letters)l.mv.emissiveIntensity=1.02*l.k;
    bronnen.forEach((b,i)=>gq.setColorAt(i,k0.copy(b.k).multiplyScalar(b.i())));gq.instanceColor.needsUpdate=true;
    const o=R.getRenderTarget(),au=R.autoClear;R.autoClear=true;R.setRenderTarget(rt);R.setClearColor(0,1);R.render(gs,gc);R.setRenderTarget(o);R.autoClear=au}
  const m={group,klaar,vaandels,lampen,letters,stil:false,get stand(){return stand},get t(){return t},hoogte(px){uP.uH.value=px},
    // gemiddeld licht van de lampen, voor de gloed op de sneeuw ervoor
    get licht(){return lampen.reduce((a,l)=>a+l.k,0)/lampen.length},
    zet(s){stand=s;t=0;if(s==='start'){for(const l of[...lampen,...letters,...lantaarns,aK])l.k=0}},
    update(dt){t+=dt;tijd+=dt;reken(dt);schrijf()}};
  reken(0);schrijf();return m;
}
