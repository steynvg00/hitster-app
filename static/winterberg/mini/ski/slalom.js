// Parallelslalom: twee skiërs tegelijk naast elkaar, gedeeld scherm, gezien door de ogen van de skiër (links rood, rechts blauw).
// Besturing staat los van het spel: Input.axis(speler) = sturen (-1 links .. 1 rechts), Input.held(speler) = hurken (sneller, stuurt minder).
// Later kan beweging (telefoon of camera) sturen via Input.extAx[speler] en Input.extTuck[speler].
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {sin,cos,abs,min,max,PI,atan2,hypot,atan}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const fmt=s=>s.toFixed(1).replace('.',',')+' s';
const TEAMS=[{id:'kahlerasten',name:'Kahler Asten'},{id:'bremberg',name:'Bremberg'},{id:'surenberg',name:'Sürenberg'},{id:'poppenberg',name:'Poppenberg'}];
const TEAM=id=>TEAMS.find(t=>t.id===id);
const PRIZES=['+2 munten','+3 munten','+4 munten','+2 stappen volgende beurt','+3 stappen volgende beurt','Volgende beurt dubbel'];
const XG='<svg viewBox="0 0 100 100"><path d="M22 22L78 78M78 22L22 78" stroke="#7fa8ff" stroke-width="12" stroke-linecap="round"/></svg>';
const AR=d=>`<svg viewBox="0 0 100 100"><path d="${d<0?'M66 18L30 50L66 82':'M34 18L70 50L34 82'}" fill="none" stroke="#f3e3b5" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------------- geluid ---------------- */
let AC=null;const au=()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){}};
function snd(f,d=.1,type='triangle',v=.05,slide=0){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.03)}catch(e){}}

/* ================= INPUT (los van het spel) ================= */
const Input={
  slots:[null,null],listeners:[],prev:{},padBlocked:false,keyAx:[0,0],touchAx:[0,0],touchX:[false,false],extAx:[null,null],extTuck:[null,null],
  on(fn){this.listeners.push(fn)},emit(p,k,src){for(const f of this.listeners)f(p,k,src)},
  slotOfPad(i){return this.slots.findIndex(s=>s&&s.type==='pad'&&s.index===i)},
  assign(slot,src){this.slots[slot]=src;renderPads();onSlots&&onSlots()},free(){return this.slots.findIndex(s=>!s)},
  pads(){try{return navigator.getGamepads?[...navigator.getGamepads()]:[]}catch(e){this.padBlocked=true;return[]}},
  poll(){for(const p of this.pads()){if(!p)continue;const pv=this.prev[p.index]||(this.prev[p.index]=[]);for(let b=0;b<p.buttons.length&&b<17;b++){const on=!!(p.buttons[b]&&p.buttons[b].pressed);if(on&&!pv[b])this.padDown(p,b);pv[b]=on}}},
  padDown(p,b){const sl=this.slotOfPad(p.index);if(sl<0){if(b<=3||b===9){const f=this.free();if(f>=0)this.assign(f,{type:'pad',index:p.index,id:p.id})}return}
    if(b===0)this.emit(sl,'x','pad');else if(b===9)this.emit(sl,'start','pad')},
  // sturen: stick, pijltjes (d-pad), L1/R1, toetsen of aanraakknoppen; later ook beweging (extAx)
  axis(slot){if(this.extAx[slot]!=null)return clamp(this.extAx[slot],-1,1);const s=this.slots[slot];if(!s)return 0;
    if(s.type==='pad'){const p=this.pads()[s.index];if(!p)return 0;let a=p.axes[0]||0;if(abs(a)<.12)a=0;const B=i=>p.buttons[i]&&p.buttons[i].pressed;if(B(14)||B(4))a=-1;if(B(15)||B(5))a=1;return a}
    return s.type==='keys'?this.keyAx[slot]:this.touchAx[slot]},
  held(slot){if(this.extTuck[slot]!=null)return !!this.extTuck[slot];const s=this.slots[slot];if(!s)return false;
    if(s.type==='pad'){const p=this.pads()[s.index];if(!p)return false;const B=i=>p.buttons[i]&&p.buttons[i].pressed;return B(0)||B(7)}
    if(s.type==='keys'){for(const c of held[slot])if(KB[slot][c]==='x')return true;return false}return this.touchX[slot]},
  rumble(slot,ms=140,str=.7){const s=this.slots[slot];if(!s||s.type!=='pad')return;try{const p=navigator.getGamepads()[s.index];p&&p.vibrationActuator&&p.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:str,weakMagnitude:str*.6}).catch(()=>{})}catch(e){}},
  label(slot){const s=this.slots[slot];if(!s)return '';if(s.type==='pad')return /dualsense|054c|playstation|wireless controller/i.test(s.id)?'PS5-controller':'Controller';return s.type==='keys'?(slot?'Toetsenbord: pijltjes':'Toetsenbord: A S D'):'Aanraakknoppen'}
};
const KB=[{KeyA:-1,KeyD:1,KeyS:'x'},{ArrowLeft:-1,ArrowRight:1,ArrowDown:'x'}],held=[new Set(),new Set()];
function keyAx(i){let a=0;for(const c of held[i]){const v=KB[i][c];if(typeof v==='number')a+=v}Input.keyAx[i]=clamp(a,-1,1)}
addEventListener('keydown',e=>{if(e.code.startsWith('Arrow'))e.preventDefault();if(e.repeat)return;for(let i=0;i<2;i++){const v=KB[i][e.code];if(v===undefined)continue;if(!Input.slots[i]){Input.assign(i,{type:'keys'});return}if(Input.slots[i].type!=='keys')continue;held[i].add(e.code);keyAx(i);if(v==='x')Input.emit(i,'x','keys')}if(e.code==='Enter')Input.emit(-1,'start','keys')});
addEventListener('keyup',e=>{for(let i=0;i<2;i++){if(held[i].delete(e.code))keyAx(i)}});
function renderPads(){for(let i=0;i<2;i++){const el=$('#p'+i),on=Input.slots[i]&&Input.slots[i].type==='touch';el.classList.toggle('on',on&&(state==='race'||state==='count'));if(!el.childElementCount)el.innerHTML=`<button data-k="L" style="--c:#c9a24f" aria-label="links">${AR(-1)}</button><button data-k="x" style="--c:#7fa8ff" aria-label="hurken">${XG}</button><button data-k="R" style="--c:#c9a24f" aria-label="rechts">${AR(1)}</button>`}}
for(let i=0;i<2;i++){const el=$('#p'+i),tp=new Map(),upd=()=>{let a=0;for(const k of tp.values())a+=k==='L'?-1:k==='R'?1:0;Input.touchAx[i]=clamp(a,-1,1)};
  el.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-k]');if(!b)return;e.preventDefault();au();try{el.setPointerCapture(e.pointerId)}catch(_){}tp.set(e.pointerId,b.dataset.k);if(b.dataset.k==='x')Input.emit(i,'x','touch');upd()});
  const off=e=>{tp.delete(e.pointerId);upd()};el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off)}
let onSlots=null;

/* ================= 3D-WERELD ================= */
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(min(2,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.95;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
$('#stage').appendChild(R.domElement);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x1b2450,40,200);
const cams=[0,1].map(()=>new THREE.PerspectiveCamera(72,1,.05,900)),overview=new THREE.PerspectiveCamera(50,16/9,.1,900);
let W=1,Hh=1;function resize(){W=innerWidth;Hh=innerHeight;R.setSize(W,Hh);for(const c of cams){c.aspect=(W/2)/Hh;c.fov=c.aspect<.9?84:72;c.updateProjectionMatrix()}overview.aspect=W/Hh;overview.updateProjectionMatrix()}addEventListener('resize',resize);resize();
scene.add(new THREE.HemisphereLight(0x8ea6f0,0x2c3358,.5));
const moon=new THREE.DirectionalLight(0xb8c8ff,.85);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);Object.assign(moon.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:260});moon.shadow.bias=-.0005;scene.add(moon,moon.target);
const sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{T:{value:0}},
  vertexShader:`varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 v;uniform float T;float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  void main(){float y=max(v.y,0.);vec3 c=mix(vec3(.16,.2,.42),vec3(.02,.03,.1),pow(y,.6));
   float a=0.;for(int i=0;i<3;i++){float fi=float(i);float b=sin(v.x*3.+fi*2.1+T*.15+sin(v.z*4.+T*.2)*.8)*.5+.5;float band=exp(-pow((y-.32-fi*.09+sin(v.x*5.+T*.1+fi)*.05)*9.,2.));a+=band*b*(1.-fi*.25);}
   c+=vec3(.15,.95,.6)*a*.55+vec3(.4,.2,.8)*a*a*.25;vec3 q=floor(v*260.);float s=step(.9965,h(q))*smoothstep(.0,.25,y);c+=vec3(s)*(.6+.4*sin(T*3.+h(q)*20.));gl_FragColor=vec4(c,1.);}`}));scene.add(sky);

/* ================= PISTE ================= */
// de piste loopt naar -z en daalt; twee banen naast elkaar, links (rood) en rechts (blauw)
const SLOPE=.27,LEN=510,LANE=7.5,HALF=14.5,NG=22,GW=2.4;// GW = halve poortbreedte
const cx=z=>6*sin(z*.0075)+2.5*sin(z*.019+1);
const H=(x,z)=>{const d=abs(x-cx(z));const rough=d>HALF+2?(1.4*sin(x*.07+1)*cos(z*.05)+.6*sin(x*.19+z*.11))*min(1,(d-HALF-2)/8):0;return SLOPE*z+rough+max(0,d-HALF-6)*.08};
const laneX=(i,z)=>cx(z)+(i?LANE:-LANE);
// grond: geprepareerde piste (licht, ribbels) en verse sneeuw ernaast
{const g=new THREE.PlaneGeometry(200,LEN+260,140,420);g.rotateX(-PI/2);g.translate(0,0,-LEN/2);const p=g.attributes.position,col=[],a=new THREE.Color(0xe9eefc),b=new THREE.Color(0xcfd9f2),f=new THREE.Color(0xdfe6f8),c=new THREE.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,H(x,z));const d=abs(x-cx(z));if(d<HALF+1){c.copy(a).lerp(b,.35+.35*(sin(x*9.5)*.5+.5))}else c.copy(f).lerp(b,.3*sin(x*.3+z*.2)**2);col.push(c.r,c.g,c.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));m.receiveShadow=true;scene.add(m)}
// bomen naast de piste
{let s=17;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 const cone=(r,h,y)=>{const c=new THREE.ConeGeometry(r,h,8);c.translate(0,y+h/2,0);return c.toNonIndexed()};
 const merge=gs=>{const pos=[],nor=[];for(const g of gs){pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g};
 const G=merge([cone(2,2.6,1),cone(1.6,2.3,2.6),cone(1.15,2,4),cone(.7,1.7,5.3)]),Sn=merge([cone(1.25,.9,2.7),cone(.95,.8,4.2),cone(.55,.8,5.6),cone(.3,.6,6.4)]),tr=new THREE.CylinderGeometry(.18,.24,1.4,6).translate(0,.7,0);
 const pos=[];for(let i=0;i<4000&&pos.length<800;i++){const x=-95+rnd()*190,z=60-rnd()*(LEN+180);if(abs(x-cx(z))<HALF+5)continue;pos.push([x,z,.7+rnd()*.9,rnd()*6])}
 const im=new THREE.InstancedMesh(G,new THREE.MeshStandardMaterial({color:0x1f4a3c,roughness:.85}),pos.length),is=new THREE.InstancedMesh(Sn,new THREE.MeshStandardMaterial({color:0xf3f7ff,roughness:.8}),pos.length),it=new THREE.InstancedMesh(tr,new THREE.MeshStandardMaterial({color:0x4a2f1b}),pos.length);
 const o=new THREE.Object3D(),col=new THREE.Color();pos.forEach(([x,z,sc,r],i)=>{o.position.set(x,H(x,z)-.1,z);o.rotation.set(0,r,0);o.scale.set(sc,sc,sc);o.updateMatrix();im.setMatrixAt(i,o.matrix);is.setMatrixAt(i,o.matrix);it.setMatrixAt(i,o.matrix);col.setHSL(.42+rnd()*.06,.35,.18+rnd()*.08);im.setColorAt(i,col)});
 for(const m of[im,is,it]){m.castShadow=true;m.receiveShadow=true;scene.add(m)}}
// netten: oranje buitennetten en een blauw/rood middennet tussen de banen
const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,230,170,1)');g.addColorStop(.35,'rgba(255,200,120,.45)');g.addColorStop(1,'rgba(255,190,110,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
function ribbon(fx,h,y0,mat,step=3){const pos=[],uv=[],idx=[];let n=0;for(let z=8;z>=-LEN-20;z-=step){const x=fx(z),y=H(x,z);pos.push(x,y+y0,z,x,y+y0+h,z);uv.push(-z/1.2,0,-z/1.2,h/1.2);if(n)idx.push(2*n-2,2*n-1,2*n,2*n-1,2*n+1,2*n);n++}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);scene.add(m);return m}
{const nt=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.moveTo(0,0);x.lineTo(64,64);x.moveTo(64,0);x.lineTo(0,64);x.stroke();x.lineWidth=8;x.beginPath();x.moveTo(0,4);x.lineTo(64,4);x.stroke();const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
 const net=new THREE.MeshStandardMaterial({color:0xff6a1a,roughness:.7,side:THREE.DoubleSide,alphaMap:nt,transparent:true,alphaTest:.3,emissive:0x501800});
 for(const sg of[-1,1])ribbon(z=>cx(z)+sg*(HALF+.4),1.1,.05,net);
 ribbon(z=>cx(z),.55,.05,new THREE.MeshStandardMaterial({color:0x7d8fc0,roughness:.6,side:THREE.DoubleSide,alphaMap:nt,transparent:true,alphaTest:.3,emissive:0x101830}));
 const post=new THREE.MeshStandardMaterial({color:0x2b2b33,roughness:.6}),bulb=new THREE.MeshBasicMaterial({color:0xffe2a0});
 for(let z=0,i=0;z>-LEN-10;z-=26,i++){const sg=i%2?1:-1,x=cx(z)+sg*(HALF+3),y=H(x,z);const g=new THREE.Group();g.position.set(x,y,z);
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.11,7,6),post);p.position.y=3.5;g.add(p);const b=new THREE.Mesh(new THREE.BoxGeometry(.6,.3,.4),bulb);b.position.set(-sg*.3,7,0);g.add(b);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));sp.scale.setScalar(6);sp.position.set(-sg*.3,7,0);g.add(sp);scene.add(g)}}
// poortjes: per baan dezelfde reeks, rood links en blauw rechts
const gates=[[],[]];{let s=9;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const offs=[];for(let k=0;k<NG;k++)offs.push((k%2?1:-1)*(2.2+rnd()*1.8));
 const poleG=new THREE.CylinderGeometry(.03,.03,1.9,6).translate(0,.95,0),flagG=new THREE.PlaneGeometry(.75,.6);
 for(let i=0;i<2;i++){const colr=i?0x1f6fe0:0xd8322a;for(let k=0;k<NG;k++){const z=-40-k*21,x=laneX(i,z)+offs[k],y=H(x,z);
  const pm=new THREE.MeshStandardMaterial({color:colr,emissive:colr,emissiveIntensity:.15,roughness:.5}),fm=new THREE.MeshStandardMaterial({color:colr,emissive:colr,emissiveIntensity:.2,roughness:.7,side:THREE.DoubleSide});
  const g=new THREE.Group();g.position.set(x,y,z);for(const sg of[-1,1]){const p=new THREE.Mesh(poleG,pm);p.position.x=sg*GW;p.castShadow=true;g.add(p)}
  for(const sg of[-1,1]){const f=new THREE.Mesh(flagG,fm);f.position.set(sg*(GW-.4),1.55,0);g.add(f)}scene.add(g);gates[i].push({x,z,g,pm,fm,res:null})}}}
// start en finish over beide banen
function arch(z,text,col){const x=cx(z),y=H(x,z),g=new THREE.Group();g.position.set(x,y-.1,z);g.rotation.y=PI;const wood=new THREE.MeshStandardMaterial({color:0x4d2f1b,roughness:.8});
 for(const sg of[-1,0,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.18,.2,5.4,8),wood);p.position.set(sg*(HALF-.2),2.7,0);g.add(p)}
 const c=document.createElement('canvas');c.width=1600;c.height=150;const k=c.getContext('2d');k.fillStyle=col;k.fillRect(0,0,1600,150);k.strokeStyle='#e8c46a';k.lineWidth=12;k.strokeRect(6,6,1588,138);k.fillStyle='#f3e3b5';k.font='800 100px "Alegreya SC", Georgia, serif';k.textAlign='center';k.textBaseline='middle';k.fillText(text,400,80);k.fillText(text,1200,80);
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;const b=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,1.6),new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide}));b.position.y=5.1;g.add(b);scene.add(g);return g}
const startArch=arch(-1.5,'START','#2b3f7a');arch(-LEN,'ZIEL','#8a2a1f');
// finishlijn op de sneeuw
{const x=cx(-LEN),m=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,.35),new THREE.MeshBasicMaterial({color:0xc0302a}));m.rotation.x=-PI/2;m.position.set(x,H(x,-LEN)+.03,-LEN);scene.add(m)}
const tmpO={};
const blds=[];function place(type,x,z,ry,sc=1){const b=WB.building(type,{scale:sc});b.group.position.set(x,H(x,z)-.05,z);b.group.rotation.y=ry;scene.add(b.group);blds.push(b)}
{const z=-LEN-22,x=cx(z);place('apres',x-24,z,PI*.25,1);place('skihut',x+24,z+4,-PI*.25,1);place('vakwerk',x-30,z-14,PI*.1,.95);place('skihut',cx(6)+22,10,-PI/2,.9)}
const SMOKE=WB.particles(scene,160,false),SPRAY=WB.particles(scene,500,false),STAR=WB.particles(scene,200,true);
const volk=WB.crowd(scene,{near:40,capHi:80,cap:300});
const crowd=[];{let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=0;i<40;i++){const z=-LEN-3-rnd()*9,x=cx(z)+(rnd()-.5)*HALF*1.9,kk=rnd()<.25?'kid':'walker';crowd.push({k:kk,x,y:H(x,z),z,ry:rnd()*.6-.3,clip:rnd()<.6?'cheer':'wave',ph:rnd()*3,look:WB.look(kk,rnd)})}
 for(let i=0;i<22;i++){const z=-60-rnd()*(LEN-90),sg=rnd()<.5?-1:1,x=cx(z)+sg*(HALF+1.6+rnd()*2.5),kk=rnd()<.2?'kid':'walker';crowd.push({k:kk,x,y:H(x,z),z,ry:sg>0?-PI/2:PI/2,clip:rnd()<.6?'cheer':'wave',ph:rnd()*3,look:WB.look(kk,rnd)})}}
const clipOk=(k,c)=>WB.clips[k]&&WB.clips[k][c]?c:'idle';

/* eigen skiën en handschoenen in beeld (eerste persoon) */
function fpBody(colr){const g=new THREE.Group(),skiM=new THREE.MeshStandardMaterial({color:colr,roughness:.35,metalness:.2}),dark=new THREE.MeshStandardMaterial({color:0x1b1d26,roughness:.6}),gl=new THREE.MeshStandardMaterial({color:0x22242e,roughness:.7}),pole=new THREE.MeshStandardMaterial({color:0xc9ced8,metalness:.6,roughness:.3});
 const skis=[];for(const sg of[-1,1]){const s=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(.085,.025,1.75),skiM);b.position.z=.55;s.add(b);const tip=new THREE.Mesh(new THREE.BoxGeometry(.085,.025,.22),skiM);tip.position.set(0,.05,1.5);tip.rotation.x=-.45;s.add(tip);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.12,.22,.3),dark);boot.position.set(0,.12,0);s.add(boot);s.position.x=sg*.14;g.add(s);skis.push(s)}
 const hands=[];for(const sg of[-1,1]){const h=new THREE.Group();const m=new THREE.Mesh(new THREE.RoundedBoxGeometry(.075,.09,.11,2,.025),gl);h.add(m);const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.05,10),skiM);cuff.rotation.x=PI/2;cuff.position.z=-.07;h.add(cuff);const p=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,1.15,6).translate(0,-.57,0),pole);p.rotation.x=.55;h.add(p);
  const bas=new THREE.Mesh(new THREE.TorusGeometry(.05,.008,4,10),dark);bas.rotation.x=PI/2;bas.position.y=-1.03;p.add(bas);g.add(h);hands.push({h,sg})}
 g.userData={skis,hands};return g}

/* ================= SPEL ================= */
let state='setup',S={a:null,b:null,prize:'+3 munten'},P=[],clock=0,cd=0,endT=0,T=0,firstT=null;
const PEN=2;// strafseconden per gemiste poort
function newPlayers(){P=[0,1].map(i=>{const colr=i?0x1f6fe0:0xd8322a,fp=fpBody(colr);scene.add(fp);const z=-2;
  return {i,x:laneX(i,z),z,h:0,v:0,turn:0,tuck:false,done:false,time:0,pen:0,missed:0,top:0,gate:0,fp,team:TEAM(i?S.b:S.a),msgT:0,look:WB.look('skier',Math.random,{jas:colr,muts:0xf5f5f5}),hitT:0,ph:0}})
  for(let i=0;i<2;i++)for(const g of gates[i]){g.res=null;g.fm.color.setHex(i?0x1f6fe0:0xd8322a)}}
function clearPlayers(){for(const p of P)scene.remove(p.fp);P=[]}
function say(p,i,html,t=1.2){p.msgT=t;const el=$('#m'+i);el.innerHTML=html;el.classList.add('on')}
Input.on((pl,k)=>{if(k==='start'){if(state==='setup'&&canStart())go();else if(state==='done')go()}});
function canStart(){return S.a&&S.b&&S.a!==S.b&&Input.slots[0]&&Input.slots[1]}
function go(){au();$('#ov').hidden=true;clearPlayers();newPlayers();clock=0;cd=3.99;state='count';firstT=null;renderPads();snd(440,.12,'square',.04)}
const total=p=>p.time+p.pen;
function step(p,i,dt){
  const racing=state==='race'&&!p.done;
  const st=racing?Input.axis(i):0,tuck=racing&&Input.held(i);p.tuck=tuck;
  const z0=p.z;
  if(racing){
    // sturen: draaisnelheid lager bij hurken en bij hoge snelheid iets trager
    const rate=(tuck?.85:1.9)*(1-min(.35,p.v/60));p.turn+=(st*rate-p.turn)*min(1,dt*7);p.h=clamp(p.h+p.turn*dt,-1.35,1.35);
    // terugveren naar recht naar beneden als je niets doet is er niet: je blijft je richting houden (zoals op echte ski's)
    const acc=9.8*SLOPE*cos(p.h)*.85-(tuck?.0018:.0032)*p.v*p.v-.2-abs(p.turn)*p.v*.16;
    p.v=max(1.5,p.v+acc*dt);p.top=max(p.top,p.v)}
  else if(p.done){p.v=max(0,p.v-9*dt);p.turn*=.9;p.h*=1-min(1,dt*2)}
  else p.v=0;
  p.x+=sin(p.h)*p.v*dt;p.z-=cos(p.h)*p.v*dt;
  // binnen de eigen baan blijven
  const c=cx(p.z),lo=i?c+.7:c-HALF+.5,hi=i?c+HALF-.5:c-.7;
  if(p.x<lo||p.x>hi){p.x=clamp(p.x,lo,hi);if(racing){const hs=atan2(-(cx(p.z-1)-cx(p.z+1))/2,1);p.v*=1-.9*dt;p.h+=(hs-p.h)*min(1,dt*6);p.turn*=.5;if(p.hitT<=0){p.hitT=.8;Input.rumble(i,180,.8);snd(110,.15,'sawtooth',.05);say(p,i,'Net geraakt!',.7)}}}
  p.hitT-=dt;
  // poortjes
  if(racing){const g=gates[i][p.gate];if(g&&z0>g.z&&p.z<=g.z){const f=(z0-g.z)/(z0-p.z),xx=p.x-sin(p.h)*p.v*dt*(1-f),d=abs(xx-g.x);
    if(d<GW){g.res=true;g.fm.color.setHex(0x3fd06a);snd(1047,.08,'triangle',.05);
      for(let n=0;n<12;n++)STAR.emit({x:g.x+(Math.random()-.5)*GW*2,y:H(g.x,g.z)+1.5,z:g.z,vx:(Math.random()-.5)*2,vy:1+Math.random()*2,vz:(Math.random()-.5)*2,g:3,life:.6,s:.12,c:[1,.85,.3]})}
    else{g.res=false;p.missed++;p.pen+=PEN;g.fm.color.setHex(0x333333);Input.rumble(i,300,1);snd(150,.3,'sawtooth',.06,.5);say(p,i,`Poort gemist!<small>+${PEN} strafseconden</small>`,1.1)}
    if(abs(d-GW)<.28){p.v*=.85;Input.rumble(i,120,.6);snd(300,.06,'square',.04)}
    p.gate++}
   if(p.z<=-LEN){p.done=true;p.time=clock;for(;p.gate<NG;p.gate++){p.missed++;p.pen+=PEN}snd(880,.3,'triangle',.07);if(firstT==null){firstT=clock;endT=14}
    say(p,i,`Finish!<small>${fmt(p.time)}${p.pen?` + ${p.pen} s straf`:''}</small>`,20)}}
  // sneeuwspray bij hard draaien
  if(racing&&abs(p.turn)>.6&&p.v>6&&Math.random()<.7){const y=H(p.x,p.z);SPRAY.emit({x:p.x-sin(p.h)*.3,y:y+.1,z:p.z+cos(p.h)*.3,vx:-cos(p.h)*Math.sign(p.turn)*2+(Math.random()-.5),vy:.8+Math.random(),vz:-sin(p.h)*Math.sign(p.turn)*2,g:4,life:.5,s:.22,c:[.92,.96,1]})}
  if(p.msgT>0){p.msgT-=dt;if(p.msgT<=0)$('#m'+i).classList.remove('on')}
  // eigen ski's en handen
  p.ph+=dt*(1+p.v*.15);const y=H(p.x,p.z),ry=PI-p.h,lean=-p.turn*.18;p.fp.position.set(p.x,y,p.z);p.fp.rotation.set(0,ry,0);const {skis,hands}=p.fp.userData;
  skis.forEach((s,k)=>{s.rotation.z=lean;s.position.y=.01+(k===(p.turn>0?1:0)?abs(lean)*.12:0)});
  hands.forEach(({h,sg})=>{const sw=p.tuck?0:sin(p.ph*3+(sg>0?0:PI))*.06;h.position.set(sg*(p.tuck?.22:.36),p.tuck?.62:.98+sw,p.tuck?.85:.72);h.rotation.set(p.tuck?.35:.2+sw,0,-sg*.08)});
}
function hud(){P.forEach((p,i)=>{const el=$(i?'#hr':'#hl');el.querySelector('img').src=`a/t-${p.team.id}.png`;el.querySelector('b').textContent=p.team.name;el.querySelector('s').style.width=clamp(-p.z/LEN,0,1)*100+'%';
  $('#v'+i).textContent=`${Math.round(p.v*3.6)} km/u${p.tuck?' · hurk':''}`;$('#g'+i).innerHTML=`Poort ${min(NG,p.gate)}/${NG}${p.pen?` <em>+${p.pen} s</em>`:''}`})}

/* ---------- schermen ---------- */
const ov=$('#ov');
function vSetup(){state='setup';ov.hidden=false;
  const tb=(k,other)=>TEAMS.map(t=>`<button class="tm" data-act="${k}" data-id="${t.id}" aria-pressed="${S[k]===t.id}" ${other===t.id?'disabled':''}><img src="a/t-${t.id}.png" alt="">${t.name}</button>`).join('');
  const slot=i=>{const s=Input.slots[i];return s?`<div class="slot ok"><b>${esc(Input.label(i))}${s.type==='pad'?' verbonden':''}</b><small>${s.type==='pad'?'Stick of pijltjes = sturen, ✕ of R2 vasthouden = hurken':s.type==='keys'?(i?'Pijl links en rechts sturen, pijl omlaag vasthouden = hurken':'A en D sturen, S vasthouden = hurken'):'Pijlen sturen, ✕ vasthouden = hurken'}</small><div class="alt"><button data-act="unslot" data-id="${i}">Ontkoppelen</button></div></div>`
    :`<div class="slot"><b>Kies de besturing</b><div class="alt"><button data-act="keys" data-id="${i}">${i?'Toetsenbord: pijltjes':'Toetsenbord: A S D'}</button><button data-act="touch" data-id="${i}">Aanraakknoppen</button></div><small>Met een controller: druk op ✕</small></div>`};
  ov.innerHTML=`<div class="card"><p class="kick">Skislalom · 1 tegen 1 · tegelijk</p><h1>Parallelslalom</h1>
  <p>Jullie skiën naast elkaar naar beneden en zien de piste door je eigen ogen. Stuur door elke poort van je eigen kleur. Hurken gaat sneller, maar dan draai je minder goed. Een gemiste poort kost ${PEN} strafseconden. De laagste eindtijd wint.</p>
  ${Input.padBlocked?'<div class="warn">Controllers worden op deze pagina geblokkeerd. Open Mini-games in een gewoon tabblad van Chrome of Safari.</div>':''}
  <div class="cols"><div class="side l"><h2>Links (rode baan)</h2><div class="tms">${tb('a',S.b)}</div>${slot(0)}</div><div class="side r"><h2>Rechts (blauwe baan)</h2><div class="tms">${tb('b',S.a)}</div>${slot(1)}</div></div>
  <div class="chips">${PRIZES.map(p=>`<button class="chip" data-act="prize" data-id="${esc(p)}" aria-pressed="${S.prize===p}">${esc(p)}</button>`).join('')}</div>
  <div class="row"><a class="btn g" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">Terug</a><button class="btn" data-act="go" ${canStart()?'':'disabled'}>Start de race</button></div></div>`}
onSlots=()=>{if(state==='setup')vSetup()};
function winnerOf(){const [a,b]=P;if(a.done&&!b.done)return a;if(b.done&&!a.done)return b;if(!a.done&&!b.done)return null;return total(a)<=total(b)?a:b}
function vDone(){state='done';const [a,b]=P,w=winnerOf(),l=w===a?b:a;
  const row=p=>`<div class="${p===w?'win':''}"><img src="a/t-${p.team.id}.png" alt=""><span>${esc(p.team.name)}<small style="display:block;font:700 calc(var(--u)*1.4) 'Alegreya Sans';color:var(--muted)">${p.done?`${fmt(p.time)} rijtijd · ${p.missed} poort${p.missed===1?'':'en'} gemist (+${p.pen} s)`:'niet binnen'} · top ${Math.round(p.top*3.6)} km/u</small></span><span>${p.done?fmt(total(p)):'—'}</span></div>`;
  ov.hidden=false;ov.innerHTML=`<div class="card"><p class="kick">Parallelslalom · uitslag</p><h1>${w?esc(w.team.name)+' wint!':'Niemand binnen'}</h1><div class="res">${row(a)}${row(b)}</div>
  ${w?`<div class="prize"><b>${esc(S.prize)}</b>voor ${esc(w.team.name)}. ${esc(l.team.name)} krijgt niets.</div>`:''}
  <div class="row"><button class="btn g" data-act="setup">Andere teams</button><button class="btn" data-act="go">Revanche (Options)</button></div></div>`;
  [880,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.25,'triangle',.06),i*140))}
ov.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;au();const a=b.dataset.act,id=b.dataset.id;
  if(a==='a'||a==='b'){S[a]=id;vSetup()}else if(a==='prize'){S.prize=id;vSetup()}else if(a==='touch')Input.assign(+id,{type:'touch'});else if(a==='keys')Input.assign(+id,{type:'keys'});else if(a==='unslot'){Input.slots[+id]=null;vSetup()}
  else if(a==='go'){if(canStart())go()}else if(a==='setup'){clearPlayers();vSetup()}});

/* ---------- lus ---------- */
const fwd=new THREE.Vector3();
function camFor(p,c){const y=H(p.x,p.z),eye=p.tuck?1.05:1.5;c.position.set(p.x,y+eye,p.z);fwd.set(sin(p.h),0,-cos(p.h));
  const ax=p.x+fwd.x*10,az=p.z+fwd.z*10;c.lookAt(ax,H(ax,az)+eye*.55-1.4,az);c.rotateZ(-p.turn*.07)}
function frame(now){requestAnimationFrame(frame);const dt=min(.05,(now-(frame.l||now))/1000);frame.l=now;if(window.__sl&&window.__sl.manual)return;tick(dt);draw(dt)}
function tick(dt){T+=dt;Input.poll();
  if(state==='count'){const b=Math.ceil(cd);cd-=dt;const a=Math.ceil(cd);if(a!==b&&a>0)snd(440,.12,'square',.04);if(cd<=0){state='race';snd(880,.25,'square',.06)}}
  if(state==='race'){clock+=dt;if(firstT!=null){endT-=dt;if(endT<=0||P.every(p=>p.done)){state='end';endT=1.8}}}
  if(state==='end'){endT-=dt;if(endT<=0){renderPads();vDone()}}
  P.forEach((p,i)=>step(p,i,dt));
  for(const b of blds)b.update&&b.update(dt,T,true,{smoke:SMOKE});SMOKE.step(dt);SPRAY.step(dt);STAR.step(dt);
  // volgende poort laten oplichten
  for(let i=0;i<2;i++)gates[i].forEach((g,k)=>{const nx=P[i]&&k===P[i].gate&&state==='race';g.fm.emissiveIntensity=nx?.55+.25*sin(T*8):.2})
}
function people(cam,skip){volk.begin(cam);for(const c of crowd){const cl=clipOk(c.k,c.clip);volk.put(c.k,c.x,c.y,c.z,c.ry,1,cl,WB.at(c.k,cl,T+c.ph),c.look)}
  for(const p of P){if(p===skip)continue;const cl=p.tuck?'tuck':'ride';volk.put('skier',p.x,H(p.x,p.z),p.z,PI-p.h,1,cl,WB.at('skier',cl,T),p.look,0,-p.turn*.25)}volk.end()}
function draw(dt){
  sky.material.uniforms.T.value=T;if(P.length)hud();
  if(state==='race'||state==='end')$('#clock').textContent=fmt(clock);else $('#clock').textContent='0,0 s';
  const big=$('#big');if(state==='count'){big.textContent=Math.ceil(cd);big.style.opacity=1}else if(state==='race'&&clock<.8){big.textContent='Los!';big.style.opacity=1-clock/.8}else big.style.opacity=0;
  $('#hud').style.visibility=state==='setup'||state==='done'?'hidden':'visible';
  if(state==='setup'||!P.length){const k=T*.05,z=-30,x=cx(z);overview.position.set(x+sin(k*3)*9,H(x,z+20)+11,z+20);overview.lookAt(x,H(x,z-30),z-30);moon.position.set(x-40,H(x,z)+60,z+30);moon.target.position.set(x,H(x,z),z);sky.position.copy(overview.position);
    people(overview,null);R.setScissorTest(false);R.setViewport(0,0,W,Hh);R.render(scene,overview);return}
  R.setScissorTest(true);P.forEach((p,i)=>{const c=cams[i];camFor(p,c);const y=H(p.x,p.z);moon.position.set(p.x-30,y+50,p.z+10);moon.target.position.set(p.x,y,p.z-15);
    P.forEach(q=>q.fp.visible=q===p);people(c,p);sky.position.copy(c.position);const x=i?W/2:0;R.setViewport(x,0,W/2,Hh);R.setScissor(x,0,W/2,Hh);R.render(scene,c)});
  P.forEach(q=>q.fp.visible=true);R.setScissorTest(false)}
window.__sl={gates,tick,draw,Input,get P(){return P},get state(){return state},S,LEN,NG,GW,cx,laneX};
const boot=d=>{if(d&&d.a)Object.assign(S,{a:d.a,b:d.b,prize:d.prize||S.prize});vSetup();$('#load').remove();requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>({a:S.a,b:S.b,prize:S.prize}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}
