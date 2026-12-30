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

/* ---- instellingen: gelijk aan de console ---- */
let laatst=0,klok={},versie=START.bordVersie,bord=START.bord;
function naar(k,v){if(k==='wb-cur'){bord=v||'wereld';versie=null}const d=k==='wb-cur'?['spel/bord',{bord:v||'wereld'}]:k==='wb-regels'?['spel/regels',{regels:v||'{}',t:Date.now()}]:k==='wb-spelers'?['spel/spelers',{namen:v||'{}',t:Date.now()}]:null;
 if(!d)return;laatst=Date.now();clearTimeout(klok[k]);klok[k]=setTimeout(()=>stuur(...d).catch(()=>{}),600)}
function neemOver(i){stil('wb-regels',JSON.stringify({...i.regels,v:2}));stil('wb-spelers',JSON.stringify(i.namen))}
neemOver(START);stil('wb-cur',START.bord);
// Verandert de host iets terwijl het bord open staat, dan geldt dat voor het volgende nieuwe spel. Een ander bord of
// andere kaarten vragen om opnieuw laden, en dat gebeurt alleen als er niet gespeeld of getekend wordt.
const rust=()=>!document.body.classList.contains('playing')&&document.getElementById('bordkaart')?.hidden!==false;
async function kijk(){if(document.visibilityState!=='visible'||Date.now()-laatst<5000)return;const van=Date.now();
 try{const r=await fetch(API);if(!r.ok)return;const i=await r.json();if(laatst>van)return;neemOver(i);const anders=i.bord!==bord||(versie!==null&&i.bordVersie!==versie)||String(i.uit)!==String(START.uit);versie=i.bordVersie;if(!anders)return;if(rust())location.reload();else versie=-1}catch(e){}}
setInterval(kijk,20000);document.addEventListener('visibilitychange',kijk);

/* ---- kaarten die de host uit het spel haalt ---- */
let uit=new Set(START.uit);const haal=window.fetch;
window.fetch=async(u,o)=>{const r=await haal(u,o);if(!r.ok||!String(u.url||u).endsWith('spel/kaarten/kaarten.json'))return r;
 const k=await r.json();for(const s of ['secrets','skills'])k[s]=k[s].filter(c=>!uit.has(c.id));return new Response(JSON.stringify(k),{headers:{'content-type':'application/json'}})};
})();
