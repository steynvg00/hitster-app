// Koppelt "Winterberg leeft" aan de M!XUP-app. Dit is het enige bestand hier dat niet uit het artifact komt.
// Het spel vraagt net als in het artifact om window.claude.use('db'); hier gaan die documenten naar de app.
(function(){
const START=JSON.parse(document.getElementById('app-spel').textContent),API='/api/winterberg/'+START.spel;
const slaap=ms=>new Promise(ok=>setTimeout(ok,ms));

/* ---- op dit toestel bewaren: elk spel zijn eigen laatje ---- */
const S=Storage.prototype,lees=S.getItem,zet=S.setItem,weg=S.removeItem,la=k=>String(k).startsWith('wb-')?`wb:${START.spel}:${k}`:k;
S.getItem=function(k){return lees.call(this,la(k))};
S.setItem=function(k,v){zet.call(this,la(k),v);if(this===localStorage)naar(k,String(v))};
S.removeItem=function(k){weg.call(this,la(k));if(this===localStorage)naar(k,null)};
const stil=(k,v)=>{try{zet.call(localStorage,la(k),v)}catch(e){}};

/* ---- documenten ---- */
const melding=document.createElement('div');melding.setAttribute('role','status');melding.style.cssText='position:fixed;z-index:9999;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);max-width:92vw;padding:9px 16px;border-radius:12px;background:#4a1530;color:#ffd5da;font:600 15px/1.3 system-ui,sans-serif;pointer-events:none;display:none';
document.body.append(melding);
const meld=t=>{melding.textContent=t;melding.style.display=t?'block':'none'};
const wacht={},gestuurd={};let klaar=false;
// Per document gaat er één tegelijk; de nieuwste versie telt. Zonder internet blijft hij het proberen, het spel gaat intussen door.
function stuur(pad,data){
 // de editor bewaart bij het sluiten nog eens hetzelfde; dat zou een wijziging uit de console terugdraaien
 if(pad.startsWith('layouts/')){if(gestuurd[pad]===data.layout)return Promise.resolve();gestuurd[pad]=data.layout;laatst=Date.now();versie=null}
 const w=wacht[pad]||(wacht[pad]={});w.data=data;w.uit=w.uit||(async()=>{let mis=0;
  try{while(w.data){const d=w.data;let r=null;w.data=null;try{r=await fetch(`${API}?pad=${pad}`,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(d)})}catch(e){}
   if(r&&r.ok){mis=0;if(!klaar)meld('');if(pad==='layouts/'+bord){laatst=Date.now();versie=await r.json().then(j=>j.versie,()=>null)}continue}
   if(r&&r.status===410){klaar=true;meld('Dit spel is afgerond, er wordt niets meer bewaard. Maak in de console een kopie om opnieuw te spelen.');throw new Error('afgerond')}
   if(r&&r.status<500){meld('Bewaren mag niet meer op dit toestel. Open de link naar het bord opnieuw.');throw new Error('bewaren '+r.status)}
   w.data=w.data||d;mis++;if(mis>1)meld('Geen verbinding. Speel gewoon door, het spel wordt straks bewaard.');await slaap(Math.min(15000,1000*2**mis))}}
  finally{w.uit=null}})();return w.uit}
const doc=pad=>({
 async get(){const r=await fetch(`${API}?pad=${pad}`);if(!r.ok)throw new Error('laden '+r.status);const {data}=await r.json();return {exists:!!data,data:()=>data,metadata:{fromCache:false}}},
 set:data=>stuur(pad,data)});
window.claude={use:async w=>w==='db'?{doc}:null};
addEventListener('beforeunload',e=>{if(!klaar&&Object.values(wacht).some(w=>w.uit))e.preventDefault()});

/* ---- de minigames openen in de app in plaats van in het artifact ---- */
let regels;Object.defineProperty(window,'Regels',{configurable:true,get:()=>regels,set(r){regels=r;for(const s of Object.values(r.SPELLEN||{}))for(const u of s.url||[])u[1]=u[1].replace(/^https:\/\/claude\.ai\/artifact\/6JwRBtMqZ7kMPWGoCFHjnx#/,`/winterberg/mini/index.html?spel=${START.spel}#`)}});

/* ---- instellingen: gelijk aan de console ---- */
let laatst=0,klok={},versie=START.bordVersie,bord=START.bord;
function naar(k,v){if(k==='wb-cur'){bord=v||'wereld';versie=null}const d=k==='wb-cur'?['spel/bord',{bord:v||'wereld'}]:k==='wb-regels'?['spel/regels',{regels:v||'{}',t:Date.now()}]:k==='wb-spelers'?['spel/spelers',{namen:v||'{}',t:Date.now()}]:null;
 if(!d)return;laatst=Date.now();clearTimeout(klok[k]);klok[k]=setTimeout(()=>stuur(...d).catch(()=>{}),600)}
function neemOver(i){stil('wb-regels',JSON.stringify({...i.regels,v:2}));stil('wb-spelers',JSON.stringify(i.namen))}
// de startvolgorde van de puzzel in de console; leeg = het spel schudt zelf
const volg=i=>{window.__spelVolgorde=i.volgorde&&i.volgorde.length?i.volgorde:null};
neemOver(START);volg(START);stil('wb-cur',START.bord);
// Verandert de host iets terwijl het bord open staat, dan geldt dat voor het volgende nieuwe spel. Een ander bord of
// andere kaarten vragen om opnieuw laden, en dat gebeurt alleen als er niet gespeeld of getekend wordt.
const rust=()=>!document.body.classList.contains('playing')&&document.getElementById('bordkaart')?.hidden!==false;
async function kijk(){if(document.visibilityState!=='visible'||Date.now()-laatst<5000)return;const van=Date.now();
 try{const r=await fetch(API);if(!r.ok)return;const i=await r.json();volg(i);if(laatst>van)return;neemOver(i);const anders=i.bord!==bord||(versie!==null&&i.bordVersie!==versie)||String(i.uit)!==String(START.uit);versie=i.bordVersie;if(!anders)return;if(rust())location.reload();else versie=-1}catch(e){}}
setInterval(kijk,20000);document.addEventListener('visibilitychange',kijk);

/* ---- bijsturen: wat de host klaarzet gaat in aan het begin van een beurt, als de iPad wordt doorgegeven ---- */
// Wat is toegepast wordt eerst hier onthouden en dan gemeld. Zo telt niets dubbel als de melding niet aankomt.
const BIJ='wb-bijgestuurd',gedaan=()=>{try{return JSON.parse(localStorage.getItem(BIJ)||'{}')}catch(e){return {}}},onthoud=o=>stil(BIJ,JSON.stringify(o));
function pasToe(s,i){const t=s.teams.find(x=>x.n===i.team),terug=i.status==='draai',v={...i.v};if(!t)return null;
 if(i.soort==='punten'){const d=Math.max(terug?-v.d:v.d,-t.coins);if(!d)return null;t.coins+=d;if(!terug)v.d=d;return v}
 if(i.soort==='beloning'){const van=terug?t.cards:s.pot,k=van.findIndex(c=>c.id===v.kaart&&!c.used);if(k<0)return null;const [c]=van.splice(k,1);terug?s.pot.push(c):t.cards.push({...c,kind:'skill'});return v}
 if(i.soort==='beurt'){const n=s.teams.findIndex(x=>x.n===(terug?v.was:i.team));if(n<0)return null;if(!terug)v.was=s.teams[s.turn].n;s.turn=n;s.teams[n].ev={bus:0};return v}
 if(i.soort==='terug'){if(!!t.stuk[v.stuk]!==!terug)return null;t.stuk[v.stuk]=terug;return v}
 return null}
let bezig=false;
async function stuurBij(){if(bezig||klaar||document.visibilityState!=='visible'||!(window.Play&&Play.wacht))return;bezig=true;
 try{const r=await fetch(API+'?ingrepen');if(!r.ok)return;const l=await r.json(),al=gedaan(),sl=i=>i.id+':'+i.status;let nieuw=l.filter(i=>!al[sl(i)]);
  // intussen kan het team begonnen zijn; dan wacht het tot de volgende beurt
  if(nieuw.length&&Play.wacht){const s=JSON.parse(localStorage.getItem('wb-spel')||'null');
   if(s&&!s.klaar){const tekst=[];for(const i of nieuw){const v=pasToe(s,i);al[sl(i)]={id:i.id,van:i.status,ok:!!v,v:v||i.v};if(v)tekst.push(i.status==='draai'?i.tekst+', teruggedraaid':i.tekst)}
    onthoud(al);if(tekst.length){await Play.hervat({...s,t:Date.now()});meld('Bijgestuurd door de spelleider: '+tekst.join('. '));setTimeout(()=>{if(!klaar)meld('')},7000)}}}
  const af=l.map(i=>al[sl(i)]).filter(Boolean);
  if(af.length&&(await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(af)})).ok){for(const g of af)delete al[g.id+':'+g.van];onthoud(al)}
 }catch(e){}finally{bezig=false}}
setInterval(stuurBij,4000);

/* ---- kaarten die de host uit het spel haalt ---- */
let uit=new Set(START.uit);const haal=window.fetch;
window.fetch=async(u,o)=>{const r=await haal(u,o);if(!r.ok||!String(u.url||u).endsWith('spel/kaarten/kaarten.json'))return r;
 const k=await r.json();for(const s of ['secrets','skills'])k[s]=k[s].filter(c=>!uit.has(c.id));return new Response(JSON.stringify(k),{headers:{'content-type':'application/json'}})};
})();
