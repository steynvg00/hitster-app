// Winterberg-voertuigen: pistenbully, bus, sneeuwscooter, bobslee, helikopter en luchtballon, plus een echte ijsbaan voor de bob.
//   const v = WB.vehicle('bus',{scale:1, paint:0xc8262b});  scene.add(v.group);
//   v.place(x,y,z,draai,helling,rol);  per beeld, tussen volk.begin() en volk.end():  v.update(dt, snelheid, tijd, volk);
//   v.seats = [{p,kind,clip,ry}]; v.riders[i] = {look} of null zet iemand op plek i. v.fill() vult alle plekken.
//   v.lights(true), bus: v.doors(0..1), pistenbully: v.blade(0..1). Voorkant is +z, wielen staan op y=0, 1 eenheid = 1 meter.
// Nodig: three.js r147, RoundedBoxGeometry, mensen.js en liften.js.
(function(){
const V=THREE.Vector3,M4=THREE.Matrix4,{PI,sin,cos,min,max,abs,hypot,atan2}=Math,TAU=PI*2,lerp=(a,b,t)=>a+(b-a)*t;
const RB=(w,h,d,r=.06)=>min(w,h,d)<.09?new THREE.BoxGeometry(w,h,d):new THREE.RoundedBoxGeometry(w,h,d,r>.12?3:1,min(r,w/2.01,h/2.01,d/2.01)),BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=16)=>new THREE.CylinderGeometry(a,b,h,s),SP=(r,a=14,b=10)=>new THREE.SphereGeometry(r,a,b),TO=(R,r,a=8,b=24)=>new THREE.TorusGeometry(R,r,a,b);
const DARK=0x23273a,RUB=0x1a1c28,STEEL=0x8d97ab,SNOW=0xf6f9ff,YEL=0xf5b52e,LIGHT=0xfff0b8,RED=0xff3020;
const body=WB.liftMaterials.body,ice=new THREE.MeshStandardMaterial({color:0xbfe6fa,roughness:.12,metalness:.08,side:THREE.DoubleSide});
const glass=new THREE.MeshStandardMaterial({color:0x7fb2d8,roughness:.06,metalness:.25,transparent:true,opacity:.38,depthWrite:false});
const lampM=new THREE.MeshBasicMaterial({vertexColors:true}),off=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25});
WB.vehicleMaterials={glass,ice,lamps:lampM,lampsOff:off};
const put=(L,g,c,p,r,k)=>L.push({g,c,p,r,k});
WB.sign=function(text,{w=2,h=.4,bg='#15203c',fg='#ffd76a',font='800 74px "Alegreya Sans",system-ui,sans-serif',glow=true}={}){const c=document.createElement('canvas');c.width=512;c.height=Math.max(32,Math.round(512*h/w));const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font=font.replace(/\d+px/,Math.round(c.height*.72)+'px');x.fillText(text,256,c.height*.54,490);
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return new THREE.Mesh(new THREE.PlaneGeometry(w,h),glow?new THREE.MeshBasicMaterial({map:t}):new THREE.MeshStandardMaterial({map:t,roughness:.8}))};

/* ---------- modellen ---------- */
const wheel=(r,w)=>WB.merge([{g:CY(r,r,w,20),c:RUB,r:[0,0,PI/2]},{g:CY(r*.62,r*.62,w+.03,14),c:STEEL,r:[0,0,PI/2]},{g:CY(r*.2,r*.2,w+.08,8),c:DARK,r:[0,0,PI/2]},...[0,1,2,3,4].map(i=>({g:CY(.035,.035,w+.06,6),c:DARK,p:[0,cos(i*TAU/5)*r*.42,sin(i*TAU/5)*r*.42],r:[0,0,PI/2]}))]);
const TYPES={
 bus(o,A){const c=o.paint||0xc8262b,cream=0xf7efdc,L=8.6,B=[],G=[],Z=[];
  put(B,RB(2.5,.95,L,.22),c,[0,.98,0]);put(B,RB(2.52,.16,L-.06,.05),cream,[0,1.38,0]);put(B,RB(2.36,.3,L-.3,.1),DARK,[0,.5,0]);put(B,BX(2.3,.06,L-.4),0x6a6f80,[0,.78,0]);
  put(B,RB(2.5,.34,L,.16),c,[0,2.86,0]);put(B,RB(2.28,.2,L-.4,.1),SNOW,[0,3.05,0]);put(B,RB(1.3,.22,1.6,.08),cream,[0,3.12,-1.6]);
  const zs=[-4.2,-2.75,-1.3,.15,1.6,3.05];for(const x of [-1.2,1.2])for(const z of zs)put(B,RB(.1,1.35,.14,.03),c,[x,2.08,z]);for(const x of [-1.18,1.18])put(B,RB(.12,1.4,.12,.04),c,[x,2.08,4.16]);
  put(G,BX(.03,1.24,7.2),0,[1.21,2.1,-.55]);put(G,BX(.03,1.24,5.7),0,[-1.21,2.1,-1.3]);put(G,BX(2.26,1.24,.03),0,[0,2.1,-4.24]);put(G,BX(2.3,1.3,.03),0,[0,2.07,4.24]);put(G,BX(.03,1.24,1.0),0,[1.21,2.1,3.6]);
  put(B,RB(2.3,.2,.12,.05),DARK,[0,.62,4.3]);put(B,RB(1.5,.3,.08,.05),DARK,[0,1.02,4.29]);put(B,RB(2.3,.2,.12,.05),DARK,[0,.62,-4.3]);
  for(const s of [-1,1]){put(Z,RB(.34,.26,.1,.05),LIGHT,[s*.95,1.02,4.28]);put(Z,BX(.16,.42,.06),RED,[s*1.08,1.1,-4.29]);put(Z,BX(.16,.14,.06),0xffa020,[s*1.08,1.42,-4.29]);put(B,RB(.07,.36,.2,.03),DARK,[s*1.44,2.35,4.2]);put(B,CY(.025,.025,.35,6),DARK,[s*1.32,2.6,4.2],[0,0,s*1.1]);
   for(const z of [-2.55,2.55]){put(B,new THREE.CylinderGeometry(.64,.64,.12,20),DARK,[s*1.2,.52,z],[0,0,PI/2])}}
  // banken, stuur en skirek achterop
  for(let i=0;i<4;i++)for(const x of [-.72,.72]){if(x<0&&i===3)continue;const z=-3.35+i*1.42;put(B,RB(.86,.14,.44,.05),0x2f5fae,[x,1.22,z]);put(B,RB(.86,.62,.12,.05),0x2f5fae,[x,1.58,z-.24])}
  put(B,RB(.5,.14,.44,.05),DARK,[.62,1.3,3.05]);put(B,RB(.5,.6,.12,.05),DARK,[.62,1.64,2.82]);put(B,TO(.22,.03),DARK,[.62,1.75,3.52],[1.0,0,0]);put(B,RB(2.2,.4,.4,.1),DARK,[0,1.3,3.98]);
  put(B,RB(1.7,.06,.3,.02),STEEL,[0,.95,-4.42]);put(B,RB(1.7,.05,.05,.02),STEEL,[0,1.85,-4.36]);[0xe23b32,YEL,0x1f6fe0,0xffffff,0x27a567,0xe8578f].forEach((k,i)=>put(B,BX(.08,1.6,.04),k,[-.65+i*.26,1.75,-4.4]));
  A.wheels=[[1.12,2.55],[-1.12,2.55],[1.12,-2.55],[-1.12,-2.55]].map(([x,z])=>({x,z,r:.5,w:.3,steer:z>0}));
  for(let k=0;k<2;k++){const b=[],g=[];put(b,RB(.07,.12,.55,.03),c,[0,.72,0]);put(b,RB(.07,.12,.55,.03),c,[0,2.6,0]);put(b,RB(.07,1.95,.07,.02),DARK,[0,1.66,.25]);put(b,RB(.07,1.95,.07,.02),DARK,[0,1.66,-.25]);put(g,BX(.03,1.8,.45),0,[0,1.66,0]);const d=new THREE.Group();d.add(A.mk(b,body),A.mk(g,glass,false));const z0=k?2.67:2.1;d.position.set(-1.23,0,z0);A.g.add(d);A.doorL=(A.doorL||[]).concat([[d,z0,k?1:-1]])}
  for(const [z,r,w] of [[4.262,0,1.7],[-4.262,PI,1.2]]){const s=WB.sign(o.sign||'Kahler Asten',{w,h:.24});s.position.set(0,2.86,z*1.012);s.rotation.y=r;A.g.add(s)}
  const S=[{p:[.62,1.38,3.03],kind:'walker',clip:'steer'}];for(let i=0;i<4;i++)for(const x of [-.93,-.51,.51,.93])if(!(x<0&&i===3))S.push({p:[x,1.3,-3.33+i*1.42],kind:'walker',clip:'sit'});
  return {B,G,Z,S,len:L,wid:2.5,hgt:3.2}},

 pistenbully(o,A){const c=o.paint||0xd8322a,B=[],G=[],Z=[],W=.98,X=1.3;
  for(const s of [-1,1]){put(B,RB(.5,.42,3.3,.1),DARK,[s*X,.56,0]);for(let i=0;i<5;i++)put(B,CY(i%4?.27:.36,i%4?.27:.36,.7,16),i%4?STEEL:YEL,[s*X,i%4?.36:.5,-1.5+i*.75],[0,0,PI/2])}
  put(B,RB(1.7,.55,3.5,.14),DARK,[0,.85,0]);put(B,RB(2.0,.62,1.9,.2),c,[0,1.4,-.75]);put(B,RB(3.5,.12,3.4,.05),c,[0,1.12,-.05]);put(B,RB(1.9,.5,.8,.2),c,[0,1.3,1.2]);
  // cabine met groot glas
  put(B,RB(1.9,.2,1.7,.08),c,[0,1.62,.45]);put(B,RB(2.0,.2,1.75,.1),c,[0,2.92,.35]);put(B,RB(1.8,.1,1.55,.05),SNOW,[0,3.05,.3]);for(const x of [-.9,.9]){put(B,RB(.1,1.25,.1,.03),c,[x,2.28,-.42]);put(B,RB(.09,1.3,.09,.03),c,[x,2.28,1.18],[-.12,0,0]);put(G,BX(.03,1.15,1.45),0,[x,2.28,.4])}
  put(G,BX(1.72,1.22,.03),0,[0,2.28,1.21],[-.12,0,0]);put(G,BX(1.72,1.15,.03),0,[0,2.28,-.44]);
  put(B,RB(.5,.14,.46,.05),DARK,[0,1.78,.1]);put(B,RB(.5,.62,.12,.05),DARK,[0,2.12,-.16]);put(B,TO(.17,.028),DARK,[0,2.15,.62],[1.0,0,0]);put(B,RB(.8,.2,.25,.06),DARK,[0,1.9,.9]);
  put(B,CY(.07,.07,.75,10),STEEL,[-.7,2.0,-1.25]);put(B,CY(.09,.07,.12,10),DARK,[-.7,2.42,-1.25]);put(B,RB(1.2,.3,.06,.05),DARK,[0,1.42,-1.72]);put(B,RB(.6,.5,.06,.02),0xffffff,[1.02,1.42,-.75],[0,PI/2,0]);
  for(const x of [-.7,-.25,.25,.7])put(Z,RB(.26,.16,.14,.04),LIGHT,[x,3.02,1.18]);for(const s of [-1,1]){put(Z,RB(.26,.18,.1,.04),LIGHT,[s*.68,1.36,1.62]);put(Z,BX(.2,.12,.06),RED,[s*.8,1.6,-1.72])}
  put(B,RB(.16,.18,1.0,.04),DARK,[-.5,.72,-2.1]);put(B,RB(.16,.18,1.0,.04),DARK,[.5,.72,-2.1]);
  // frees met gladstrijkmat achterop
  put(B,RB(3.9,.42,.6,.14),c,[0,.42,-2.7]);put(B,CY(.2,.2,3.8,12),STEEL,[0,.24,-2.78],[0,0,PI/2]);for(let i=0;i<13;i++)put(B,BX(.26,.05,.7),i%2?0x2a2e40:0x353a50,[-1.8+i*.3,.09,-3.2],[-.12,0,0]);
  // schuif
  const bl=[],arc=new THREE.CylinderGeometry(.62,.62,4.0,14,1,true,-.75,1.5);const inner=arc.clone().scale(-1,1,1);{const i=inner.index.array;for(let k=0;k<i.length;k+=3){const t=i[k];i[k]=i[k+1];i[k+1]=t}inner.computeVertexNormals()}
  for(const g of [arc,inner])bl.push({g,c:c,p:[0,.62,-.55],r:[0,0,PI/2]});for(const y of [.18,1.05])put(bl,RB(4.02,.09,.1,.03),STEEL,[0,y,y<.5?-.05:-.08]);for(const s of [-1,1]){put(bl,RB(.1,.9,.5,.04),YEL,[s*2.0,.6,-.05]);put(bl,RB(.14,.16,1.15,.04),DARK,[s*.62,.5,-.62])}
  A.bl=new THREE.Group();A.bl.add(A.mk(bl,body));A.bl.position.set(0,0,2.75);A.g.add(A.bl);
  // rupsbanden: losse platen die echt rondlopen
  const n=26,tg=WB.merge([{g:RB(.98,.07,.3,.02),c:RUB},{g:BX(.94,.12,.05),c:STEEL,p:[0,.07,0]}]),im=new THREE.InstancedMesh(tg,body,n*2);im.castShadow=true;im.frustumCulled=false;A.g.add(im);A.track={im,n,X,r:.4,len:3.0,y:.46,s:0};
  A.beacon=[[-.75,3.12,-.3],[.75,3.12,-.3]];
  return {B,G,Z,S:[{p:[0,1.86,.1],kind:'walker',clip:'steer'}],len:6.4,wid:4,hgt:3.2}},

 sneeuwscooter(o,A){const c=o.paint||0x1f6fe0,B=[],G=[],Z=[];
  put(B,RB(.5,.3,1.75,.12),RUB,[0,.24,-.5]);for(let i=0;i<9;i++)put(B,BX(.48,.05,.05),0x3a3f52,[0,.08,-1.28+i*.2]);put(B,RB(.62,.24,1.7,.08),DARK,[0,.5,-.35]);put(B,RB(.86,.06,1.2,.03),DARK,[0,.33,-.1]);
  put(B,RB(.42,.24,1.25,.1),0x2b3044,[0,.72,-.5]);put(B,RB(.44,.34,.14,.06),0x2b3044,[0,.92,-1.12],[-.2,0,0]);
  put(B,RB(.8,.42,.95,.18),c,[0,.62,.62],[.1,0,0]);put(B,RB(.62,.32,.7,.15),c,[0,.86,.42],[.32,0,0]);put(B,RB(.5,.05,.6,.02),0xffffff,[0,.9,.66],[.36,0,0]);for(const s of [-1,1]){put(B,RB(.05,.2,1.0,.02),0xffffff,[s*.4,.6,.5]);put(B,RB(.1,.16,1.1,.04),c,[s*.3,.52,-.6])}
  put(G,RB(.62,.44,.03,.02),0,[0,1.16,.42],[-.55,0,0]);put(Z,RB(.36,.14,.12,.05),LIGHT,[0,.78,1.02],[.2,0,0]);put(Z,BX(.34,.08,.05),RED,[0,.72,-1.24]);put(B,RB(.4,.05,.3,.02),STEEL,[0,.62,-1.38]);
  // voorski's met stuur draaien mee
  const F=[];for(const s of [-1,1]){const g=new THREE.BoxGeometry(.15,.035,1.15,1,1,8),p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>.2)p.setY(i,p.getY(i)+(z-.2)**2*1.3)}g.computeVertexNormals();const k=new THREE.Group();k.add(A.mk([{g,c:c,p:[0,.03,.05]},{g:RB(.07,.3,.1,.02),c:STEEL,p:[0,.18,0]},{g:CY(.035,.035,.42,8),c:STEEL,p:[-s*.1,.42,0],r:[0,0,s*.55]}],body));k.position.set(s*.46,0,.72);A.g.add(k);F.push(k)}
  const h=new THREE.Group();h.add(A.mk([{g:CY(.02,.02,.72,8),c:DARK,r:[0,0,PI/2]},{g:CY(.03,.03,.14,8),c:RUB,p:[.32,0,0],r:[0,0,PI/2]},{g:CY(.03,.03,.14,8),c:RUB,p:[-.32,0,0],r:[0,0,PI/2]},{g:CY(.025,.03,.35,8),c:DARK,p:[0,-.16,.04],r:[.3,0,0]}],body));h.position.set(0,1.2,.12);A.g.add(h);F.push(h);A.front=F;
  return {B,G,Z,S:[{p:[0,.86,-.3],kind:'racer',clip:'drive'},{p:[0,.88,-.76],kind:'racer',clip:'hold'}],len:2.6,wid:1.1,hgt:1.3}},

 // reddingshelikopter: romp als doorlopende schaal met glazen neus, rotor, staartrotor, schijnwerper en een lier met reddingsmand
 helikopter(o,A){const c=o.paint||0xd8322a,B=[],G=[],Z=[],NZ=22,NA=24,z0=-2.1,z1=2.35;
  const ring=t=>{const z=lerp(z0,z1,t),n=max(0,(z-.7)/(z1-.7)),b=max(0,(-.5-z)/(-.5-z0)),k=Math.sqrt(max(0,1-n**2.3)),w=1.02*max(.03,k)*(1-.62*b*b),hu=1.02*max(.03,k)*(1-.5*b*b),hd=.86*max(.03,k)*(1-.72*b*b);return {z,w,hu,hd,y:1.62+b*b*.42-n*n*.16}};
  const pt=(i,j)=>{const r=ring(i/NZ),a=j/NA*TAU,sg=x=>Math.sign(x)*abs(x)**.72,s=sin(a);return [sg(cos(a))*r.w,r.y+sg(s)*(s>0?r.hu:r.hd),r.z]};
  const P={r:[],w:[],g:[],d:[]};for(let i=0;i<NZ;i++)for(let j=0;j<NA;j++){const a=pt(i,j),b=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1),cz=(a[2]+b[2])/2,sa=sin((j+.5)/NA*TAU);
   const k=sa<-.7?'d':sa<-.3?'w':cz>.95?'g':'r';P[k].push(...a,...d,...b,...d,...e,...b)}
  const smooth=p=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();const n=g.attributes.normal,q=g.attributes.position,m=new Map(),K=i=>[q.getX(i),q.getY(i),q.getZ(i)].map(v=>v.toFixed(3)).join();for(let i=0;i<q.count;i++){const v=m.get(K(i))||new V();v.add(new V().fromBufferAttribute(n,i));m.set(K(i),v)}for(let i=0;i<q.count;i++){const v=m.get(K(i)).clone().normalize();n.setXYZ(i,v.x,v.y,v.z)}return g};
  put(B,smooth(P.r),c);put(B,smooth(P.w),0xffffff);put(B,smooth(P.d),DARK);put(G,smooth(P.g),0);
  // raamstijlen, deuren met ramen, cabinevloer en stoelen
  put(B,RB(.07,1.02,.07,.02),c,[0,1.98,2.02],[-.62,0,0]);put(B,TO(.98,.045,6,28),c,[0,1.62,.97]);put(B,BX(1.7,.06,3.0),0x6a6f80,[0,1.02,.1]);
  for(const s of [-1,1]){put(B,BX(.07,.98,1.1),0xffffff,[s*.985,1.72,-.02]);put(B,BX(.08,.5,.86),0x31506f,[s*.99,1.9,-.02]);put(B,BX(.09,.05,.24),DARK,[s*.995,1.48,.32]);put(B,BX(.08,.38,.44),0x31506f,[s*.92,1.95,-.98],[0,s*.16,0])}
  for(const x of [-.42,.42]){put(B,RB(.5,.14,.46,.05),DARK,[x,1.2,.92]);put(B,RB(.5,.7,.12,.05),DARK,[x,1.55,.68])}put(B,RB(1.5,.34,.42,.12),DARK,[0,1.22,1.72]);
  // staart, kielvlak en stabilo
  put(B,CY(.17,.4,3.9,14),c,[0,2.12,-3.7],[-PI/2,0,0]);put(B,CY(.185,.21,.5,14),0xffffff,[0,2.12,-5.0],[-PI/2,0,0]);put(B,RB(.12,1.5,.75,.05),c,[0,2.72,-5.62],[-.42,0,0]);put(B,RB(.13,.34,.62,.05),0xffffff,[0,3.2,-5.86],[-.42,0,0]);put(B,RB(.1,.6,.5,.04),c,[0,1.78,-5.5],[.4,0,0]);put(B,RB(2.0,.08,.5,.03),c,[0,2.18,-4.7]);for(const s of [-1,1])put(B,RB(.07,.5,.55,.03),0xffffff,[s*1.0,2.2,-4.72]);
  // motorkap, uitlaten en mast
  put(B,RB(1.15,.55,2.1,.24),c,[0,2.72,-.75]);put(B,RB(.8,.2,1.5,.08),0xffffff,[0,2.98,-.8]);for(const s of [-1,1]){put(B,CY(.13,.13,.5,12),STEEL,[s*.42,2.78,-1.85],[-PI/2+.3,0,0]);put(B,CY(.09,.09,.06,12),DARK,[s*.42,2.85,-2.09],[-PI/2+.3,0,0]);put(B,RB(.06,.26,.7,.02),DARK,[s*.58,2.74,-.3])}put(B,CY(.09,.13,.62,12),STEEL,[0,3.22,-.35]);
  // ski's onder de romp
  for(const s of [-1,1]){put(B,CY(.055,.055,3.5,10),STEEL,[s*1.12,.09,.1],[PI/2,0,0]);put(B,CY(.055,.055,.5,10),STEEL,[s*1.12,.2,1.98],[PI/2-.55,0,0]);put(B,RB(.26,.04,2.0,.02),DARK,[s*1.12,.13,.1]);for(const z of [-.75,1.0])put(B,CY(.05,.05,.98,8),DARK,[s*.86,.48,z],[0,0,s*.62])}
  put(Z,SP(.17,12,8),LIGHT,[0,.86,1.6]);put(Z,SP(.07,8,6),RED,[-1.03,1.3,.75]);put(Z,SP(.07,8,6),0x40ff70,[1.03,1.3,.75]);put(Z,SP(.07,8,6),0xffffff,[0,2.32,-6.02]);put(B,CY(.2,.2,.1,14),DARK,[0,.98,1.55]);
  for(const s of [-1,1]){const q=WB.sign(o.sign||'BERGRETTUNG',{w:1.7,h:.24,bg:'#ffffff',fg:'#c0241d',glow:false});q.position.set(s*.42,2.13,-3.1);q.rotation.set(0,s*PI/2-s*.075,0);q.scale.set(1,1,1);A.g.add(q)}
  // rotoren: bladen, plus een doorzichtige schijf zodra ze snel draaien
  const R=5.1,bl=[{g:CY(.2,.24,.2,14),c:STEEL},{g:SP(.16),c:DARK,p:[0,.12,0]}];for(let i=0;i<4;i++){const m=new M4().makeRotationY(i*PI/2);bl.push({g:RB(.1,.07,.8,.02),c:STEEL,p:[0,.02,.5],m},{g:RB(.32,.035,R-.8,.01),c:0x2b3044,p:[0,.03,.8+(R-.8)/2],r:[-.012,0,.05],m},{g:RB(.325,.04,.42,.01),c:YEL,p:[0,.052,R-.25],r:[-.012,0,.05],m})}
  const disc=(r,o)=>{const q=new THREE.Mesh(new THREE.CircleGeometry(r,48),new THREE.MeshBasicMaterial({color:0x2b3044,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));q.userData.o=o;return q};
  const rot=new THREE.Group();rot.position.set(0,3.52,-.35);const bm=A.mk(bl,body);rot.add(bm);const d1=disc(R,.13);d1.rotation.x=-PI/2;rot.add(d1);A.g.add(rot);
  const tr=new THREE.Group();tr.position.set(.2,2.95,-5.75);const tb=A.mk([{g:CY(.07,.07,.16,10),c:STEEL,r:[0,0,PI/2]},...[0,1,2].map(i=>({g:RB(.03,.72,.13,.01),c:i?0x2b3044:YEL,p:[.06,cos(i*TAU/3)*.38,sin(i*TAU/3)*.38],r:[i*TAU/3,0,0]}))],body);tr.add(tb);const d2=disc(.75,.2);d2.rotation.y=PI/2;d2.position.x=.06;tr.add(d2);A.g.add(tr);
  // lier met reddingsmand
  put(B,RB(.75,.12,.12,.04),STEEL,[1.25,2.5,.05]);put(B,CY(.13,.13,.26,12),DARK,[1.55,2.5,.05],[PI/2,0,0]);const mand=new THREE.Group(),cb=new THREE.Mesh(CY(.02,.02,1,6).translate(0,.5,0),body);cb.material=new THREE.MeshStandardMaterial({color:DARK});mand.add(cb,A.mk([{g:RB(.75,.1,1.9,.04),c:YEL},{g:RB(.06,.26,1.9,.02),c:YEL,p:[.36,.13,0]},{g:RB(.06,.26,1.9,.02),c:YEL,p:[-.36,.13,0]},{g:RB(.75,.26,.06,.02),c:YEL,p:[0,.13,.93]},{g:RB(.75,.26,.06,.02),c:YEL,p:[0,.13,-.93]},{g:RB(.6,.12,1.7,.04),c:0xffffff,p:[0,.1,0]},{g:RB(.62,.05,.14,.02),c:RED,p:[0,.17,.3]},...[-1,1].map(s=>({g:CY(.012,.012,1.15,5),c:DARK,p:[0,.55,s*.44],r:[-s*.85,0,0]}))],body));mand.position.set(1.55,2.4,.05);A.g.add(mand);
  const beam=new THREE.Mesh(new THREE.ConeGeometry(3.2,16,24,1,true).translate(0,-8,0),new THREE.MeshBasicMaterial({color:0xfff2c0,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));beam.position.set(0,.86,1.6);beam.rotation.x=-.45;A.g.add(beam);
  A.heli={rot,bm,d1,tr,tb,d2,mand,cb,beam,w:0,p:1,l:0,lt:0,a:0};A.beacon=[[0,1.0,-1.1]];
  return {B,G,Z,S:[{p:[.42,1.29,.9],kind:'walker',clip:'steer'},{p:[-.42,1.29,.9],kind:'walker',clip:'sit'},{p:[.42,1.25,-.15],kind:'walker',clip:'sit'},{p:[-.42,1.25,-.15],kind:'walker',clip:'sit'}],len:9,wid:3,hgt:3.8}},

 // luchtballon: doek in twaalf banen, rieten mand met vier mensen en een brander die het doek van binnen verlicht
 luchtballon(o,A){const B=[],c1=o.paint||0xff3b30,c2=o.paint2||0xffc53d,M=24,N=22,prof=u=>{const a=u*PI*.86;return [5.2*sin(a)*(a>PI/2?1-.1*((a-PI/2)/(PI*.36))**2:1),9.6+5.4*cos(a)*(a>PI/2?1.12:1)]};
  const pos=[],nor=[],col=[],C1=new THREE.Color(c1),C2=new THREE.Color(c2),W=new THREE.Color(0xffffff),pt=(i,j)=>{const [r,y]=prof(i/N),a=j/M*TAU,b=1+.022*(j%2);return new V(sin(a)*r*b,y,cos(a)*r*b)},nr=(i,j)=>{const [r0,y0]=prof(max(0,i-1)/N),[r1,y1]=prof(min(N,i+1)/N),a=j/M*TAU;return i?new V(sin(a)*(y0-y1),r1-r0,cos(a)*(y0-y1)).normalize():new V(0,1,0)};
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const k=i===11||i===13?W:i===12?(j>>1)%2?C2:C1:(j>>1)%2?C1:C2;for(const [a,b] of [[i,j],[i+1,j],[i,j+1],[i,j+1],[i+1,j],[i+1,j+1]]){const p=pt(a,b),n=nr(a,b);pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);col.push(k.r,k.g,k.b)}}
  const g=new THREE.BufferGeometry();for(const [k,a] of [['position',pos],['normal',nor],['color',col]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));const dm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,side:THREE.DoubleSide,emissive:0xff9a45,emissiveIntensity:0}),doek=new THREE.Mesh(g,dm);doek.castShadow=true;A.g.add(doek);
  const RI=0xa8733d,RI2=0x8a5a2e;for(const s of [-1,1]){put(B,RB(1.9,1.05,.1,.04),RI,[0,.62,s*.85]);put(B,RB(.1,1.05,1.7,.04),RI,[s*.9,.62,0]);for(const y of [.3,.62,.94]){put(B,RB(1.94,.05,.13,.02),RI2,[0,y,s*.86]);put(B,RB(.13,.05,1.74,.02),RI2,[s*.91,y,0])}put(B,RB(2.1,.14,.2,.06),0x6b3f22,[0,1.18,s*.86]);put(B,RB(.2,.14,1.9,.06),0x6b3f22,[s*.92,1.18,0]);
   for(const t of [-1,1]){put(B,CY(.045,.045,1.9,7),DARK,[s*.86,2.05,t*.8]);const a=new V(s*.86,2.95,t*.8),b=new V(s*1.35,4.35,t*1.35),d=b.clone().sub(a);put(B,CY(.02,.02,d.length(),5),DARK,a.clone().add(b).multiplyScalar(.5).toArray(),[atan2(d.z,d.y),0,-Math.asin(d.x/d.length())]);put(B,RB(.26,.42,.18,.06),0xe8dfca,[s*1.02,.7,t*.45])}}
  put(B,RB(1.9,.1,1.7,.04),RI2,[0,.12,0]);put(B,RB(1.8,.07,.07,.02),STEEL,[0,3,.8]);put(B,RB(1.8,.07,.07,.02),STEEL,[0,3,-.8]);put(B,RB(.07,.07,1.6,.02),STEEL,[0,3,0]);for(const s of [-1,1])put(B,CY(.14,.18,.36,12),STEEL,[s*.2,3.15,0]);put(B,TO(1.5,.05),STEEL,[0,4.35,0],[PI/2,0,0]);
  const vl=new THREE.Group();for(const s of [-1,1])for(const [r,h,c] of [[.17,1.15,0xff8a1f],[.09,.75,0xfff0a8]]){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,10),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.set(s*.2,h/2,0);vl.add(m)}vl.position.y=3.32;A.g.add(vl);A.ballon={vl,dm,k:0,kt:0,n:0};
  return {B,G:[],Z:[],S:[{p:[.45,.17,.42],kind:'walker',clip:'wave',ry:.3},{p:[-.45,.17,.42],kind:'walker',clip:'idle',ry:-.4},{p:[.45,.17,-.4],kind:'walker',clip:'idle',ry:2.6},{p:[-.45,.17,-.4],kind:'walker',clip:'wave',ry:3.5}],len:10.4,wid:10.4,hgt:15.1}},

 bobslee(o,A){const c=o.paint||0xd8322a,B=[],n4=o.crew!==2,z0=n4?-1.55:-1.05,z1=1.7,F=1;
  // romp als één doorlopende schaal: dichte neus, open zitkuip
  const NZ=26,NA=18,ring=t=>{const z=lerp(z0,z1,t),nose=max(0,(z-.85)/(z1-.85)),k=Math.sqrt(max(0,1-nose**2.2)),w=.4*max(.05,k)*(1-.12*max(0,.15-t)/.15),h=.36*max(.05,k),open=min(1,max(0,(1.02-z)/.2))*min(1,max(0,(z-z0+.02)/.05)),y=.5-nose*.08;return {z,w,h,y,open}};
  const pos=[],nor=[],col=[],C=new THREE.Color(c),Wt=new THREE.Color(0xffffff),Dk=new THREE.Color(0x2b3044);const pt=(i,j,inn)=>{const r=ring(i/NZ),top=PI/2-r.open*1.05,a=lerp(-PI-top+0,top,j/NA),e=.72,sg=x=>Math.sign(x)*abs(x)**e,q=inn?.9:1;return [sg(cos(a))*r.w*q,r.y+sg(sin(a))*r.h*q+(inn?.02:0),r.z]};
  for(const inn of [false,true])for(let i=0;i<NZ;i++)for(let j=0;j<NA;j++){const a=pt(i,j,inn),b=pt(i+1,j,inn),d=pt(i,j+1,inn),e=pt(i+1,j+1,inn);for(const T of inn?[[a,b,d],[d,b,e]]:[[a,d,b],[d,e,b]]){const k=inn?Dk:(j===1||j===NA-2)&&i<NZ-4?Wt:C;for(const p of T){pos.push(...p);col.push(k.r,k.g,k.b)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  {const s=new Map(),p=g.attributes.position,nn=g.attributes.normal,key=(i)=>(i<pos.length/6?'a':'b')+[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3));for(let i=0;i<p.count;i++){const k=key(i),v=s.get(k)||new V();v.add(new V().fromBufferAttribute(nn,i));s.set(k,v)}for(let i=0;i<p.count;i++){const v=s.get(key(i)).clone().normalize();nn.setXYZ(i,v.x,v.y,v.z)}}
  const hull=new THREE.Mesh(g,body);hull.castShadow=hull.receiveShadow=true;A.g.add(hull);
  put(B,RB(.72,.62,.06,.03),c,[0,.5,z0+.02]);for(const s of [-1,1]){for(const z of [z0+.45,1.0]){put(B,RB(.05,.05,1.0,.02),STEEL,[s*.33,.03,z]);put(B,RB(.05,.05,.25,.02),STEEL,[s*.33,.08,z+.58],[-.5,0,0]);put(B,RB(.06,.2,.12,.02),DARK,[s*.32,.13,z-.2]);put(B,RB(.06,.2,.12,.02),DARK,[s*.32,.13,z+.2])}
   put(B,CY(.02,.02,.5,8),YEL,[s*.43,.82,z0+.12],[PI/2,0,0]);put(B,RB(.04,.16,.06,.02),DARK,[s*.4,.76,z0+.16]);put(B,CY(.02,.02,.42,8),YEL,[s*.53,.62,.72],[0,0,PI/2])}
  put(B,RB(.6,.06,.5,.03),STEEL,[0,.25,1.35]);
  const no=WB.sign(o.number||'7',{w:.34,h:.3,bg:'#ffffff',fg:'#1c2030',glow:false});no.position.set(0,.845,1.02);no.rotation.set(-PI/2+.22,0,0);A.g.add(no);
  const S=[{p:[0,.36,.52],kind:'racer',clip:'pilot'}];for(let i=1;i<(n4?4:2);i++)S.push({p:[0,.36,.52-i*.52],kind:'racer',clip:'crew'});
  A.push=[[.62,.75,'push'],[-.62,.75,'push'],[.3,z0-.42,'push'],[-.3,z0-.42,'push']];
  return {B,G:[],Z:[],S,len:3.3,wid:.9,hgt:1.2}}};
WB.VEHICLES=Object.keys(TYPES);
const SUIT={bobslee:[0xd8322a,0x1f6fe0,0x27a567,0xf5b52e]};
WB.vehicle=function(type,o={}){const g=new THREE.Group();g.rotation.order='YXZ';const A={g,mk:(L,m,sh=true)=>{const q=new THREE.Mesh(WB.merge(L),m);q.castShadow=q.receiveShadow=sh;if(!sh)q.renderOrder=2;return q}},S=o.scale||1,rnd=o.rnd||Math.random,t=TYPES[type](o,A);
 g.scale.setScalar(S);if(t.B.length)g.add(A.mk(t.B,body));if(t.G.length)g.add(A.mk(t.G,glass,false));let lamp=null;if(t.Z.length){lamp=A.mk(t.Z,off,false);lamp.renderOrder=0;g.add(lamp)}
 const wh=(A.wheels||[]).map(w=>{const p=new THREE.Group(),m=new THREE.Mesh(A.wg=A.wg||wheel(w.r,w.w),body);m.castShadow=true;p.add(m);p.position.set(w.x,w.r,w.z);g.add(p);return {p,m,...w}});
 const bc=(A.beacon||[]).map(p=>{const m=new THREE.Mesh(CY(.09,.11,.18,12),new THREE.MeshBasicMaterial({color:0xff9d1a}));m.position.set(...p);g.add(m);return m});
 const m4=new M4(),o3=new THREE.Object3D();let door=0,doorT=0,bl=o.blade===undefined?0:o.blade,blT=bl,steer=0,lastRy=null,steerT=0;
 const v={type,group:g,scale:S,seats:t.S,len:t.len*S,width:t.wid*S,height:t.hgt*S,riders:t.S.map(()=>null),pushing:false,
  fill(n=t.S.length){const suit=o.suit||(SUIT[type]&&(o.paint||SUIT[type][0]));v.riders=t.S.map((s,i)=>i<n?{ph:rnd()*9,look:WB.look(s.kind,rnd,s.kind==='racer'?(suit?{jas:suit,broek:0x232942,spul:0xf5b52e,muts:0xffffff,f:0}:{f:0}):{f:rnd()<.4?1:0})}:null);return v},
  place(x,y,z,ry=0,rx=0,rz=0){g.position.set(x,y,z);g.rotation.set(rx,ry,rz);return v},
  lights(on){if(lamp)lamp.material=on?lampM:off;return v},doors(k){doorT=k;return v},blade(k){blT=k;return v},steer(a){steerT=a;return v},
  // luchtballon: brander(0..1) zet de vlam aan, nacht(0..1) laat het doek in het donker gloeien
  brander(k){if(A.ballon)A.ballon.kt=k;return v},nacht(k){if(A.ballon)A.ballon.n=k;return v},
  // helikopter: motor(0..1) laat de rotor draaien, lier(meters) laat de reddingsmand zakken
  motor(k){if(A.heli)A.heli.p=k;return v},lier(m){if(A.heli)A.heli.lt=m;return v},
  update(dt,speed,t0,crowd){const ds=speed*dt/S;for(const w of wh)w.m.rotation.x+=ds/w.r;steer+=(max(-.5,min(.5,steerT))-steer)*min(1,dt*6);for(const w of wh)if(w.steer)w.p.rotation.y=steer;for(const k of A.front||[])k.rotation.y=steer;
   door+=(doorT-door)*min(1,dt*3);for(const [d,z,s] of A.doorL||[])  {d.position.z=z+s*door*.52;d.position.x=-1.23-min(1,door*4)*.07}
   if(A.bl){bl+=(blT-bl)*min(1,dt*2.5);A.bl.position.y=.02+bl*.65;A.bl.rotation.x=-bl*.18}
   for(const b of bc)b.material.color.setHex(sin(t0*8+b.position.x)>0?0xffa51f:0x6b3a08);
   if(A.ballon){const h=A.ballon;h.k+=(h.kt-h.k)*min(1,dt*5);h.vl.visible=h.k>.04;h.vl.scale.set(1,max(.01,h.k*(.9+.14*sin(t0*31)+.08*sin(t0*47))),1);h.dm.emissiveIntensity=h.n*(.12+.6*h.k)+.1*h.k}
   if(A.heli){const h=A.heli;h.w+=(h.p-h.w)*min(1,dt*.7);h.a=(h.a+dt*h.w*26)%TAU;h.rot.rotation.y=h.a;h.tr.rotation.x=h.a*3;const q=max(0,min(1,(h.w-.45)/.4));h.d1.material.opacity=q*h.d1.userData.o;h.d2.material.opacity=q*h.d2.userData.o;
    h.l+=(h.lt/S-h.l)*min(1,dt*.8);h.mand.visible=h.l>.15;h.mand.position.y=2.4-h.l-1;h.cb.position.y=1;h.cb.scale.y=max(.01,h.l);h.mand.rotation.y=sin(t0*.7)*.35;h.beam.material.opacity=lamp&&lamp.material===lampM?.16:0}
   if(A.track){const T=A.track,P=2*T.len+TAU*T.r;T.s=(T.s+ds)%P;for(let k=0;k<2;k++)for(let i=0;i<T.n;i++){let s=(T.s+i*P/T.n)%P,y,z,a;const h=T.len/2;if(s<T.len){z=h-s;y=-T.r;a=PI}else if(s<T.len+PI*T.r){const q=(s-T.len)/T.r;z=-h-sin(q)*T.r;y=-cos(q)*T.r;a=PI+q}else if(s<2*T.len+PI*T.r){z=-h+(s-T.len-PI*T.r);y=T.r;a=0}else{const q=(s-2*T.len-PI*T.r)/T.r;z=h+sin(q)*T.r;y=cos(q)*T.r;a=q}
     o3.position.set(k?T.X:-T.X,T.y+y,z);o3.rotation.set(a,0,0);o3.updateMatrix();T.im.setMatrixAt(k*T.n+i,o3.matrix)}T.im.instanceMatrix.needsUpdate=true}
   if(crowd){g.updateMatrix();if(v.pushing&&A.push)v.riders.forEach((r,i)=>{if(!r)return;const [x,z,c]=A.push[i];m4.makeTranslation(x,0,z);m4.premultiply(g.matrix);crowd.putM('racer',m4,speed>.3?c:'idle',WB.at('racer',speed>.3?c:'idle',t0+i*.13),r.look)});
    else v.riders.forEach((r,i)=>{if(!r)return;const s=t.S[i],c=r.clip||s.clip;m4.makeRotationY(s.ry||0);m4.setPosition(...s.p);m4.premultiply(g.matrix);crowd.putM(r.kind||s.kind,m4,c,WB.at(r.kind||s.kind,c,t0+r.ph),r.look)})}}};
 if(o.riders!==false)v.fill(o.riders);v.update(0,0,0);return v};

/* ---------- ijsbaan voor de bob: halfronde goot, de bob klimt vanzelf in de bocht ---------- */
//   const baan = WB.bobtrack({pts:[Vector3...], height, scale});  scene.add(baan.group);  baan.at(s,v,uit) geeft plek, draai, helling en rol
WB.bobtrack=function({pts,height=()=>0,scale:S=1,color=0xd8322a,brug=1e9,portaal=true}){const cv=new THREE.CatmullRomCurve3(pts,false,'centripetal'),len=cv.getLength(),n=Math.ceil(len/(1.1*S)),P=cv.getSpacedPoints(n),R=1.35*S,N=12,G=new THREE.Group();
 const T=P.map((p,i)=>P[min(n,i+1)].clone().sub(P[max(0,i-1)]).normalize()),K=T.map((t,i)=>{const a=T[max(0,i-2)],b=T[min(n,i+2)];return (a.z*b.x-a.x*b.z)/(4*len/n)});const k2=K.map((_,i)=>{let s=0,w=0;for(let j=-4;j<=4;j++)if(K[i+j]!==undefined){s+=K[i+j]*(5-abs(j));w+=5-abs(j)}return s/w});
 // k>0 = bocht naar links (+x-kant), dan is de rechterwand hoog
 const pos=[],idx=[],rimL=[],rimR=[],side=t=>new V(t.z,0,-t.x).normalize();const wall=i=>{const b=min(1,abs(k2[i])*9*S);return k2[i]>0?[.95,.95+b*.65]:[.95+b*.65,.95]};
 const at=(i,a)=>{const s=side(T[i]);return P[i].clone().addScaledVector(s,sin(a)*R).add(new V(0,R-cos(a)*R,0))};
 for(let i=0;i<=n;i++){const [l,r]=wall(i);for(let j=0;j<=N;j++){const q=at(i,lerp(-r,l,j/N));pos.push(q.x,q.y,q.z)}rimR.push(at(i,-r));rimL.push(at(i,l));if(i)for(let j=0;j<N;j++){const a=(i-1)*(N+1)+j,b=i*(N+1)+j;idx.push(a,b,a+1,a+1,b,b+1)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,ice);m.receiveShadow=true;G.add(m);
 const L=[];for(const r of [rimL,rimR])L.push({g:new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r),n,.09*S,6),c:color});
 // waar de baan meer dan 'brug' boven de grond hangt (kruising, dal) komt een betonnen goot op poten in plaats van een sneeuwwal
 const los=i=>{const p=P[i],s=side(T[i]),g=k=>p.y-height(p.x+s.x*k,p.z+s.z*k);return g(0)>brug||max(g(2.6*S),g(-2.6*S))>brug*2.4},bt=[];for(let i=0;i<=n;i++)if(los(i)){if(i<n&&los(i+1))for(const sg of [1,-1]){const r=sg>0?rimL:rimR,A=r[i],B=r[i+1],C=P[i].clone().add(new V(0,-.32*S,0)),E=P[i+1].clone().add(new V(0,-.32*S,0));for(const p of sg>0?[A,C,B,B,C,E]:[A,B,C,B,E,C])bt.push(p.x,p.y,p.z)}if(i%5===0){const h=P[i].y-height(P[i].x,P[i].z);if(!P.some((p,j)=>abs(j-i)>12&&abs(p.x-P[i].x)<2.6*S&&abs(p.z-P[i].z)<2.6*S&&p.y<P[i].y))L.push({g:CY(.28*S,.36*S,h+.6,8),c:0xb7bfcc,p:[P[i].x,P[i].y-h/2-.5,P[i].z]})}}
 if(bt.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(bt,3));g.computeVertexNormals();L.push({g,c:0xc3cad6})}
 // sneeuwwal aan de buitenkant tot op de grond
 const sp=[];for(const [r,sg] of [[rimL,1],[rimR,-1]])for(let i=0;i<n;i++){if(los(i)||los(i+1))continue;const q=[i,i+1].map(j=>{const s=side(T[j]),a=r[j].clone().add(new V(0,-.03*S,0)),b=r[j].clone().addScaledVector(s,sg*(1.1*S+max(0,a.y-height(a.x,a.z))*.35));b.y=height(b.x,b.z)-.15*S;return [a,b]}),[[a,b],[c,d]]=q;for(const p of sg>0?[a,c,b,b,c,d]:[a,b,c,b,d,c])sp.push(p.x,p.y,p.z)}
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));sg.computeVertexNormals();L.push({g:sg,c:0xf0f5fd});
 // startportaal
 const st=new M4().makeRotationY(atan2(T[1].x,T[1].z)).scale(new V(S,S,S)).setPosition(P[1].x,P[1].y,P[1].z);if(portaal)for(const x of [-1.9,1.9])L.push({g:RB(.2,3.1,.2,.05),c:DARK,p:[x,1.2,0],m:st});if(portaal)L.push({g:RB(4.2,.55,.25,.08),c:color,p:[0,2.75,0],m:st});if(portaal)L.push({g:RB(4.3,.12,.35,.05),c:SNOW,p:[0,3.07,0],m:st});
 const q=new THREE.Mesh(WB.merge(L),body);q.castShadow=q.receiveShadow=true;G.add(q);if(portaal){const sgn=WB.sign('BOBBAAN',{w:2.6,h:.4,bg:'#ffffff',fg:'#b01f1f'});sgn.scale.setScalar(S);sgn.applyMatrix4(new M4());sgn.position.copy(new V(0,2.75,.14).applyMatrix4(st));sgn.rotation.y=atan2(T[1].x,T[1].z);G.add(sgn)}
 return {group:G,len,pts:P,at(s,v,o={}){const f=min(.9999,max(0,s/len))*n,i=f|0,u=f-i,p=P[i],b=P[i+1],t=T[i].clone().lerp(T[i+1],u).normalize(),k=lerp(k2[i],k2[i+1],u),a=-max(-1.15,min(1.15,Math.atan(v*v*k/(9.8*S)))),sd=side(t),c=p.clone().lerp(b,u).addScaledVector(sd,sin(a)*R);c.y+=R-cos(a)*R;o.x=c.x;o.y=c.y;o.z=c.z;o.ry=atan2(t.x,t.z);o.rx=-Math.asin(t.y);o.rz=a;o.k=k;return o}}};
})();
