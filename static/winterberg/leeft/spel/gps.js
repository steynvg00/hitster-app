// De GPS van het Winterberg-spel: uiterlijk (groen email, messing, notenhout) en een eigen topografische winterkaart.
// De kaart wordt uit het hoogtemodel (terrain.json) getekend, met dezelfde bossen, pistes en paden als de 3D-wereld.
// play.js geeft per keer een ctx mee: {c, L, REF, P, t, teams, reach, sel, pad, schat, dicht, opened, tijd}.
(function(){
const G=window.Regels,TAU=Math.PI*2,F='"Alegreya Sans",system-ui,sans-serif';
const CSS=`
#play .gps{position:fixed;inset:0;display:grid;place-items:center;background:rgba(5,10,20,.62);backdrop-filter:blur(4px);z-index:1}
#play .g2{position:relative;width:min(1180px,96vw);height:min(840px,95vh);display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:18px;padding:26px;border-radius:44px;
 background:radial-gradient(120% 90% at 30% 0%,#4d7c6b 0%,#2c5447 38%,#173329 100%);
 box-shadow:0 0 0 3px #7a5a1f,0 0 0 8px #d8ab4e,0 0 0 11px #7a5a1f,0 30px 70px 8px rgba(0,0,0,.65),inset 0 2px 0 rgba(255,255,255,.28),inset 0 -10px 30px rgba(0,0,0,.4)}
#play .g2>.schroef{position:absolute;width:18px;height:18px;border-radius:50%;background:linear-gradient(35deg,transparent 44%,#5a3a06 44% 56%,transparent 56%),radial-gradient(circle at 35% 30%,#ffe9b0,#c9962f 55%,#77500f);box-shadow:0 1px 2px rgba(0,0,0,.6)}
#play .g2 .scherm{position:relative;border-radius:22px;padding:10px;background:linear-gradient(150deg,#8a5d33,#4a2c14 60%,#65401f);box-shadow:inset 0 2px 5px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.2)}
#play .g2 .glas{position:relative;height:100%;border-radius:14px;overflow:hidden;background:#cfdde0;box-shadow:0 0 0 3px #1a120a}
#play .g2 .glas::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:14px;box-shadow:inset 0 0 28px rgba(20,30,40,.45);background:linear-gradient(118deg,rgba(255,255,255,.2) 0,rgba(255,255,255,0) 24%)}
#play .g2 canvas.gmap{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:0;background:none;touch-action:none}
#play .g2 .zoom2{position:absolute;right:14px;bottom:14px;z-index:1;display:grid;gap:10px}
#play .g2 .zoom2 button{width:58px;min-height:58px;padding:0;border-radius:50%;font-size:30px;line-height:1;color:#3a2408;display:grid;place-items:center;background:radial-gradient(circle at 35% 28%,#fff0c4,#e0b04a 52%,#9a6c1c);box-shadow:0 0 0 2px #6b4a14,0 4px 9px rgba(0,0,0,.45)}
#play .g2 .zoom2 svg{width:28px;height:28px}
#play .g2 .zij{display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto auto;gap:12px;text-align:center}
#play .g2 .merk{font:800 23px/1 "Alegreya SC",serif;color:#f0cd7c;text-shadow:0 1px 0 #0a1b15}
#play .g2 .merk small{display:block;font:700 15px/1.3 ${F};color:#e4efe6;margin-top:6px}
#play .g2 .kompas{width:136px;height:136px;justify-self:center;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))}
#play .g2 .naald{transform-origin:70px 70px;transition:transform .6s cubic-bezier(.3,1.5,.5,1)}
#play .g2 .sein{display:block;font:800 15px/1.2 "Alegreya Sans",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#b3123f;animation:sein 1s steps(2) infinite}#play .g2 .sein[hidden]{display:none}@keyframes sein{50%{opacity:.45}}@media(prefers-reduced-motion:reduce){#play .g2 .sein{animation:none}}
#play .g2 .xyz{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#play .g2 .xyz div{background:#101c18;border-radius:9px;padding:6px 2px 7px;box-shadow:inset 0 2px 6px #000,0 1px 0 rgba(255,255,255,.18);color:#6d877b}
#play .g2 .xyz b{letter-spacing:-.04em}#play .g2 .xyz span{display:block;font:700 14px/1 ${F}}
#play .g2 .xyz b{display:block;white-space:nowrap;font:700 clamp(13px,1.45vw,18px)/1.4 "B612 Mono",ui-monospace,Menlo,monospace}
#play .g2 .xyz .aan{color:#ffc95c;text-shadow:0 0 10px rgba(255,180,60,.55)}
#play .g2 .kaartje{background:linear-gradient(#f7ebcd,#ead7a8);color:#3a2412;border-radius:12px;padding:12px;display:grid;align-content:center;gap:4px;overflow:auto;box-shadow:inset 0 0 0 2px #c9a24f,0 2px 5px rgba(0,0,0,.4)}
#play .g2 .kaartje b{font:800 23px/1.1 "Alegreya SC",serif;color:#5a2a14}
#play .g2 .kaartje span{font-size:17px;line-height:1.3}
#play .g2 .leg{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-top:12px;padding-top:12px;border-top:2px solid rgba(122,81,41,.35)}#play .g2 .leg i{display:flex;align-items:center;gap:8px;font:700 16px/1 ${F}}#play .g2 .leg svg{width:44px;height:11px;flex:none}
#play .g2 .zij>button{min-height:64px;font-size:23px}
#play .g2 .zij>button.terug{min-height:52px;font-size:19px;background:rgba(10,27,21,.55);color:#f3e6c4;box-shadow:inset 0 0 0 2px rgba(216,171,78,.6)}
#play .g2 button:disabled{opacity:.45;cursor:default}
#play .gpsBtn{right:18px;bottom:18px;width:112px;height:130px;padding:9px!important;border-radius:24px!important;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:5px;background:radial-gradient(120% 90% at 30% 0%,#4d7c6b,#2c5447 45%,#173329)!important;box-shadow:0 0 0 2px #7a5a1f,0 0 0 5px #d8ab4e,0 0 0 7px #7a5a1f,0 12px 26px rgba(0,0,0,.5)!important}
#play .gpsBtn span{position:relative;display:block;width:100%;height:100%;margin:0;border-radius:12px;background:#dfe8e6 center/230% auto;box-shadow:0 0 0 3px #4a2c14,inset 0 0 10px rgba(0,0,0,.35)}
#play .gpsBtn span::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px;border-radius:50%;background:#a8242b;border:3px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.6)}
#play .gpsBtn em{font:800 18px/1 "Alegreya SC",serif;font-style:normal;color:#f0cd7c;letter-spacing:.06em}
@media (max-width:820px),(max-height:700px){#play .g2 .leg{display:none}}
@media (max-width:820px){#play .g2{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;padding:18px;gap:12px}#play .g2 .zij{grid-template-columns:1fr 1fr;grid-template-rows:auto}#play .g2 .kompas,#play .g2 .merk{display:none}#play .g2 .xyz,#play .g2 .kaartje{grid-column:1/3}}
@media (max-height:640px){#play .g2 .kompas{display:none}#play .g2 .zij{gap:8px}}
@media (prefers-reduced-motion:reduce){#play .g2 .naald{transition:none}}
`;
const streep=Array.from({length:24},(_,i)=>`<path d="M70 ${i%6?17:14}V${i%6?22:25}" stroke="#3a2412" stroke-width="${i%6?1.2:2.4}" transform="rotate(${i*15} 70 70)"/>`).join('');
const HTML=`<section class="gps" data-k="gps" hidden role="dialog" aria-label="GPS-kaart"><div class="g2">
 <i class="schroef" style="left:9px;top:9px"></i><i class="schroef" style="right:9px;top:9px"></i><i class="schroef" style="left:9px;bottom:9px"></i><i class="schroef" style="right:9px;bottom:9px"></i>
 <div class="scherm"><div class="glas"><canvas class="gmap" data-k="gmap" aria-label="Kaart: tik op een gouden tegel"></canvas>
  <div class="zoom2"><button data-k="gIn" aria-label="Inzoomen">+</button><button data-k="gOut" aria-label="Uitzoomen">−</button><button data-k="gMe" aria-label="Naar jullie pion"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="14" cy="14" r="7"/><path d="M14 1v6M14 21v6M1 14h6M21 14h6"/></svg></button><button data-k="gAll" aria-label="Hele kaart"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M4 11V4h7M17 4h7v7M24 17v7h-7M11 24H4v-7"/></svg></button></div></div></div>
 <div class="zij"><div class="merk">Gipfel-Nav<small><span data-k="gTeam"></span> · <span data-k="gCoins"></span></small></div>
  <svg class="kompas" viewBox="0 0 140 140" aria-hidden="true"><defs><radialGradient id="gk1" cx=".35" cy=".3"><stop offset="0" stop-color="#fff0c4"/><stop offset=".6" stop-color="#d8a63f"/><stop offset="1" stop-color="#7a5212"/></radialGradient><radialGradient id="gk2"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e6d3a4"/></radialGradient></defs>
   <circle cx="70" cy="70" r="68" fill="url(#gk1)"/><circle cx="70" cy="70" r="58" fill="url(#gk2)" stroke="#6b4a14" stroke-width="2"/>${streep}
   <g fill="#5a2a14" font-family="Alegreya SC,serif" font-weight="800" font-size="17" text-anchor="middle"><text x="70" y="41">N</text><text x="108" y="76">O</text><text x="70" y="112">Z</text><text x="32" y="76">W</text></g>
   <g class="naald" data-k="gNaald"><path d="M70 43 L78 70 L70 64 L62 70Z" fill="#a8242b"/><path d="M70 97 L78 70 L70 76 L62 70Z" fill="#33465a"/></g><circle cx="70" cy="70" r="6" fill="url(#gk1)" stroke="#6b4a14"/></svg>
  <div class="xyz"><div data-k="gX"><span>X oost</span><b>--</b></div><div data-k="gY"><span>Y noord</span><b>--</b></div><div data-k="gZ"><span>Z hoogte</span><b>---</b></div></div>
  <div class="kaartje" aria-live="polite"><em class="sein" data-k="gSein" hidden></em><b data-k="gNaam"></b><span data-k="gMeta"></span><div class="leg" aria-label="Legenda"><i><svg viewBox="0 0 40 10"><path d="M2 5h36" stroke="#7a4a26" stroke-width="4" stroke-dasharray=".1 7" stroke-linecap="round"/></svg>pad</i><i><svg viewBox="0 0 40 10"><path d="M2 5h36" stroke="#4c5560" stroke-width="8"/><path d="M4 5h32" stroke="#ffd34d" stroke-width="2" stroke-dasharray="6 5"/></svg>bus</i><i><svg viewBox="0 0 40 10"><path d="M2 5h36M11 0v10M20 0v10M29 0v10" stroke="#22262c" stroke-width="2.4"/></svg>lift</i><i><svg viewBox="0 0 40 10"><path d="M1 5h11" stroke="#1f5fd0" stroke-width="7"/><path d="M14 5h11" stroke="#cf2531" stroke-width="7"/><path d="M27 5h12" stroke="#1b1b1f" stroke-width="7"/></svg>piste</i></div></div>
  <button class="go" data-k="gGo" disabled>Ga!</button><button class="terug" data-k="gBack">Terug</button></div></div></section>`;

/* ---- ondergrond: één keer tekenen ---- */
const IW=1400,IH=964,S=1.5;let basis=null,duim='';
const bos=(x,z)=>Math.sin(x*.045+Math.sin(z*.03)*2)+Math.sin(z*.04+Math.sin(x*.02)*3)+Math.sin((x+z)*.025)+.2*Math.sin(x*.31+Math.sin(z*.23)*2)+.17*Math.sin(z*.37+Math.sin(x*.29)*2)+.1*Math.sin(x*.9+z*.7);
const glad=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
function maakBasis(bbox){if(basis)return basis;const w=Math.round(IW*S),h=Math.round(IH*S),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),D=im.data,T=G.terrein(),W=T.w,H=T.h;
 // hoogtemodel licht gladstrijken tegen hoekige lijnen
 let v=Float32Array.from(T.v,x=>x/10);for(let r=0;r<2;r++){const n=new Float32Array(v);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;n[i]=(v[i]*4+v[i-1]*2+v[i+1]*2+v[i-W]*2+v[i+W]*2+v[i-W-1]+v[i-W+1]+v[i+W-1]+v[i+W+1])/16}v=n}
 let lo=1e9,hi=0;for(const x of v){if(x<lo)lo=x;if(x>hi)hi=x}
 const Z=new Float32Array(w*h);for(let y=0;y<h;y++){const fy=Math.min(H-1.001,y/h*(H-1)),j=fy|0,b=fy-j;for(let x=0;x<w;x++){const fx=Math.min(W-1.001,x/w*(W-1)),i=fx|0,a=fx-i,o=j*W+i;Z[y*w+x]=(v[o]*(1-a)+v[o+1]*a)*(1-b)+(v[o+W]*(1-a)+v[o+W+1]*a)*b}}
 const m=(W-1)*10.1/w; // meter per pixel
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=y*w+x,z=Z[o],dx=(Z[y*w+Math.min(w-1,x+2)]-Z[y*w+Math.max(0,x-2)])/(4*m),dy=(Z[Math.min(h-1,y+2)*w+x]-Z[Math.max(0,y-2)*w+x])/(4*m);
  // zonlicht uit het noordwesten: hellingen in de zon warmwit, in de schaduw koel blauw
  const n=Math.hypot(dx,dy,1),licht=(dx*.62+dy*.62+1)/n,q=Math.max(-1,Math.min(1,(licht-1)*2.6)),e=(z-lo)/(hi-lo);
  let R=232+14*e,Gr=239+9*e,B=243+8*e;if(q<0){R+=92*q;Gr+=66*q;B+=30*q}else{R+=20*q;Gr+=12*q;B+=2*q}
  // bos op dezelfde plekken als de bomen in 3D, met een rafelige rand
  const wx=(x/w-.5)*(W-1),wz=(y/h-.5)*(H-1),f=glad(.38,.72,bos(wx,wz));R-=(R*.36)*f;Gr-=(Gr*.2)*f;B-=(B*.29)*f;
  // hoogtelijnen: elke 10 m dun, elke 50 m dik
  const gr=Math.hypot(dx,dy)*m+1e-4,d10=Math.abs(z/10-Math.round(z/10))*10/gr,vijf=Math.round(z/10)%5===0,l=Math.max(0,1-d10/(vijf?1.25:.75))*(vijf?.62:.3)*Math.min(1,gr*6);R+=(122-R)*l;Gr+=(84-Gr)*l;B+=(52-B)*l;
  const p=o*4;D[p]=R;D[p+1]=Gr;D[p+2]=B;D[p+3]=255}
 g.putImageData(im,0,0);
 // kleine boompjes in het bos
 let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<5200;i++){const x=rnd()*w,y=rnd()*h,wx=(x/w-.5)*(W-1),wz=(y/h-.5)*(H-1),b=bos(wx,wz);if(b<.55)continue;const r=3.4+rnd()*2.2;g.fillStyle='rgba(38,84,66,.62)';g.beginPath();g.moveTo(x,y-r*1.7);g.lineTo(x+r*.85,y+r*.5);g.lineTo(x-r*.85,y+r*.5);g.fill();g.fillStyle='rgba(255,255,255,.75)';g.beginPath();g.moveTo(x,y-r*1.7);g.lineTo(x+r*.35,y-r*.75);g.lineTo(x-r*.35,y-r*.75);g.fill()}
 basis=c;const t=document.createElement('canvas');t.width=280;t.height=193;t.getContext('2d').drawImage(c,0,0,280,193);duim=t.toDataURL('image/jpeg',.8);return c}

/* ---- tekenen ---- */
const PISTE={blauw:'#1f5fd0',rood:'#cf2531',zwart:'#1b1b1f'};
let cache={L:null,e:null};
function lijnen(o){if(cache.L===o.L&&cache.p===o.P.edgePts)return cache.e;const [W,D]=o.P.size,nd=Object.fromEntries(o.L.nodes.map(n=>[n.id,n])),e=[];
 for(const x of o.L.edges){const a=nd[x.from],b=nd[x.to];if(!a||!b)continue;const ep=(x.type==='piste'||x.via)&&o.P.edgePts&&o.P.edgePts[x.id];e.push({x,p:ep&&ep.length>2?ep.map(q=>[(q.x+W/2)/W*IW,(q.z+D/2)/D*IH]):[o.gx(a.lat,a.lon),o.gx(b.lat,b.lon)]})}
 cache={L:o.L,p:o.P.edgePts,e};return e}
const ORDE={pad:0,bus:1,piste:2,lift:3};
function tegel(g,n,x,y,r,open){g.save();g.translate(x,y);const rond=(f,s,q=r)=>{g.beginPath();g.arc(0,0,q,0,TAU);g.fillStyle=f;g.fill();g.lineWidth=r*.2;g.strokeStyle=s;g.stroke()},tx=(t,f,k=1.25)=>{g.fillStyle=f;g.font=`800 ${r*k}px ${F}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,0,r*.07)};
 if(n.type==='graaf'){g.restore();return}
 switch(n.type){
 case 'skihut':{const q=r*1.35;rond('#a8242b','#fff',q);g.fillStyle='#fff';g.beginPath();g.moveTo(-q*.62,-q*.02);g.lineTo(0,-q*.62);g.lineTo(q*.62,-q*.02);g.lineTo(q*.42,-q*.02);g.lineTo(q*.42,q*.5);g.lineTo(-q*.42,q*.5);g.lineTo(-q*.42,-q*.02);g.fill();g.fillStyle='#a8242b';g.fillRect(-q*.13,q*.12,q*.26,q*.38);if(n.spel){g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,w=i%2?r*.36:r*.8;g.lineTo(r*1.15+Math.cos(a)*w,-r*1.15+Math.sin(a)*w)}g.closePath();g.fillStyle='#6b3fa0';g.strokeStyle='#fff';g.lineWidth=r*.18;g.lineJoin='round';g.stroke();g.fill()}break}
 case 'kans_groen':rond('#2a8a4b','#fff');tx('?','#fff');break;
 case 'kans_goud':rond('#d49a17','#fff');tx('?','#fff');break;
 case 'loot':g.fillStyle=open?'#8b8b8b':'#7a4a22';g.strokeStyle='#fff';g.lineWidth=r*.2;g.beginPath();g.roundRect(-r,-r*.72,r*2,r*1.5,r*.3);g.fill();g.stroke();g.fillStyle=open?'#ddd':'#f1c45a';g.fillRect(-r,-r*.12,r*2,r*.2);g.fillRect(-r*.2,-r*.25,r*.4,r*.5);break;
 case 'bus':g.fillStyle='#e8b100';g.strokeStyle='#fff';g.lineWidth=r*.2;g.beginPath();g.roundRect(-r*.9,-r*.9,r*1.8,r*1.8,r*.35);g.fill();g.stroke();tx('H','#1f4a37');break;
 case 'speciaal':{g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.62:r*1.35;g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.closePath();g.fillStyle='#6b3fa0';g.strokeStyle='#fff';g.lineWidth=r*.2;g.lineJoin='round';g.stroke();g.fill();break}
 case 'start':rond('#c98a1b','#fff',r*1.25);tx('W','#fff',1.4);break;
 case 'dal':rond('#33465a','#fff',r*.8);break;
 case 'lokaas':rond('#fff','#33465a');tx('▲','#33465a',.95);break;
 default:rond('#fff','#6a4a2c',r*.8);g.beginPath();g.moveTo(-r*.8,0);g.lineTo(r*.8,0);g.moveTo(0,-r*.8);g.lineTo(0,r*.8);g.strokeStyle='#a8242b';g.lineWidth=r*.16;g.stroke()}
 g.restore()}
function teken(o){const {c,L,REF,t,teams,reach,sel,schat,view}=o,g=c.getContext('2d'),d=o.dpr,k=view.s*(c.width/700),b=maakBasis(REF.bbox),s2=(x,y)=>[(x-view.x)*k+c.width/2,(y-view.y)*k+c.height/2],nd=Object.fromEntries(L.nodes.map(n=>[n.id,n])),op=n=>s2(...o.gx(n.lat,n.lon));
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.setLineDash([]);g.fillStyle='#efe2bf';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';const [ox,oy]=s2(0,0);g.drawImage(b,ox,oy,IW*k,IH*k);g.strokeStyle='#8a5d33';g.lineWidth=2*d;g.strokeRect(ox,oy,IW*k,IH*k);
 g.lineCap='round';g.lineJoin='round';const w=Math.max(.9,Math.min(2.2,k/d*1.1))*d,lijn=(p,kl,br,dash)=>{g.strokeStyle=kl;g.lineWidth=br;g.setLineDash(dash||[]);g.beginPath();p.forEach((q,i)=>{const [x,y]=s2(...q);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()};
 for(const {x,p} of [...lijnen(o)].sort((a,b)=>ORDE[a.x.type]-ORDE[b.x.type])){
  if(x.type==='pad'&&x.klein){lijn(p,'rgba(255,255,255,.7)',w*2.4);lijn(p,'#a8242b',w*1.1,[w*.1,w*2.6])}
  else if(x.type==='pad'){lijn(p,'rgba(255,255,255,.75)',w*4);lijn(p,'#7a4a26',w*1.9,[w*.1,w*3.6])}
  else if(x.type==='bus'){lijn(p,'#fff',w*6.4);lijn(p,'#4c5560',w*4.6);lijn(p,'#ffd34d',w*1.1,[w*4,w*4])}
  else if(x.type==='piste'){lijn(p,'rgba(255,255,255,.95)',w*5.4);lijn(p,PISTE[x.label]||PISTE.blauw,w*2.6);const i=p.length>>1,[ax,ay]=s2(...p[Math.max(0,i-1)]),[bx,by]=s2(...p[Math.min(p.length-1,i+(p.length>2?1:0))]),h=Math.atan2(by-ay,bx-ax),mx=(ax+bx)/2,my=(ay+by)/2;g.save();g.translate(mx,my);g.rotate(h);g.setLineDash([]);g.fillStyle=PISTE[x.label]||PISTE.blauw;g.strokeStyle='#fff';g.lineWidth=w*.8;g.beginPath();g.moveTo(w*6,0);g.lineTo(-w*3.4,w*4.2);g.lineTo(-w*3.4,-w*4.2);g.closePath();g.stroke();g.fill();g.restore()}
  else{lijn(p,'#fff',w*3.8);lijn(p,'#22262c',w*1.6);const [ax,ay]=s2(...p[0]),[bx,by]=s2(...p.at(-1)),l=Math.hypot(bx-ax,by-ay),h=Math.atan2(by-ay,bx-ax);g.setLineDash([]);g.strokeStyle='#22262c';g.lineWidth=w*1.5;for(let i=w*13;i<l-w*9;i+=w*13){const X=ax+(bx-ax)*i/l,Y=ay+(by-ay)*i/l,dx=Math.sin(h)*w*3.4,dy=-Math.cos(h)*w*3.4;g.beginPath();g.moveTo(X-dx,Y-dy);g.lineTo(X+dx,Y+dy);g.stroke()}}
  if(o.dicht(x)){const [X,Y]=p.length>2?s2(...p[p.length>>1]):s2((p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2),r=12*d;g.setLineDash([]);g.fillStyle='#d21f2b';g.strokeStyle='#fff';g.lineWidth=3*d;g.beginPath();g.arc(X,Y,r,0,TAU);g.fill();g.stroke();g.fillStyle='#fff';g.fillRect(X-r*.6,Y-r*.18,r*1.2,r*.36)}}
 g.setLineDash([]);
 // hintlijnen
 // de kaart is verdeeld in vakken; elke coördinaat laat een strook van het raster over. Bij een nieuw signaal (o.signaal={k,v}) schuift de strook in beeld
 const st=t.stuk,HK='#b3123f',sig=o.signaal,f=k=>sig&&sig.k===k?sig.v:1,rx=v=>s2(...o.gx(REF.bbox[0],G.lonVanX(v,REF.bbox)))[0],ry=v=>s2(...o.gx(G.latVanY(v,REF.bbox),REF.bbox[2]))[1];g.save();
 g.strokeStyle='rgba(74,44,24,.26)';g.lineWidth=1.2*d;g.setLineDash([]);g.beginPath();for(let v=0;v<=40;v+=G.STAP.x){g.moveTo(rx(v),oy);g.lineTo(rx(v),oy+IH*k)}for(let v=0;v<=27;v+=G.STAP.y){g.moveTo(ox,ry(v));g.lineTo(ox+IW*k,ry(v))}g.stroke();
 const lab=(x,y,tx)=>{g.font=`800 ${17*d}px ${F}`;g.textAlign='left';g.textBaseline='middle';const m=g.measureText(tx).width+14*d;g.fillStyle=HK;g.beginPath();g.roundRect(x,y-14*d,m,28*d,7*d);g.fill();g.fillStyle='#fff';g.fillText(tx,x+7*d,y+d)};
 const strook=(a,b,c1,c2)=>{g.fillStyle='rgba(179,18,63,.17)';g.fillRect(a,b,c1-a,c2-b)},rand=(a,b,c1,c2)=>{for(const [kl,br,ds] of [['rgba(255,255,255,.8)',4*d,[]],[HK,2.2*d,[11*d,7*d]]]){g.strokeStyle=kl;g.lineWidth=br;g.setLineDash(ds);g.beginPath();g.moveTo(a,b);g.lineTo(c1,c2);g.stroke()}};
 if(st.x){const q=1-f('x'),a=rx(schat.x)*(1-q),b=rx(schat.x+G.STAP.x)*(1-q)+c.width*q;strook(a,0,b,c.height);rand(a,0,a,c.height);rand(b,0,b,c.height)}
 if(st.y){const q=1-f('y'),a=ry(schat.y+G.STAP.y)*(1-q),b=ry(schat.y)*(1-q)+c.height*q;strook(0,a,c.width,b);rand(0,a,c.width,a);rand(0,b,c.width,b)}
 g.setLineDash([]);if(st.z)for(const p of schat.plekken)if(p.z===schat.z&&(!st.x||p.x===schat.x)&&(!st.y||p.y===schat.y)){const [x,y]=op(nd[p.id]),r=(20+(1-f('z'))*26)*d;g.globalAlpha=f('z');for(const [kl,br] of [['#fff',6*d],[HK,3*d]]){g.strokeStyle=kl;g.lineWidth=br;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke()}g.globalAlpha=1}
 if(st.x&&f('x')===1)lab(rx(schat.x)+5*d,42*d,'X '+G.bereikTekst('x',schat.x));if(st.y&&f('y')===1)lab(30*d,ry(schat.y+G.STAP.y/2),'Y '+G.bereikTekst('y',schat.y));
 const nog=G.over(schat,t);g._hier=nog.length===1&&(!sig||sig.v===1)&&(()=>{const [x,y]=op(nd[nog[0].id]);lab(x+17*d,y-27*d,'Hier!')});
 g.restore();
 if(sel&&reach)for(const [kl,br] of [['#3a2412',w*6.4],['#ffc93d',w*3.8]])for(const s of o.pad(sel)){const e=lijnen(o).find(q=>q.x.id===s.e.id),a=nd[s.from],z=nd[s.to];lijn(e?e.p:[o.gx(a.lat,a.lon),o.gx(z.lat,z.lon)],kl,br)}
 // tegels
 const r0=Math.max(6.5,Math.min(13,5.2*k/d+3))*d,puls=.5+.5*Math.sin(o.tijd*4),rij=[...L.nodes].sort((a,b)=>!!(reach&&reach.best[a.id])-!!(reach&&reach.best[b.id]));
 for(const n of rij){const [x,y]=op(n),h=reach&&reach.best[n.id];if(h){g.beginPath();g.arc(x,y,r0*1.75+puls*2.5*d,0,TAU);g.fillStyle=n.id===sel?'rgba(255,255,255,.95)':'rgba(255,201,61,.9)';g.fill();g.lineWidth=2.2*d;g.strokeStyle='#3a2412';g.stroke()}tegel(g,n,x,y,r0,o.opened.has(n.id))}
 // namen van de vaste plekken, en prijskaartjes op bereikbare tegels
 g.textBaseline='middle';if(k/d>.62)for(const n of L.nodes){if(!['skihut','start','speciaal','lokaas'].includes(n.type))continue;const [x,y]=op(n),tx=n.name.replace('Skihut ','').replace(/ \(.*/,'');g.font=`800 ${15*d}px ${F}`;g.textAlign='center';g.lineWidth=4.5*d;g.strokeStyle='rgba(255,255,255,.92)';g.strokeText(tx,x,y+r0*1.9+11*d);g.fillStyle='#2a1a0c';g.fillText(tx,x,y+r0*1.9+11*d)}
 const vol=[];if(reach&&k/d>.8)for(const id in reach.best){const n=nd[id],[x,y]=op(n),tx=o.prijs(reach.best[id][0]),m=(g.font=`800 ${14*d}px ${F}`,g.measureText(tx).width+12*d),boven=y-r0*1.75-15*d,vrij=v=>!vol.some(([a,b,w2])=>Math.abs(a-x)<(w2+m)/2+3*d&&Math.abs(b-v)<25*d),yy=vrij(boven)?boven:vrij(y+r0*1.75+15*d)?y+r0*1.75+15*d:boven-26*d;vol.push([x,yy,m]);g.fillStyle='#3a2412';g.beginPath();g.roundRect(x-m/2,yy-11*d,m,22*d,7*d);g.fill();g.fillStyle='#ffe3a0';g.textAlign='center';g.fillText(tx,x,yy+d)}
 // graafplekken: rood met nummer; wat de hints of een open kuil uitsluiten dooft uit
 {const nog=new Set(G.over(schat,t).map(p=>p.nr)),was=sig?new Set(G.over(schat,{stuk:{...t.stuk,[sig.k]:false}}).map(p=>p.nr)):nog,R=Math.max(9,Math.min(14,7+3.4*k/d))*d;for(const p of [...schat.plekken].sort((a,b)=>nog.has(a.nr)-nog.has(b.nr))){const [x,y]=op(nd[p.id]),aan=nog.has(p.nr),dooft=!aan&&was.has(p.nr)?sig.v:1,r=aan?R:R*(1-.42*dooft);
  g.globalAlpha=aan?1:1-.5*dooft;g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=aan||dooft<.5?'#a8242b':'#8d8171';g.fill();g.lineWidth=2*d;g.strokeStyle='#fff6dc';g.stroke();if(aan||dooft<1||R>12*d){g.fillStyle='#fff6dc';g.font=`800 ${r*1.25}px ${F}`;g.textAlign='center';g.textBaseline='middle';g.fillText(p.nr,x,y+d*.6)}
  if(!aan&&dooft===1){g.strokeStyle='#fff6dc';g.lineWidth=2*d;g.beginPath();g.moveTo(x-r*.65,y+r*.65);g.lineTo(x+r*.65,y-r*.65);g.stroke()}g.globalAlpha=1}}
 // teams als vaantjes, het eigen team met een puls
 const me=nd[t.at],[mx,my]=op(me);g.beginPath();g.arc(mx,my,r0*1.6+puls*9*d,0,TAU);g.strokeStyle=`rgba(168,36,43,${1-puls*.75})`;g.lineWidth=4*d;g.stroke();
 const groep={};for(const m of teams)(groep[m.at]=groep[m.at]||[]).push(m);for(const at in groep)groep[at].forEach((m,i)=>{const [x,y]=op(nd[at]),q=(m===t?1.25:1)*d,X=x+(i-(groep[at].length-1)/2)*15*d,Y=y-r0*.6;g.strokeStyle='#2a1a0c';g.lineWidth=2.6*q;g.beginPath();g.moveTo(X,Y);g.lineTo(X,Y-30*q);g.stroke();g.fillStyle=m.c;g.strokeStyle='#fff';g.lineWidth=1.8*q;g.beginPath();g.moveTo(X,Y-31*q);g.lineTo(X+18*q,Y-24.5*q);g.lineTo(X,Y-18*q);g.closePath();g.fill();g.stroke()});
 if(g._hier){g._hier();g._hier=null}
 // liniaal langs de rand: X boven, Y links, per 100 m
 const h=24*d;g.fillStyle='rgba(247,235,205,.94)';g.fillRect(0,0,c.width,h);g.fillRect(0,0,h,c.height);g.strokeStyle='#8a5d33';g.lineWidth=d;g.beginPath();g.moveTo(h,h);g.lineTo(c.width,h);g.moveTo(h,h);g.lineTo(h,c.height);g.stroke();g.fillStyle='#3a2412';g.font=`800 ${13*d}px ${F}`;g.textAlign='center';
 for(let i=0;i<=40;i++){const x=s2(...o.gx(REF.bbox[0],G.lonVanX(i,REF.bbox)))[0];if(x<h||x>c.width)continue;g.beginPath();g.moveTo(x,h);g.lineTo(x,h-(i%5?5:8)*d);g.stroke();if(i%5===0)g.fillText(i,x,h*.4)}
 for(let i=0;i<=27;i++){const y=s2(...o.gx(G.latVanY(i,REF.bbox),REF.bbox[2]))[1];if(y<h||y>c.height)continue;g.beginPath();g.moveTo(h,y);g.lineTo(h-(i%5?5:8)*d,y);g.stroke();if(i%5===0)g.fillText(i,h*.4,y)}
 g.fillStyle='#e9d5a5';g.fillRect(0,0,h,h)}
window.Gps={CSS,HTML,teken,basis:maakBasis,duim:()=>duim,IW,IH};
})();
