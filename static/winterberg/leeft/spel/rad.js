// Draairad voor de speelmodus (gewoon / kans groen / kans goud), naar het ontwerp in winterberg/rad/ (mockup "Winterberg rad").
// Rad.spin(kind, teamName) -> Promise<{id, ...uitkomst}>. Elk vak even groot = echte kans. Uitkomst wordt bepaald bij loslaten / Draai.
(function(){
const TAU=Math.PI*2,BASE='spel/rad/';
const IMG={};
for(const n of['pouch','chest','storm','snowboard','sled','keyhole','ticket','piggy'])IMG[n]=Object.assign(new Image(),{src:BASE+'i/'+n+'.png'});
// Uitkomsten. Effect-velden: coins (±munten), steps (gratis stappen), turbo, secret ('blind'|'kies3'), skill ('pot'|'team').
const O={
 n0:{lab:'0',num:'0',t:'Niets',d:'Geen munten deze keer.',coins:0},
 n1:{lab:'+1',num:'+1',t:'+1 munt',d:'Jullie krijgen 1 munt.',coins:1},
 n2:{lab:'+2',num:'+2',t:'+2 munten',d:'Jullie krijgen 2 munten.',coins:2},
 g1:{lab:'+1',ic:'pouch',t:'+1 munt',d:'Jullie krijgen 1 munt.',coins:1},
 g2:{lab:'+2',ic:'pouch',t:'+2 munten',d:'Jullie krijgen 2 munten.',coins:2},
 g3:{lab:'+3',ic:'pouch',t:'+3 munten',d:'Jullie krijgen 3 munten.',coins:3},
 gm:{lab:'−1',ic:'storm',t:'Lekke skipas',d:'Lever 1 munt in (nooit onder 0).',coins:-1,bad:1},
 gs:{lab:'+2 stap',ic:'snowboard',t:'+2 gratis stappen',d:'Loop meteen 2 stappen zonder te betalen (een lift telt als 2).',x:'De tegel waar je stopt doet niets, behalve een skihut, lootbox of speciale plek.',steps:2},
 gd:{lab:'Turbo',ic:'sled',t:'Bobslee-turbo',d:'Volgende beurt is elke munt 2 stappen waard, en mogen jullie 2× zo ver.',turbo:1},
 gk:{lab:'Secret',ic:'keyhole',t:'Secret wisselen',d:'Leg 1 van je 2 secrets af en trek blind een nieuwe.',x:'Wat je met de oude kaart al verdiende, hou je.',secret:'blind'},
 gl:{lab:'Skill',ic:'ticket',t:'Skill wisselen',d:'Ruil je skill-pas blind met een pas uit de pot.',skill:'pot'},
 o4:{lab:'+4',ic:'pouch',t:'+4 munten',d:'Jullie krijgen 4 munten.',coins:4},
 o6:{lab:'+6',ic:'chest',t:'Schatkist! +6',d:'Jullie krijgen 6 munten.',coins:6},
 om:{lab:'−2',ic:'storm',t:'Sneeuwstorm',d:'Lever 2 munten in (nooit onder 0).',coins:-2,bad:1},
 os:{lab:'+3 stap',ic:'snowboard',t:'+3 gratis stappen',d:'Loop meteen 3 stappen zonder te betalen (een lift telt als 2).',x:'De tegel waar je stopt doet niets, behalve een skihut, lootbox of speciale plek.',steps:3},
 od:{lab:'Turbo',ic:'sled',t:'Bobslee-turbo',d:'Volgende beurt is elke munt 2 stappen waard, en mogen jullie 2× zo ver.',turbo:1},
 ok:{lab:'Secret',ic:'keyhole',t:'Secret kiezen',d:'Leg 1 van je 2 secrets af. Trek er 3, kies er 1, de rest gaat onderop de stapel.',x:'Wat je met de oude kaart al verdiende, hou je.',secret:'kies3'},
 ol:{lab:'Skill',ic:'ticket',t:'Skill ruilen',d:'Ruil je skill-pas met een team naar keuze. Zij krijgen de jouwe.',skill:'team'}
};
const W={
 gewoon:{name:'Het rad',seq:['n1','n0','n1','n2','n1','n0','n1','n2'],
  col:{n0:['#47301c','#f3e3b5'],n1:['#f3e3b5','#47301c'],n2:['#8a2a1f','#f3e3b5']},rim:['#7a5129','#3b2613'],peg:'#e8c46a'},
 groen:{name:'Kans groen',seq:['g2','gk','g1','gs','g2','gl','gm','g3','gs','gk','g2','gd'],
  col:{a:['#1f4a35','#f3e3b5'],b:['#2f6b4c','#f3e3b5'],bad:['#3a2a2a','#f3c9bd']},rim:['#7a5129','#3b2613'],peg:'#e8c46a'},
 goud:{name:'Kans goud',seq:['o4','ok','od','ol','os','om','o4','ok','o6','ol','os','od'],
  col:{a:['#16233f','#f6dc8f'],b:['#22345a','#f6dc8f'],bad:['#3a2230','#f3c9bd'],jack:['#8a6118','#fff3c8']},rim:['#f0cd70','#8a6118'],peg:'#fff3c8'}
};
const CSS=`
#rad{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:#120c14 url(${BASE}apres.jpg) center/cover;font:17px/1.4 "Alegreya Sans",system-ui,sans-serif;color:#f6ead0;-webkit-user-select:none;user-select:none}
#rad[hidden]{display:none}
#rad::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 58% 70% at 50% 52%,#0d0805b3 0%,#0d080566 45%,#0000 75%),linear-gradient(#0000 60%,#0b0714aa)}
#rad .in{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;height:100%;width:100%;padding:16px 20px 20px}
#rad .hd{text-align:center}
#rad .hd small{display:block;font:800 15px "Alegreya Sans";letter-spacing:.14em;text-transform:uppercase;color:#e8c46a}
#rad .hd h2{margin:0;font:800 clamp(28px,4.4vw,44px)/1.05 "Alegreya SC",serif;color:#f3e3b5;text-shadow:0 2px 6px #000}
#rad .wbox{position:relative;flex:none;width:min(92vw,calc(100vh - 210px),720px);height:min(92vw,calc(100vh - 210px),720px);touch-action:none;cursor:grab}
#rad canvas{width:100%;height:100%;display:block}
#rad .ptr{position:absolute;left:50%;top:-1.5%;width:10%;height:auto;margin-left:-5%;transform-origin:50% 20%;filter:drop-shadow(0 4px 4px #0009);transition:transform .08s}
#rad .ft{display:flex;gap:14px;align-items:center;justify-content:center;min-height:64px}
#rad .ft span{text-shadow:0 1px 3px #000;opacity:.9}
#rad button{font:800 22px "Alegreya SC",serif;min-height:56px;padding:0 40px;border-radius:14px;border:2px solid #c9a24f;background:linear-gradient(#a53a2c,#8a2a1f 55%,#6c1f16);color:#fff3d6;cursor:pointer;box-shadow:0 8px 22px #000a}
#rad button:disabled{opacity:.5;cursor:default}
#rad button:focus-visible{outline:3px solid #e8c46a;outline-offset:3px}
#rad .pop{position:absolute;left:50%;bottom:22px;transform:translate(-50%,30%);opacity:0;transition:.35s;width:min(92vw,620px);background:#f3e3b5;color:#3a2412;border:3px solid #c9a24f;border-radius:18px;padding:16px 18px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:16px;align-items:center;box-shadow:0 14px 40px #000c;pointer-events:none}
#rad .pop.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#rad .pop .ic{width:84px;height:84px;border-radius:50%;background:radial-gradient(#2a3a5c,#121b30);display:grid;place-items:center;border:4px solid #c9a24f}
#rad .pop .ic img{width:80%;height:80%;object-fit:contain}
#rad .pop .ic b{font:800 34px "Alegreya SC",serif;color:#e8c46a}
#rad .pop h3{font:800 28px/1.05 "Alegreya SC",serif;margin:0 0 4px;color:#5a2a14}
#rad .pop p{margin:0;font-size:17px;line-height:1.3}
#rad .pop small{display:block;margin-top:4px;font-size:15px;color:#7a5a3a;font-style:italic}
#rad .pop button{font-size:19px;padding:0 22px}
@media(prefers-reduced-motion:reduce){#rad .ptr,#rad .pop{transition:none}}
`;
let root,cv,ptr,ac,kind='gewoon',rot=0,last=0,spinning=false,done=null;
const segAt=(k,r)=>{const a=TAU/W[k].seq.length;return Math.floor((((-r)%TAU)+TAU)%TAU/a)};
const ease=p=>1-Math.pow(1-p,4);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function segCol(w,id,i){const o=O[id];if(w.col[id])return w.col[id];if(o.bad)return w.col.bad;if(id==='o6')return w.col.jack;return i%2?w.col.b:w.col.a}
function draw(){const cx=cv.getContext('2d'),S=cv.width,R=S/2,w=W[kind],n=w.seq.length,a=TAU/n;
 cx.clearRect(0,0,S,S);cx.save();cx.translate(R,R);
 cx.beginPath();cx.arc(0,0,R-4,0,TAU);cx.fillStyle='#0006';cx.fill();
 const g=cx.createRadialGradient(0,0,R*.86,0,0,R);g.addColorStop(0,w.rim[1]);g.addColorStop(.5,w.rim[0]);g.addColorStop(1,w.rim[1]);
 cx.beginPath();cx.arc(0,0,R-8,0,TAU);cx.fillStyle=g;cx.fill();
 cx.rotate(rot);const r=R*.86;
 w.seq.forEach((id,i)=>{const [bg,fg]=segCol(w,id,i),s=-Math.PI/2+i*a,o=O[id];
  cx.beginPath();cx.moveTo(0,0);cx.arc(0,0,r,s,s+a);cx.closePath();cx.fillStyle=bg;cx.fill();cx.strokeStyle='#00000055';cx.lineWidth=3;cx.stroke();
  cx.save();cx.rotate(s+a/2);cx.fillStyle=fg;cx.textAlign='center';cx.textBaseline='middle';
  if(o.num){cx.translate(r*.56,0);cx.rotate(Math.PI/2);cx.font='800 '+(S*.12)+'px "Alegreya SC",serif';cx.fillText(o.num,0,0);
   cx.font='700 '+(S*.034)+'px "Alegreya Sans",sans-serif';cx.fillText(o.num==='0'?'niets':(o.num==='+1'?'munt':'munten'),0,-r*.3)}
  else{cx.translate(r*.6,0);cx.rotate(Math.PI/2);const im=IMG[o.ic],sz=S*.12;
   if(im.complete&&im.naturalWidth){const q=Math.min(sz/im.naturalWidth,sz/im.naturalHeight);cx.drawImage(im,-im.naturalWidth*q/2,-im.naturalHeight*q/2,im.naturalWidth*q,im.naturalHeight*q)}
   cx.font='800 '+(S*.036)+'px "Alegreya SC",serif';cx.fillText(o.lab,0,-r*.27)}
  cx.restore()});
 for(let i=0;i<n;i++){const s=-Math.PI/2+i*a;cx.beginPath();cx.arc(Math.cos(s)*R*.92,Math.sin(s)*R*.92,S*.014,0,TAU);cx.fillStyle=w.peg;cx.fill();cx.strokeStyle='#0008';cx.lineWidth=2;cx.stroke()}
 cx.restore();cx.save();cx.translate(R,R);
 const h=cx.createRadialGradient(-12,-12,4,0,0,S*.09);h.addColorStop(0,'#fff3c8');h.addColorStop(.5,'#e8c46a');h.addColorStop(1,'#7a5520');
 cx.beginPath();cx.arc(0,0,S*.085,0,TAU);cx.fillStyle=h;cx.fill();cx.strokeStyle='#3b2613';cx.lineWidth=4;cx.stroke();
 cx.fillStyle='#3b2613';cx.textAlign='center';cx.textBaseline='middle';cx.font='800 '+(S*.03)+'px "Alegreya SC",serif';cx.fillText('M!XUP',0,2);cx.restore()}
function click(){try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=1400;g.gain.setValueAtTime(.05,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.05);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.06)}catch(e){}}
function pose(r){const sg=segAt(kind,r);if(sg!==last){last=sg;click();ptr.style.transform='rotate(-14deg)';setTimeout(()=>ptr.style.transform='',70)}rot=r;draw()}
const q=k=>root.querySelector(`[data-r="${k}"]`);
function build(){const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
 root=document.createElement('section');root.id='rad';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Draairad');
 root.innerHTML=`<div class="in"><div class="hd"><small data-r="team">Team</small><h2 data-r="name">Rad</h2></div>
 <div class="wbox" data-r="box"><canvas width="1000" height="1000" aria-label="Draairad, veeg om te draaien"></canvas>
 <svg class="ptr" viewBox="0 0 54 70" aria-hidden="true"><path d="M27 68 L8 22 A20 20 0 1 1 46 22 Z" fill="#8a2a1f" stroke="#e8c46a" stroke-width="3"/><circle cx="27" cy="18" r="7" fill="#e8c46a"/></svg></div>
 <div class="ft"><span>Veeg over het rad, of</span><button data-r="spin">Draai</button></div></div><div class="pop" data-r="pop" aria-live="polite"></div>`;
 document.body.append(root);cv=root.querySelector('canvas');ptr=root.querySelector('.ptr');
 q('spin').addEventListener('click',()=>spin(1,1));
 const box=q('box');let drag=null;
 const ang=e=>{const r=box.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)};
 box.addEventListener('pointerdown',e=>{if(spinning||!done)return;box.setPointerCapture(e.pointerId);drag={a:ang(e),h:[[performance.now(),rot]]}});
 box.addEventListener('pointermove',e=>{if(!drag)return;let d=ang(e)-drag.a;d=Math.atan2(Math.sin(d),Math.cos(d));drag.a+=d;pose(rot+d);drag.h.push([performance.now(),rot]);if(drag.h.length>6)drag.h.shift()});
 const up=()=>{if(!drag)return;const h=drag.h,[t1,r1]=h[h.length-1],[t0,r0]=h[0];drag=null;const v=(r1-r0)/Math.max(16,t1-t0)*1000;if(Math.abs(v)>3)spin(Math.sign(v),(Math.abs(v)-3)/3)};
 box.addEventListener('pointerup',up);box.addEventListener('pointercancel',up);
 Object.values(IMG).forEach(im=>im.addEventListener('load',()=>{if(!root.hidden)draw()}))}
let beurt=0;const stop=()=>{beurt++;done=null;spinning=false;if(root)root.hidden=true};
function spin(dir,power){if(spinning||!done)return;spinning=true;const nr=++beurt;q('spin').disabled=true;
 try{ac=ac||new AudioContext();ac.resume()}catch(e){}
 const n=W[kind].seq.length,a=TAU/n,i=Math.floor(Math.random()*n),u=.18+Math.random()*.64;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,turns=reduce?1:Math.round(4+Math.min(4,power||0)),from=rot;
 let end=-(i+u)*a;if(dir<0){while(end>from-turns*TAU)end-=TAU}else{while(end<from+turns*TAU)end+=TAU}
 const dur=reduce?500:4200+Math.min(4,power||0)*350,t0=performance.now();
 const f=()=>{if(nr!==beurt)return;const p=Math.min(1,(performance.now()-t0)/dur);pose(from+(end-from)*ease(p));if(p<1)requestAnimationFrame(f);else result(W[kind].seq[i])};f()}
function result(id){const o=O[id],p=q('pop');
 p.innerHTML=`<div class="ic">${o.ic?`<img src="${BASE}i/${o.ic}.png" alt="">`:`<b>${esc(o.num)}</b>`}</div><div><h3>${esc(o.t)}</h3><p>${esc(o.d)}</p>${o.x?`<small>${esc(o.x)}</small>`:''}</div><button data-r="ok">Verder</button>`;
 p.classList.add('on');const b=q('ok');b.focus();b.addEventListener('click',()=>{const d=done;done=null;spinning=false;p.classList.remove('on');root.hidden=true;d&&d({id,...o})})}
function open(k,teamName){if(!root)build();kind=W[k]?k:'gewoon';rot=0;last=0;spinning=false;beurt++;q('spin').disabled=false;q('pop').classList.remove('on');
 q('team').textContent='Team '+teamName;q('name').textContent=W[kind].name;root.hidden=false;draw();document.fonts?.ready.then(()=>{if(!root.hidden)draw()});q('spin').focus();
 return new Promise(ok=>{done=ok})}
window.Rad={spin:open,stop,O,W};
})();
