// Het nachtbos: Bos.zet(diernr-id, plek) verstopt een dier, Bos.modus('menu'|'zoek'|'dier'|'uit') kiest de camera.
// De speler staat in het midden en draait rond met de zaklamp. PLEKKEN zijn de verstopplaatsen (hoek in graden, afstand in meters).
(function(){
const {PI,sin,cos,abs,min,max,hypot,atan2}=Math,TAU=PI*2,V=THREE.Vector3,G2R=PI/180;
const PLEKKEN=[[20,9],[62,12],[104,8.5],[141,12.5],[222,9],[262,12],[300,8.5],[336,12.5]];
const OOG=1.65,VANG=.7;// ooghoogte; seconden dat de lamp op het dier moet staan
let zaad=7;const rnd=()=>(zaad=(zaad*16807)%2147483647)/2147483647;
const doos=document.getElementById('toneel'),R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(min(1.75,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;doos.append(R.domElement);
const sc=new THREE.Scene();sc.fog=new THREE.Fog(0x141d45,12,58);const cam=new THREE.PerspectiveCamera(52,1,.05,400);sc.add(cam);
const hemel=new THREE.HemisphereLight(0x8ea6f0,0x39426e,.4),maan=new THREE.DirectionalLight(0xb8c8ff,.35);maan.position.set(-20,30,14);sc.add(hemel,maan);
const lamp=new THREE.SpotLight(0xffe6b0,0,34,.2,.45,1);lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);lamp.shadow.camera.near=1;lamp.shadow.bias=-.0015;lamp.position.set(.35,-.25,0);cam.add(lamp,lamp.target);lamp.target.position.set(0,0,-10);
const lucht=new THREE.Mesh(new THREE.SphereGeometry(200,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{T:{value:0}},
 vertexShader:`varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;uniform float T;float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
 void main(){float y=max(v.y,0.);vec3 c=mix(vec3(.1,.14,.33),vec3(.015,.025,.09),pow(y,.55));float a=0.;for(int i=0;i<3;i++){float f=float(i);float b=sin(v.x*3.+f*2.1+T*.15+sin(v.z*4.+T*.2)*.8)*.5+.5;a+=exp(-pow((y-.42-f*.1+sin(v.x*5.+T*.1+f)*.05)*8.,2.))*b*(1.-f*.25);}
 c+=vec3(.12,.85,.55)*a*.4+vec3(.35,.2,.75)*a*a*.2;vec3 q=floor(v*230.);c+=vec3(step(.9965,h(q))*smoothstep(.0,.25,y))*(.6+.4*sin(T*3.+h(q)*20.));gl_FragColor=vec4(c,1.);}`}));sc.add(lucht);
const HZ=21.5,H=(x,z)=>{const d=hypot(x,z),q=min(1,max(0,hypot(x,z-HZ)-11)/7);return q*(sin(x*.35+1)*cos(z*.3)*.22+sin(x*.13+z*.17)*.4)*min(1,max(0,d-3)/8)+q*max(0,d-20)*.07};
{const g=new THREE.PlaneGeometry(130,130,130,130);g.rotateX(-PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i)));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xdfe8ff,roughness:.95}));m.receiveShadow=true;sc.add(m)}
// boswachtershuisje uit plekken.js, recht achter de tekenaar. De dieren die erbij horen zijn alleen op het beginscherm te zien.
const hut=WB.plek('boswachter',{scale:.85});hut.group.position.set(0,-.02,HZ);hut.group.rotation.y=PI;sc.add(hut.group);hut.group.updateMatrixWorld();
const volk=WB.crowd(sc);
// bos: vrije zichtlijnen naar de plekken en de hut
{const bomen=[],kies=['rondsneeuw','rondsneeuw','rond','smal','den','berk'];const vrij=(x,z,s=.6)=>{const d=hypot(x,z),a=atan2(x,-z);if(d<6.2||hypot(x,z-HZ)<16.5)return false;for(const [h,l] of PLEKKEN){const q=h*G2R,dw=abs(sin(a-q))*d;if(cos(a-q)>0&&d<l+1.2+s*1.9&&dw<.75+s*1.95)return false}return true};
 for(let i=0;i<1500&&bomen.length<330;i++){const d=6.5+Math.pow(rnd(),.75)*47,a=rnd()*TAU,x=sin(a)*d,z=-cos(a)*d,s=.85+rnd()*.55;if(!vrij(x,z,s)||bomen.some(b=>hypot(b.x-x,b.z-z)<(d<22?2.3:1.7)))continue;bomen.push({type:kies[rnd()*kies.length|0],x,y:H(x,z)-.1,z,s})}
 // elke verstopplaats: struiken en een stronk of rots ernaast, en half ervoor
 for(const [h,l] of PLEKKEN){const q=h*G2R,zet=(t,links,dv,s)=>{const x=sin(q)*(l+dv)+cos(q)*links,z=-cos(q)*(l+dv)+sin(q)*links;bomen.push({type:t,x,y:H(x,z)-.05,z,s})},k=rnd()<.5?1:-1;zet('struik',k*1.9,-.7,.85);zet(rnd()<.5?'rots':'stronk',-k*2,.2,.9);zet('struik',-k*.5,2.4,1.4);zet('rondsneeuw',k*3,3.4,1.1)}
 // lege struiken en stronken als afleiding
 for(let i=0;i<26;i++){const a=rnd()*TAU,d=5+rnd()*11,x=sin(a)*d,z=-cos(a)*d;if(vrij(x*1.3,z*1.3))bomen.push({type:['struik','rots','stronk','sneeuwpop'][min(3,rnd()*3.12|0)],x,y:H(x,z)-.05,z,s:.6+rnd()*.5})}
 WB.forest(sc,bomen,{light:true,rnd})}
// vallende sneeuw
const NS=260,sg=new THREE.BufferGeometry(),sp=new Float32Array(NS*3);for(let i=0;i<NS;i++)sp.set([(rnd()-.5)*26,rnd()*9,(rnd()-.5)*26],i*3);sg.setAttribute('position',new THREE.BufferAttribute(sp,3));const sneeuw=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.05,transparent:true,opacity:.7,depthWrite:false}));sneeuw.frustumCulled=false;sc.add(sneeuw);

let modus='uit',dier=null,plek=0,yaw=0,pitch=-.05,doelY=0,doelP=-.05,vang=0,t=0,zoom=0,opVangst=null,W=1,Hh=1;
const maat=()=>{W=innerWidth;Hh=innerHeight;R.setSize(W,Hh);cam.aspect=W/Hh;cam.updateProjectionMatrix()};addEventListener('resize',maat);maat();
const wrap=a=>atan2(sin(a),cos(a)),richt=(y,p)=>new V(sin(y)*cos(p),sin(p),-cos(y)*cos(p));
const zetNeer=(id,x,z,draai,kijk)=>{const d=DIER.maak(id);d.group.position.set(x,H(x,z)-.02,z);d.group.rotation.y=atan2(kijk.x-x,kijk.z-z)+(d.vast?d.vast-.35:draai);sc.add(d.group);return d};
const weg=()=>{if(dier){sc.remove(dier.group);dier=null}};
const mid=new V(),kp=new V(),kk=new V();
// slepen = rondkijken
let vinger=null;const el=R.domElement;el.addEventListener('pointerdown',e=>{if(modus!=='zoek'||vinger)return;vinger={id:e.pointerId,x:e.clientX,y:e.clientY};try{el.setPointerCapture(e.pointerId)}catch(_){}});
el.addEventListener('pointermove',e=>{if(!vinger||e.pointerId!==vinger.id||modus!=='zoek')return;const k=cam.fov*G2R/Hh*1.7;doelY-=(e.clientX-vinger.x)*k;doelP=min(.5,max(-.45,doelP+(e.clientY-vinger.y)*k));vinger.x=e.clientX;vinger.y=e.clientY});
for(const n of ['pointerup','pointercancel'])el.addEventListener(n,e=>{if(vinger&&e.pointerId===vinger.id)vinger=null});
const toets=new Set();addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))toets.add(e.key)});addEventListener('keyup',e=>toets.delete(e.key));
let laatst=0,pauze=false;
function beeld(nu){requestAnimationFrame(beeld);const dt=min(.05,(nu-laatst)/1000||0);laatst=nu;if(modus==='uit'||pauze)return;t+=dt;lucht.material.uniforms.T.value=t;
 for(let i=0;i<NS;i++){let y=sp[i*3+1]-dt*.7;if(y<0)y+=9;sp[i*3+1]=y;sp[i*3]+=sin(t+i)*dt*.12}sg.attributes.position.needsUpdate=true;sneeuw.position.set(cam.position.x,0,cam.position.z);
 let fov=52;const m=modus==='menu';hemel.intensity=m?.85:.2;maan.intensity=m?1.1:.2;lamp.intensity=m?0:3.2;
 if(m){const a=sin(t*.12)*.9;kp.set(W>Hh?2.6+a:.8+a,W>Hh?4.1:4.6,W>Hh?17.5:21).applyMatrix4(hut.group.matrixWorld);kk.set(W>Hh?.4:.2,W>Hh?3.1:3.9,2).applyMatrix4(hut.group.matrixWorld);cam.position.copy(kp);cam.lookAt(kk)}
 else{if(toets.has('ArrowLeft'))doelY-=dt*1.5;if(toets.has('ArrowRight'))doelY+=dt*1.5;if(toets.has('ArrowUp'))doelP=min(.5,doelP+dt);if(toets.has('ArrowDown'))doelP=max(-.45,doelP-dt);
  cam.position.set(0,OOG,0);
  if(dier){mid.copy(dier.group.position);mid.y+=dier.mid;const dx=mid.x,dz=mid.z,dy=mid.y-OOG,l=hypot(dx,dz),ay=atan2(dx,-dz),ap=atan2(dy,l);
   if(modus==='dier'){zoom=min(1,zoom+dt*2.2);doelY=doelY+wrap(ay-doelY);doelP=ap}
   const fout=hypot(wrap(ay-yaw)*cos(ap),ap-pitch),op=fout<max(.085,atan2(dier.maat*.45,l));
   if(modus==='zoek'){vang=op?vang+dt:max(0,vang-dt*2);if(vang>=VANG){vang=0;modus='dier';zoom=0;opVangst&&opVangst()}}
   const nu2=modus==='dier'||fout<.17?0:(sin(t*1.3)>-.86?1:0)*max(0,1-abs(sin(t*.5))*.25);dier.ogen(nu2);
   if(zoom)fov=52+(max(9,2*atan2(dier.maat*(W>Hh?.95:.95/cam.aspect),l)/G2R)-52)*(zoom*zoom*(3-2*zoom))}
  const k=1-Math.exp(-dt*14);yaw+=(doelY-yaw)*k;pitch+=(doelP-pitch)*k;cam.lookAt(cam.position.clone().add(richt(yaw,pitch)))}
 // in beeld zetten boven de naamkaart: kijk iets lager
 if(modus==='dier'&&zoom)cam.setViewOffset(W,Hh,0,Hh*.1*zoom,W,Hh);else cam.clearViewOffset();
 cam.fov=fov;cam.updateProjectionMatrix();if(dier)dier.update(t);
 volk.begin(cam);hut.update(dt,t,volk,1);volk.end();
 R.render(sc,cam)}
requestAnimationFrame(beeld);
window.Bos={PLEKKEN,get modus(){return modus},get kijk(){return {yaw,dier:dier&&atan2(dier.group.position.x,-dier.group.position.z)}},get vang(){return vang/VANG},get pauze(){return pauze},set pauze(v){pauze=v;vinger=null},
 set opVangst(f){opVangst=f},
 // dier verstoppen op plek p; draai = hoe schuin het staat
 zet(id,p,draai=.6){weg();plek=p;const [h,l]=PLEKKEN[p%PLEKKEN.length];dier=zetNeer(id,sin(h*G2R)*l,-cos(h*G2R)*l,draai,{x:0,z:0});dier.ogen(0)},
 weg,start(y=0){yaw=doelY=y*G2R;pitch=doelP=-.05},
 naar(m){modus=m;vang=0;vinger=null;zoom=m==='dier'?.999:0;if(m==='dier'&&dier){yaw=doelY=atan2(dier.group.position.x,-dier.group.position.z);pitch=doelP=atan2(dier.group.position.y+dier.mid-OOG,hypot(dier.group.position.x,dier.group.position.z))}
  for(const d of hut.dieren)d.group.visible=m==='menu'},
 richtOpDier(){if(dier){doelY=yaw+wrap(atan2(dier.group.position.x,-dier.group.position.z)-yaw);doelP=atan2(dier.group.position.y+dier.mid-OOG,hypot(dier.group.position.x,dier.group.position.z))}}};
})();
