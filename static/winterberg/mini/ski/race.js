// Langlauf-race: twee spelers tegelijk op één scherm.
// Besturing staat los van het spel: alles wat een knop kan "drukken" roept Input.emit(speler, knop) aan.
// Bronnen nu: PS5-controller (Gamepad API), toetsenbord, aanraakknoppen. Later: camera/beweging.
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {sin,cos,abs,min,max,PI,atan2,hypot}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const fmt=s=>s.toFixed(1).replace('.',',')+' s';
const TEAMS=[{id:'kahlerasten',name:'Kahler Asten'},{id:'bremberg',name:'Bremberg'},{id:'surenberg',name:'Sürenberg'},{id:'poppenberg',name:'Poppenberg'}];
const TEAM=id=>TEAMS.find(t=>t.id===id);
const PRIZES=['+2 munten','+3 munten','+4 munten','+2 stappen volgende beurt','+3 stappen volgende beurt','Volgende beurt dubbel'];
const KEYS=['x','o','s','t'];// standaard-indeling: knop 0 kruis, 1 rondje, 2 vierkant, 3 driehoek
const KC={x:'#7fa8ff',o:'#ff6f6f',s:'#ff8fd2',t:'#52d6a8'};
const KN={x:'kruis',o:'rondje',s:'vierkant',t:'driehoek'};
function glyph(k){const c=KC[k],w=12;const P={x:`<path d="M22 22L78 78M78 22L22 78" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`,o:`<circle cx="50" cy="50" r="31" fill="none" stroke="${c}" stroke-width="${w}"/>`,s:`<rect x="21" y="21" width="58" height="58" rx="4" fill="none" stroke="${c}" stroke-width="${w}"/>`,t:`<path d="M50 17L84 77H16Z" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`};return `<svg viewBox="0 0 100 100" aria-label="${KN[k]}">${P[k]}</svg>`}

// Vegen: elke knop heeft ook een richting, zoals ze op de controller liggen.
const HOEK={t:0,o:90,x:180,s:270},KV={t:'omhoog',o:'naar rechts',x:'omlaag',s:'naar links'};
const pijl=k=>`<svg viewBox="0 0 100 100" aria-label="${KV[k]}"><path transform="rotate(${HOEK[k]} 50 50)" d="M50 12L86 50H64V88H36V50H14Z" fill="${KC[k]}"/></svg>`;
const veegt=i=>!!Input.slots[i]&&Input.slots[i].type==='touch',typt=i=>!!Input.slots[i]&&Input.slots[i].type==='keys',LET={t:'W',s:'A',x:'S',o:'D'};
// Toetsenbord: laat de toets zelf zien. Links de letter, rechts de pijltjestoets.
const toets=(k,i)=>`<svg viewBox="0 0 100 100" aria-label="${i?'pijl '+KV[k]:'toets '+LET[k]}"><rect x="5" y="5" width="90" height="90" rx="18" fill="#f3e3b5" stroke="${KC[k]}" stroke-width="9"/>${i?`<path transform="rotate(${HOEK[k]} 50 50)" d="M50 22L76 51H60V78H40V51H24Z" fill="#2a1a0f"/>`:`<text x="50" y="72" text-anchor="middle" font-family="Alegreya Sans,system-ui,sans-serif" font-weight="800" font-size="62" fill="#2a1a0f">${LET[k]}</text>`}</svg>`;
const teken=(k,i)=>veegt(i)?pijl(k):typt(i)?toets(k,i):glyph(k);

/* ---------------- geluid ---------------- */
let AC=null;const au=()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){}};
function snd(f,d=.1,type='triangle',v=.05,slide=0){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.03)}catch(e){}}

/* ================= INPUT (los van het spel) ================= */
const Input={
  slots:[null,null],// {type:'pad',index,id} | {type:'keys'} | {type:'touch'}
  listeners:[],prev:{},padBlocked:false,padSeen:false,
  on(fn){this.listeners.push(fn)},
  emit(player,key,src){for(const f of this.listeners)f(player,key,src)},
  slotOfPad(i){return this.slots.findIndex(s=>s&&s.type==='pad'&&s.index===i)},
  assign(slot,src){this.slots[slot]=src;renderPads();if(onSlots)onSlots()},
  free(){return this.slots.findIndex(s=>!s)},
  poll(){let pads=[];try{pads=navigator.getGamepads?[...navigator.getGamepads()]:[]}catch(e){this.padBlocked=true;return}
    for(const p of pads){if(!p)continue;this.padSeen=true;const pv=this.prev[p.index]||(this.prev[p.index]=[]);
      for(let b=0;b<p.buttons.length&&b<17;b++){const on=!!(p.buttons[b]&&p.buttons[b].pressed);if(on&&!pv[b])this.padDown(p,b);pv[b]=on}}},
  padDown(p,b){let sl=this.slotOfPad(p.index);
    if(sl<0){if(b<=3||b===9){const f=this.free();if(f>=0)this.assign(f,{type:'pad',index:p.index,id:p.id});}return}
    if(b<=3)this.emit(sl,KEYS[b],'pad');else if(b===9)this.emit(sl,'start','pad')},
  rumble(slot,ms=140,str=.7){const s=this.slots[slot];if(!s||s.type!=='pad')return;try{const p=navigator.getGamepads()[s.index];p&&p.vibrationActuator&&p.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:str,weakMagnitude:str*.6}).catch(()=>{})}catch(e){}},
  label(slot){const s=this.slots[slot];if(!s)return '';if(s.type==='pad')return /dualsense|054c|playstation|wireless controller/i.test(s.id)?'PS5-controller':'Controller';return s.type==='keys'?(slot?'Toetsenbord: pijltjes':'Toetsenbord: W A S D'):'Vegen op het scherm'}
};
const KB=[{KeyS:'x',KeyD:'o',KeyA:'s',KeyW:'t'},{ArrowDown:'x',ArrowRight:'o',ArrowLeft:'s',ArrowUp:'t'}];
addEventListener('keydown',e=>{if(e.code.startsWith('Arrow'))e.preventDefault();if(e.repeat)return;for(let i=0;i<2;i++){const k=KB[i][e.code];if(!k)continue;if(!Input.slots[i]){Input.assign(i,{type:'keys'});return}if(Input.slots[i].type==='keys')Input.emit(i,k,'keys')}if(e.code==='Enter'||e.code==='Space')Input.emit(-1,'start','keys')});
function renderPads(){for(let i=0;i<2;i++)$('#p'+i).classList.toggle('on',veegt(i)&&(state==='race'||state==='count'))}
// Elke speler veegt op zijn eigen helft van het scherm, tegelijk. Eén veeg is één pas.
for(let i=0;i<2;i++){const el=$('#p'+i),V=new Map();el.innerHTML='<span>Veeg hier</span>';
  el.addEventListener('pointerdown',e=>{e.preventDefault();au();V.set(e.pointerId,[e.clientX,e.clientY]);try{el.setPointerCapture(e.pointerId)}catch(_){}});
  el.addEventListener('pointermove',e=>{const s=V.get(e.pointerId);if(!s)return;const x=e.clientX-s[0],y=e.clientY-s[1];if(hypot(x,y)<34)return;V.delete(e.pointerId);el.classList.add('ok');Input.emit(i,abs(x)>abs(y)?(x>0?'o':'s'):(y>0?'x':'t'),'touch')});
  for(const n of ['pointerup','pointercancel'])el.addEventListener(n,e=>V.delete(e.pointerId))}
let onSlots=null;

/* ================= 3D-WERELD ================= */
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(min(2,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.95;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
$('#stage').appendChild(R.domElement);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x1b2450,45,190);
const cam=new THREE.PerspectiveCamera(48,16/9,.1,900);
function resize(){const w=innerWidth,h=innerHeight;R.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1.4?60:48;cam.updateProjectionMatrix()}addEventListener('resize',resize);resize();
// licht: maan + nachtelijke hemel + warme lantaarns
scene.add(new THREE.HemisphereLight(0x8ea6f0,0x2c3358,.5));
const moon=new THREE.DirectionalLight(0xb8c8ff,.85);moon.position.set(-40,60,30);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);Object.assign(moon.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:200});moon.shadow.bias=-.0005;scene.add(moon,moon.target);
// hemel met noorderlicht en sterren
const sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{T:{value:0}},
  vertexShader:`varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 v;uniform float T;float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  void main(){float y=max(v.y,0.);vec3 c=mix(vec3(.16,.2,.42),vec3(.02,.03,.1),pow(y,.6));
   float a=0.;for(int i=0;i<3;i++){float fi=float(i);float b=sin(v.x*3.+fi*2.1+T*.15+sin(v.z*4.+T*.2)*.8)*.5+.5;float band=exp(-pow((y-.32-fi*.09+sin(v.x*5.+T*.1+fi)*.05)*9.,2.));a+=band*b*(1.-fi*.25);}
   c+=vec3(.15,.95,.6)*a*.55+vec3(.4,.2,.8)*a*a*.25;
   vec3 q=floor(v*260.);float s=step(.9965,h(q))*smoothstep(.0,.25,y);c+=vec3(s)*(.6+.4*sin(T*3.+h(q)*20.));
   gl_FragColor=vec4(c,1.);}`}));scene.add(sky);
const moonDisk=new THREE.Mesh(new THREE.CircleGeometry(9,32),new THREE.MeshBasicMaterial({color:0xfff6d8,fog:false}));moonDisk.position.set(-200,170,-260);moonDisk.lookAt(0,0,0);scene.add(moonDisk);

/* route: lijn langs x met slingers, klim halverwege */
const STEP=2.6,N=34,CLIMB=[14,22];// opdrachten 14..21 zijn bergop (knop rammen)
const LEN=N*STEP;
const zc=x=>7*sin(x*.045)+3*sin(x*.11+1);
const LUT=[];{let d=0,px=0,pz=zc(0);for(let x=0;x<=LEN*1.6;x+=.1){const z=zc(x);d+=hypot(x-px,z-pz);LUT.push([d,x]);px=x;pz=z}}
const xAt=d=>{let lo=0,hi=LUT.length-1;while(hi-lo>1){const m=(lo+hi)>>1;LUT[m][0]<d?lo=m:hi=m}const a=LUT[lo],b=LUT[hi];return lerp(a[1],b[1],clamp((d-a[0])/(b[0]-a[0]||1),0,1))};
const HX=[xAt(CLIMB[0]*STEP),xAt(CLIMB[1]*STEP),xAt(CLIMB[1]*STEP+22)],HH=5;
const hill=x=>x<HX[0]?0:x<HX[1]?HH*sm((x-HX[0])/(HX[1]-HX[0])):HH*(1-sm((x-HX[1])/(HX[2]-HX[1])));
function H(x,z){const dz=abs(z-zc(x)),side=max(0,dz-13);return hill(x)+1.1*sin(x*.06+z*.03+1)*min(1,dz/9)+side*side*.011+2.2*sin(x*.13)*cos(z*.11)*min(1,side/12)}
function at(d,off=0){if(d<0){const a0=at(0,0),px=a0.x+a0.tx*d+a0.tz*off,pz=a0.z+a0.tz*d-a0.tx*off;return{x:px,z:pz,y:H(px,pz),tx:a0.tx,tz:a0.tz}}const x=xAt(d),x2=xAt(d+.5);const z=zc(x),z2=zc(x2);let tx=x2-x,tz=z2-z;const l=hypot(tx,tz)||1;tx/=l;tz/=l;const px=x+tz*off,pz=z-tx*off;return{x:px,z:pz,y:H(px,pz),tx,tz}}
// terrein
{const S=360,g=new THREE.PlaneGeometry(S,S,200,200);g.rotateX(-PI/2);g.translate(LEN/2,0,0);const p=g.attributes.position,col=[];const c1=new THREE.Color(0xe6ecfb),c2=new THREE.Color(0xc3cfea);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=H(x,z);p.setY(i,y);const k=clamp(abs(z-zc(x))/40,0,1);const c=c1.clone().lerp(c2,k*.6+.2*sin(x*.3+z*.2)**2);col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));m.receiveShadow=true;scene.add(m)}
// loipe: aangestampte strook met vier sporen
function ribbon(off,w,color,lift,from=-8,to=LEN+14){const pts=[],idx=[];let n=0;for(let d=from;d<=to;d+=.6){for(const s of[-1,1]){const a=at(d,off+s*w/2);pts.push(a.x,a.y+lift,a.z)}if(n)idx.push(2*n-2,2*n-1,2*n,2*n-1,2*n+1,2*n);n++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2-lift*20}));m.receiveShadow=true;scene.add(m);return m}
ribbon(0,6.2,0xe3eaf8,.05);for(const L of[-1.5,1.5])for(const s of[-.17,.17])ribbon(L+s,.09,0x9db0d4,.08);
// bomen (instanced): sparren met sneeuw
const rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
{const parts=[],snow=[];const tr=new THREE.CylinderGeometry(.18,.24,1.4,6);tr.translate(0,.7,0);
 const cone=(r,h,y)=>{const c=new THREE.ConeGeometry(r,h,8);c.translate(0,y+h/2,0);return c};
 const merge=gs=>{const pos=[],nor=[];for(const g0 of gs){const g=g0.toNonIndexed();pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g};
 const G=merge([cone(2,2.6,1),cone(1.6,2.3,2.6),cone(1.15,2,4),cone(.7,1.7,5.3)]),Sn=merge([cone(1.25,.9,2.7),cone(.95,.8,4.2),cone(.55,.8,5.6),cone(.3,.6,6.4)]);
 const pos=[];for(let i=0;i<1400&&pos.length<520;i++){const x=-60+rnd()*(LEN+140),z=-120+rnd()*240;if(abs(z-zc(x))<7.5)continue;if(x>LEN-4&&x<LEN+18&&z-zc(x)<-6&&z-zc(x)>-22)continue;pos.push([x,z,.7+rnd()*.8,rnd()*6])}
 const im=new THREE.InstancedMesh(G,new THREE.MeshStandardMaterial({color:0x1f4a3c,roughness:.85}),pos.length),is=new THREE.InstancedMesh(Sn,new THREE.MeshStandardMaterial({color:0xf3f7ff,roughness:.8}),pos.length),it=new THREE.InstancedMesh(tr,new THREE.MeshStandardMaterial({color:0x4a2f1b}),pos.length);
 const o=new THREE.Object3D(),col=new THREE.Color();pos.forEach(([x,z,s,r],i)=>{o.position.set(x,H(x,z)-.1,z);o.rotation.set(0,r,0);o.scale.set(s,s*(.9+rnd()*.3),s);o.updateMatrix();im.setMatrixAt(i,o.matrix);is.setMatrixAt(i,o.matrix);it.setMatrixAt(i,o.matrix);col.setHSL(.42+rnd()*.06,.35,.18+rnd()*.08);im.setColorAt(i,col)});
 for(const m of[im,is,it]){m.castShadow=true;m.receiveShadow=true;scene.add(m)}}
// lantaarns langs de loipe
const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,230,170,1)');g.addColorStop(.35,'rgba(255,200,120,.45)');g.addColorStop(1,'rgba(255,190,110,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
{const post=new THREE.MeshStandardMaterial({color:0x2b2b33,roughness:.6}),bulb=new THREE.MeshBasicMaterial({color:0xffe2a0});
 for(let d=-4,i=0;d<LEN+10;d+=13,i++){const a=at(d,(i%2?1:-1)*3.6);const g=new THREE.Group();g.position.set(a.x,a.y,a.z);
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,3.2,6),post);p.position.y=1.6;p.castShadow=true;g.add(p);
  const b=new THREE.Mesh(new THREE.BoxGeometry(.32,.38,.32),bulb);b.position.y=3.35;g.add(b);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.setScalar(3.4);s.position.y=3.35;g.add(s);scene.add(g)}
 // twee echte lampen dicht bij start en finish
 for(const d of[0,LEN]){const a=at(d,0),l=new THREE.PointLight(0xffc77a,1.4,26,2);l.position.set(a.x,a.y+4,a.z);scene.add(l)}}
// start- en finishboog
function banner(text,d,color){const a=at(d,0),g=new THREE.Group();g.position.set(a.x,a.y,a.z);g.rotation.y=atan2(a.tx,a.tz)+PI;
  const wood=new THREE.MeshStandardMaterial({color:0x4d2f1b,roughness:.8});for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,4.6,8),wood);p.position.set(s*3.4,2.3,0);p.castShadow=true;g.add(p)}
  const c=document.createElement('canvas');c.width=1024;c.height=160;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,1024,160);x.strokeStyle='#e8c46a';x.lineWidth=14;x.strokeRect(7,7,1010,146);x.fillStyle='#f3e3b5';x.font='800 108px "Alegreya SC", Georgia, serif';x.textAlign='center';x.textBaseline='middle';x.fillText(text,512,86);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;const b=new THREE.Mesh(new THREE.PlaneGeometry(7,1.1),new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,roughness:.7}));b.position.y=4.1;g.add(b);scene.add(g);arches.push(g);return t}
const arches=[];
let bannerTex=[];
// gebouwen uit de losse modellen: langlaufclub (skihut) bij de finish, vakwerkhuizen bij de start
const blds=[];
function place(type,d,off,turn=0,scale=1.05){if(!WB.building)return;const b=WB.building(type,{scale});const a=at(d,off);b.group.position.set(a.x,a.y-.05,a.z);b.group.rotation.y=atan2(a.tx,a.tz)+turn;scene.add(b.group);blds.push(b);return b}
place('skihut',LEN+6,-13,PI/2);place('vakwerk',-10,19,-PI/2);place('vakwerk',-18,-20,PI/2);place('apres',LEN+4,15,-PI/2,.95);place('vakwerk',CLIMB[1]*STEP+4,-19,PI/2,.95);
const SMOKE=WB.particles(scene,160,false);
const volk=WB.crowd(scene,{near:60,capHi:60,cap:200});
// publiek
const crowd=[];{const R2=(()=>{let s=21;return()=>(s=(s*16807)%2147483647)/2147483647})();
 for(let i=0;i<16;i++){const d=LEN-4+R2()*10,side=R2()<.5?-1:1,a=at(d,side*(5.2+R2()*2.2));crowd.push({k:R2()<.25?'kid':'walker',x:a.x,y:a.y,z:a.z,ry:atan2(-side*a.tz,side*a.tx)+(R2()-.5)*.6,clip:'cheer',ph:R2()*3,look:WB.look(R2()<.25?'kid':'walker',R2)})}
 for(let i=0;i<4;i++){const d=CLIMB[0]*STEP+R2()*20,side=R2()<.5?-1:1,a=at(d,side*(6.5+R2()*1.5));crowd.push({k:'walker',x:a.x,y:a.y,z:a.z,ry:atan2(-side*a.tz,side*a.tx),clip:R2()<.5?'wave':'cheer',ph:R2()*3,look:WB.look('walker',R2)})}
 crowd.forEach(c=>{if(c.k==='kid'&&!WB.clips.kid.cheer)c.clip='idle'});
 const a=at(1.5,5.2);crowd.push({k:'ranger',x:a.x,y:a.y,z:a.z,ry:atan2(a.tz,-a.tx),clip:'point',ph:0,look:WB.look('ranger')})}
const rings=[0xff5a4a,0x5aa0ff].map(c=>{const m=new THREE.Mesh(new THREE.RingGeometry(.55,.85,32),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false,toneMapped:false}));m.rotation.x=-PI/2;m.visible=false;scene.add(m);return m});
const clipOk=(k,c)=>WB.clips[k]&&WB.clips[k][c]?c:'idle';

/* ================= SPEL ================= */
let state='setup',S={a:null,b:null,prize:'+3 stappen volgende beurt',seed:1};
let seq=[],P=[],clock=0,cd=0,winner=null,endT=0,T=0;
function makeSeq(seed){let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;const out=[];let prev='';for(let i=0;i<N;i++){let k;do k=KEYS[(r()*4)|0];while(k===prev);prev=k;out.push({b:k,n:i>=CLIMB[0]&&i<CLIMB[1]?4:1})}return out}
function newPlayers(){const looks=[WB.look('skier',Math.random,{jas:0xd23a2e,muts:0xffffff,spul:0xf5b52e}),WB.look('skier',Math.random,{jas:0x2f6fd0,muts:0xffffff,spul:0xe8e2d0})];
  P=[0,1].map(i=>({i:0,m:0,d:0,target:0,lock:0,done:false,time:0,u:0,look:looks[i],off:i?-1.5:1.5,fallT:0,team:TEAM(i?S.b:S.a),pop:0,bad:0}))}
Input.on((pl,k)=>{if(k==='start'){if(state==='setup'&&canStart())go();else if(state==='done')rematch();return}if(state!=='race')return;const p=P[pl];if(!p||p.done||p.lock>0)return;const it=seq[p.i];
  if(k===it.b){p.m++;p.target+=STEP/it.n;p.pop=.18;snd(it.n>1?300+p.m*60:520+p.i*12,.07,'triangle',.05);if(p.m>=it.n){p.i++;p.m=0;if(p.i>=N){p.done=true;p.time=clock;snd(880,.3,'triangle',.07);if(!winner){winner=p;endT=7}}}}
  else{p.lock=.9;p.fallT=0;p.bad=.35;snd(130,.25,'sawtooth',.05,.6);Input.rumble(pl)}
  hud()});
function canStart(){return S.a&&S.b&&S.a!==S.b&&Input.slots[0]&&Input.slots[1]}
function go(){au();camInit=false;$('#ov').hidden=true;S.seed=(Math.random()*2e9|0)+1;seq=makeSeq(S.seed);newPlayers();winner=null;clock=0;cd=3.99;state='count';renderPads();hud();snd(440,.12,'square',.04)}
function rematch(){go()}
const B0=$('#b0'),B1=$('#b1'),BB=[B0,B1];
function hud(){for(let i=0;i<2;i++){const p=P[i];if(!p)continue;const el=$(i?'#hr':'#hl');el.querySelector('img').src=`a/t-${p.team.id}.png`;el.querySelector('b').textContent=p.team.name;el.querySelector('s').style.width=(p.i/N*100)+'%';
  const bb=BB[i];if(p.done){bb.innerHTML=`<div class="tag">Finish! ${fmt(p.time)}</div>`;bb.style.setProperty('--c','#e8c46a');continue}
  const it=seq[p.i];if(!it)continue;const nx=seq.slice(p.i+1,p.i+3);
  bb.innerHTML=`<div class="ring" style="--c:${KC[it.b]}">${teken(it.b,i)}</div><div class="tag">${p.lock>0?'Uitgegleden!':it.n>1?`Bergop! ${it.n-p.m}× ${veegt(i)?'vegen':'rammen'}`:`pas ${p.i+1}/${N}`}</div>${nx.length?`<div class="next">${nx.map(n=>`<span>${teken(n.b,i)}</span>`).join('')}</div>`:''}`;
  bb.classList.toggle('bad',p.lock>0);bb.classList.remove('pop');if(p.pop>0){void bb.offsetWidth;bb.classList.add('pop')}}}

/* ---------- schermen ---------- */
const ov=$('#ov');
function vSetup(){state='setup';ov.hidden=false;for(const b of BB)b.innerHTML='';
  const tb=(k,other)=>TEAMS.map(t=>`<button class="tm" data-act="${k}" data-id="${t.id}" aria-pressed="${S[k]===t.id}" ${other===t.id?'disabled':''}><img src="a/t-${t.id}.png" alt="">${t.name}</button>`).join('');
  const slot=i=>{const s=Input.slots[i];return s?`<div class="slot ok"><b>${esc(Input.label(i))}${s.type==='pad'?' verbonden':''}</b><small>${s.type==='pad'?'Druk op de knop die boven je skiër verschijnt':s.type==='touch'?`Veeg op de ${i?'rechter':'linker'} helft in de richting van de pijl`:`Druk op de ${i?'pijltjestoets':'letter'} die boven je skiër verschijnt`}</small><div class="alt"><button data-act="unslot" data-id="${i}">Ontkoppelen</button></div></div>`
    :`<div class="slot"><b>Kies de besturing</b><div class="alt"><button data-act="keys" data-id="${i}">${i?'Toetsenbord: pijltjes':'Toetsenbord: W A S D'}</button><button data-act="touch" data-id="${i}">Vegen op het scherm</button></div><small>Met een controller: druk op ✕</small></div>`};
  ov.innerHTML=`<div class="card"><p class="kick">Langlaufclub · 1 tegen 1 · tegelijk</p><h1>Langlauf-race</h1>
  <p>Boven je skiër staat steeds een toets, knop of pijl. Elke goede druk of veeg is een pas. Bergop moet het een paar keer achter elkaar. Bij een fout val je even. Wie het eerst over de finish is, wint.</p>
  ${Input.padBlocked?'<div class="warn">Controllers worden op deze pagina geblokkeerd. Open Mini-games in een gewoon tabblad van Chrome of Safari.</div>':''}
  <div class="cols"><div class="side l"><h2>Links (rode skiër)</h2><div class="tms">${tb('a',S.b)}</div>${slot(0)}</div><div class="side r"><h2>Rechts (blauwe skiër)</h2><div class="tms">${tb('b',S.a)}</div>${slot(1)}</div></div>
  <div class="chips">${PRIZES.map(p=>`<button class="chip" data-act="prize" data-id="${esc(p)}" aria-pressed="${S.prize===p}">${esc(p)}</button>`).join('')}</div>
  <div class="legend"${Input.slots.some(s=>s&&s.type==='pad')?'':' hidden'}>${KEYS.map(k=>`<span>${glyph(k)} ${KN[k]}</span>`).join('')}</div>
  <div class="row"><a class="btn g" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">Terug</a><button class="btn" data-act="go" ${canStart()?'':'disabled'}>Start de race</button></div></div>`}
onSlots=()=>{if(state==='setup')vSetup()};
function vDone(){state='done';const [a,b]=P;const w=winner,l=w===a?b:a;
  const row=p=>`<div class="${p===w?'win':''}"><img src="a/t-${p.team.id}.png" alt=""><span>${esc(p.team.name)}</span><span>${p.done?fmt(p.time):'niet binnen'}</span></div>`;
  ov.hidden=false;ov.innerHTML=`<div class="card"><p class="kick">Langlauf-race · uitslag</p><h1>${esc(w.team.name)} wint!</h1><div class="res">${row(a)}${row(b)}</div>
  <div class="prize"><b>${esc(S.prize)}</b>voor ${esc(w.team.name)}. ${esc(l.team.name)} krijgt niets.</div>
  <div class="row"><button class="btn g" data-act="setup">Andere teams</button><button class="btn" data-act="go">Revanche (Options)</button></div></div>`;
  [880,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.25,'triangle',.06),i*140))}
ov.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;au();const a=b.dataset.act,id=b.dataset.id;
  if(a==='a'||a==='b'){S[a]=id;vSetup()}else if(a==='prize'){S.prize=id;vSetup()}
  else if(a==='touch')Input.assign(+id,{type:'touch'});else if(a==='keys')Input.assign(+id,{type:'keys'});else if(a==='unslot'){Input.slots[+id]=null;vSetup()}
  else if(a==='go'){if(canStart())go()}else if(a==='setup')vSetup()});

/* ---------- camera en lus ---------- */
const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();let camInit=false;
const tmp=new THREE.Vector3();
function frame(now){requestAnimationFrame(frame);const dt=min(.05,(now-(frame.l||now))/1000);frame.l=now;T+=dt;
  Input.poll();
  if(state==='count'){const b=Math.ceil(cd);cd-=dt;const a=Math.ceil(cd);if(a!==b&&a>0)snd(440,.12,'square',.04);if(cd<=0){state='race';snd(880,.25,'square',.06);renderPads()}}
  if(state==='race'){clock+=dt;if(winner){endT-=dt;if(endT<=0||P.every(p=>p.done)){state='end';endT=1.2}}}
  if(state==='end'){endT-=dt;if(endT<=0){renderPads();vDone()}}
  // spelers
  for(const p of P){if(p.lock>0){p.lock-=dt;p.fallT+=dt;if(p.lock<=0)hud()}p.pop=max(0,p.pop-dt);p.bad=max(0,p.bad-dt);const gap=p.target-p.d;const v=min(gap*5,13);p.d+=v*dt;if(p.done&&gap<.3)p.target+=dt*2.5;p.u+=v*dt/2.4}
  // camera
  const mid=P.length?(P[0].d+P[1].d)/2:0,spread=P.length?min(16,abs(P[0].d-P[1].d)):0,a=at(mid,0),ah=at(mid+10,0);
  const back=8.5+spread*.6,hgt=4.6+spread*.38;
  let mx=a.x,my=a.y,mz=a.z;if(P.length){const q0=at(P[0].d,P[0].off),q1=at(P[1].d,P[1].off);mx=(q0.x+q1.x)/2;my=(q0.y+q1.y)/2;mz=(q0.z+q1.z)/2}
  tmp.set(mx-a.tx*back,my+hgt,mz-a.tz*back);const lookT=new THREE.Vector3(mx+a.tx*4,my+1,mz+a.tz*4);
  if(state==='setup'){const k=T*.08;tmp.set(a.x+6+cos(k)*11,a.y+8,a.z+sin(k)*9)}
  if(!camInit){camPos.copy(tmp);camLook.set(ah.x,ah.y+1,ah.z);camInit=true}
  camPos.lerp(tmp,1-Math.exp(-dt*3));camLook.lerp(state==='setup'?new THREE.Vector3(a.x,a.y+1,a.z):lookT,1-Math.exp(-dt*3));cam.position.copy(camPos);cam.lookAt(camLook);
  for(const g of arches)g.visible=g.position.distanceTo(cam.position)>6;
  moon.position.set(camLook.x-40,camLook.y+60,camLook.z+30);moon.target.position.copy(camLook);
  sky.material.uniforms.T.value=T;sky.position.copy(cam.position);
  // mensen
  volk.begin(cam);
  for(const c of crowd){const cl=clipOk(c.k,c.clip),go2=winner||c.k==='ranger'||c.clip==='wave'?cl:clipOk(c.k,'idle');volk.put(c.k,c.x,c.y,c.z,c.ry,1,go2,WB.at(c.k,go2,T+c.ph),c.look)}
  P.forEach((p,i)=>{const q=at(p.d,p.off),ry=atan2(q.tx,q.tz);let clip='idle',u=WB.at('skier','idle',T+i);
    if(p.lock>0){clip='fall';u=clamp(p.fallT/.9,0,1)}else if(p.done&&p.target-p.d<1){clip=p===winner?'cheer':'idle';u=WB.at('skier',clip,T)}else if(p.target-p.d>.05||state==='race'&&p.d>0&&p.target-p.d>.01){clip='loipe';u=((p.u%1)+1)%1}
    volk.put('skier',q.x,q.y,q.z,ry,1.05,clip,u,p.look);
    rings[i].visible=true;rings[i].position.set(q.x,q.y+.1,q.z);rings[i].scale.setScalar(1+.12*sin(T*5));
    // bubbel boven het hoofd
    tmp.set(q.x,q.y+2.6,q.z).project(cam);const el=BB[i];const u0=min(innerWidth/100,innerHeight*.0178),sx0=(tmp.x*.5+.5)*innerWidth,sx=i?max(innerWidth/2+u0*6,sx0):min(innerWidth/2-u0*6,sx0),sy=clamp((-tmp.y*.5+.5)*innerHeight,u0*24,innerHeight-u0*2);el.style.transform=`translate(${sx}px,${sy}px) translate(-50%,-100%)`;el.style.opacity=(state==='race'||state==='end'||state==='count')&&tmp.z<1?1:0});
  volk.end();
  for(const b of blds)b.update&&b.update(dt,T,true,{smoke:SMOKE});SMOKE.step(dt);
  if(state==='race'||state==='end')$('#clock').textContent=fmt(winner&&state==='end'?winner.time:clock);
  const big=$('#big');if(state==='count'){big.textContent=Math.ceil(cd);big.style.opacity=1}else if(state==='race'&&clock<.7){big.textContent='Start!';big.style.opacity=1-clock/.7}else big.style.opacity=0;
  $('#hud').style.visibility=state==='setup'||state==='done'?'hidden':'visible';
  R.render(scene,cam)}
window.__race={dbg:()=>({cam:cam.position.toArray().map(v=>+v.toFixed(1)),look:camLook.toArray().map(v=>+v.toFixed(1)),p:P.map(p=>{const q=at(p.d,p.off);return [+p.d.toFixed(1),+q.x.toFixed(1),+q.y.toFixed(1),+q.z.toFixed(1)]})}),Input,get P(){return P},get state(){return state},get seq(){return seq},S};
document.fonts&&document.fonts.load('800 40px "Alegreya SC"').then(()=>{bannerTex.push(banner('START',0,'#8a2a1f'),banner('ZIEL',LEN,'#8a2a1f'))}).catch(()=>{});
const boot=d=>{if(d&&d.a)Object.assign(S,{a:d.a,b:d.b,prize:d.prize||S.prize});vSetup();$('#load').remove();requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>({a:S.a,b:S.b,prize:S.prize}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}
