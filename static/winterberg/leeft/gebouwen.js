// Winterberg-gebouwen: vakwerkhuis, skihut, après-skihut en de toren van de Kahler Asten.
//   const g = WB.building('vakwerk'|'skihut'|'apres'|'toren',{scale:1});  scene.add(g.group);  g.update(dt,tijd,nacht);
// Voorkant is +z, de vloer ligt op y=0. g.door, g.smoke en g.spots zijn plekken (in het gebouw gemeten) voor mensen en rook.
// WB.village(n) geeft één lichte vakwerk-geometrie voor een heel dorp vol instanties.
(function(){
const V=THREE.Vector3,{PI,sin,cos,min,max,abs,hypot,atan2}=Math,TAU=PI*2;
const RB=(w,h,d,r=.06)=>min(w,h,d)<.09?new THREE.BoxGeometry(w,h,d):new THREE.RoundedBoxGeometry(w,h,d,r>.14?2:1,min(r,w/2.01,h/2.01,d/2.01)),BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=14)=>new THREE.CylinderGeometry(a,b,h,s),SP=(r,a=12,b=8)=>new THREE.SphereGeometry(r,a,b);
const PL=0xf7f0e2,BEAM=0x35231a,SLATE=0x343b4a,SLATE2=0x414a5c,SNOW=0xf6f9ff,STONE=0x8b8c96,STONE2=0x767883,LOG=0x96602f,LOG2=0x7f4e25,WOOD=0x7a4a26,WOODD=0x4d2f1b,GREEN=0x2f6b4c,RED=0xb8312b,GOLD=0xe0ab3a;
const body=WB.liftMaterials.body,lit=WB.liftMaterials.window,seedr=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const mat=(x,y,z,ry=0)=>new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z);
// gevel met driehoek, w breed, d diep, vanaf hoogte y
const gable=(w,h,d)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);s.closePath();return new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}).translate(0,0,-d/2)};
function roof(B,w,h,d,y,o={}){const a=atan2(h,w/2),over=o.over||.45,L=hypot(w/2,h)+over,m=o.m,c=o.c||SLATE;for(const s of [1,-1]){const cx=s*(w/4+cos(a)*over/2),cy=y+h/2-sin(a)*over/2,n=[s*sin(a),cos(a)];
  B.push({g:RB(L,.16,d+over*1.6,.05),c,p:[cx+n[0]*.08,cy+n[1]*.08,0],r:[0,0,-s*a],m});B.push({g:RB(L*.93,.24,d+over*1.35,.12),c:SNOW,p:[cx+n[0]*.26-s*cos(a)*L*.02,cy+n[1]*.26+sin(a)*L*.02,0],r:[0,0,-s*a],m});
  for(const z of [1,-1])B.push({g:RB(L,.2,.1,.03),c:o.trim||BEAM,p:[cx+n[0]*.04,cy+n[1]*.04,z*(d/2+over*.8)],r:[0,0,-s*a],m})}
 B.push({g:RB(.5,.26,d+over*1.35,.12),c:SNOW,p:[0,y+h+.28,0],m})}
function win(B,W,x,y,z,ry,w=.8,h=1,o={}){const m=o.m?o.m.clone().multiply(mat(x,y,z,ry)):mat(x,y,z,ry),p=(L,g,c,q,r)=>L.push({g,c,p:q,r,m});p(W,BX(w,h,.05),0xffffff,[0,0,.02]);const f=o.f||0xffffff;for(const s of [1,-1]){p(B,BX(.09,h+.14,.1),f,[s*w/2,0,.05]);p(B,BX(w+.14,.09,.1),f,[0,s*h/2,.05])}p(B,BX(.05,h,.07),f,[0,0,.05]);p(B,BX(w,.05,.07),f,[0,h*.12,.05]);
 p(B,RB(w+.24,.1,.2,.04),SNOW,[0,-h/2-.05,.12]);if(o.s)for(const s of [1,-1]){p(B,BX(w*.46,h+.08,.06),o.s,[s*w*.79,0,.05]);p(B,BX(w*.3,.05,.08),0xffffff,[s*w*.79,h*.2,.06]);p(B,BX(w*.3,.05,.08),0xffffff,[s*w*.79,-h*.2,.06])}}
function door(B,W,x,y,z,ry,c=GREEN,m0){const m=m0?m0.clone().multiply(mat(x,y,z,ry)):mat(x,y,z,ry),p=(L,g,k,q,r)=>L.push({g,c:k,p:q,r,m});p(B,RB(1.25,2.2,.14,.03),BEAM,[0,1.1,.03]);p(B,RB(1.0,2.0,.12,.03),c,[0,1.02,.08]);p(W,BX(.5,.5,.06),0xffffff,[0,1.5,.13]);p(B,BX(.5,.05,.05),BEAM,[0,1.5,.16]);p(B,BX(.05,.5,.05),BEAM,[0,1.5,.16]);p(B,SP(.05),GOLD,[.36,1.0,.17]);p(B,RB(1.6,.18,.8,.05),STONE,[0,.05,.45])}
const lantern=(B,W,x,y,z)=>{B.push({g:BX(.05,.05,.3),c:BEAM,p:[x,y+.22,z-.1]},{g:new THREE.ConeGeometry(.15,.13,6),c:BEAM,p:[x,y+.17,z]});W.push({g:CY(.09,.07,.24,6),p:[x,y,z]});B.push({g:CY(.09,.07,.04,6),c:BEAM,p:[x,y-.13,z]})};
function chimney(B,x,y,z,h=1.3,c=STONE){B.push({g:RB(.7,h,.7,.05),c,p:[x,y+h/2,z]},{g:RB(.84,.14,.84,.04),c:STONE2,p:[x,y+h,z]},{g:RB(.8,.18,.8,.09),c:SNOW,p:[x,y+h+.13,z]})}
function table(B,x,z,ry){const m=mat(x,0,z,ry);for(const [w,h,d,y,k] of [[2,.08,.6,.78,0xd98f3a],[2,.07,.28,.46,0xc67c2c]])for(const s of k===0xd98f3a?[0]:[-.62,.62])B.push({g:BX(w,h,d),c:k,p:[0,y,s],m});for(const X of [-.8,.8]){B.push({g:BX(.06,.75,.5),c:0x3f7d4f,p:[X,.38,0],m});for(const s of [-.62,.62])B.push({g:BX(.06,.44,.22),c:0x3f7d4f,p:[X,.22,s],m})}for(const [X,Z] of [[-.5,.1],[.1,-.12],[.6,.12]])B.push({g:CY(.06,.05,.17,8),c:0xf2b53a,p:[X,.9,Z],m},{g:CY(.062,.062,.05,8),c:0xffffff,p:[X,1.0,Z],m})}
WB.bouwdoos={PL,BEAM,SLATE,SLATE2,SNOW,STONE,STONE2,LOG,LOG2,WOOD,WOODD,GREEN,RED,GOLD,RB,BX,CY,SP,mat,gable,roof,win,door,lantern,chimney,table};// ook gebruikt door huisjes.js, tegels.js en schat.js
const TYPES={
 // wit met donkere balken, leistenen dak: het Sauerlandse huis
 vakwerk(A){const B=[],W=[],w=6.4,d=7.2,h1=2.7,h2=2.3,b=.45,top=b+h1+h2,rh=4.0,y1=b+h1;
  B.push({g:RB(w+.2,b+.5,d+.2,.08),c:STONE,p:[0,b/2-.25,0]},{g:BX(w,h1+h2,d),c:PL,p:[0,b+(h1+h2)/2,0]},{g:gable(w,rh,d),c:PL,p:[0,top,0]});
  const bm=(g,p,r)=>B.push({g,c:BEAM,p,r}),F=[[0,d/2,w,0],[PI,d/2,w,0],[PI/2,w/2,d,1],[-PI/2,w/2,d,1]];
  for(const [ry,off,len] of F){const m=mat(0,0,0,ry),q=(g,p,r)=>B.push({g,c:BEAM,p,r,m});for(const y of [b+.08,y1,top-.05])q(BX(len+.12,.2,.1),[0,y,off+.03]);const n=len>7?5:4;for(let i=0;i<=n;i++)q(BX(.18,h1+h2,.1),[-len/2+.09+i*(len-.18)/n,b+(h1+h2)/2,off+.03]);
   q(BX(len,.1,.08),[0,y1+.72,off+.03]);const c=(len-.18)/n;for(const s of [1,-1])for(const y0 of [b,y1]){const H=y0===b?h1:h2;q(BX(.14,hypot(H,c)-.1,.08),[s*(len/2-c/2-.09),y0+H/2,off+.025],[0,0,s*atan2(c,H)])}}
  for(const s of [1,-1]){const z=s*(d/2+.03);bm(BX(w*.56,.16,.1),[0,top+rh*.42,z]);bm(BX(.16,rh-.3,.1),[0,top+rh/2-.1,z]);for(const k of [1,-1]){bm(BX(.14,rh*.42,.1),[k*w*.2,top+rh*.21,z]);bm(BX(.14,1.75,.08),[k*w*.33,top+.55,z],[0,0,k*.95]);bm(BX(.12,1.5,.08),[k*.55,top+rh*.62,z],[0,0,-k*.75])}}
  roof(B,w,rh,d,top);
  for(const x of [-2.35,2.35])win(B,W,x*.98,b+1.4,d/2+.05,0,.85,1.15,{s:GREEN});for(const x of [-2.3,-.78,.78,2.3])win(B,W,x,y1+1.42,d/2+.05,0,.72,.95,{s:x===-.78||x===.78?0:GREEN});win(B,W,-.62,top+.88,d/2+.05,0,.6,.75);win(B,W,.62,top+.88,d/2+.05,0,.6,.75);
  for(const s of [1,-1])for(const z of [-2.1,0,2.1]){win(B,W,s*(w/2+.05),b+1.4,z,s*PI/2,.8,1.05);win(B,W,s*(w/2+.05),y1+1.42,z,s*PI/2,.7,.9)}for(const x of [-1.6,1.6]){win(B,W,x,b+1.4,-d/2-.05,PI,.8,1.05);win(B,W,x,y1+1.42,-d/2-.05,PI,.7,.9)}
  door(B,W,0,b-.05,d/2+.05,0);B.push({g:gable(2.1,.75,1.3),c:SLATE,p:[0,b+2.35,d/2+.6]},{g:gable(2.2,.8,1.2),c:SNOW,p:[0,b+2.5,d/2+.6]});for(const x of [-.9,.9])bm(BX(.12,2.35,.12),[x,b+1.17,d/2+1.1]);B.push({g:RB(2.3,.3,1.5,.05),c:STONE,p:[0,.2,d/2+.75]},{g:RB(1.7,.16,.5,.05),c:STONE2,p:[0,.06,d/2+1.6]});lantern(B,W,1.25,b+1.95,d/2+.3);
  // dakkapellen
  for(const s of [1,-1]){const m=mat(s*2.05,top+1.25,.3,s*PI/2);B.push({g:BX(1.5,1.2,1.5),c:SLATE2,p:[0,.45,-.2],m},{g:gable(1.7,.75,1.9),c:SLATE,p:[0,1.0,-.1],m},{g:gable(1.8,.72,1.75),c:SNOW,p:[0,1.18,-.1],m});win(B,W,0,.5,.56,0,.7,.75,{m})}
  chimney(B,1.1,top+rh*.55,-1.8,2.1);for(const x of [-2.35,2.35]){B.push({g:RB(1.15,.22,.28,.05),c:WOOD,p:[x,b+.62,d/2+.25]});for(let i=0;i<4;i++)B.push({g:SP(.11,7,5),c:[RED,0xffffff][i%2],p:[x-.4+i*.27,b+.78,d/2+.26]})}
  for(let i=0;i<12;i++)B.push({g:CY(.13,.13,.7,8),c:i%2?0xc08a52:0xa87440,p:[w/2+.42,.16+(i/4|0)*.25,-1+(i%4)*.27+(i/4|0)%2*.12],r:[0,0,PI/2]});B.push({g:RB(.9,.14,1.3,.06),c:SNOW,p:[w/2+.42,.95,-.55]});
  return {B,W,smoke:[[1.1,top+rh*.55+2.4,-1.8]],spots:[[0,.35,d/2+.8,0]],door:[0,.35,d/2+.7],r:5.2,h:top+rh}},

 // blokhut met terras
 skihut(A){const B=[],W=[],w=7.4,d=5.4,h=2.7,b=.55,rh=1.9,z0=-.8;const add=(g,c,p,r)=>B.push({g,c,p,r});
  add(RB(w+.3,b+.6,d+.3,.1),STONE,[0,b/2-.3,z0]);for(let i=0;i<14;i++)add(RB(.6,.36,.14,.08),i%2?STONE2:0x9a9ba4,[-w/2+.3+(i%14)*.53,b/2-.05+(i%2)*.1,z0+d/2+.16]);
  add(BX(w-.2,h,d-.2),LOG2,[0,b+h/2,z0]);const n=9;for(let i=0;i<n;i++){const y=b+.15+i*.3,c=i%2?LOG:0x8a572a;for(const s of [1,-1]){add(CY(.165,.165,w+.7,8),c,[0,y,z0+s*(d/2-.06)],[0,0,PI/2]);add(CY(.165,.165,d+.7,8),c,[s*(w/2-.06),y+.12,z0],[PI/2,0,0])}}
  add(gable(w,rh,d-.1),LOG2,[0,b+h,z0]);for(const s of [1,-1])for(let i=0;i<13;i++){const x=-w/2+.55+i*.525,H=rh*(1-abs(x)/(w/2));add(BX(.42,H,.08),i%2?LOG:0x8a572a,[x,b+h+H/2,z0+s*(d/2)])}
  roof(B,w,rh,d,b+h,{m:mat(0,0,z0),over:.75,c:0x4a3427,trim:WOODD});
  for(const x of [-2.35,2.35])win(B,W,x,b+1.5,z0+d/2+.12,0,1.15,1.1,{s:RED,f:0xf3e6cf});for(const s of [1,-1])for(const z of [-1.3,1.1])win(B,W,s*(w/2+.12),b+1.5,z0+z,s*PI/2,.9,1,{f:0xf3e6cf});win(B,W,0,b+h+.72,z0+d/2+.08,0,.7,.65,{f:0xf3e6cf});door(B,W,0,b,z0+d/2+.1,0,RED);lantern(B,W,1.0,b+1.9,z0+d/2+.35);lantern(B,W,-1.0,b+1.9,z0+d/2+.35);
  // terras
  const tz=z0+d/2+1.75;for(let i=0;i<12;i++)add(BX(w+.6,.12,.25),i%2?0xa5713f:0x986434,[0,b-.1,z0+d/2+.3+i*.27]);add(BX(w+.4,b,.12),WOODD,[0,b/2-.12,z0+d/2+3.4]);for(const x of [-w/2-.2,-w/2+1.55,-1.05,1.05,w/2-1.55,w/2+.2])add(RB(.14,1.05,.14,.03),WOODD,[x,b+.45,z0+d/2+3.35]);for(const s of [1,-1]){for(const y of [.5,.92])add(RB(w/2-.95,.1,.09,.03),WOOD,[s*(w/4+.62),b+y,z0+d/2+3.35]);for(const y of [.5,.92])add(RB(.09,.1,3.1,.03),WOOD,[s*(w/2+.2),b+y,tz+.1]);add(RB(w/2-.95,.1,.18,.05),SNOW,[s*(w/4+.62),b+1.02,z0+d/2+3.35])}for(let i=0;i<3;i++)add(RB(1.9,.17,.34,.04),0x986434,[0,b-.25-i*.17,z0+d/2+3.7+i*.32]);
  const tb=[];for(const x of [-2.25,2.25])table(tb,x,0,0);for(const q of tb)B.push({...q,m:mat(0,b-.04,tz+.1).multiply(q.m)});
  chimney(B,-2.2,b+h+.7,z0-1.1,1.9);// skirek, sleetje en vlag
  const rk=w/2+1.4;add(RB(.1,1,.1,.03),WOODD,[rk,.5,.4]);add(RB(.1,1,.1,.03),WOODD,[rk,.5,2.6]);add(RB(.1,.1,2.4,.03),WOOD,[rk,.95,1.5]);[RED,0x1f6fe0,0xf5b52e,0xffffff,0x27a567,0xe8578f,0x8450d8,0xf07a24].forEach((c,i)=>add(BX(.05,1.75,.1),c,[rk+.12,.86,.55+i*.27],[0,0,.13]));add(CY(.05,.06,5.2,8),WOODD,[-w/2-1.1,2.6,1.9]);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1,10,1),new THREE.MeshStandardMaterial({color:0xb8312b,side:THREE.DoubleSide,roughness:.8}));fl.position.set(-w/2-.22,4.6,1.9);fl.castShadow=true;A.g.add(fl);A.flag=fl;
  const s=WB.sign('Skihütte',{w:2.5,h:.55,bg:'#4d2f1b',fg:'#ffe2a6',glow:false});s.position.set(0,b+h-.1,z0+d/2+.62);A.g.add(s);add(RB(2.7,.7,.1,.04),WOODD,[0,b+h-.1,z0+d/2+.55]);
  return {B,W,smoke:[[-2.2,b+h+2.9,z0-1.1]],spots:[[-2.9,b-.04,tz+1.05,PI],[-1.5,b-.04,tz+1.0,PI],[1.6,b-.04,tz-.9,0],[2.8,b-.04,tz+1.05,PI],[.3,b-.04,tz+.5,.2]],door:[0,b,z0+d/2+.6],r:6,h:b+h+rh}},

 // feesthut met open bar, lichtslingers, speakers en discobol
 apres(A){const B=[],W=[],w=9,d=5.6,h=3.1,b=.3,rh=1.7,z0=-1.2;const add=(g,c,p,r)=>B.push({g,c,p,r});
  add(RB(w+.8,b+.5,d+4.6,.1),0x6b4a30,[0,b/2-.25,z0+2]);for(let i=0;i<13;i++)add(BX(w+.7,.03,.3),i%2?0x8a6039:0x7d5531,[0,b+.01,z0+d/2+.2+i*.32]);
  // achterwand en zijden, voorkant open
  add(BX(w,h,.2),WOOD,[0,b+h/2,z0-d/2]);for(const s of [1,-1]){add(BX(.2,h,d),WOOD,[s*w/2,b+h/2,z0]);for(let i=0;i<9;i++)add(BX(.26,.04,d+.05),WOODD,[s*w/2,b+.2+i*.33,z0]);win(B,W,s*(w/2+.1),b+1.6,z0,s*PI/2,2.2,1.1,{f:0xf3e6cf});add(RB(.3,h,.3,.05),WOODD,[s*w/2,b+h/2,z0+d/2]);add(RB(.24,h,.24,.04),WOODD,[s*w*.2,b+h/2,z0+d/2])}
  add(BX(w,.35,.25),WOODD,[0,b+h-.1,z0+d/2]);add(gable(w,rh,d),WOOD,[0,b+h,z0]);roof(B,w,rh,d,b+h,{m:mat(0,0,z0),over:.7,c:0x3a2a3f,trim:0xd8322a});
  // bar met flessen en tapkraan
  add(RB(w*.62,1.05,.7,.06),0x8f3f2a,[0,b+.52,z0+.5]);add(RB(w*.65,.1,.85,.03),0xd9a05a,[0,b+1.08,z0+.5]);W.push({g:BX(w*.58,.06,.04),p:[0,b+.9,z0+.87]});for(const y of [1.3,1.85,2.4])add(BX(w*.6,.06,.3),WOODD,[0,b+y,z0-d/2+.28]);const bc=[0x2f8f5a,0xd8322a,0xf5b52e,0x2f7fd8,0xe8578f,0x8450d8];for(let i=0;i<42;i++)add(CY(.06,.07,.34,6),bc[(i*5)%6],[-2.45+(i%14)*.375,b+1.5+(i/14|0)*.55,z0-d/2+.28]);W.push({g:BX(w*.6,1.8,.03),p:[0,b+1.95,z0-d/2+.12]});for(const x of [-.5,0,.5]){add(CY(.03,.03,.4,8),GOLD,[x,b+1.32,z0+.45]);add(CY(.07,.05,.16,8),0xf2b53a,[x+.9,b+1.2,z0+.55])}
  // statafels op tonnen, speakers
  for(const [x,z] of [[-3.3,3.7],[3.3,3.7],[-1.2,4.4],[1.4,4.5]]){add(CY(.36,.36,.95,12),0x9a6330,[x,b+.48,z0+z]);for(const y of [.2,.75])add(CY(.38,.38,.06,12),0x4a4f5e,[x,b+y,z0+z]);add(CY(.55,.55,.07,16),0xc98a48,[x,b+.98,z0+z]);for(const a of [0,2.1,4.2]){add(CY(.06,.05,.17,8),0xf2b53a,[x+cos(a)*.3,b+1.1,z0+z+sin(a)*.3]);add(CY(.063,.063,.05,8),0xffffff,[x+cos(a)*.3,b+1.2,z0+z+sin(a)*.3])}}
  A.spk=[];for(const s of [1,-1]){const L=[{g:RB(1.0,1.9,.8,.06),c:0x20222e,p:[0,.95,0]},{g:CY(.1,.1,.06,14),c:0x9aa3b8,p:[0,1.68,.41],r:[PI/2,0,0]}],g=new THREE.Group();const m=new THREE.Mesh(WB.merge(L),body);m.castShadow=true;g.add(m);for(const [y,r] of [[.5,.36],[1.24,.28]]){const c=new THREE.Mesh(WB.merge([{g:CY(r,r,.06,18),c:0x6a7288,r:[PI/2,0,0]},{g:CY(r*.8,r*.45,.08,18),c:0x11131c,r:[PI/2,0,0],p:[0,0,.02]},{g:SP(r*.3),c:0x9aa3b8,p:[0,0,.04]}]),body);c.position.set(0,y,.41);g.add(c);A.spk.push(c)}g.position.set(s*(w/2+.95),0,z0+d/2+.4);g.rotation.y=-s*.25;A.g.add(g)}
  // slingers
  const pal=[0xff3b5c,0xffd23f,0x2fe08a,0x35b6ff,0xc46bff],pt=[];for(const [a,c] of [[[-w/2-.2,h+.35,z0+d/2+.5],[w/2+.2,h+.35,z0+d/2+.5]],[[-w/2,h+.25,z0+d/2+.4],[-w/2-.1,2.6,z0+d/2+4.1]],[[w/2,h+.25,z0+d/2+.4],[w/2+.1,2.6,z0+d/2+4.1]],[[-w/2-.1,2.6,z0+d/2+4.1],[w/2+.1,2.6,z0+d/2+4.1]]]){const n=a[2]===c[2]?22:9;for(let i=0;i<=n;i++){const t=i/n;pt.push([a[0]+(c[0]-a[0])*t,b+a[1]+(c[1]-a[1])*t-sin((t*(n>10?3:1)%1)*PI)*.35,a[2]+(c[2]-a[2])*t])}}
  A.bulbs=new THREE.InstancedMesh(SP(.1,8,6),new THREE.MeshBasicMaterial(),pt.length);A.pal=pal.map(c=>new THREE.Color(c));const m=new THREE.Matrix4();pt.forEach((p,i)=>{A.bulbs.setMatrixAt(i,m.makeTranslation(...p));A.bulbs.setColorAt(i,A.pal[i%5])});A.g.add(A.bulbs);for(const s of [1,-1])add(CY(.07,.08,2.8,8),WOODD,[s*(w/2+.1),b+1.35,z0+d/2+4.1]);
  const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(.5,2),new THREE.MeshStandardMaterial({color:0xdfe8ff,metalness:.55,roughness:.2,flatShading:true}));ball.position.set(0,b+h-.75,z0+1.7);A.g.add(ball);A.ball=ball;add(CY(.02,.02,.5,6),0x4a4f5e,[0,b+h-.2,z0+1.7]);
  const s=WB.sign('APRÈS-SKI',{w:4.2,h:.95,bg:'#1a1230',fg:'#ff5fa8'});s.position.set(0,b+h+.62,z0+d/2+1.02);A.g.add(s);A.neon=s;add(RB(4.45,1.18,.14,.05),0x1a1230,[0,b+h+.62,z0+d/2+.93]);add(RB(4.5,.14,.4,.06),SNOW,[0,b+h+1.26,z0+d/2+.95]);
  chimney(B,3,b+h+.35,z0-1.2,1.6);
  return {B,W,smoke:[[3,b+h+2.2,z0-1.2]],spots:[[-2.4,b,z0+3.9,.6],[-3.9,b,z0+4.6,1.8],[-.2,b,z0+3.6,0],[.6,b,z0+5.3,3],[2.4,b,z0+3.4,-.5],[4,b,z0+4.7,-1.8],[-1.7,b,z0+5.4,2.6],[2.2,b,z0+5.2,2.9]],bar:[[-1.2,b,z0-.6,0],[1.3,b,z0-.6,0]],door:[0,b,z0+d/2+3],r:7.2,h:b+h+rh}},

 // Astenturm zoals op de puzzel: ronde stenen toren met groen puntdak en een leistenen huis ernaast
 toren(A){const B=[],W=[],rnd=seedr(5),tx=3.6,H=12.5;const add=(g,c,p,r)=>B.push({g,c,p,r});
  const R=y=>2.55-.42*min(1,y/4)-.012*y;add(CY(R(H),R(3),H-3,24),0x5d6c70,[tx,3+(H-3)/2,0]);add(CY(R(3),2.95,3.6,24),0x55646a,[tx,1.2,0]);
  for(let r=0;r<17;r++){const y=.35+r*.73,n=13,q=R(y)+(y<3?.1:.0);for(let i=0;i<n;i++)if(rnd()<.62){const a=(i+(r%2)*.5)/n*TAU+rnd()*.08;add(RB(.8+rnd()*.25,.5+rnd()*.14,.16,.06),[0x6d7d80,0x4e5b61,0x7d8b8b,0x5f6b74][rnd()*4|0],[tx+sin(a)*(q-.02),y,cos(a)*(q-.02)],[0,a,0])}}
  for(const y of [3.1,9.4])add(new THREE.TorusGeometry(R(y)+.06,.13,6,28),0x414c52,[tx,y,0],[PI/2,0,0]);
  // omloop met kantelen, puntdak in oud koper
  add(CY(2.75,2.1,.8,24),0x4a565c,[tx,H-.1,0]);for(let i=0;i<14;i++){const a=i/14*TAU;add(RB(.26,.7,.4,.05),0x414c52,[tx+sin(a)*2.32,H-.45,cos(a)*2.32],[0,a,0]);add(RB(.75,.7,.28,.05),0x66757a,[tx+sin(a)*2.62,H+.62,cos(a)*2.62],[0,a,0]);add(RB(.72,.12,.34,.05),SNOW,[tx+sin(a)*2.62,H+1.0,cos(a)*2.62],[0,a,0])}
  add(CY(2.0,2.0,1.9,20),0x55646a,[tx,H+1.2,0]);for(let i=0;i<8;i++){const a=i/8*TAU+.2,m=mat(tx+sin(a)*1.97,H+1.35,cos(a)*1.97,a);W.push({g:BX(.62,.85,.12),m});for(const s of [1,-1])B.push({g:BX(.1,1.0,.16),c:0x353f45,p:[s*.34,0,.02],m})}
  add(new THREE.ConeGeometry(2.75,4.6,14),0x3f8a78,[tx,H+4.4,0]);for(let i=0;i<14;i++){const a=(i+.5)/14*TAU;B.push({g:BX(.07,5.3,.07),c:0x2f6d60,p:[0,H+4.42,1.37],r:[-.539,0,0],m:mat(tx,0,0,a)})}add(CY(2.8,2.68,.16,14),0x2f6d60,[tx,H+2.1,0]);for(const [a,k] of [[.5,1],[2.2,.8],[4.1,1.1]])add(SP(.8*k,10,6),SNOW,[tx+sin(a)*1.75,H+3.0,cos(a)*1.75],0);add(new THREE.ConeGeometry(.75,1.35,12),SNOW,[tx,H+6.15,0]);add(CY(.05,.07,1.5,8),0x353f45,[tx,H+7.3,0]);add(SP(.16),GOLD,[tx,H+7.1,0]);
  for(const [y,a] of [[5.2,.35],[7.8,-.5],[10.4,.35],[7.2,1.7],[6,3.2]]){const m=mat(tx+sin(a)*(R(y)+.02),y,cos(a)*(R(y)+.02),a);W.push({g:BX(.52,.9,.1),m});for(const s of [1,-1])B.push({g:BX(.14,1.1,.2),c:0x3c474d,p:[s*.33,0,.02],m});B.push({g:RB(.9,.16,.3,.05),c:SNOW,p:[0,-.56,.1],m},{g:BX(.8,.16,.2),c:0x3c474d,p:[0,.55,.02],m})}
  door(B,W,tx,.15,2.78,0,0x5a3520);
  // huis met leien gevels
  const w=6,d=6.6,h=2.9,rh=4.1,m=mat(-2.1,0,-.3),p=(g,c,q,r)=>B.push({g,c,p:q,r,m});p(RB(w+.2,1,d+.2,.08),STONE,[0,.1,0]);p(BX(w,h,d),SLATE2,[0,.4+h/2,0]);p(gable(w,rh,d),SLATE2,[0,.4+h,0]);for(let i=0;i<10;i++){const y=.7+i*.7,k=y<.4+h?w:w*(1-(y-.4-h)/rh);if(k>.4)for(const s of [1,-1])p(BX(k,.05,.06),SLATE,[0,y,s*(d/2+.01)])}for(let i=0;i<4;i++)p(BX(w+.06,.05,d),SLATE,[0,.7+i*.7,0]);
  roof(B,w,rh,d,.4+h,{m,c:0x272d3a,trim:0xe9e6dd});for(const x of [-1.9,0,1.9])win(B,W,x,2.0,d/2+.04,0,.85,1.15,{m});for(const x of [-.75,.75])win(B,W,x,.4+h+1.3,d/2+.04,0,.7,.95,{m});for(const z of [-1.9,0,1.9])win(B,W,-w/2-.04,2.0,z,-PI/2,.85,1.15,{m});for(const x of [-1.5,1.5])win(B,W,x,2,-d/2-.04,PI,.85,1.1,{m});
  {const q=m.clone().multiply(mat(-1.95,.4+h+1.15,.2,-PI/2));B.push({g:BX(2.3,1.2,1.6),c:SLATE2,p:[0,.45,-.2],m:q},{g:RB(2.7,.16,2.1,.05),c:0x272d3a,p:[0,1.13,-.1],r:[.12,0,0],m:q},{g:RB(2.6,.24,2,.1),c:SNOW,p:[0,1.3,-.1],r:[.12,0,0],m:q});win(B,W,-.5,.5,.6,0,.7,.75,{m:q});win(B,W,.5,.5,.6,0,.7,.75,{m:q})}
  chimney(B,-3.2,5.7,-1.9,1.9,0x6a5f5c);for(let i=0;i<16;i++){const a=i/16*TAU,r=1.1+rnd()*.7;add(SP(r,9,6),SNOW,[.4+sin(a)*6.4,-.55-rnd()*.3,cos(a)*4.6])}
  A.toren=new THREE.PointLight(0xffb45a,0,16,2);A.toren.position.set(tx,H+1.4,3);A.g.add(A.toren);
  return {B,W,smoke:[[-3.2,7.9,-1.9]],spots:[[1.6,0,4.6,.3],[4.8,0,4.4,-.4],[-3.5,0,4.4,.2]],door:[tx,0,3.6],r:7.5,h:H+8}}};
WB.BUILDINGS=Object.keys(TYPES);
WB.building=function(type,o={}){const g=new THREE.Group(),A={g},t=TYPES[type](A),mk=(L,m,s)=>{const q=new THREE.Mesh(WB.merge(L),m);q.castShadow=q.receiveShadow=s;g.add(q);return q};mk(t.B,body,true);mk(t.W,o.windowMaterial||lit,false);g.scale.setScalar(o.scale||1);let em=0;
 const S=o.scale||1,wp=new V();return {type,group:g,smoke:t.smoke,spots:t.spots,bar:t.bar||[],door:t.door,r:t.r*S,height:t.h*S,scale:S,
  world(p,out=wp){return out.set(p[0],p[1],p[2]).applyMatrix4(g.matrixWorld)},
  update(dt,T,night,fx){if(A.flag){const p=A.flag.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+.85;p.setZ(i,sin(x*3.2-T*5)*.13*x)}p.needsUpdate=true}
   if(A.bulbs){const f=T*4|0;if(f!==A.f){A.f=f;const k=night?1.5:1,c=new THREE.Color();for(let i=0;i<A.bulbs.count;i++)A.bulbs.setColorAt(i,c.copy(A.pal[(i+f)%5]).multiplyScalar(((i+f)%3?1:.35)*k));A.bulbs.instanceColor.needsUpdate=true}A.ball.rotation.y=T*.8;const b=1+max(0,sin(T*TAU*2))**4*.12;for(const s of A.spk)s.scale.set(b,b,b);A.neon.material.color.setScalar((sin(T*7)>-.92?1:.35)*(night?2.2:1))}
   if(A.toren)A.toren.intensity=night?1.2:0;
   if(fx&&fx.smoke){em+=dt*3;while(em>1){em--;for(const s of t.smoke){this.world(s);const k=night?.35:.82;fx.smoke.emit({x:wp.x,y:wp.y,z:wp.z,vx:.5+Math.random()*.4,vy:1*S,vz:(Math.random()-.5)*.3,c:[k,k,k*1.05],s:.45*S,grow:1.7*S,a:.32,life:3.4})}}}}}};
// lichte versie voor een heel dorp: {muur,ramen}, ongeveer 5 breed
WB.village=function(){const B=[],W=[],w=4.6,d=5.4,h=3.5,rh=2.7;B.push({g:BX(w,h,d),c:PL,p:[0,h/2,0]},{g:gable(w,rh,d),c:PL,p:[0,h,0]});for(const s of [1,-1]){for(const y of [.1,1.75,3.42])B.push({g:BX(w+.1,.17,.06),c:BEAM,p:[0,y,s*d/2]},{g:BX(.06,.17,d+.1),c:BEAM,p:[s*w/2,y,0]});for(const x of [-2.2,-.75,.75,2.2])B.push({g:BX(.17,h,.06),c:BEAM,p:[x,h/2,s*d/2]});for(const z of [-2.6,-.9,.9,2.6])B.push({g:BX(.06,h,.17),c:BEAM,p:[s*w/2,h/2,z]});B.push({g:BX(.16,rh-.2,.06),c:BEAM,p:[0,h+rh/2-.15,s*d/2]},{g:BX(w*.5,.14,.06),c:BEAM,p:[0,h+rh*.48,s*d/2]});for(const k of [1,-1])B.push({g:BX(.13,2.1,.06),c:BEAM,p:[k*1.47,.95,s*d/2],r:[0,0,k*.72]});
  const a=atan2(rh,w/2),L=hypot(w/2,rh)+.45,c=s*(w/4+.14),y=h+rh/2-.15;B.push({g:BX(L,.14,d+.8),c:SLATE,p:[c+s*sin(a)*.07,y+cos(a)*.07,0],r:[0,0,-s*a]},{g:BX(L*.93,.2,d+.68),c:SNOW,p:[c+s*sin(a)*.23,y+cos(a)*.23,0],r:[0,0,-s*a]});
  for(const x of [-1.47,1.47])W.push({g:BX(.62,.8,.08),p:[x,2.6,s*d/2]});W.push({g:BX(.6,.7,.08),p:[1.47,1.0,s*d/2]},{g:BX(.5,.6,.08),p:[.45,h+.65,s*d/2]});for(const z of [-1.75,0,1.75])W.push({g:BX(.08,.8,.62),p:[s*w/2,2.6,z]},{g:BX(.08,.75,.62),p:[s*w/2,.98,z]})}
 B.push({g:BX(.8,1.6,.1),c:GREEN,p:[0,.8,d/2+.02]},{g:BX(.55,1.7,.55),c:STONE,p:[1,h+rh*.8,-1.2]},{g:BX(.62,.15,.62),c:SNOW,p:[1,h+rh*.8+.9,-1.2]});return {walls:WB.merge(B),windows:WB.merge(W),smoke:[1,h+rh*.8+1,-1.2]}};
})();
