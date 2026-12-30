// Testen vanuit de console: hetzelfde bord en spel, maar er wordt niets bewaard en het echte spel blijft staan.
// Van de app, net als koppeling.js. START.test zegt wat er opengaat:
//   wereld           alleen rondkijken            wereld-<plek>   vlieg naar die speciale locatie
//   menu             het testscherm van het spel  plek-<tegel>    een team loopt naar die speciale locatie
//   <iets anders>    een moment uit dat testscherm (TESTS in spel/play.js)
(function(){
const START=JSON.parse(document.getElementById('app-spel').textContent),slaap=ms=>new Promise(ok=>setTimeout(ok,ms));
// wat het spel wil bewaren blijft in dit venster
const la={'wb-cur':START.bord,'wb-regels':JSON.stringify({...START.regels,v:2}),'wb-spelers':JSON.stringify(START.namen)},S=Storage.prototype,lees=S.getItem,zet=S.setItem,weg=S.removeItem,wb=k=>String(k).startsWith('wb-');
S.getItem=function(k){return wb(k)?la[k]??null:lees.call(this,k)};
S.setItem=function(k,v){if(wb(k))la[k]=String(v);else zet.call(this,k,v)};
S.removeItem=function(k){if(wb(k))delete la[k];else weg.call(this,k)};
const doc=p=>({async get(){const d=p==='layouts/'+START.bord&&START.layout?{layout:START.layout}:null;return {exists:!!d,data:()=>d,metadata:{fromCache:false}}},async set(){}});
window.claude={use:async w=>w==='db'?{doc}:null};
let regels;Object.defineProperty(window,'Regels',{configurable:true,get:()=>regels,set(r){regels=r;for(const s of Object.values(r.SPELLEN||{}))for(const u of s.url||[])u[1]=u[1].replace(/^https:\/\/claude\.ai\/artifact\/6JwRBtMqZ7kMPWGoCFHjnx#/,`/winterberg/mini/index.html?spel=${START.spel}&test=1#`)}});
const uit=new Set(START.uit),haal=window.fetch;
window.fetch=async(u,o)=>{const r=await haal(u,o);if(!r.ok||!String(u.url||u).endsWith('spel/kaarten/kaarten.json'))return r;
 const k=await r.json();for(const s of ['secrets','skills'])k[s]=k[s].filter(c=>!uit.has(c.id));return new Response(JSON.stringify(k),{headers:{'content-type':'application/json'}})};

const m=document.createElement('div');m.setAttribute('role','status');m.style.cssText='position:fixed;z-index:9999;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);max-width:92vw;padding:9px 16px;border-radius:12px;background:rgba(12,20,44,.92);color:#fff;font:600 15px/1.3 system-ui,sans-serif;pointer-events:none';
m.textContent='Test wordt klaargezet';document.body.append(m);
const klaar=t=>{m.textContent=t;setTimeout(()=>m.remove(),5000)};
const tot=async(f,ms=30000)=>{const eind=Date.now()+ms;for(;;){const v=f();if(v)return v;if(Date.now()>eind)throw new Error('duurt te lang');await slaap(60)}};
const k=n=>{const e=document.querySelector(`#play [data-k="${n}"]`);return e&&!e.hidden?e:null};
const knop=async t=>{const b=await tot(()=>[...document.querySelectorAll('#play [data-k=setup] button')].find(b=>b.offsetParent&&b.textContent.startsWith(t)));b.click()};

// Een gewoon spel, halverwege: het eerste team staat een stap van de locatie af en loopt erheen.
async function naarPlek(id){
 window.__spelVolgorde=['Kahler Asten','Bremberg','Sürenberg','Poppenberg'];
 await knop('Nieuw spel');await knop('Verder');await knop('Naar het dorp');await tot(()=>k('handoff')&&la['wb-spel']);
 const s=JSON.parse(la['wb-spel']),b=Object.fromEntries(s.L.nodes.map(n=>[n.id,n])),kost={piste:0,pad:1,bus:2,lift:3};
 if(!b[id])throw new Error('deze locatie staat niet op het bord');
 const van=s.L.edges.flatMap(e=>e.to===id?[[e.from,e]]:e.from===id&&(e.type==='pad'||e.type==='bus')?[[e.to,e]]:[]).filter(([v])=>b[v]&&b[v].type!=='graaf').sort((x,y)=>kost[x[1].type]-kost[y[1].type]);
 const rad=s.L.nodes.filter(n=>n.type==='rad'&&n.id!==id);s.round=4;s.turn=0;
 s.teams.forEach((t,i)=>{t.gezien=true;t.coins=8;t.at=(rad[i*2+1]||s.L.nodes[i]).id});
 for(const [v] of van){s.teams[0].at=v;await Play.hervat(s);(await tot(()=>k('start')||k('handoff')&&document.querySelector('#play [data-k=start]'))).click();
  await tot(()=>Play.stand.reach||k('arrive')||k('choice'));if(Play.stand.reach&&Play.stand.reach.best[id]){Play.kies(id);await slaap(900);Play.ga();return}}
 throw new Error('er loopt geen weg naar deze locatie')}

(async()=>{const t=START.test;
 await tot(()=>window.__w&&window.__spel&&window.Play&&window.BordKaart&&BordKaart.L&&document.getElementById('load').classList.contains('off'),120000);
 if(t.startsWith('wereld')){const p=t.slice(7);if(p&&window.__naarPlek)__naarPlek(p,true);return klaar('Rondkijken: er wordt niets bewaard')}
 await tot(()=>!document.querySelector('#spelKnop .go').disabled);
 await __spel.speel();
 if(t.startsWith('plek-'))await naarPlek(t.slice(5));
 else{await knop('Testen');if(t!=='menu')(await tot(()=>[...document.querySelectorAll('#play [data-t]')].find(b=>b.dataset.t===t))).click()}
 klaar('Test: er wordt niets bewaard');
})().catch(e=>{console.error('test',e);klaar('Deze test lukt niet: '+e.message)});
})();
