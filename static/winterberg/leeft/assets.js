// Diorama assets for the Winterberg board. makeAsset(type) returns a THREE.Group, base at y=0, roughly 3-4 units across.
// Types: start, skihut, rad, kans_groen, kans_goud, dal, speciaal (use makeAsset('bobbaan'|'rodelbaan'|'langlauf')), loot, bus, lokaas, schat, chalet.
// Needs three.js r147 + RoundedBoxGeometry. Optional window.ASSET_ENV for metal reflections.
(function(){
const mats={};
function M(){if(mats.ok)return mats;const env=window.ASSET_ENV||null,S=(c,r=.8,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,envMap:env,envMapIntensity:.12},o));
 Object.assign(mats,{ok:1,snow:S(0xf2f5fb,.9),wall:S(0x52301a,.85),beam:S(0x2e1a0c,.8),wood:S(0x4a2a12,.75),woodL:S(0x6e4524,.7),plank:S(0x341c0b,.9),slate:S(0x30353f,.7),red:S(0xa8242b,.55),
  gold:S(0xd9a441,.3,{metalness:.9,envMapIntensity:1.2}),metal:S(0x9aa1ab,.4,{metalness:.7}),ice:S(0xbfe3f2,.15,{transparent:true,opacity:.85}),
  green:S(0x2a9d4b,.5),goldT:S(0xd4a017,.35,{metalness:.6}),yellow:S(0xf2c200,.5),glass:S(0xcfe6ff,.1,{transparent:true,opacity:.35}),dirt:S(0x5b3b22,.95),cream:S(0xf1e3c2,.7),
  glow:Object.assign(new THREE.MeshBasicMaterial({toneMapped:false}),{})});mats.glow.color.setRGB(2.6,1.6,.55);return mats}
const RB=(w,h,d,r=.06,s=3)=>new THREE.RoundedBoxGeometry(w,h,d,s,r);
function m(g,mt,x=0,y=0,z=0,rx=0,ry=0,rz=0){const o=new THREE.Mesh(g,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;return o}
const tube=(pts,r,mt,seg=40)=>m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),seg,r,8),mt);
// gable house: w (x), d (z), h wall height
function house(g,k,w,d,h,opt={}){const H=new THREE.Group();
 H.add(m(RB(w,h,d,.05),opt.wall||k.wall,0,h/2));
 const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,w*.42);s.lineTo(-w/2,0);
 const gab=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});gab.translate(0,0,-d/2);H.add(m(gab,opt.wall||k.wall,0,h));
 const pitch=Math.atan2(w*.42,w/2),len=Math.hypot(w/2,w*.42)+.18;
 for(const sd of [1,-1]){const r=m(RB(len,.12,d+.3,.04),k.slate,sd*w/4,h+w*.21+.02,0,0,0,-sd*pitch);H.add(r);
  const sn=m(RB(len*.92,.1,d+.25,.05),k.snow,sd*w/4,h+w*.21+.11,0,0,0,-sd*pitch);H.add(sn)}
 H.add(m(RB(w+.04,.1,d+.04,.02),k.beam,0,h*.55));
 for(let y=.18;y<h-.05;y+=.22)if(Math.abs(y-h*.55)>.1)H.add(m(RB(w+.03,.035,d+.03,.012,1),k.plank,0,y));
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])H.add(m(RB(.12,h,.12,.03),k.beam,x,h/2,z));
 const win=RB(.3,.34,.05,.03);for(const x of [-w*.25,w*.25]){H.add(m(win,k.glow,x,h*.35,d/2+.01));H.add(m(win,k.glow,x,h*.35,-d/2-.01))}
 if(opt.shutters)for(const x of [-w*.25,w*.25])for(const sx of [-.24,.24])H.add(m(RB(.12,.36,.04,.02),opt.shutters,x+sx,h*.35,d/2+.03));
 H.add(m(RB(.3,.55,.05,.03),k.beam,0,.28,d/2+.01));
 if(opt.chimney!==false){H.add(m(RB(.22,.6,.22,.03),k.slate,w*.22,h+w*.3,-d*.2));H.add(m(RB(.26,.08,.26,.03),k.snow,w*.22,h+w*.62,-d*.2))}
 g.add(H);return H}
// round board tile under each game point
function tile(g,k,rim){g.add(m(new THREE.CylinderGeometry(1.5,1.6,.3,40),k.cream,0,.15));const r=m(new THREE.TorusGeometry(1.52,.09,10,56),rim,0,.3,0,Math.PI/2);g.add(r)}
function flag(g,k,x,z,h,mt){g.add(m(new THREE.CylinderGeometry(.04,.05,h,10),k.beam,x,h/2,z));const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(.8,-.2);s.lineTo(0,-.45);
 g.add(m(new THREE.ShapeGeometry(s),mt||k.red,x+.03,h-.02,z).translateX(0));g.children.at(-1).material.side=THREE.DoubleSide}
const B={
 chalet(g,k){house(g,k,1.6,1.3,1.1)},
 chalet2(g,k){house(g,k,2.1,1.5,1.5)},
 chalet3(g,k){const H=house(g,k,1.4,2.2,1.0);},
 kerk(g,k){ // village church: nave + tower with slate spire and gold cross
  house(g,k,2.4,4.2,1.9,{wall:k.cream});const T=new THREE.Group();T.position.z=-2.6;g.add(T);
  T.add(m(RB(1.4,4.2,1.4,.05),k.cream,0,2.1));T.add(m(RB(1.5,.12,1.5,.03),k.beam,0,2.6));T.add(m(RB(1.5,.12,1.5,.03),k.beam,0,4.2));
  for(const r of [0,Math.PI/2,Math.PI,-Math.PI/2]){const w=m(RB(.34,.6,.05,.08),k.glow,0,3.4,0);w.position.set(Math.sin(r)*.72,3.4,Math.cos(r)*.72);w.rotation.y=r;T.add(w)}
  const sp=m(new THREE.ConeGeometry(1.05,2.8,4,1),k.slate,0,5.6);sp.rotation.y=Math.PI/4;T.add(sp);
  T.add(m(RB(.07,.7,.07,.02),k.gold,0,7.3));T.add(m(RB(.42,.07,.07,.02),k.gold,0,7.45))},
 start(g,k){ // welcome arch + village houses
  tile(g,k,k.gold);for(const x of [-1.1,1.1])g.add(m(RB(.22,2.6,.22,.05),k.beam,x,1.6,0));
  g.add(m(RB(2.7,.5,.18,.08),k.wood,0,2.85,0));g.add(m(RB(2.3,.32,.2,.06),k.red,0,2.85,.02));
  for(const x of [-1.1,1.1])g.add(m(new THREE.SphereGeometry(.14,16,12),k.gold,x,3.0,0));
  flag(g,k,0,-.6,3.6,k.red)},
 skihut(g,k){ // the red dots: ski hut with red shutters, ski rack and banner
  tile(g,k,k.red);const H=house(g,k,2.1,1.6,1.25,{shutters:k.red});H.position.y=.3;
  g.add(m(RB(2.3,.1,.5,.03),k.wood,0,.95,1.05));for(const x of [-1,1])g.add(m(RB(.08,.65,.08,.02),k.beam,x,.62,1.25));
  for(let i=0;i<3;i++){const s=m(RB(.09,1.3,.04,.02),[k.red,k.gold,k.slate][i],.55+i*.18,.95,-1.0,.25,0,.12);g.add(s)}
  flag(g,k,-1.25,-.9,3.4,k.red);g.add(m(new THREE.SphereGeometry(.18,16,12),k.glow,.85,1.55,.92))},
 rad(g,k){ // spin-wheel tile 0 / +1 / +2
  tile(g,k,k.beam);g.add(m(RB(.14,1.2,.14,.04),k.beam,0,.9,0));
  const W=new THREE.Group();W.position.set(0,1.55,.1);const cols=[k.red,k.cream,k.gold,k.cream,k.red,k.gold];
  for(let i=0;i<6;i++){const seg=new THREE.CylinderGeometry(.75,.75,.1,24,1,false,i*Math.PI/3,Math.PI/3);W.add(m(seg,cols[i],0,0,0,Math.PI/2))}
  W.add(m(new THREE.TorusGeometry(.76,.05,8,40),k.gold));W.add(m(new THREE.CylinderGeometry(.1,.1,.2,16),k.gold,0,0,.05,Math.PI/2));
  g.add(W);g.userData.spin=W;g.add(m(new THREE.ConeGeometry(.1,.25,12),k.beam,0,2.38,.12,Math.PI))},
 kans_groen(g,k){B._kans(g,k,k.green)},kans_goud(g,k){B._kans(g,k,k.goldT)},
 _kans(g,k,mt){tile(g,k,mt);g.add(m(new THREE.CylinderGeometry(.5,.6,.25,32),mt,0,.42));
  const c=new THREE.Group();c.position.y=1.55;c.add(m(new THREE.CylinderGeometry(.62,.62,.14,40),mt,0,0,0,Math.PI/2));
  const q=new THREE.Shape();q.absarc(0,.12,.2,Math.PI,-.4,true);q.lineTo(.05,-.06);q.lineTo(.05,-.14);q.lineTo(-.05,-.14);q.lineTo(-.05,-.02);q.lineTo(.12,.1);q.absarc(0,.12,.12,-.2,Math.PI,false);
  for(const z of [.08,-.08]){c.add(m(new THREE.ExtrudeGeometry(q,{depth:.03,bevelEnabled:false}),k.cream,0,0,z-.015));c.add(m(new THREE.CircleGeometry(.045,16),k.cream,0,-.24,z))}
  g.add(c);g.userData.spin=c},
 dal(g,k){ // valley lift station with bull wheel
  tile(g,k,k.beam);const H=house(g,k,1.4,1.1,.8,{chimney:false});H.position.y=.3;
  g.add(m(RB(.2,1.6,.2,.04),k.metal,0,1.9,-.2));g.add(m(new THREE.TorusGeometry(.5,.06,10,40),k.metal,0,2.7,-.2,Math.PI/2));
  g.add(m(RB(1.4,.1,.1,.02),k.metal,0,2.72,-.2))},
 bus(g,k){ // bus shelter + Haltestelle sign
  tile(g,k,k.yellow);g.add(m(RB(1.9,.1,1.0,.04),k.slate,0,1.75,-.1));g.add(m(RB(1.86,.06,.96,.03),k.snow,0,1.84,-.1));
  for(const x of [-.9,.9])g.add(m(RB(.08,1.4,.08,.02),k.metal,x,1.0,.3));g.add(m(RB(1.8,1.3,.04,.02),k.glass,0,1.0,-.55));
  g.add(m(RB(1.4,.08,.35,.03),k.wood,0,.65,-.35));g.add(m(new THREE.CylinderGeometry(.04,.04,2.4,10),k.metal,1.25,1.5,.6));
  const sg=m(new THREE.CylinderGeometry(.32,.32,.06,32),k.yellow,1.25,2.6,.6,Math.PI/2);g.add(sg);
  const hs=new THREE.Shape();hs.moveTo(-.14,-.17);hs.lineTo(-.08,-.17);hs.lineTo(-.08,-.03);hs.lineTo(.08,-.03);hs.lineTo(.08,-.17);hs.lineTo(.14,-.17);hs.lineTo(.14,.17);hs.lineTo(.08,.17);hs.lineTo(.08,.03);hs.lineTo(-.08,.03);hs.lineTo(-.08,.17);hs.lineTo(-.14,.17);
  for(const z of [.64,.56])g.add(m(new THREE.ShapeGeometry(hs),k.green,1.25,2.6,z,0,z>.6?0:Math.PI))},
 loot(g,k){ // treasure chest
  tile(g,k,k.gold);const C=new THREE.Group();C.position.y=.3;C.rotation.y=-.4;
  C.add(m(RB(1.4,.75,.9,.05),k.wood,0,.38));const lid=new THREE.CylinderGeometry(.45,.45,1.4,24,1,false,0,Math.PI);C.add(m(lid,k.wood,0,.75,0,0,0,Math.PI/2));
  for(const x of [-.5,0,.5]){C.add(m(RB(.08,.78,.94,.02),k.gold,x,.38));C.add(m(new THREE.TorusGeometry(.46,.04,8,24,Math.PI),k.gold,x,.75,0,0,Math.PI/2))}
  C.add(m(RB(.22,.28,.08,.03),k.gold,0,.6,.47));g.add(C)},
 bobbaan(g,k){ // ice channel curve with bob and start hut
  tile(g,k,k.ice);const P=[];for(let i=0;i<=24;i++){const t=i/24;P.push(new THREE.Vector3(Math.sin(t*4)*.6-.1,.45+1.6*(1-t),-1.1+t*2.2))}
  const cv=new THREE.CatmullRomCurve3(P);g.add(m(new THREE.TubeGeometry(cv,60,.32,14),k.ice));
  const bob=m(RB(.5,.22,.26,.1),k.red);const p=cv.getPoint(.45);bob.position.set(p.x,p.y+.12,p.z);bob.lookAt(cv.getPoint(.5).add(new THREE.Vector3(0,.12,0)));g.add(bob);
  g.add(m(RB(.6,.5,.5,.05),k.beam,-.2,2.2,-1.2));g.add(m(RB(.7,.08,.6,.03),k.snow,-.2,2.48,-1.2));for(const x of [-.4,0])g.add(m(RB(.08,1.6,.08,.02),k.beam,x,1.2,-1.2));
  flag(g,k,.9,-.9,2.8,k.red)},
 rodelbaan(g,k){ // wooden sledge on a snow ramp
  tile(g,k,k.woodL);const r=new THREE.Shape();r.moveTo(-1.2,0);r.lineTo(1.2,0);r.lineTo(1.2,.15);r.quadraticCurveTo(0,.2,-1.2,1.1);r.lineTo(-1.2,0);
  g.add(m(new THREE.ExtrudeGeometry(r,{depth:1.4,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:3}),k.snow,0,.3,-.7));
  const S=new THREE.Group();S.position.set(-.1,.95,0);S.rotation.z=.32;
  for(const z of [-.28,.28])S.add(tube([[-.55,0,z],[.4,0,z],[.6,.12,z],[.62,.3,z]],.04,k.beam));
  for(const x of [-.4,-.15,.1,.35])S.add(m(RB(.16,.06,.7,.02),k.woodL,x,.22,0));for(const x of [-.4,.35])for(const z of [-.28,.28])S.add(m(RB(.05,.22,.05,.01),k.beam,x,.11,z));
  g.add(S);flag(g,k,1.1,-.9,2.4,k.green)},
 langlauf(g,k){ // club: finish arch, tracks and crossed nordic skis
  tile(g,k,k.green);for(const x of [-1.15,1.15])g.add(m(RB(.16,2.3,.16,.04),k.beam,x,1.45,-.3));g.add(m(RB(2.6,.42,.12,.06),k.green,0,2.5,-.3));
  for(const x of [-.35,.35])g.add(m(RB(.12,.04,2.8,.02),k.snow,x,.33,.1));
  for(const s of [1,-1])g.add(m(RB(.12,2.1,.05,.03),k.red,s*.12,1.2,.75,0,0,s*.45));
  const H=house(g,k,1.1,.8,.65,{chimney:false});H.position.set(1.4,.3,.9);H.scale.setScalar(.8)},
 lokaas(g,k){ // Kappe decoy: snow mound, shovel and a dug hole
  tile(g,k,k.red);g.add(m(new THREE.SphereGeometry(.7,24,16,0,Math.PI*2,0,Math.PI/2),k.snow,-.3,.3,.1));
  g.add(m(new THREE.CylinderGeometry(.45,.35,.06,24),k.dirt,.6,.33,.4));
  const sh=new THREE.Group();sh.position.set(.4,.9,-.4);sh.rotation.z=-.35;sh.add(m(new THREE.CylinderGeometry(.04,.04,1.3,10),k.woodL,0,.3));
  sh.add(m(RB(.36,.42,.05,.04),k.metal,0,-.45));sh.add(m(RB(.3,.06,.06,.02),k.beam,0,.98));g.add(sh);
  g.add(m(RB(.1,1.4,.1,.02),k.beam,-1.0,1.0,-.6));g.add(m(RB(.9,.45,.08,.04),k.woodL,-.75,1.5,-.6));},
 schat(g,k){B.loot(g,k);g.children.forEach(c=>c.position.y-=.25)},
};
window.ASSET_TYPES=Object.keys(B).filter(t=>t[0]!=='_');
window.makeAsset=function(type){const k=M(),g=new THREE.Group();(B[type]||B.rad)(g,k);g.userData.type=type;return g};
window.assetForNode=function(n){if(n.type==='speciaal'){const s=(n.name||'').toLowerCase();return makeAsset(s.includes('bob')?'bobbaan':s.includes('rodel')?'rodelbaan':s.includes('lang')?'langlauf':'bobbaan')}return makeAsset(n.type)};
})();
