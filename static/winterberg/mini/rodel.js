// Let op: de camera kijkt naar +z, dus +x is links op het scherm. De besturing is wel gewoon rechts = positief.
// Rodelbaan: ontwijken, springen en bukken. Kent alleen een besturing {x, jumpN, duck}, niet waar die vandaan komt.
(function(){
const {sin,cos,abs,min,max,atan2,hypot,PI}=Math,sm=BW.sm;
BW.NIVEAU={rustig:{naam:'Rustig',n:12,gap:3.0,v:8,soort:['rots','sneeuwpop','rots']},gewoon:{naam:'Gewoon',n:18,gap:2.15,v:11.5,soort:['rots','stam','sneeuwpop','balk']},wild:{naam:'Wild',n:28,gap:1.5,v:15,soort:['rots','stam','duo','balk','sneeuwpop']}};
const cx=z=>10*sin(z/55)+5*sin(z/27+1.3)-5*sin(1.3),dx=z=>10/55*cos(z/55)+5/27*cos(z/27+1.3),by=z=>-.17*z+.5*sin(z/19);
const hAt=(x,z)=>{const u=x-cx(z),a=abs(u);let h=by(z)+.12*(min(a,3)/3)**2+sm(2.9,4.3,a)*.95-sm(4.6,7,a)*.35;if(a>5)h+=(a-5)*(u<0?.3:.1)*sm(5,14,a)+(BW.ruis(x*.07,z*.07)-.4)*4.5*sm(6,18,a);return h};
BW.Rodel=class{
 constructor({riders,niveau='gewoon',seed=1}){const N=this.N=BW.NIVEAU[niveau],W=this.W=new BW.Wereld(),r=BW.rng(seed*7919+13);this.riders=riders.map((q,i)=>({...q,px:0,y:0,air:-1,jn:0,hit:0,wob:0,raak:0,over:0,ster:0,lag:0,duckT:-9,jumpT:-9,look:WB.look('kid',r,{jas:BW.TEAMS[q.team].kleur,broek:0x232942,muts:0xffffff,spul:BW.TEAMS[q.team].kleur,f:4})}));
  this.z=0;this.v=0;this.t=0;this.fase='wacht';this.len=N.v*(3.4+N.n*N.gap+2.6);W.helling(hAt,cx,-40,this.len+110);
  // hindernissen: de rots ligt steeds waar je nu waarschijnlijk rijdt, zodat je echt moet bewegen
  this.obs=[];let plek=0,last='';for(let i=0;i<N.n;i++){let s=N.soort[(r()*N.soort.length)|0];if(i===0)s='rots';if((s==='stam'||s==='balk')&&s===last)s='rots';last=s;const z=N.v*(3.4+i*N.gap),o={s,z,t:0,klaar:riders.map(()=>0)};
   if(s==='rots'||s==='sneeuwpop'){o.x=[plek];plek=plek>.5?-1.45:plek<-.5?1.45:(r()<.5?-1.45:1.45)}else if(s==='duo'){const vrij=[-1.6,0,1.6][(r()*3)|0];o.x=[-1.6,0,1.6].filter(x=>x!==vrij);plek=vrij}this.obs.push(o)}
  this.ster=this.obs.slice(0,-1).map((o,i)=>{const n=this.obs[i+1],x=(o.x&&o.x.length===1?(o.x[0]>.5?-1.3:o.x[0]<-.5?1.3:(n.x?.[0]||1)>0?1.3:-1.3):(r()-.5)*2.6);return {z:(o.z+n.z)/2,x,p:riders.map(()=>0)}});
  this.bouw(r);const bt=riders.length>1;this.focus=new THREE.Vector3();this.dubbel=bt;this.kijk(0,true)}
 bouw(r){const W=this.W,L=[],D=0x6b4327,S=0xf6f9ff;const at=(x,z)=>[cx(z)+x,hAt(cx(z)+x,z),z];
  for(const o of this.obs){const ry=atan2(dx(o.z),1);if(o.x)for(const x of o.x){const [a,b,c]=at(x,o.z);if(o.s==='sneeuwpop'){L.push({g:new THREE.SphereGeometry(.55,16,12),c:S,p:[a,b+.45,c]},{g:new THREE.SphereGeometry(.4,16,12),c:S,p:[a,b+1.15,c]},{g:new THREE.SphereGeometry(.28,16,12),c:S,p:[a,b+1.68,c]},{g:new THREE.ConeGeometry(.07,.35,8),c:0xff7a1a,p:[a,b+1.68,c-.38],r:[-PI/2,0,0]},{g:new THREE.CylinderGeometry(.2,.22,.3,14),c:0x23273a,p:[a,b+2.02,c]},{g:new THREE.CylinderGeometry(.34,.34,.05,14),c:0x23273a,p:[a,b+1.89,c]},{g:new THREE.TorusGeometry(.27,.08,8,18),c:0xd8322a,p:[a,b+1.45,c],r:[PI/2,0,0]});for(const e of [-.1,.1])L.push({g:new THREE.SphereGeometry(.045,8,6),c:0x15182a,p:[a+e,b+1.76,c-.25]});for(const e of [-1,1])L.push({g:new THREE.CylinderGeometry(.03,.04,.8,5),c:D,p:[a+e*.65,b+1.3,c],r:[0,0,-e*1.0]})}
    else for(let i=0;i<3;i++){const q=[.78,.5,.42][i],f=[[0,0],[-.62,.1],[.6,-.1]][i],g=new THREE.DodecahedronGeometry(q,1);L.push({g,c:[0x6d7390,0x7d83a0,0x646a86][i],p:[a+f[0],b+q*.5,c+f[1]],r:[r()*3,r()*3,0],k:[1,.95,.85]},{g:new THREE.SphereGeometry(q*.72,12,8),c:S,p:[a+f[0],b+q*.98,c+f[1]],k:[1,.42,.95]})}}
   else{const m=new THREE.Matrix4().makeRotationY(ry).setPosition(...at(0,o.z));if(o.s==='stam'){L.push({g:new THREE.CylinderGeometry(.34,.38,6.6,14),c:D,p:[0,.32,0],r:[0,0,PI/2],m});for(let i=0;i<6;i++)L.push({g:new THREE.SphereGeometry(.42,10,8),c:S,p:[-2.6+i*1.05,.58,0],k:[1.35,.38,.8],m});for(const e of [-1,1])L.push({g:new THREE.CylinderGeometry(.3,.3,.04,16),c:0xe0b27a,p:[e*3.42,.32,0],r:[0,0,PI/2],m})}
    else{for(const e of [-1,1]){L.push({g:new THREE.CylinderGeometry(.15,.18,3,10),c:D,p:[e*3.3,1.2,0],m},{g:new THREE.SphereGeometry(.24,10,8),c:S,p:[e*3.3,2.72,0],k:[1,.6,1],m})}for(let i=0;i<11;i++)L.push({g:new THREE.BoxGeometry(.6,.62,.16),c:i%2?0xffffff:0xd8322a,p:[-3+i*.6,1.5,0],m});L.push({g:new THREE.BoxGeometry(6.8,.12,.3),c:S,p:[0,1.86,0],m},{g:new THREE.BoxGeometry(6.6,.1,.2),c:D,p:[0,1.17,0],m})}}}
  for(let z=6,i=0;z<this.len+6;z+=13,i++)for(const e of [-1,1]){const [a,b,c]=at(e*4.5,z);L.push({g:new THREE.CylinderGeometry(.05,.05,1.5,6),c:0x2b3044,p:[a,b+.7,c]},{g:new THREE.BoxGeometry(.06,.36,.55),c:e>0?0xd8322a:0x2f7de1,p:[a,b+1.25,c+.28]})}
  // start en finish
  for(const [z,t] of [[2.5,'RODELBAAN'],[this.len,'FINISH']]){const m=new THREE.Matrix4().makeRotationY(atan2(dx(z),1)).setPosition(...at(0,z));for(const e of [-1,1])L.push({g:new THREE.CylinderGeometry(.16,.2,4.6,10),c:D,p:[e*4.1,2,0],m});L.push({g:new THREE.RoundedBoxGeometry(8.9,.95,.3,2,.1),c:0x5a3520,p:[0,4.1,0],m},{g:new THREE.RoundedBoxGeometry(9.1,.24,.6,2,.1),c:S,p:[0,4.66,0],m});const s=WB.sign(t,{w:7,h:.8,bg:'#f6ecd6',fg:'#a5261f'});s.applyMatrix4(new THREE.Matrix4().makeRotationY(PI).setPosition(0,4.1,-.17).premultiply(m));W.scene.add(s)}
  for(let i=0;i*100<L.length;i++)W.mesh(L.slice(i*100,i*100+100));
  const sg=[],sh=new THREE.Shape();for(let i=0;i<10;i++){const a=i*PI/5,q=i%2?.2:.46;sh[i?'lineTo':'moveTo'](sin(a)*q,cos(a)*q)}sg.push(new THREE.ExtrudeGeometry(sh,{depth:.12,bevelSize:.04,bevelThickness:.04,bevelSegments:2}));const M=new THREE.MeshStandardMaterial({color:0xffc62e,emissive:0xd98400,emissiveIntensity:.55,roughness:.3});this.sm=this.ster.map(s=>{const m=new THREE.Mesh(sg[0],M),[a,b,c]=at(s.x,s.z);m.position.set(a,b+.95,c);m.castShadow=true;W.scene.add(m);return m});
  W.bomen(q=>{const z=-35+q()*(this.len+135),a=6.5+q()**1.7*62;return [cx(z)+a*(q()<.55?-1:1),z]},620,r);const e=this.len;
  const vrij=(t,x,z,ry,s)=>W.gebouw(t,cx(z)+x,z,ry,s);vrij('apres',-13,e+13,PI/2+.5,1);vrij('vakwerk',14,e+20,-PI/2-.5,1);vrij('skihut',13,-6,-PI/2,1);
  W.kijkers(26,(i,q)=>{const z=e-9+q()*24,s=i%2?1:-1,x=cx(z)+s*(5.3+q()*2);return [x,z,-s*PI/2]},r);W.kijkers(14,(i,q)=>{const z=12+i*(e-20)/14,s=i%2?1:-1;return [cx(z)+s*5.5,z,-s*PI/2-.6]},r)}
 start(){this.fase='rijd'}
 volgende(){const tt=1.75*this.N.v;return this.obs.find(o=>o.z>this.z-.3&&o.z-this.z<tt)}
 raak(q,ok){if(ok)q.over++;else{q.raak++;q.hit=1.1;q.lag=1;BW.Geluid.bonk();this.W.poef(cx(this.z)+q.px,hAt(cx(this.z)+q.px,this.z)+.4,this.z+.6,26,4)}q.laatst={ok,t:this.t}}
 stap(dt,t){const N=this.N;if(this.fase==='rijd'){this.t+=dt;this.v+=(N.v-this.v)*min(1,dt*1.4);if(this.z>this.len){this.fase='uit'}}else if(this.fase==='uit'){this.v=max(0,this.v-dt*N.v*.55);if(this.v<.2&&!this.af){this.af=true;this.klaar&&this.klaar()}}else this.v=0;
  const z0=this.z;this.z+=this.v*dt;const W=this.W;
  W.volk.begin(W.cam);
  this.riders.forEach((q,i)=>{const I=q.input;if(this.fase==='rijd'||this.fase==='wacht'){q.px+=(-max(-1,min(1,I.x))*2.25-q.px)*(1-Math.exp(-dt/.11))}else q.px+=((this.dubbel?(i?-1:1)*1.1:0)-q.px)*min(1,dt*2);
   if(I.jumpN!==q.jn){q.jn=I.jumpN;if(this.fase!=='uit'&&q.air<0){q.air=0;q.jumpT=this.t;BW.Geluid.hop()}}if(I.duck){if(this.t-q.duckT>.6)BW.Geluid.buk();q.duckT=this.t}
   if(q.air>=0){q.air+=dt/.95;if(q.air>=1){q.air=-1;W.poef(cx(this.z)+q.px,hAt(cx(this.z)+q.px,this.z),this.z,12,2)}}q.y=q.air>=0?1.7*4*q.air*(1-q.air):0;q.hit=max(0,q.hit-dt);q.lag+=((q.hit>.6?1:0)-q.lag)*min(1,dt*3);
   if(this.fase==='rijd'){for(const o of this.obs){if(o.klaar[i]===2||o.z>this.z)continue;if(o.klaar[i]===0){o.klaar[i]=1;o.t=this.t;o.px=o.px||[];o.px[i]=q.px;if(o.x){this.raak(q,o.x.every(x=>abs(x-q.px)>1.02));o.klaar[i]=2;continue}}
     // springen of bukken mag een fractie te laat zijn: camera en TV geven samen al vertraging
     const ok=o.s==='stam'?q.y>.42||this.t-q.jumpT<.3:this.t-q.duckT<.45;if(ok){this.raak(q,true);o.klaar[i]=2}else if(this.t-o.t>.24){this.raak(q,false);o.klaar[i]=2}}
    this.ster.forEach((s,k)=>{if(!s.p[i]&&s.z<=this.z){s.p[i]=1;if(abs(s.x-q.px)<.95&&!this.sm[k].weg){q.ster++;this.sm[k].weg=!0;this.sm[k].visible=false;BW.Geluid.ster();const p=this.sm[k].position;W.ster(p.x,p.y,p.z)}}})}
   const z=this.z-q.lag*1.3,x=cx(z)+q.px,y=hAt(x,z)+q.y,sl=atan2(hAt(x,z)-hAt(x+dx(z)*1,z+1),1),wob=q.hit>0?sin(q.hit*22)*.28*q.hit:0,ry=atan2(dx(z),1)+(-I.x*2.25-q.px)*.22+wob,duck=this.t-q.duckT<.38&&q.air<0,clip=this.fase==='uit'&&this.v<N.v*.7?'whee':q.air>=0?'whee':duck?'duck':'sled';
   W.volk.put('kid',x,y,z,ry,1.3,clip,WB.at('kid',clip,t+i*.3),q.look,sl-(q.air>=0?.25*cos(q.air*PI):0),-(-I.x*2.25-q.px)*.16+wob*.6);
   if(this.v>3&&q.air<0&&Math.random()<dt*40)W.sneeuw.emit({x:x+(Math.random()-.5)*.6,y:y+.1,z:z-.7,vx:(Math.random()-.5)*1.5,vy:.8+Math.random(),vz:this.v*.4,g:4,c:[1,1,1],s:.22,grow:.8,a:.55,life:.55})});
  this.sm.forEach((m,i)=>{if(!m.weg&&abs(m.position.z-this.z)<70)m.rotation.y=t*2.4+i});this.focus.set(cx(this.z+6),by(this.z+6),this.z+6);this.kijk(dt);W.stap(dt,t,this.focus);W.volk.end();BW.Geluid.wind(this.v/N.v*.05)}
 kijk(dt,nu){const c=this.W.cam,m=this.riders.reduce((s,q)=>s+q.px,0)/this.riders.length,b=this.dubbel?6.6:5.6,uit=this.fase==='uit'?1:0,z=this.z-b,k=nu?1:min(1,dt*6),px=cx(z)+m*.55,py=hAt(cx(z),z)+2.75+uit*.6,s=this.shake=max(0,(this.shake||0)-dt*2);for(const q of this.riders)if(q.hit>1)this.shake=.6;
  c.position.x+=(px-c.position.x)*k;c.position.y+=(py-c.position.y)*k;c.position.z=z;c.position.x+=(Math.random()-.5)*s*.25;const f=this.z+7;c.lookAt(cx(f)+m*.25,hAt(cx(f),f)+.75,f);c.fov=52+this.v*.55;c.updateProjectionMatrix()}
 punten(i){const q=this.riders[i],n=this.obs.length;return {score:Math.round(75*q.over/n+25*min(1,q.ster/(this.ster.length*(this.dubbel?.45:.75)))),over:q.over,n,ster:q.ster,sterN:this.ster.length}}
 weg(){BW.Geluid.wind(0);this.W.weg()}};
})();
