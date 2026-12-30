// Winterberg-liften: stoeltjeslift, gondel en sleeplift. Gesloten kabel met dal- en bergstation, keerwielen, masten en passagiers.
//   const lift = WB.lift({type:'stoel'|'gondel'|'sleep', a, b, height:(x,z)=>y, scale:1, accent:0xd8322a});
//   scene.add(lift.group);  per beeld, tussen volk.begin() en volk.end():  lift.update(dt,tijd,volk,{smoke,sparks});
//   lift.setBroken(true) laat hem uitrollen, met rook, vonken, zwaailicht, afzetting en een monteur.
// Nodig: three.js r147, RoundedBoxGeometry en mensen.js.
(function(){
const V=THREE.Vector3,PI=Math.PI,TAU=PI*2,{sin,cos,max,min,abs,hypot,atan2}=Math,lerp=(a,b,t)=>a+(b-a)*t;
const RB=(w,h,d,r=.06)=>min(w,h,d)<.09?new THREE.BoxGeometry(w,h,d):new THREE.RoundedBoxGeometry(w,h,d,r>.12?2:1,min(r,w/2.01,h/2.01,d/2.01)),BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=12)=>new THREE.CylinderGeometry(a,b,h,s),TO=(R,r,a=8,b=28,c=TAU)=>new THREE.TorusGeometry(R,r,a,b,c);
const STEEL=0x7f8ba3,DARK=0x2b3044,SNOW=0xf6f9ff,WOOD=0x8a5430,WOODD=0x5a3520,RUB=0x1d2030,YEL=0xf5b52e;
const body=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.05});
const paint=body.clone();// eigen materiaal: gekleurde en ongekleurde rijtuigen mogen geen programma delen (three r147)
const glass=new THREE.MeshStandardMaterial({color:0x9fd4f5,roughness:.08,metalness:.2,transparent:true,opacity:.34,depthWrite:false});
const lit=new THREE.MeshBasicMaterial({color:0xffc15a});
WB.liftMaterials={body,glass,window:lit};
const TYPES={
 stoel:{gap:1.45,station:2.62,line:4.7,clear:3.75,drop:2.0,every:18,space:5.2,speed:3,seats:[[-.69],[-.23],[.23],[.69]]},
 gondel:{gap:1.45,station:3.0,line:5.4,clear:4.5,drop:2.72,every:22,space:8.5,speed:3.2,seats:[[-.35,-.3,.3],[.35,-.3,-.4],[-.3,.35,2.6],[.36,.32,3.4]]},
 sleep:{gap:.95,station:2.9,line:3.5,clear:3.1,drop:.5,every:13,space:5,speed:2.2,seats:[[-.3],[.3]]}};
WB.LIFT_TYPES=TYPES;
const put=(L,g,c,p,r,k)=>L.push({g,c,p,r,k});

/* ---------- rijtuigen (ophangpunt op 0,0,0) ---------- */
const cache={};
function carrier(type){if(cache[type])return cache[type];const B=[],G=[],A=[];
 if(type==='stoel'){const d=TYPES.stoel.drop;put(B,RB(.14,.16,.42,.04),DARK,[0,.02,0]);put(B,CY(.035,.035,1.0,8),STEEL,[0,-.5,-.0]);
  put(B,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0,-.95,0],[0,-1.05,-.12],[0,-1.25,-.32],[0,-1.4,-.34]].map(p=>new V(...p))),10,.035,8),STEEL);put(B,RB(1.96,.06,.06,.02),STEEL,[0,-1.38,-.34]);
  for(const x of [-.97,.97]){put(B,RB(.05,.72,.05,.02),STEEL,[x,-1.7,-.32]);put(B,RB(.05,.05,.55,.02),STEEL,[x,-d-.03,-.06])}
  for(let i=0;i<4;i++){const x=-.69+i*.46;put(A,RB(.43,.1,.46,.04),0xffffff,[x,-d-.05,-.03]);put(A,RB(.43,.5,.09,.04),0xffffff,[x,-d+.3,-.29],[-.14,0,0])}
  // veiligheidsbeugel met voetensteun
  put(B,RB(1.9,.045,.045,.02),YEL,[0,-d+.33,.4]);for(const x of [-.93,.93])put(B,RB(.04,.04,.74,.015),YEL,[x,-d+.37,.04],[.1,0,0]);for(const x of [-.46,.46]){put(B,RB(.035,.62,.035,.012),YEL,[x,-d+.04,.47],[.22,0,0]);put(B,RB(.4,.035,.035,.012),YEL,[x,-d-.27,.55])}}
 if(type==='gondel'){put(B,RB(.14,.16,.5,.04),DARK,[0,.02,0]);put(B,CY(.04,.04,.75,8),STEEL,[0,-.38,0]);put(B,RB(.7,.07,.12,.03),STEEL,[0,-.74,0]);
  put(A,RB(1.34,.2,1.44,.09),0xffffff,[0,-.88,0]);put(A,RB(1.42,.72,1.52,.16),0xffffff,[0,-2.42,0]);put(B,RB(1.3,.07,1.38,.03),DARK,[0,-2.76,0]);put(B,RB(1.3,.12,1.4,.05),SNOW,[0,-.76,0]);
  for(const x of [-.65,.65])for(const z of [-.7,.7])put(A,RB(.09,1.3,.09,.03),0xffffff,[x,-1.5,z]);for(const x of [-.67,.67])put(B,BX(.03,1.55,.04),DARK,[x,-1.75,0]);
  put(G,BX(1.24,1.14,.03),0,[0,-1.5,.7]);put(G,BX(1.24,1.14,.03),0,[0,-1.5,-.7]);put(G,BX(.03,1.14,1.34),0,[.66,-1.5,0]);put(G,BX(.03,1.14,1.34),0,[-.66,-1.5,0]);
  put(B,RB(.09,.34,1.0,.03),DARK,[.76,-2.35,0]);[0xe23b32,0x1f6fe0,YEL,0xffffff].forEach((c,i)=>put(B,RB(.05,1.25,.09,.02),c,[.79,-1.95,-.33+i*.22]))}
 if(type==='sleep'){put(B,RB(.1,.14,.34,.03),DARK,[0,.02,0]);put(B,CY(.15,.15,.12,14),YEL,[0,-.2,0],[0,0,PI/2]);put(B,CY(.05,.05,.16,8),DARK,[0,-.2,0],[0,0,PI/2])}
 return cache[type]={body:WB.merge(B),paint:A.length&&WB.merge(A),glass:G.length&&WB.merge(G)}}
const ROPE=WB.merge([{g:CY(.014,.014,1,5),c:DARK,p:[0,-.5,0]}]),TBAR=WB.merge([{g:CY(.022,.022,.75,8),c:WOOD,p:[0,.38,0]},{g:RB(1.1,.06,.07,.03),c:RUB},{g:RB(.12,.12,.09,.04),c:YEL}]);

/* ---------- stations: midden van het keerwiel op 0, lijn loopt naar +z, omhoog aan de -x kant ---------- */
function hut(B,W,x,z,ry,wall,roof){const m=new THREE.Matrix4().makeRotationY(ry).setPosition(x,0,z),p=(L,g,c,q,r)=>L.push({g,c,p:q,r,m});
 p(B,RB(1.7,1.75,1.5,.05),wall,[0,.87,0]);for(let y=.25;y<1.7;y+=.28)p(B,BX(1.73,.03,1.53),WOODD,[0,y,0]);
 for(const s of [1,-1]){p(B,RB(1.18,.1,1.85,.03),roof,[s*.5,2.0,0],[0,0,-s*.5]);p(B,RB(1.1,.13,1.8,.06),SNOW,[s*.5,2.1,0],[0,0,-s*.5])}
 const t=new THREE.Shape();t.moveTo(-.85,0);t.lineTo(.85,0);t.lineTo(0,.47);t.closePath();const g=new THREE.ExtrudeGeometry(t,{depth:1.5,bevelEnabled:false});g.translate(0,0,-.75);p(B,g,wall,[0,1.74,0]);
 p(W,RB(.9,.5,.04,.02),0xffffff,[-.2,1.2,.75]);p(W,RB(.04,.5,.8,.02),0xffffff,[-.86,1.2,0]);p(W,RB(.04,.5,.8,.02),0xffffff,[.86,1.2,0]);p(B,RB(.42,1.2,.05,.02),WOODD,[.55,.62,.75])}
function station(type,bottom,acc){const T=TYPES[type],g=T.gap,h=T.station,B=[],W=[],H=[],X=[];// H = motorkap (gaat open bij pech), X = alleen zichtbaar bij pech
 put(B,CY(g+1.5,g+2.3,1.6,26),SNOW,[0,-.77,0]);
 if(type==='gondel'){const w=g+1.35;for(const x of [-w,w])for(const z of [-2.2,.2,2.5]){put(B,RB(.22,h+1.15,.22,.05),DARK,[x,(h+1.15)/2,z]);put(B,RB(.42,.3,.42,.06),STEEL,[x,.12,z])}
  put(B,CY(.2,.26,h,14),STEEL,[0,h/2,0]);for(const z of [-2.2,.2,2.5])put(B,RB(w*2+.3,.22,.24,.05),acc,[0,h+1.05,z]);
  const s=new THREE.Shape(),R=w+.45;s.moveTo(-R,0);s.quadraticCurveTo(0,1.7,R,0);s.lineTo(R,.18);s.quadraticCurveTo(0,1.95,-R,.18);s.closePath();const rf=new THREE.ExtrudeGeometry(s,{depth:6,bevelEnabled:false,curveSegments:16});put(B,rf,acc,[0,h+1.1,-2.85]);
  const s2=new THREE.Shape(),r=R-.12;s2.moveTo(-r,.0);s2.quadraticCurveTo(0,1.75,r,.0);s2.lineTo(r,.12);s2.quadraticCurveTo(0,2.15,-r,.12);s2.closePath();put(B,new THREE.ExtrudeGeometry(s2,{depth:5.8,bevelEnabled:false,curveSegments:16}),SNOW,[0,h+1.27,-2.75]);
  put(W,RB(.06,1.3,4.2,.02),0xffffff,[w,1.5,.15]);put(B,RB(.12,.7,4.6,.04),acc,[w,.4,.15]);
  put(H,RB(1.5,.55,2.0,.18),acc,[0,h+.55,0]);if(bottom)hut(B,W,w+1.35,-.6,-.25,WOOD,DARK)}
 else if(type==='stoel'){put(B,CY(.27,.36,h+.3,16),STEEL,[0,(h+.3)/2,0]);put(B,CY(.55,.6,.25,16),DARK,[0,.12,0]);
  put(H,RB(g*2+.75,.72,3.7,.33),acc,[0,h+.72,.1]);put(B,RB(g*2+.5,.16,3.5,.07),DARK,[0,h+.32,.1]);put(H,RB(g*2+.25,.14,3.1,.07),SNOW,[0,h+1.1,.1]);for(const x of [-1,1])put(H,RB(.03,.2,2.2,.01),0xffffff,[x*(g+.375),h+.72,.1]);
  if(bottom){hut(B,W,g+2.0,.2,-.35,WOOD,DARK);put(B,RB(1.9,.05,1.5,.02),0x3f7d4f,[-g,.04,.7]);for(const z of [-.45,.35,1.15]){put(B,RB(.1,.95,.1,.03),STEEL,[-g-1.75,.5,z]);put(B,RB(.42,.05,.05,.02),acc,[-g-1.55,.8,z+.18],[0,.5,0])}}
  else{hut(B,W,g+1.9,-.2,-.35,WOOD,DARK)}}
 else{for(const x of [-.42,.42])put(B,CY(.09,.11,h+.35,10),STEEL,[x*1.5,(h+.3)/2,-.1],[0,0,x*.28]);put(B,CY(.12,.14,h,12),STEEL,[0,h/2,0]);put(H,RB(1.0,.42,1.3,.12),acc,[0,h+.42,0]);put(H,RB(.9,.1,1.2,.05),SNOW,[0,h+.66,0]);
  if(bottom)hut(B,W,g+1.7,-.2,-.3,WOOD,DARK);else put(B,RB(.6,.45,.06,.03),0xffffff,[g+1.1,1.5,0]),put(B,CY(.04,.04,1.5,8),WOODD,[g+1.1,.75,-.02])}
 // pech: roodwit hek, bord en roetvlek
 if(bottom){const z=-g-.9;for(let i=0;i<7;i++)put(X,BX(.32,.16,.05),i%2?0xffffff:0xd8322a,[-1.0+i*.33-g*.5,.72,z]);for(const x of [-1.05,1.05])for(const s of [-1,1])put(X,RB(.05,.85,.05,.015),DARK,[x-g*.5,.42,z+s*.13],[s*.3,0,0]);
  put(X,RB(.62,.62,.04,.02),YEL,[-g*.5,1.2,z],[0,0,PI/4]);put(X,RB(.08,.3,.05,.02),RUB,[-g*.5,1.27,z-.02]);put(X,RB(.08,.08,.05,.02),RUB,[-g*.5,1.03,z-.02]);
  put(X,RB(.7,.35,.8,.08),0x15161c,[.1,h+.5,.2],[0,.4,0]);put(X,CY(.09,.11,.1,12),DARK,[g*.45,h+.55,-.6])}
 return {B,W,H,X}}
const add=(L,P,m)=>P.forEach(q=>L.push({...q,m:q.m?m.clone().multiply(q.m):m}));

WB.lift=function(o){const type=o.type||'stoel',T=TYPES[type],S=o.scale||1,acc=o.accent||0xd8322a,hAt=o.height||(()=>0),rnd=o.rnd||Math.random;
 const [a,b]=o.a.y<=o.b.y?[o.a,o.b]:[o.b,o.a],L=hypot(b.x-a.x,b.z-a.z),dir=new V((b.x-a.x)/L,0,(b.z-a.z)/L),side=new V(-dir.z,0,dir.x),g=T.gap*S,ry=atan2(dir.x,dir.z);
 const G=new THREE.Group(),St=[],Wi=[],Ho=[],Xx=[],at=(p,r)=>new THREE.Matrix4().makeRotationY(r).scale(new V(S,S,S)).setPosition(p.x,p.y,p.z);
 for(const [p,r,bt] of [[a,ry,true],[b,ry+PI,false]]){const s=station(type,bt,acc),m=at(p,r);add(St,s.B,m);add(Wi,s.W,m);if(bt){add(Ho,s.H,m);add(Xx,s.X,m)}else add(St,s.H,m)}
 // masten: overal genoeg ruimte boven de sneeuw
 const n=L<28*S?1:max(2,Math.round(L/(T.every*S))),sup=[[0,a.y+T.station*S]],pylons=[];
 for(let i=0;i<=n;i++){const along=i===0?min(4.2*S,L*.2):i===n?L-min(4.2*S,L*.2):lerp(0,L,i/n),x=a.x+dir.x*along,z=a.z+dir.z*along,y0=hAt(x,z),y=max(y0+T.line*S,lerp(a.y,b.y,along/L)+T.station*S);sup.push([along,y]);pylons.push([x,z]);
  const H=(y-y0)/S,m=at(new V(x,y0,z),ry),P=[],gg=T.gap,r=type==='sleep'?.1:.17;put(P,CY(r*.75,r*1.25,H+1,12),STEEL,[0,(H-1)/2,0]);put(P,CY(r*2,r*2.3,.3,12),0xa9b2c4,[0,.05,0]);
  put(P,RB(gg*2+.7,.2,.24,.05),acc,[0,H+.24,0]);put(P,RB(gg*2+.6,.08,.24,.04),SNOW,[0,H+.37,0]);
  for(const s of [-1,1]){put(P,RB(.09,.12,1.15,.03),DARK,[s*gg,H+.08,0]);if(type!=='sleep'||i%2===0)for(const q of [-.42,-.14,.14,.42])put(P,CY(.085,.085,.07,10),RUB,[s*gg,H-.06,q],[0,0,PI/2])}
  if(type!=='sleep')for(let q=.8;q<H-.4;q+=.4)put(P,BX(.26,.03,.03),DARK,[0,q,-.2]);add(St,P,m)}
 sup.push([L,b.y+T.station*S]);
 // kabelhoogte in een tabel, zodat de animatie niets hoeft uit te rekenen
 const NT=max(40,Math.ceil(L/1.2)),tab=new Float32Array(NT+2);for(let i=0;i<=NT;i++){const s=i/NT*L;let k=1;while(k<sup.length-1&&sup[k][0]<s)k++;const [s0,y0]=sup[k-1],[s1,y1]=sup[k],f=(s-s0)/((s1-s0)||1),edge=min(s,L-s);
  tab[i]=max(lerp(y0,y1,f)-sin(f*PI)*min(.6*S,(s1-s0)*.025),edge>5*S?hAt(a.x+dir.x*s,a.z+dir.z*s)+T.clear*S:-1e9)}tab[NT+1]=tab[NT];
 const cy=s=>{const f=min(1,max(0,s/L))*NT,i=f|0;return lerp(tab[i],tab[i+1],f-i)},arc=PI*g,loop=2*L+2*arc;
 function P(s,out){s=((s%loop)+loop)%loop;let al,la,da,dl;if(s<L){al=s;la=g;da=1;dl=0;out.zone=0}else if(s<L+arc){const t=(s-L)/g;al=L+g*sin(t);la=g*cos(t);da=cos(t);dl=-sin(t);out.zone=1}
  else if(s<2*L+arc){al=2*L+arc-s;la=-g;da=-1;dl=0;out.zone=2}else{const t=(s-2*L-arc)/g;al=-g*sin(t);la=-g*cos(t);da=-cos(t);dl=sin(t);out.zone=3}
  out.al=al;out.x=a.x+dir.x*al+side.x*la;out.z=a.z+dir.z*al+side.z*la;out.y=cy(al);out.ry=atan2(dir.x*da+side.x*dl,dir.z*da+side.z*dl);return out}
 const cp=[],o0={};for(let s=0;s<loop;s+=(s<L-1||(s>L+arc&&s<2*L+arc-1))?min(2.4*S,3):g*.35){P(s,o0);cp.push(new V(o0.x,o0.y,o0.z))}
 const cv=new THREE.CatmullRomCurve3(cp,true,'centripetal');St.push({g:new THREE.TubeGeometry(cv,cp.length*2,.035*S,4,true),c:0x1d2233});
 const mk=(L,m,sh=true)=>{const q=new THREE.Mesh(WB.merge(L),m);q.castShadow=q.receiveShadow=sh;G.add(q);return q};
 mk(St,body);const wins=mk(Wi,o.windowMaterial||lit,false),hood=mk(Ho,body),pech=mk(Xx,body);pech.visible=false;
 // kap scharniert om de achterkant van het dalstation
 const hinge=new THREE.Group(),hp=new V(a.x-dir.x*1.7*S,a.y+(T.station+.45)*S,a.z-dir.z*1.7*S);hinge.position.copy(hp);hood.position.copy(hp).negate();G.remove(hood);hinge.add(hood);G.add(hinge);const hAxis=new V(cos(ry),0,-sin(ry));
 const wg=[{g:TO(T.gap,.09,8,30),c:YEL,r:[PI/2,0,0]},{g:CY(.24,.24,.3,14),c:DARK}];for(let i=0;i<3;i++)wg.push({g:RB(T.gap*2,.08,.12,.03),c:STEEL,r:[0,i*PI/3,0]});const wgeo=WB.merge(wg);
 const wheels=[a,b].map(p=>{const w=new THREE.Mesh(wgeo,body);w.position.set(p.x,p.y+T.station*S,p.z);w.scale.setScalar(S);w.castShadow=true;G.add(w);return w});
 const beacon=new THREE.Mesh(new THREE.SphereGeometry(.13*S,12,8),new THREE.MeshBasicMaterial({color:0xff3a20}));{const q=new V(T.gap*.45*S,(T.station+.68)*S,-.6*S).applyAxisAngle(new V(0,1,0),ry);beacon.position.set(a.x+q.x,a.y+q.y,a.z+q.z)}beacon.visible=false;G.add(beacon);
 // rijtuigen
 const cnt=max(4,Math.round(loop/(T.space*S*(o.space||1)))),K=carrier(type),ims=[],inst=(geo,m,sh=true)=>{const im=new THREE.InstancedMesh(geo,m,cnt);im.castShadow=sh;im.receiveShadow=sh;im.frustumCulled=false;G.add(im);return im};
 ims.push(inst(K.body,body));if(K.paint){const p=inst(K.paint,paint),c=new THREE.Color(),cs=o.cabins||[acc];for(let i=0;i<cnt;i++)p.setColorAt(i,c.set(cs[i%cs.length]));ims.push(p)}if(K.glass){const q=inst(K.glass,glass,false);q.renderOrder=2;ims.push(q)}
 const rope=type==='sleep'&&inst(ROPE,body,false),bar=type==='sleep'&&inst(TBAR,body);
 const kinds=type==='gondel'?['skier','boarder','walker']:['skier','skier','boarder'],busy=o.busy===undefined?.62:o.busy;
 const fill=()=>T.seats.map(()=>{if(rnd()>busy)return null;const k=kinds[(rnd()*kinds.length)|0],look=WB.look(k,rnd);if(type==='stoel')look.f&=~2;return {k,look,ph:rnd()*9}});
 const cars=Array.from({length:cnt},()=>({r:fill(),z:0,ph:rnd()*9})),queue=Array.from({length:o.queue===undefined?4:o.queue},()=>{const k=type==='sleep'?'skier':kinds[(rnd()*2.99)|0];return {k,look:WB.look(k,rnd),ph:rnd()*9}}),worker=WB.workerLook();
 const D=new THREE.Object3D(),D2=new THREE.Object3D(),R=new THREE.Object3D(),mm=new THREE.Matrix4(),q={},v=new V(),up=new V(0,1,0);D.rotation.order='YXZ';D.scale.setScalar(S);
 let phase=0,v0=T.speed*S*(o.speed||1),vel=v0,sway=0,em=0,es=0,open=0;
 const lift={type,group:G,a,b,len:L,dir,side,gap:g,pylons,wheels,count:cnt,broken:false,windows:wins,mid:new V((a.x+b.x)/2,cy(L/2),(a.z+b.z)/2),smokeAt:new V(a.x,a.y+(T.station+.9)*S,a.z),cy,P,at:(i,o)=>P(phase+i*loop/cnt,o),scale:S,
  setBroken(x){if(x!==lift.broken){lift.broken=x;sway=x?1:sway;pech.visible=beacon.visible=x}},
  update(dt,t,crowd,fx){const tgt=lift.broken?0:v0;vel+=(tgt-vel)*min(1,dt*(lift.broken?2.6:1.1));if(lift.broken&&vel<.02)vel=0;phase=(phase+vel*dt)%loop;sway=max(lift.broken?.35:0,sway-dt*.16);
   open+=((lift.broken?1:0)-open)*min(1,dt*3);hinge.quaternion.setFromAxisAngle(hAxis,-open*.5);
   for(const w of wheels)w.rotation.y+=vel*dt/g;
   for(let i=0;i<cnt;i++){const c=cars[i];P(phase+i*loop/cnt,q);const sw=sin(t*2.3+c.ph)*(.03+sway*.2);
    if(q.zone!==c.z){if(q.zone===0||(type==='gondel'&&q.zone===2))c.r=fill();c.z=q.zone}
    D.position.set(q.x,q.y,q.z);D.rotation.set(type==='sleep'?0:sw,q.ry,0);D.updateMatrix();for(const im of ims)im.setMatrixAt(i,D.matrix);
    const upw=q.zone===0,ride=type==='gondel'||upw;
    if(type==='sleep'){// sleepbeugel: uitgetrokken met passagiers, opgerold zonder
     const on=upw&&q.al>1.2*S&&q.al<L-2.2*S&&c.r.some(Boolean),ex=c.e=(c.e||0)+((on?1:0)-(c.e||0))*min(1,dt*3+(dt===0?1:0)),back=1.1*S*ex,bx=q.x-sin(q.ry)*back,bz=q.z-cos(q.ry)*back,gy=hAt(bx,bz);
     D2.position.set(bx,lerp(q.y-1.35*S,gy+.62*S,ex),bz);D2.rotation.set(-.5*ex+(1-ex)*sin(t*2+c.ph)*(.08+sway*.3),q.ry,0,'YXZ');D2.rotation.x=.45*ex+(1-ex)*sin(t*2+c.ph)*(.08+sway*.3);D2.scale.setScalar(S);D2.updateMatrix();bar.setMatrixAt(i,D2.matrix);
     v.set(0,.75*S/S,0).applyMatrix4(D2.matrix);R.position.set(q.x,q.y-.2*S,q.z);const dx=v.x-R.position.x,dy=v.y-R.position.y,dz=v.z-R.position.z,ln=hypot(dx,dy,dz);R.scale.set(S,ln,S);R.quaternion.setFromUnitVectors(up,v.set(-dx/ln,-dy/ln,-dz/ln));R.updateMatrix();rope.setMatrixAt(i,R.matrix);
     if(crowd&&on&&ex>.55)c.r.forEach((p,j)=>{if(!p)return;const sx=T.seats[j][0]*S,fz=.17*S,px=bx+cos(q.ry)*sx+sin(q.ry)*fz,pz=bz-sin(q.ry)*sx+cos(q.ry)*fz,y=hAt(px,pz),y2=hAt(px+sin(q.ry),pz+cos(q.ry));
      crowd.put(p.k,px,y+.02*S,pz,q.ry,S,'pull',WB.at(p.k,'pull',t+p.ph),p.look,atan2(y-y2,1))})}
    else if(crowd&&ride)c.r.forEach((p,j)=>{if(!p)return;const s=T.seats[j];if(type==='stoel'){mm.makeTranslation(s[0],-T.drop,-.03);mm.premultiply(D.matrix);const cl=lift.broken?'help':'sit';crowd.putM(p.k,mm,cl,WB.at(p.k,cl,t+p.ph),p.look)}
     else{mm.makeRotationY(s[2]*.9);mm.setPosition(s[0]*.85,-T.drop,s[1]);mm.premultiply(D.matrix);const cl=lift.broken&&p.k==='walker'?'wave':'idle';crowd.putM('walker',mm,cl,WB.at('walker',cl,t+p.ph),p.look.w||(p.look.w={...p.look,f:p.look.f&~34}))}})}
   for(const im of ims)im.instanceMatrix.needsUpdate=true;if(rope)rope.instanceMatrix.needsUpdate=bar.instanceMatrix.needsUpdate=true;
   if(crowd){// rij wachtenden naast het dalstation, en een monteur bij pech
    queue.forEach((p,i)=>{const lx=-(T.gap+(type==='gondel'?2.3:2.5)+i*.95),lz=.35+sin(i*2.1)*.22,x=a.x+(cos(ry)*lx+sin(ry)*lz)*S,z=a.z+(-sin(ry)*lx+cos(ry)*lz)*S;crowd.put(p.k,x,max(hAt(x,z),i<1?a.y-.05*S:-1e9),z,ry+PI/2-(i%2)*.3,S,'idle',WB.at(p.k,'idle',t+p.ph),p.look)});
    if(lift.broken){const lx=T.gap*.1,lz=-(T.gap+.05);crowd.put('walker',a.x+(cos(ry)*lx+sin(ry)*lz)*S,a.y+.04*S,a.z+(-sin(ry)*lx+cos(ry)*lz)*S,ry,S,'work',WB.at('walker','work',t),worker)}}
   if(lift.broken){beacon.material.color.setHex(sin(t*9)>0?0xff3a20:0x4a0d08);const e=lift.smokeAt;if(fx&&fx.smoke){em+=dt*16;while(em>1){em--;fx.smoke.emit({x:e.x+(rnd()-.5)*S,y:e.y,z:e.z+(rnd()-.5)*S,vx:.7+rnd(),vy:(2+rnd()*1.4)*S,vz:(rnd()-.5),c:[.075*(fx.tone||1),.07*(fx.tone||1),.09*(fx.tone||1)],s:.9*S,grow:3.4*S,a:.5,life:3})}}
    if(fx&&fx.sparks){es-=dt;if(es<0){es=.25+rnd()*.9;for(let k=0;k<12;k++)fx.sparks.emit({x:e.x,y:e.y-.3*S,z:e.z,vx:(rnd()-.5)*8,vy:rnd()*6,vz:(rnd()-.5)*8,g:14,c:[1,.7,.25],s:.28*S,life:.6})}}}},
  dispose(){G.traverse(m=>m.geometry&&m.geometry.dispose())}};
 lift.update(0,0);return lift};

/* ---------- zachte deeltjes voor rook, vonken en opstuivende sneeuw ---------- */
WB.particles=function(scene,n,glow){const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.45,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,64,64);
 const g=new THREE.BufferGeometry(),A={position:new Float32Array(n*3),col:new Float32Array(n*3),sz:new Float32Array(n),al:new Float32Array(n)},L=Array.from({length:n},()=>({life:0}));for(const k in A)g.setAttribute(k,new THREE.BufferAttribute(A[k],A[k].length/n));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{map:{value:new THREE.CanvasTexture(cv)},k:{value:600}},vertexShader:'attribute vec3 col;attribute float sz,al;uniform float k;varying vec3 c;varying float a;void main(){c=col;a=al;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,sz*k/-p.z);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform sampler2D map;varying vec3 c;varying float a;void main(){float m=texture2D(map,gl_PointCoord).a;if(m*a<.01)discard;gl_FragColor=vec4(c,m*a);}'});
 const p=new THREE.Points(g,m);p.frustumCulled=false;scene.add(p);let nx=0;
 return {points:p,emit(o){Object.assign(L[nx=(nx+1)%n],{vx:0,vy:0,vz:0,g:0,grow:0,a:1,max:o.life},o)},step(dt){for(let i=0;i<n;i++){const q=L[i];if(q.life>0){q.life-=dt;q.vy-=q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;const k=max(0,q.life/q.max);A.position.set([q.x,q.y,q.z],i*3);A.col.set(q.c,i*3);A.sz[i]=q.s+q.grow*(1-k);A.al[i]=q.a*min(1,k*2)}else A.al[i]=0}for(const k in A)g.attributes[k].needsUpdate=true}}};
})();
