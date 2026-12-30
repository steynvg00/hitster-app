// Team pawns for the Winterberg game (smooth, high-poly). makePawn(team) returns a THREE.Group ~6 units tall, base at y=0.
// Needs three.js + examples/js/geometries/RoundedBoxGeometry.js. Set window.PAWN_ENV (PMREM texture) before calling for shiny gold.
(function(){
const V2=(x,y)=>new THREE.Vector2(x,y);
const env=()=>window.PAWN_ENV||null;
const mats={};
function M(){if(mats.gold)return mats;
 mats.gold=new THREE.MeshStandardMaterial({color:0xb98328,metalness:.9,roughness:.36,envMap:env(),envMapIntensity:.75});
 mats.goldDark=new THREE.MeshStandardMaterial({color:0x8a5f1c,metalness:.9,roughness:.42,envMap:env(),envMapIntensity:.6});
 mats.red=new THREE.MeshStandardMaterial({color:0xa3202a,roughness:.55,side:THREE.DoubleSide,envMap:env(),envMapIntensity:.3});
 mats.glow=new THREE.MeshBasicMaterial({toneMapped:false});mats.glow.color.setRGB(2.8,1.7,.6);
 mats.dark=new THREE.MeshStandardMaterial({color:0x2a1a10,roughness:.7});
 return mats}
const woodC={'Kahler Asten':0x6d6c69,'Bremberg':0xd2bb93,'Sürenberg':0x8a5a32,'Poppenberg':0x4a2c18};
function m(g,mat,x=0,y=0,z=0){const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;return o}
const RB=(w,h,d,r=.08,s=4)=>new THREE.RoundedBoxGeometry(w,h,d,s,r);
const lathe=(pts,seg=64)=>new THREE.LatheGeometry(pts.map(p=>V2(p[0],p[1])),seg);
const tube=(pts,r,seg=48)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),seg,r,12,false);
function extrude(shape,depth,bev=.04){const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:4,curveSegments:24});g.translate(0,0,-depth/2);return g}

function base(team){const g=new THREE.Group(),k=M();
 const wood=new THREE.MeshStandardMaterial({color:woodC[team],roughness:.6,envMap:env(),envMapIntensity:.25});
 g.add(m(lathe([[0,0],[1.95,0],[2.0,.06],[2.0,.18],[1.9,.26],[1.78,.34],[1.74,.44],[1.8,.52],[1.8,.6],[1.6,.64],[0,.64]]),wood));
 g.add(m(new THREE.TorusGeometry(1.79,.07,16,96),k.gold,0,.56)).children.at(-1).rotation.x=Math.PI/2;
 const pole=new THREE.Group();pole.position.set(-1.3,0,-.95);
 pole.add(m(new THREE.CylinderGeometry(.045,.055,3.6,16),k.goldDark,0,2.4));
 pole.add(m(new THREE.SphereGeometry(.11,24,16),k.gold,0,4.25));
 const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(1.0,0);s.lineTo(1.0,-1.25);s.quadraticCurveTo(.75,-1.0,.5,-.92);s.quadraticCurveTo(.25,-1.0,0,-1.25);s.lineTo(0,0);
 const fg=extrude(s,.03,.012);const p=fg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,p.getZ(i)+Math.sin(x*3.2)*.09)}fg.computeVertexNormals();
 pole.add(m(fg,k.red,.05,4.05,0));
 pole.add(m(new THREE.CylinderGeometry(.03,.03,1.1,12),k.goldDark,.55,4.07,0)).children.at(-1).rotation.z=Math.PI/2;
 g.add(pole);return g}

const build={
 'Kahler Asten'(g,k){
  g.add(m(lathe([[0,.6],[1.05,.6],[1.05,.75],[.92,.85],[.86,1.2],[.78,3.4],[.84,3.5],[.84,3.6],[1.0,3.75],[1.08,3.95],[0,3.95]]),k.gold));
  for(const y of [1.6,2.6])g.add(m(new THREE.TorusGeometry(.83-(y-1.2)*.035,.035,12,72),k.goldDark,0,y)).children.at(-1).rotation.x=Math.PI/2;
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,b=m(RB(.32,.42,.26,.05),k.gold,Math.cos(a)*.93,4.15,Math.sin(a)*.93);b.rotation.y=-a;g.add(b)}
  const ds=new THREE.Shape();ds.moveTo(-.22,0);ds.lineTo(-.22,.45);ds.absarc(0,.45,.22,Math.PI,0,true);ds.lineTo(.22,0);ds.lineTo(-.22,0);
  g.add(m(extrude(ds,.08,.02),k.dark,0,.62,.95));
  const ws=new THREE.Shape();ws.moveTo(-.1,0);ws.lineTo(-.1,.22);ws.absarc(0,.22,.1,Math.PI,0,true);ws.lineTo(.1,0);ws.lineTo(-.1,0);
  for(const [y,a] of [[2.0,0],[2.95,Math.PI*.6],[2.95,-Math.PI*.6]]){const w=m(extrude(ws,.04,.01),k.glow,Math.sin(a)*.82,y,Math.cos(a)*.82);w.rotation.y=a;g.add(w)}
 },
 'Bremberg'(g,k){
  g.add(m(lathe([[0,.6],[.42,.6],[.3,.75],[.12,.95],[.1,1.5],[.16,1.62],[0,1.62]]),k.goldDark));
  const cab=new THREE.Group();cab.position.y=2.4;
  cab.add(m(RB(1.75,1.55,1.35,.22,6),k.gold));
  cab.add(m(RB(1.79,.62,1.39,.12,4),k.glow,0,.15));
  for(const x of [-.45,.45])cab.add(m(RB(.08,.66,1.42,.03,2),k.goldDark,x,.15));
  cab.add(m(RB(1.5,.22,1.15,.1,4),k.goldDark,0,.86));
  g.add(cab);
  g.add(m(tube([[0,3.25,0],[.05,3.75,0],[.25,4.15,0],[.25,4.6,0]],.06),k.goldDark));
  g.add(m(RB(.5,.28,.3,.08),k.gold,.25,4.68));
  g.add(m(tube([[-1.9,4.98,0],[0,4.8,0],[1.9,4.6,0]],.035,32),k.goldDark));
  for(const x of [.05,.45])g.add(m(new THREE.CylinderGeometry(.09,.09,.08,24),k.gold,x,4.87,0)).children.at(-1).rotation.x=Math.PI/2;
 },
 'Sürenberg'(g,k){
  const sk=new THREE.Shape();sk.moveTo(-.16,-2.1);sk.lineTo(.16,-2.1);sk.lineTo(.16,1.75);sk.quadraticCurveTo(.16,2.3,0,2.35);sk.quadraticCurveTo(-.16,2.3,-.16,1.75);sk.lineTo(-.16,-2.1);
  for(const s of [1,-1]){const ski=new THREE.Group();
   const geo=extrude(sk,.06,.02);const p=geo.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y>1.5)p.setZ(i,p.getZ(i)+(y-1.5)**2*.5)}geo.computeVertexNormals();
   ski.add(m(geo,k.gold));ski.add(m(RB(.42,.5,.22,.06),k.dark,0,-.2,.12));ski.add(m(RB(.36,.12,.26,.04),k.goldDark,0,.15,.12));
   ski.position.set(0,2.55,s*.07);ski.rotation.z=s*.52;g.add(ski)}
  for(const s of [1,-1]){const pole=new THREE.Group();pole.add(m(new THREE.CylinderGeometry(.035,.03,3.4,12),k.goldDark));
   pole.add(m(new THREE.TorusGeometry(.14,.025,10,32),k.gold,0,-1.4)).children.at(-1).rotation.x=Math.PI/2;pole.add(m(new THREE.SphereGeometry(.07,16,12),k.gold,0,1.72));
   pole.position.set(0,2.4,s*-.25);pole.rotation.z=s*.18;g.add(pole)}
  const ch=new THREE.Group();ch.position.y=4.7;
  ch.add(m(tube([[0,1.0,0],[0,.55,0],[0,.4,.1],[-.5,.35,.1],[-.55,.05,.05]],.035),k.goldDark));
  ch.add(m(tube([[0,.4,.1],[.5,.35,.1],[.55,.05,.05]],.035,24),k.goldDark));
  ch.add(m(RB(1.2,.12,.48,.05),k.gold,0,0,.18));ch.add(m(RB(1.2,.5,.1,.05),k.gold,0,.28,-.06));
  g.add(ch);g.add(m(new THREE.TorusGeometry(.12,.03,10,32),k.red,0,5.8));
 },
 'Poppenberg'(g,k){
  const c=new THREE.Group();c.position.set(.62,.62,.5);c.rotation.y=-.35;
  const hs=new THREE.Shape();hs.moveTo(-.75,0);hs.lineTo(.75,0);hs.lineTo(.75,.8);hs.lineTo(0,1.45);hs.lineTo(-.75,.8);hs.lineTo(-.75,0);
  c.add(m(extrude(hs,1.0,.04),k.gold));
  for(const s of [1,-1]){const r=m(RB(1.12,.08,1.25,.03),k.goldDark,s*.4,1.15,0);r.rotation.z=-s*.71;c.add(r)}
  c.add(m(RB(.2,.45,.2,.04),k.goldDark,.45,1.45,-.2));
  const ws=new THREE.Shape();ws.moveTo(-.14,-.16);ws.lineTo(.14,-.16);ws.lineTo(.14,.16);ws.lineTo(-.14,.16);
  for(const x of [-.38,.38])c.add(m(extrude(ws,.03,.01),k.glow,x,.45,.53));
  c.add(m(RB(.3,.55,.05,.03),k.dark,0,.28,.53));
  g.add(c);
  const L=new THREE.Group();L.position.set(-.8,0,-.35);
  L.add(m(lathe([[0,.62],[.28,.62],[.18,.7],[.08,.8],[.07,2.6],[.12,2.7],[0,2.7]],32),k.goldDark));
  L.add(m(lathe([[0,2.7],[.48,2.7],[.5,2.78],[.44,2.84],[0,2.84]]),k.gold));
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;L.add(m(new THREE.CylinderGeometry(.03,.03,.95,10),k.gold,Math.cos(a)*.38,3.3,Math.sin(a)*.38))}
  L.add(m(new THREE.CylinderGeometry(.34,.3,.9,32),k.glow,0,3.3));
  L.add(m(lathe([[0,3.78],[.55,3.78],[.5,3.86],[.3,4.05],[.1,4.25],[.08,4.32],[0,4.32]]),k.gold));
  L.add(m(new THREE.TorusGeometry(.13,.035,12,40),k.gold,0,4.48));
  g.add(L);
  const lt=new THREE.PointLight(0xffb060,.7,12,2);lt.position.set(-.8,3.3,-.35);g.add(lt);
 }};
window.PAWN_TEAMS=Object.keys(build);
window.makePawn=function(team){const k=M(),g=base(team);build[team](g,k);g.userData.team=team;return g};
})();
