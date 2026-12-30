// Verbinding tussen het spel (play.js) en de wereld (wereld.js). Het spel vraagt hier om plekken, routes en de camera.
// Preview3D is de naam die play.js en gps.js al gebruikten voor het oude bord; dit is dezelfde deur, maar dan naar de levende wereld.
(function(){
const P={hooks:[],visible:true,vrij:300,K:1.8,M:1.35};let w=null,ref=null,gebouwd='',hit=null,borden=null,vast=false;
const V=THREE.Vector3;
// een indeling zonder de losse graafplek-tegels die het spel toevoegt; zo bouwt de wereld hem
const rauw=L=>({...L,nodes:L.nodes.filter(n=>n.type!=='graaf'),edges:L.edges.filter(e=>!e.klein),graaf:L.graaf});
const teken=L=>JSON.stringify([L.nodes.map(n=>[n.id,n.type,n.lat,n.lon,n.spel||'',n.name]),L.edges.map(e=>[e.id,e.from,e.to,e.type,e.label||'',e.via||0]),(L.graaf||[]).map(g=>[g.id,g.lat,g.lon]),(L.banen||[]).length]);
P.metGraaf=L=>{const k=structuredClone(L);Graaf.plekken(k,ref);return rauw(k)};
P.init=r=>{ref=r};
// de wereld is (opnieuw) gebouwd
P.nieuw=n=>{w=n;P.K=w.maat.af;P.size=[w.maat.w,w.maat.d];hit=null;gebouwd=window.__indeling?teken(window.__indeling):'';if(!window.ASSET_ENV&&!window.PAWN_ENV&&THREE.RoomEnvironment){const g=new THREE.PMREMGenerator(w.rd);window.PAWN_ENV=g.fromScene(new THREE.RoomEnvironment(),.04).texture;g.dispose()}};
P.anders=L=>teken(P.metGraaf(L))!==gebouwd;
// bouwt de wereld opnieuw als de indeling anders is; anders gebeurt er niets
P.bouw=async L=>{const r=P.metGraaf(L);if(teken(r)===gebouwd)return false;window.__indeling=r;await window.__bouw();return true};
P.update=async L=>{await P.bouw(L);vul(L)};
function vul(L){P.pos={};P.nodeObj={};P.edgePts={...w.lijn};if(hit)w.sc.remove(hit);hit=new THREE.Group();w.sc.add(hit);if(borden)borden.parent&&borden.parent.remove(borden);borden=new THREE.Group();w.sc.add(borden);
 const geo=new THREE.CylinderGeometry(5.6,5.6,9,12),mat=new THREE.MeshBasicMaterial({visible:false});
 for(const n of L.nodes){const g=n.type==='graaf'&&w.graaf&&w.graaf[n.nr],b=w.N[n.id],tg=w.tegel&&w.tegel[n.id],v=g?new V(g.p.x,g.p.y,g.p.z):b?b.p.clone():w.toW(n.lat,n.lon);if(!g&&tg){const q=tg.group.position;v.set(q.x,Math.max(q.y,w.hAt(q.x,q.z)),q.z)}/* tegels langs de weg staan naast de weg */P.pos[n.id]=v;const m=new THREE.Mesh(geo,mat);m.position.set(v.x,v.y+3.5,v.z);m.userData.nodeId=n.id;hit.add(m);if(n.type==='graaf')P.nodeObj[n.id]=plekbord(n,v,g)}
 hit.updateMatrixWorld(true);const ids=L.edges.filter(e=>e.type==='lift').map(e=>e.id),l=w.LIFTS.filter(x=>x.playable);P.lift=Object.fromEntries(ids.map((id,i)=>[id,l[i]]))}
P.hit=()=>hit;P.hAt=(x,z)=>w.hAt(x,z);P.toW=(a,b)=>w.toW(a,b);
Object.defineProperties(P,{sc:{get:()=>w.sc},rd:{get:()=>w.rd},_cam:{get:()=>w.cam},w:{get:()=>w}});
// camera: kaart.js (slepen, knijpen, draaien) leest zelf de stand van de camera, dus hier hoeft alleen gericht te worden
P._oc={enabled:true,get target(){return w.oc.target},update(){__kaart.stop();w.cam.lookAt(w.oc.target)}};P.kijk=()=>w.cam.lookAt(w.oc.target);
addEventListener('pointerdown',e=>{if(w&&e.target===w.rd.domElement&&document.body.classList.contains('playing')&&!P._oc.enabled)e.stopImmediatePropagation()},true);
const richt=(p,s)=>{const a=P.pos[s.from];return a.distanceTo(p[0])>a.distanceTo(p[p.length-1])?p.reverse():p};
// de echte lijn van een lift, piste, pad of weg, in de richting van deze stap; null als er geen is
P.route=s=>{const l=s.e.type==='lift'&&P.lift[s.e.id];if(l){const o={},p=[];for(let i=0;i<=40;i++){l.P(l.len*i/40*.9999,o);p.push(new V(o.x,Math.max(o.y-(l.type==='sleep'?9:2.4*l.scale),w.hAt(o.x,o.z)+.5),o.z))}p.unshift(new V());p.push(new V());p[0].copy(p[1]);p[p.length-1].copy(p[p.length-2]);return richt(p,s)}
 const q=P.edgePts[s.e.id];if(!q||q.length<3)return null;return richt(q.map(v=>new V(v.x,v.y,v.z)),s)};
// ---------- genummerde borden bij de graafplekken ----------
function plaat(nr,st){const c=document.createElement('canvas');c.width=c.height=160;const g=c.getContext('2d'),aan=st==='open';g.fillStyle=aan?'#a8242b':'#7d7365';g.strokeStyle=aan?'#f3e3b5':'#cfc4ae';g.lineWidth=10;g.beginPath();g.arc(80,80,68,0,7);g.fill();g.stroke();
 g.fillStyle='#fff6dc';g.font='800 '+(nr>9?82:98)+'px "Alegreya Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(nr,80,86);if(!aan){g.lineWidth=11;g.strokeStyle='#fff6dc';g.beginPath();g.moveTo(34,126);g.lineTo(126,34);g.stroke()}const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
function plekbord(n,v,g){const s=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,toneMapped:false,fog:false}));s.position.set(v.x,v.y+5.2,v.z);s.userData={nr:n.nr,w:g};borden.add(s);zetPlek(s,'open');return s}
window.zetPlek=(s,st)=>{const u=s.userData;if(u.stand===st)return;u.stand=st;const aan=st==='open'||st==='kist';s.material.map&&s.material.map.dispose();s.material.map=plaat(u.nr,st==='kist'?'open':st);s.material.opacity=st==='weg'?.55:1;s.material.needsUpdate=true;s.scale.setScalar(aan?3.4:2.2);u.w&&u.w.play&&u.w.play(st==='leeg'||st==='kist'?st:'dicht')};
P.opruimen=()=>{for(const g of [hit,borden])g&&g.parent&&g.parent.remove(g);for(const k in w.graaf||{})w.graaf[k].play('dicht')};
// ---------- de oude foto: een beeld van de wereld bij daglicht, buiten de effecten om ----------
P.bomen=()=>{const b=[];w.sc.traverse(o=>{if(o.isInstancedMesh&&o.count>1500)b.push(o)});return b};
P.foto=(cam,W,H)=>{const tijd=document.getElementById('time'),uur=+tijd.value,liep=document.getElementById('bPlay').getAttribute('aria-pressed')==='true',weg=[w.labels,borden,...w.balloons.map(b=>b.v.group),w.heli.group,...Object.values(w.graaf||{}).map(g=>g.group)].filter(Boolean),was=weg.map(o=>o.visible);
 vast=true;w.hour=12.5;w.step(1e-4);const f=[w.sc.fog.near,w.sc.fog.far];w.sc.fog.near=140;w.sc.fog.far=900;weg.forEach(o=>o.visible=false);
 const t=new THREE.WebGLRenderTarget(W,H,{samples:4}),b=new Uint8Array(W*H*4);w.rd.setRenderTarget(t);w.rd.clear();w.rd.render(w.sc,cam);w.rd.readRenderTargetPixels(t,0,0,W,H,b);w.rd.setRenderTarget(null);t.dispose();
 weg.forEach((o,i)=>o.visible=was[i]);[w.sc.fog.near,w.sc.fog.far]=f;w.hour=uur;if(liep){const k=document.getElementById('bPlay');k.setAttribute('aria-pressed','false');k.click()}vast=false;
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),d=g.createImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,j=(y*W+x)*4;for(let q=0;q<3;q++)d.data[j+q]=255*Math.pow(b[i+q]/255,1/2.2);d.data[j+3]=255}g.putImageData(d,0,0);return c};
P.beeld=dt=>{if(!vast)for(const h of P.hooks)h(dt)};
window.Preview3D=P;
})();
