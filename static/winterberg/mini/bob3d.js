// Bobbaan in beeld. Zelfde wereld voor de tv (volgt elke bob van buitenaf) en voor de telefoon (vanaf je eigen stoel).
//   const g = new BW.Bob({teams, eigen:{i,j}, licht:true});  eigen = bob i, stoel j (alleen telefoon); licht = minder werk voor een telefoon
//   g.zet(i,{s,v,a,l:[...],d:[...]});  g.stap(dt,t);  g.teken(renderer,breedte,hoogte)
(function(){
const {sin,cos,abs,min,max,PI,atan}=Math,V=THREE.Vector3,M4=THREE.Matrix4,sm=BW.sm,clamp=(v,a,b)=>max(a,min(b,v));
const ZITZ=.52;
BW.Bob=class{
 constructor({teams,leden,eigen=null,licht=false}){const B=BW.BAAN,W=this.W=new BW.Wereld(),r=BW.rng(4242),n=teams.length,off=this.off=i=>n>1?(i?-3.9:3.9):0,half=n>1?8.6:4.6;this.eigen=eigen;this.licht=licht;this.fase='wacht';this.t=0;
  const cx=z=>B.x(B.opZ(z)),hz=z=>B.h(max(0,B.opZ(z))),by=B.y;if(licht)W.sun.castShadow=false;
  const hAt=(x,z)=>{const u=(x-cx(z))*cos(hz(z)),a=abs(u);let h=by(z)-.06;h+=max(0,a-half)*(u<0?.3:.12)*sm(half,half+9,a)+(BW.ruis(x*.07,z*.07)-.4)*4*sm(half+1,half+12,a);return h};
  // tabel, want de helling vraagt duizenden keren dezelfde z op
  const tab=new Map(),cxT=z=>{const k=Math.round(z*4);let v=tab.get(k);if(v===undefined)tab.set(k,v=cx(z));return v};
  W.helling(hAt,cxT,-40,B.z(B.L)+60,{ijs:0,breed:85,stap:licht?4:2.5});
  this.b=teams.map((team,i)=>{const T=BW.TEAMS[team],pts=[],cum=[0];for(let s=-20;s<=B.L;s+=6){const h=s<0?0:B.h(s),x=B.x(s)+off(i)*cos(h),z=B.z(s)-off(i)*sin(h),p=new V(x,by(z)+.05,z);if(pts.length)cum.push(cum[cum.length-1]+p.distanceTo(pts[pts.length-1]));pts.push(p)}
   const baan=WB.bobtrack({pts,height:hAt,scale:B.S,color:T.kleur}),v=WB.vehicle('bobslee',{scale:B.S,paint:T.kleur,number:String(i+1),rnd:BW.rng(71+i)}),looks=v.riders.map(q=>q.look),vol=leden?leden[i]:[1,1,1,1];v.riders=v.riders.map((q,j)=>vol[j]?q:null);v.pushing=true;W.scene.add(baan.group,v.group);
   // plek op de middenlijn omrekenen naar de eigen baan (binnenbocht is korter)
   const eigenS=s=>{const f=clamp((s+20)/6,0,cum.length-1.001),k=f|0;return (cum[k]+(cum[k+1]-cum[k])*(f-k))*baan.len/cum[cum.length-1]};
   return {team,baan,v,looks,vol,eigenS,s:B.START,v0:0,a:0,l:[0,0,0,0],d:[0,0,0,0],ll:[0,0,0,0],dd:[0,0,0,0],o:{},cam:new V(),kijk:new V(),af:true,schok:0}});
  // lage bruggen om onderdoor te duiken
  const L=[];for(const p of B.poorten)teams.forEach((_,i)=>{const b=this.b[i],o=b.baan.at(b.eigenS(p),0,{}),m=new M4().makeRotationY(o.ry).setPosition(o.x,o.y,o.z);for(const s of [-1,1])L.push({g:new THREE.BoxGeometry(.24,2.5,.4),c:0x5d3d28,p:[s*2.15,.85,0],m});for(let q=0;q<10;q++)L.push({g:new THREE.BoxGeometry(.46,.42,.36),c:q%2?0xffffff:0xd8322a,p:[(q-4.5)*.46,2.02,0],m});L.push({g:new THREE.BoxGeometry(4.9,.14,.6),c:0xf4f7ff,p:[0,2.3,0],m})});W.mesh(L,!licht);
  // finish
  {const F=[],s=B.FIN,h=B.h(s),x=B.x(s),z=B.z(s),m=new M4().makeRotationY(h).setPosition(x,by(z),z),w=half+.6;for(const e of [-1,1])F.push({g:new THREE.CylinderGeometry(.18,.22,6.4,8),c:0x5d3d28,p:[e*w,3.2,0],m});F.push({g:new THREE.BoxGeometry(w*2+.6,.3,.5),c:0x5d3d28,p:[0,6.3,0],m});W.mesh(F,!licht);const bd=W.bord('ZIEL',7,1.5,x,by(z)+5.2,z-.3,h+PI,{bg:'#b01f1f',fg:'#ffffff'});this.bord=bd}
  const zE=B.z(B.L);W.bomen(q=>{const z=-35+q()*(zE+80),a=half+4+q()**1.6*62;return [cxT(z)+a/cos(hz(z))*(q()<.5?-1:1),z]},licht?620:1250,r);
  const bij=(t,s,o,d,sc=1)=>{const h=B.h(s);W.gebouw(t,B.x(s)+o*cos(h),B.z(s)-o*sin(h),h+d,sc)};bij('skihut',4,half+10,-PI/2);bij('apres',16,-half-11,PI/2);bij('vakwerk',B.L*.47,half+12,-PI/2);bij('apres',B.FIN+6,half+12,-PI/2);bij('vakwerk',B.FIN+14,-half-11,PI/2);
  const kijk=(m,van,tot)=>W.kijkers(m,(i,q)=>{const e=i%2?1:-1,s=van+q()*(tot-van),h=B.h(s),o=e*(half+.7+q()*2.2);return [B.x(s)+o*cos(h),B.z(s)-o*sin(h),h-e*PI/2]},r);const f=licht?.4:1;kijk(30*f|0,2,44);kijk(34*f|0,B.FIN-14,B.FIN+20);for(const c of B.bochten)kijk(9*f|0,c.van+10,c.tot);
  this.focus=new V();this.cam2=W.cam.clone();this.pov=new THREE.PerspectiveCamera(72,.5,.12,700);this.stap(0,0)}
 zet(i,q){const b=this.b[i];if(b)for(const k in q)b[k==='v'?'v0':k]=q[k]}
 zetFase(f){if(f==='rij'&&this.fase!=='rij')for(const b of this.b)b.v.pushing=false;this.fase=f}
 plek(b,s,a,o={}){const B=BW.BAAN;b.baan.at(b.eigenS(s),0,o);const lx=cos(o.ry),lz=-sin(o.ry),R=B.R;o.x+=lx*sin(a)*R;o.z+=lz*sin(a)*R;o.y+=R-cos(a)*R;o.rz=a;return o}
 stap(dt,t){const W=this.W,B=BW.BAAN;this.t+=dt;W.volk.begin(W.cam);const rij=!this.b[0].v.pushing;
  for(const b of this.b){const o=this.plek(b,b.s,b.a,b.o),g=b.v.group;b.v.place(o.x,o.y,o.z,o.ry,o.rx,o.rz);
   if(rij){const R=b.v.riders;b.v.riders=[null,null,null,null];b.v.update(dt,b.v0,t,W.volk);b.v.riders=R;g.updateMatrix();R.forEach((q,j)=>{if(!q)return;b.ll[j]+=((+b.l[j]||0)-b.ll[j])*min(1,dt*12);b.dd[j]+=((b.d[j]?1:0)-b.dd[j])*min(1,dt*12);const s=b.v.seats[j],c=j?'crew':'pilot',e=new THREE.Euler(b.dd[j]*.75,0,-b.ll[j]*.6),m=new M4().compose(new V(s.p[0],s.p[1]-b.dd[j]*.16,s.p[2]-b.dd[j]*.1),new THREE.Quaternion().setFromEuler(e),new V(1,1,1));m.premultiply(g.matrix);W.volk.putM('racer',m,c,WB.at('racer',c,t+j*.2),b.looks[j])})}
   else b.v.update(dt,b.v0,t,W.volk);
   if(b.v0>2&&Math.random()<dt*(this.licht?14:34))W.sneeuw.emit({x:o.x+(Math.random()-.5)*.8,y:o.y+.12,z:o.z-1.5*cos(o.ry),vx:(Math.random()-.5)*2,vy:.8+Math.random(),vz:b.v0*.25,g:5,c:[1,1,1],s:.22,grow:.9,a:.5,life:.5});
   b.schok=max(0,b.schok-dt*2.4)}
  this.b.forEach((b,i)=>this.volg(b,i,dt));const c=this.b[this.eigen?this.eigen.i:0];this.focus.set(c.o.x,c.o.y,c.o.z);if(!this.eigen&&this.b[1]){const e=this.b[1].o;this.focus.set((c.o.x+e.x)/2,(c.o.y+e.y)/2,(c.o.z+e.z)/2)}W.stap(dt,t,this.focus);W.volk.end();BW.Geluid.wind(min(.06,max(...this.b.map(b=>b.v0))*.0028))}
 // buitenkant: schuin achter de bob, laag genoeg om het team te zien leunen
 volg(b,i,dt){const B=BW.BAAN,duw=b.v.pushing,o=b.o,h=o.ry,sx=duw?(this.b.length>1?(i?1:-1):1)*3.4:0,ver=duw?6.2:5.7,q=B.k(b.s),p=new V(o.x-sin(h)*ver+cos(h)*sx,o.y+(duw?2.5:3.7),o.z-cos(h)*ver-sin(h)*sx),v=this.plek(b,min(B.L-1,b.s+(duw?2.5:6)),b.a*.4,{}),l=new V(v.x,v.y+(duw?.8:.35),v.z);const k=b.af?1:1-Math.exp(-dt*(duw?4:7));b.af=false;b.cam.lerp(p,k);b.kijk.lerp(l,k)}
 // vanaf stoel j in bob i
 stoel(c,i,j){const b=this.b[i],g=b.v.group,z=j?.45-j*ZITZ:.62,h=j?1.62+j*.05:1.2,l=b.ll[j],d=b.dd[j],trek=b.schok*sin(this.t*60)*.03;g.updateMatrix();c.position.set(-(-l)*.3,h-abs(l)*.07-d*(j?.5:.36)+trek,z).applyMatrix4(g.matrix);const B=BW.BAAN,v=this.plek(b,min(B.L-1,b.s+10),b.a*.35,{});c.up.set(0,1,0);c.lookAt(v.x,v.y+(j?.35:.6),v.z);c.rotateZ(-l*.3+b.a*-.28);if(d>.01)c.rotateX(-d*.12)}
 // het hele beeld; insteek = {i,j,x,y,b,h} toont ook het telefoonbeeld in een hoek (pixels vanaf linksboven)
 teken(R,w,h,insteek){const W=this.W,deel=(c,x,y,b,hh)=>{c.aspect=b/hh;c.updateProjectionMatrix();W.sky.position.copy(c.position);W.berg.position.set(c.position.x,c.position.y-8,c.position.z);R.setViewport(x,h-y-hh,b,hh);R.setScissor(x,h-y-hh,b,hh);R.render(W.scene,c)};R.setScissorTest(true);
  if(this.eigen){this.stoel(this.pov,this.eigen.i,this.eigen.j);this.pov.fov=w>h?58:76;deel(this.pov,0,0,w,h)}
  else{const n=this.b.length,c=this.cam2;this.b.forEach((b,i)=>{c.position.copy(b.cam);if(b.schok)c.position.y+=sin(this.t*70)*.06*b.schok;c.up.set(0,1,0);c.lookAt(b.kijk);c.fov=n>1?56:50;deel(c,n>1?(i?w/2:0):0,0,n>1?w/2:w,h);if(!i)W.cam.position.copy(c.position)});
   if(insteek){this.stoel(this.pov,insteek.i,insteek.j);this.pov.fov=74;const auto=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;deel(this.pov,insteek.x,insteek.y,insteek.b,insteek.h);R.shadowMap.autoUpdate=auto}}
  R.setScissorTest(false);R.setViewport(0,0,w,h)}
 weg(){BW.Geluid.wind(0);this.W.weg()}};
})();
