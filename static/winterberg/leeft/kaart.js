// Bewegen over de wereld zoals in een kaart-app, plus een klein kaartje. Verandert niets aan de wereld zelf, alleen aan de camera.
//   slepen = schuiven (de grond blijft onder je vinger), scrollen of knijpen = zoomen naar de plek die je aanwijst, rechts slepen of Shift = draaien en kantelen
//   twee vingers: knijpen, draaien, en samen omhoog of omlaag om te kantelen.  Toetsen: pijltjes, + en -, Q en E, T (van boven), N (noorden boven), M (kaart groot)
// wereld.js roept per beeld __kaart.stap(dt) aan zolang de filmcamera uit staat, en __kaart.nieuw(w) als de wereld (opnieuw) gebouwd is.
(function(){
const $=id=>document.getElementById(id),V=THREE.Vector3,{PI,sin,cos,min,max,abs,hypot,atan2,exp,log,tan,sqrt}=Math,clamp=(v,a,b)=>min(b,max(a,v)),glad=t=>t*t*(3-2*t),kort=a=>atan2(sin(a),cos(a));
const DMIN=22,PMIN=.015,PMAX=1.36,ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),A=new V(),B=new V();
let w=null,cam,oc,el=null,vlucht=null,zoom=null,glij=null,wacht=0,tx=0,ty=0,bezig=0;
const P=new Map(),toets=new Set();let grijp=null,twee=null;
const dmax=()=>1500*w.maat.af/1.8,vrij=()=>w&&w.modus()==='free';
// stand van de camera: kijkpunt x,z, afstand d, draaiing a (0 = noorden boven), kanteling k (0 = recht van boven)
const lees=()=>{const x=cam.position.x-oc.target.x,y=cam.position.y-oc.target.y,z=cam.position.z-oc.target.z,h=hypot(x,z);return {x:oc.target.x,y:oc.target.y,z:oc.target.z,d:hypot(h,y),a:h<1e-6?0:atan2(x,z),k:atan2(h,y)}};
const zet=s=>{s.k=clamp(s.k,PMIN,PMAX);s.d=clamp(s.d,DMIN,dmax());const m=w.maat,X=m.w*.56,Z=m.d*.56;s.x=clamp(s.x,-X,X);s.z=clamp(s.z,-Z,Z);oc.target.set(s.x,s.y,s.z);const h=sin(s.k)*s.d;cam.position.set(s.x+sin(s.a)*h,s.y+cos(s.k)*s.d,s.z+cos(s.a)*h);cam.lookAt(oc.target);cam.updateMatrixWorld()};
const straal=(px,py)=>{const r=el.getBoundingClientRect();ndc.set((px-r.left)/r.width*2-1,1-(py-r.top)/r.height*2);cam.updateMatrixWorld();ray.setFromCamera(ndc,cam);return ray.ray};
// het punt op de grond onder een plek in beeld, of null als je de lucht aanwijst
function grond(px,py){const {origin:o,direction:d}=straal(px,py);let t=0,oud=0;for(let i=0;i<260&&t<4200;i++){const y=o.y+d.y*t,h=y-w.hAt(o.x+d.x*t,o.z+d.z*t);if(h<=0){let a=oud,b=t;for(let j=0;j<14;j++){const m=(a+b)/2;o.y+d.y*m-w.hAt(o.x+d.x*m,o.z+d.z*m)>0?a=m:b=m}return new V(o.x+d.x*b,o.y+d.y*b,o.z+d.z*b)}oud=t;t+=max(1.2,h*.45)}return null}
// uit de filmcamera stappen zonder sprong: het kijkpunt komt op de grond in het midden van het beeld
function los(){if(!w)return false;if(w.modus()==='bob')return false;if(w.modus()==='tour'){w.setMode('free');anker();uitleg()}return true}
function anker(){const r=el.getBoundingClientRect(),g=grond(r.left+r.width/2,r.top+r.height/2);if(g&&g.distanceTo(cam.position)<dmax())oc.target.copy(g)}
const stop=()=>{vlucht=zoom=glij=null};
// ---------- vliegen, zoomen, schuiven ----------
function vlieg(n,duur=.9){if(!w)return;if(w.modus()==='tour')los();else if(w.modus()!=='free')w.setMode('free');const s=lees();stop();n={...s,...n};if(n.y===undefined||n.x!==s.x||n.z!==s.z)n.y=n.hoog===undefined?w.hAt(n.x,n.z):n.hoog;const ver=hypot(n.x-s.x,n.z-s.z);vlucht={van:s,naar:n,da:kort(n.a-s.a),t:0,duur:duur+min(.9,ver/900),bult:max(0,ver*.75-max(s.d,n.d))}}
function zoomNaar(f,px,py){const s=lees(),r=el.getBoundingClientRect();if(!zoom||px!==undefined&&(abs(px-zoom.px)>3||abs(py-zoom.py)>3)){const X=px===undefined?r.left+r.width/2:px,Y=py===undefined?r.top+r.height/2:py,g=grond(X,Y);zoom={px:X,py:Y,g:g&&g.distanceTo(cam.position)<s.d*4?g:oc.target.clone(),d:zoom?zoom.d:s.d}}zoom.d=clamp(zoom.d*f,DMIN,dmax());vlucht=glij=null;bezig=.6}
const schaalOm=(s,f,g)=>{const d=clamp(s.d*f,DMIN,dmax());f=d/s.d;s.d=d;s.x=g.x+(s.x-g.x)*f;s.z=g.z+(s.z-g.z)*f;s.y=g.y+(s.y-g.y)*f};
// schuif zo dat grondpunt g onder schermpunt (px,py) ligt; bij een vlakke kijkhoek per pixel, anders schiet het beeld weg
function pak(px,py){const g=grond(px,py),s=lees();return {g,px,py,s0:g&&g.distanceTo(cam.position)<s.d*2.6&&cam.position.y-g.y>s.d*.16}}
function schuif(q,px,py,s){const x0=s.x,z0=s.z;if(q.s0){const {origin:o,direction:d}=straal(px,py);if(d.y<-.09){const t=(q.g.y-o.y)/d.y;s.x+=q.g.x-(o.x+d.x*t);s.z+=q.g.z-(o.z+d.z*t);const m=s.d*1.2,l=hypot(s.x-x0,s.z-z0);if(l>m){s.x=x0+(s.x-x0)*m/l;s.z=z0+(s.z-z0)*m/l}q.px=px;q.py=py;return}}
 const u=2*tan(cam.fov*PI/360)*s.d/el.clientHeight,dx=(px-q.px)*u,dy=(py-q.py)*u/max(.35,cos(s.k));s.x-=cos(s.a)*dx+sin(s.a)*dy;s.z-=-sin(s.a)*dx+cos(s.a)*dy;q.px=px;q.py=py}
// ---------- per beeld ----------
function stap(dt){if(!w||!vrij())return;const s=lees();let raak=false;
 if(vlucht){const v=vlucht;v.t+=dt;const u=clamp(v.t/v.duur,0,1),e=glad(u),a=v.van,b=v.naar;s.x=a.x+(b.x-a.x)*e;s.z=a.z+(b.z-a.z)*e;s.y=a.y+(b.y-a.y)*e;s.a=a.a+v.da*e;s.k=a.k+(b.k-a.k)*e;s.d=exp(log(a.d)+(log(b.d)-log(a.d))*e)+v.bult*sin(PI*u)*.55;zet(s);if(u>=1)vlucht=null;return}
 if(twee){const [p,q]=[...P.values()];if(p&&q){const X=(p.x+q.x)/2,Y=(p.y+q.y)/2,L=hypot(p.x-q.x,p.y-q.y)||1,H=atan2(q.y-p.y,q.x-p.x),o=twee;
   if(!o.soort){const dp=p.y-p.y0,dq=q.y-q.y0;if(dp*dq>0&&min(abs(dp),abs(dq))>9&&abs(L/o.L0-1)<.12&&abs(X-o.X0)<abs(Y-o.Y0))o.soort='kantel';else if(abs(L/o.L0-1)>.07||abs(kort(H-o.H0))>.16||hypot(X-o.X0,Y-o.Y0)>26)o.soort='zoom';if(o.soort){Object.assign(o,{X,Y,L,H,H0:H});o.q=pak(X,Y)}}
   if(o.soort==='kantel')s.k-=(Y-o.Y)*.005;else if(o.soort==='zoom'){const g=o.q.g||oc.target;schaalOm(s,o.L/L,g);if(!o.draai&&abs(kort(H-o.H0))>.14){o.draai=1;o.H=H}if(o.draai){const h=kort(H-o.H);draaiOm(s,h,g)}zet(s);schuif(o.q,X,Y,s)}
   o.X=X;o.Y=Y;o.L=L;if(o.soort!=='zoom'||o.draai)o.H=H;raak=true}}
 else if(grijp&&grijp.nu){const p=grijp;if(p.draai){s.a-=(p.x-p.lx)*.0052;s.k-=(p.y-p.ly)*.0045}else{const x=s.x,z=s.z;schuif(p.q,p.x,p.y,s);const k=min(1,dt*18);p.vx+=((s.x-x)/max(dt,.004)-p.vx)*k;p.vz+=((s.z-z)/max(dt,.004)-p.vz)*k}p.lx=p.x;p.ly=p.y;raak=true}
 else if(glij){s.x+=glij.x*dt;s.z+=glij.z*dt;const k=exp(-dt*5.2);glij.x*=k;glij.z*=k;if(hypot(glij.x,glij.z)<s.d*.012)glij=null;raak=true}
 if(zoom){const f=(zoom.d/s.d)**(1-exp(-dt*13));schaalOm(s,f,zoom.g);raak=true;if(abs(log(zoom.d/s.d))<.004)zoom=null}
 if(toets.size){const h=t=>toets.has(t)?1:0,m=s.d*.75*dt,x=h('ArrowRight')+h('KeyD')-h('ArrowLeft')-h('KeyA'),y=h('ArrowDown')+h('KeyS')-h('ArrowUp')-h('KeyW');s.x+=(cos(s.a)*x+sin(s.a)*y)*m;s.z+=(-sin(s.a)*x+cos(s.a)*y)*m;s.a+=(h('KeyE')-h('KeyQ'))*dt*1.2;const f=h('Minus')-h('Equal');if(f)s.d*=exp(f*dt*1.6);raak=true}
 if(raak)bezig=.6;else bezig-=dt;
 // het kijkpunt volgt rustig de hoogte van het terrein, zodat zoomen overal even dichtbij komt
 if(bezig>0){s.y+=(w.hAt(s.x,s.z)-s.y)*(1-exp(-dt*(grijp||twee?1.6:3.5)));zet(s)}}
function draaiOm(s,h,g){s.a+=h;const x=s.x-g.x,z=s.z-g.z;s.x=g.x+x*cos(h)+z*sin(h);s.z=g.z-x*sin(h)+z*cos(h)}
// ---------- muis, trackpad en vingers ----------
function luister(){el=w.rd.domElement;el.style.touchAction='none';const o={passive:false};
 el.addEventListener('contextmenu',e=>e.preventDefault());
 el.addEventListener('pointerdown',e=>{if(P.size>1)return;const p={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,lx:e.clientX,ly:e.clientY,vx:0,vz:0,t:performance.now(),draai:e.pointerType!=='touch'&&(e.button===2||e.button===1||e.shiftKey||e.ctrlKey||e.altKey),nu:false};if(e.button===1)e.preventDefault();P.set(e.pointerId,p);try{el.setPointerCapture(e.pointerId)}catch(_){}
  if(vrij()){vlucht=glij=null}if(P.size===2){const [a,b]=[...P.values()];for(const q of [a,b]){q.x0=q.x;q.y0=q.y}grijp=null;if(los()){const X=(a.x+b.x)/2,Y=(a.y+b.y)/2;stop();twee={X,Y,X0:X,Y0:Y,L0:hypot(a.x-b.x,a.y-b.y)||1,H0:atan2(b.y-a.y,b.x-a.x)};twee.L=twee.L0;twee.H=twee.H0}}else grijp=p});
 el.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;if(grijp===p&&!p.nu&&hypot(p.x-p.x0,p.y-p.y0)>5){if(!los())return;stop();p.nu=true;p.lx=p.x;p.ly=p.y;if(!p.draai)p.q=pak(p.x0,p.y0);el.style.cursor=p.draai?'move':'grabbing'}if(p.nu)p.t=performance.now()});
 const op=e=>{const p=P.get(e.pointerId);if(!p)return;P.delete(e.pointerId);el.style.cursor='grab';if(twee){twee=null;grijp=null;const r=[...P.values()][0];if(r&&vrij()){Object.assign(r,{x0:r.x,y0:r.y,lx:r.x,ly:r.y,vx:0,vz:0,draai:false,nu:false,geenTik:true});grijp=r}return}if(grijp===p){if(p.nu&&!p.draai&&performance.now()-p.t<70){const s=lees(),v=hypot(p.vx,p.vz),m=s.d*2.2;if(v>s.d*.12){const k=min(1,m/v);glij={x:p.vx*k,z:p.vz*k}}}grijp=null;
   if(!p.nu&&!p.geenTik&&!p.draai&&e.type==='pointerup'){const n=performance.now();if(n-wacht<330&&hypot(p.x-tx,p.y-ty)<30&&los()){zoomNaar(.5,p.x,p.y);wacht=0}else{wacht=n;tx=p.x;ty=p.y}}else wacht=0}};
 for(const n of ['pointerup','pointercancel'])el.addEventListener(n,op);
 el.addEventListener('wheel',e=>{e.preventDefault();if(!los())return;const d=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?300:1);zoomNaar(exp(clamp(d,-160,160)*(e.ctrlKey?.011:.0021)),e.clientX,e.clientY)},o);
 // knijpen op het trackpad in Safari
 let gs=1,gr=0;el.addEventListener('gesturestart',e=>{e.preventDefault();gs=1;gr=0},o);el.addEventListener('gesturechange',e=>{e.preventDefault();if(P.size||!los())return;zoomNaar(gs/e.scale,e.clientX,e.clientY);gs=e.scale;const s=lees();if(abs(e.rotation)>8||gr){if(gr)s.a-=(e.rotation-gr)*PI/180*-1;gr=e.rotation;zet(s)}},o);
 addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.metaKey||e.ctrlKey||e.altKey)return;const c=e.code==='NumpadAdd'?'Equal':e.code==='NumpadSubtract'?'Minus':e.code;if(/^(Arrow(Up|Down|Left|Right)|Key[WASDQE]|Equal|Minus)$/.test(c)){if(!los())return;e.preventDefault();vlucht=glij=zoom=null;toets.add(c)}else if(e.repeat)return;else if(c==='KeyT')boven();else if(c==='KeyN')noord();else if(c==='KeyM')groot()});
 addEventListener('keyup',e=>toets.delete(e.code==='NumpadAdd'?'Equal':e.code==='NumpadSubtract'?'Minus':e.code));addEventListener('blur',()=>{toets.clear();P.clear();grijp=twee=null});el.style.cursor='grab'}
// ---------- knoppen ----------
const isBoven=()=>vrij()&&(vlucht?vlucht.naar.k:lees().k)<.12;
function boven(){if(!w)return;if(w.modus()==='tour')los();const s=lees();vlieg(isBoven()?{k:.88}:{k:PMIN,a:0})}
function noord(){if(!w)return;if(w.modus()==='tour')los();vlieg({a:0},.5)}
function alles(){const m=w.maat,f=tan(cam.fov*PI/360),d=max(m.d*.54/f,m.w*.54/(f*cam.aspect));vlieg({x:0,z:0,d:min(d,dmax()),a:0,k:isBoven()?PMIN:.82})}
let uitlegOoit=false;function uitleg(){if(uitlegOoit||window.__manual)return;uitlegOoit=true;const e=$('toast'),raakt=matchMedia('(pointer: coarse)').matches;e.textContent=raakt?'Eén vinger schuift. Knijp om te zoomen, draai of kantel met twee vingers.':'Slepen schuift, scrollen zoomt naar je muis. Rechts slepen of Shift draait en kantelt.';e.classList.add('on');setTimeout(()=>e.classList.remove('on'),6000)}
const K=document.createElement('div');K.id='kaart';K.innerHTML='<div class="panel" id="kVak"><canvas id="kC" aria-label="Kaart: tik of sleep om erheen te gaan"></canvas><div id="kV"><span id="kN"></span><button id="kG" aria-label="Kaart groter of kleiner">Groter</button></div></div><div id="kK"><button id="kP" aria-label="Inzoomen">+</button><button id="kM" aria-label="Uitzoomen">−</button><button id="kD" aria-label="Noorden boven"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l4.2 10H7.8z" fill="#ff5a4a"/><path d="M12 22l4.2-10H7.8z" fill="#fff"/></svg></button><button id="kB" aria-pressed="false">Van boven</button><button id="kA">Hele kaart</button><button id="kI" aria-pressed="false">Balk weg</button></div>';document.body.append(K);
const st=document.createElement('style');st.textContent=`#kaart{position:fixed;right:12px;top:58px;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none;transition:opacity .4s}#kaart>*{pointer-events:auto}#kVak{width:250px;padding:6px;user-select:none;-webkit-user-select:none}#kaart.groot #kVak{width:min(760px,calc(100vw - 24px),calc((100vh - 372px)*1.45))}#kC{width:100%;display:block;border-radius:9px;touch-action:none;cursor:pointer}#kV{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 2px 0 5px;font-size:14px;font-weight:700}#kV button{padding:4px 10px;font-size:14px}#kN{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#kK{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;width:250px}#kK button{height:40px;background:rgba(12,20,44,.78);min-width:40px;padding:0 11px}#kK button[aria-pressed=true]{background:#ffc53d}#kP,#kM{font-size:23px;line-height:1}#kD svg{display:block}#kaart.groot #kK{width:auto}#bar{transition:opacity .3s,transform .3s}body.balkweg #bar{opacity:0;pointer-events:none;visibility:hidden}body.clean #kaart{opacity:0}body.clean #kaart>*{pointer-events:none}@media(max-width:640px){#kaart{top:112px}#kVak{width:138px;padding:4px}#kK{width:138px}#kN{display:none}#kV{justify-content:flex-end}#kK button{font-size:13px;height:36px;min-width:36px;padding:0 8px}#kaart.groot #kVak{width:calc(100vw - 24px)}}@media(max-height:620px) and (min-width:641px){#kVak{width:190px}#kK{width:250px}}`;document.head.append(st);
$('kI').onclick=()=>{const b=document.body.classList.toggle('balkweg');$('kI').textContent=b?'Balk terug':'Balk weg';$('kI').setAttribute('aria-pressed',b)};$('kP').onclick=()=>{if(los())zoomNaar(.6)};$('kM').onclick=()=>{if(los())zoomNaar(1/.6)};$('kD').onclick=noord;$('kB').onclick=boven;$('kA').onclick=()=>{if(w.modus()==='tour')los();alles()};
const groot=()=>{const g=K.classList.toggle('groot');$('kG').textContent=g?'Kleiner':'Groter';maat()};$('kG').onclick=groot;
// ---------- het kaartje ----------
const C=$('kC'),g2=C.getContext('2d');let foto=null,laag=null,namen=[];
function maat(){if(!w)return;const b=C.clientWidth||230,r=min(2,devicePixelRatio||1),h=b*w.maat.d/w.maat.w;C.width=Math.round(b*r);C.height=Math.round(h*r);C.style.height=h+'px';laag=null;teken()}
const mx=x=>(x/w.maat.w+.5)*C.width,mz=z=>(z/w.maat.d+.5)*C.height;
const KL={zwart:'#1b1d2b',rood:'#e23b32',blauw:'#1f6fe0'},SP={bob:'#22b8ff',rodel:'#ff8a1f',lang:'#2ecc71',half:'#d65cff'};
function maakLaag(){laag=document.createElement('canvas');laag.width=C.width;laag.height=C.height;const g=laag.getContext('2d'),r=min(2,devicePixelRatio||1),gr=K.classList.contains('groot'),u=r*(gr?1.5:1);if(foto)g.drawImage(foto,0,0,laag.width,laag.height);g.lineCap=g.lineJoin='round';
 const lijn=(p,c,b,s)=>{g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](mx(q.x),mz(q.z)));g.strokeStyle=c;g.lineWidth=b*u;g.setLineDash(s||[]);g.stroke()};
 for(const b of w.kaart.pistes)lijn(b.p,KL[b.k]||KL.blauw,1.6);lijn(w.kaart.weg,'#4a5063',2.2);for(const l of w.LIFTS)lijn([l.a,l.b],'#2a3354',1,[3*u,2.5*u]);for(const id in w.BAAN)lijn(w.BAAN[id].pts,SP[id],2.6);if(w.EXTRA.slalom){const e=w.EXTRA.slalom;lijn([e.at(0,0,0,new V()),e.at(e.len,0,0,new V())],'#ff4236',3.6)}
 for(const k in w.graaf){const q=w.graaf[k].p,x=mx(q.x),y=mz(q.z),s=(gr?3.4:1.9)*u;g.setLineDash([]);for(const [c,b] of [['#fff',gr?3.4:2],['#8a4b16',gr?1.9:1.2]]){g.beginPath();g.moveTo(x-s,y-s);g.lineTo(x+s,y+s);g.moveTo(x+s,y-s);g.lineTo(x-s,y+s);g.strokeStyle=c;g.lineWidth=b*u;g.stroke()}}
 for(const id in w.EXTRA){const e=w.EXTRA[id];g.beginPath();g.arc(mx(e.p.x),mz(e.p.z),(gr?4:2.6)*u,0,7);g.fillStyle='#'+e.kl.toString(16).padStart(6,'0');g.fill();g.setLineDash([]);g.lineWidth=.9*u;g.strokeStyle='#14203f';g.stroke()}
 for(const id in w.N){const n=w.N[id];g.beginPath();g.arc(mx(n.p.x),mz(n.p.z),(n.type==='skihut'||n.type==='start'?3.2:1.9)*u,0,7);g.fillStyle=n.type==='skihut'?'#d8322a':n.type==='start'?'#ffc53d':'#fff';g.fill();g.setLineDash([]);g.lineWidth=.8*u;g.strokeStyle='#14203f';g.stroke()}
 const vol=[];g.font=`700 ${(gr?10:10.5)*u}px "Alegreya Sans",sans-serif`;g.textBaseline='middle';g.lineJoin='round';for(const n of namen){if(!gr&&(n.r>0||C.clientWidth<170))continue;const b=g.measureText(n.t).width,h=11*u;let x=mx(n.x),y=mz(n.z)-8*u;x=clamp(x-b/2,2,laag.width-b-2);y=clamp(y,h/2+1,laag.height-h/2-1);let ok=false;for(const dy of [0,16*u,-10*u,27*u]){const q=[x-2,y+dy-h/2,x+b+2,y+dy+h/2];if(q[1]<0||q[3]>laag.height||vol.some(v=>q[0]<v[2]&&q[2]>v[0]&&q[1]<v[3]&&q[3]>v[1]))continue;vol.push(q);y+=dy;ok=true;break}if(!ok)continue;g.lineWidth=3*u;g.strokeStyle='rgba(255,255,255,.92)';g.strokeText(n.t,x,y);g.fillStyle='#14203f';g.fillText(n.t,x,y)}}
function teken(){if(!w||!C.width)return;if(!laag)maakLaag();g2.clearRect(0,0,C.width,C.height);g2.drawImage(laag,0,0);const r=min(2,devicePixelRatio||1),R=el.getBoundingClientRect(),y0=oc.target.y,H=[];cam.updateMatrixWorld();
 // wat je nu in beeld hebt
 for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ndc.set(a,b);ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction,far=max(300,cam.position.distanceTo(oc.target)*2.6);let t=d.y<-1e-3?(y0-o.y)/d.y:1e9;const h=hypot(d.x,d.z)||1e-6;t=max(0,min(t,far/h));H.push([mx(o.x+d.x*t),mz(o.z+d.z*t)])}
 g2.beginPath();H.forEach((p,i)=>g2[i?'lineTo':'moveTo'](p[0],p[1]));g2.closePath();g2.fillStyle='rgba(255,197,61,.24)';g2.fill();g2.lineWidth=2*r;g2.strokeStyle='#ff9d00';g2.stroke();const X=mx(oc.target.x),Y=mz(oc.target.z);g2.beginPath();g2.arc(X,Y,4*r,0,7);g2.fillStyle='#ff9d00';g2.fill();g2.lineWidth=1.5*r;g2.strokeStyle='#fff';g2.stroke();
 const s=lees();$('kD').firstElementChild.style.transform=`rotate(${s.a*180/PI}deg)`;$('kB').setAttribute('aria-pressed',isBoven());let b=null,bd=1e9;for(const n of namen){const d=hypot(n.x-oc.target.x,n.z-oc.target.z);if(d<bd){bd=d;b=n}}const t=b?'Bij '+b.t:'';if($('kN').textContent!==t)$('kN').textContent=t}
let kp=null;const punt=e=>{const r=C.getBoundingClientRect();return {x:(clamp((e.clientX-r.left)/r.width,0,1)-.5)*w.maat.w,z:(clamp((e.clientY-r.top)/r.height,0,1)-.5)*w.maat.d}};
C.addEventListener('pointerdown',e=>{if(!w)return;e.preventDefault();try{C.setPointerCapture(e.pointerId)}catch(_){}kp={x:e.clientX,y:e.clientY,sleep:false};const s=(w.modus()==='tour'&&los(),lees());vlieg({...punt(e),d:min(s.d,340*w.maat.af/1.8),k:min(s.k,1)},.55)});
C.addEventListener('pointermove',e=>{if(!kp)return;if(!kp.sleep&&hypot(e.clientX-kp.x,e.clientY-kp.y)<5)return;if(!kp.sleep){kp.sleep=true;if(vlucht){const n=vlucht.naar;stop();const s=lees();s.d=n.d;s.k=n.k;zet(s)}}const s=lees(),p=punt(e);s.x=p.x;s.z=p.z;s.y=w.hAt(p.x,p.z);zet(s)});
for(const n of ['pointerup','pointercancel'])C.addEventListener(n,()=>kp=null);
addEventListener('resize',maat);let klok=0;
window.__kaart={stap,vlieg,lees,grond,boven,noord,alles,groot,los,stop,teken,get bezig(){return !!(vlucht||zoom||glij||grijp||twee)},
 // elk beeld, ook bij de filmcamera: het kaartje bijhouden
 beeld(dt){klok+=dt;if(klok>.07){klok=0;teken()}},
 tilt(){return clamp((lees().k-.35)/.6,0,1)},
 nieuw(n){w=n;cam=w.cam;oc=w.oc;oc.enabled=false;stop();if(!el)luister();
  namen=[];const zet=(t,p,r)=>namen.push({t,x:p.x,z:p.z,r});for(const id in w.N){const n=w.N[id];if(n.type==='start')zet('Winterberg',n.p,0);else if(n.type==='skihut')zet(n.name.replace('Skihut ',''),n.p,0)}for(const p of w.PLEK)zet(p.naam,p,1);for(const id in w.EXTRA)zet(w.EXTRA[id].naam,w.EXTRA[id].p,1);for(const id in w.N){const n=w.N[id];if(/^(he|ka_p|nh_top|bure|l8|aste|rod|kdal|bl|landal|bus_vork)$/.test(id))zet(n.name.replace('Bushalte ','').replace('-top',''),n.p,2)}
  foto=w.kaart.foto;maat();teken()}};
})();
