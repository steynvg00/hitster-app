// Camera en lichaamsherkenning. Alles gebeurt in deze browser; er gaat geen beeld naar buiten en er wordt niets opgeslagen.
window.BW=window.BW||{};
(function(){
const url=f=>new URL(f,document.baseURI).href;let model=null;
async function laad(meld){const v=await import('./lib/vision_bundle.mjs');meld('Lichaamsherkenning laden…');
 const b=atob(await (await fetch('lib/pose-model.json')).json()),buf=new Uint8Array(b.length);for(let i=0;i<b.length;i++)buf[i]=b.charCodeAt(i);
 for(const delegate of ['GPU','CPU'])try{const l=await v.PoseLandmarker.createFromOptions({wasmLoaderPath:url('lib/vision_wasm_internal.js'),wasmBinaryPath:url('lib/vision_wasm_internal.wasm')},{baseOptions:{modelAssetBuffer:buf.slice(),delegate},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});l.soort=delegate;return l}catch(e){console.warn('lichaamsherkenning via '+delegate+' lukt niet',e)}
 throw {code:'model'}}
BW.Camera={video:null,punten:null,aspect:4/3,ms:0,fps:0,aan:false,
 async start(meld=()=>{}){if(this.aan)return;
  if(!navigator.mediaDevices?.getUserMedia)throw {code:'geen'};
  const perm=await (window.claude?.use?window.claude.use('permissions').catch(()=>null):null);if(perm){const r=await perm.request(['camera']).catch(()=>null);if(r&&r.camera==='unavailable')throw {code:'app'};if(r&&r.camera==='denied')throw {code:'nee'}}
  meld('Camera aanzetten…');let s;try{s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:30},facingMode:'user'},audio:false})}catch(e){throw {code:e.name==='NotAllowedError'?'nee':e.name==='NotFoundError'?'geen':e.name==='NotReadableError'?'bezet':'fout',e}}
  const v=this.video=document.createElement('video');v.playsInline=v.muted=true;v.srcObject=s;await v.play();this.aspect=v.videoWidth/v.videoHeight;
  try{model=model||await laad(meld)}catch(e){this.stop();throw e.code?e:{code:'model',e}}this.aan=true;this.soort=model.soort;this.tv=-1;this.wacht=0;this.lx=null},
 stop(){this.aan=false;if(this.video){this.video.srcObject?.getTracks().forEach(t=>t.stop());this.video=null}this.punten=null},
 // per beeld aanroepen; geeft true als er nieuwe punten zijn
 tik(now){const v=this.video;if(!this.aan||!v||v.readyState<2||v.currentTime===this.tv||now<this.wacht)return false;this.tv=v.currentTime;const a=performance.now();let r;try{r=model.detectForVideo(v,now)}catch(e){return false}const d=performance.now()-a;this.ms+=(d-this.ms)*.1;
  // op een trage laptop niet elk camerabeeld bekijken, anders hapert het spel
  this.wacht=now+Math.min(90,d*.9);if(this.t0)this.fps+=(1000/(now-this.t0)-this.fps)*.1;this.t0=now;const A=this.aspect;
  const L=r.landmarks.map(q=>q.map(p=>({x:(1-p.x)*A,y:p.y,visibility:p.visibility}))),w=q=>Math.abs(q[11].x-q[12].x)+.02,c=q=>(q[11].x+q[12].x)/2;
  // meer mensen in beeld: eerst de grootste, daarna degene die het dichtst bij de vorige plek staat
  L.sort((p,q)=>this.lx===null?w(q)-w(p):Math.abs(c(p)-this.lx)-Math.abs(c(q)-this.lx));this.punten=L[0]||null;if(L[0])this.lx=c(L[0]);return true},
 vergeet(){this.lx=null},
 teken(cv,{kleur='#ffd76a',doel=null,delen=null}={}){const v=this.video,x=cv.getContext('2d'),W=cv.width,H=cv.height;x.clearRect(0,0,W,H);if(!v||!v.videoWidth)return;const A=this.aspect,s=Math.max(W/A,H),dw=s*A,ox=(W-dw)/2,oy=(H-s)/2;x.save();x.translate(W-ox,oy);x.scale(-1,1);x.drawImage(v,0,0,dw,s);x.restore();
  const p=this.punten;if(!p)return;const P=i=>[ox+p[i].x*s,oy+p[i].y*s],lijn=(a,b,k,w)=>{x.strokeStyle=k;x.lineWidth=w;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()},goed=i=>(p[i].visibility??1)>.4;x.lineCap='round';const D=Math.max(4,H/90);
  if(doel){const T=Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y)*s*.82;x.globalAlpha=.55;for(const [k,sc,,,sd] of BW.LEDEN){let a=P(sc);for(const g of doel[k]){const r=g*Math.PI/180,b=[a[0]+sd*Math.sin(r)*T,a[1]+Math.cos(r)*T];lijn(a,b,'#fff',D*4.5);a=b}}x.globalAlpha=1}
  for(const [a,b] of [[11,12],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]])if(goed(a)&&goed(b))lijn(P(a),P(b),kleur,D);
  for(const [k,a,b,c] of BW.LEDEN)[[a,b],[b,c]].forEach(([q,r],i)=>{if(!goed(q)||!goed(r))return;const d=delen?.find(e=>e.k===k&&e.i===i);lijn(P(q),P(r),d?(d.v>.7?'#39e08a':d.v>.35?'#ffd76a':'#ff6a4d'):kleur,D*1.4)})}
};
BW.CAMFOUT={app:'De camera werkt niet in de Claude-app. Open deze pagina in Chrome op je Mac.',nee:'De browser geeft de camera niet vrij. Klik op het camera-icoon in de adresbalk, sta de camera toe en probeer het opnieuw.',geen:'Er is geen camera gevonden.',bezet:'De camera is al in gebruik door een ander programma, zoals FaceTime of Zoom.',model:'De lichaamsherkenning kon niet laden. Controleer de wifi en probeer het opnieuw.',fout:'De camera ging niet aan. Probeer het opnieuw.'};
})();
