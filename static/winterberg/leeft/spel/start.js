// Start van het spel binnen Winterberg leeft: laadt de onderdelen, zet de twee knoppen neer en houdt bord en wereld gelijk.
//   Speel het spel   -> play.js, in deze wereld
//   Kaart en indeling -> bordkaart.js, van boven; na het verplaatsen wordt de wereld opnieuw gebouwd
// wereld.js roept aan: await __spelVoor(D) voor het bouwen, __spel.nieuw(__w) erna, __spel.beeld(dt) elk beeld.
(function(){
const V3='https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/environments/RoomEnvironment.js';
const laad=u=>new Promise((ok,no)=>{const t=document.createElement('script');t.src=u;t.onload=ok;t.onerror=()=>no(new Error(u+' laadt niet'));document.head.append(t)});
const f=document.createElement('link');f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=Alegreya+SC:wght@700;800&family=Alegreya+Sans:wght@400;700;800&family=B612+Mono:wght@700&display=swap';document.head.append(f);
const st=document.createElement('style');st.textContent=`#spelKnop{position:fixed;left:50%;top:12px;transform:translateX(-50%);display:flex;gap:8px;transition:opacity .4s}
#spelKnop button{height:48px;padding:0 20px;font-size:18px;font-weight:800;border-radius:12px;background:rgba(12,20,44,.78);white-space:nowrap}#spelKnop .go{background:linear-gradient(#ffd56b,#f0a92b);color:#2a1a0c;border-color:#ffe3a0;box-shadow:0 3px 0 #8a5a12}#spelKnop button:focus-visible{outline:3px solid #fff;outline-offset:2px}
body.clean #spelKnop{opacity:0;pointer-events:none}body.playing>*:not(#stage):not(#play):not(#rad):not(#load){display:none!important}#load{z-index:80}
@media(max-width:1000px){#top .stat+.stat{display:none}#spelKnop button{height:44px;font-size:16px;padding:0 14px}}@media(max-width:640px){#spelKnop{left:12px;top:66px;transform:none}#spelKnop button{font-size:15px;padding:0 11px}}`;document.head.append(st);
const k=document.createElement('div');k.id='spelKnop';k.innerHTML='<button class="go">Speel het spel</button><button>Kaart en indeling</button>';document.body.append(k);const [bS,bK]=k.children;bS.disabled=bK.disabled=true;
let klaar=null,w=null,bezig=false;
const delen=(async()=>{for(const u of ['regels.js','graafplekken.js','bordkaart.js','wereldbord.js','pawns.js','gps.js','play.js'])await laad('spel/'+u);await laad(V3).catch(()=>{})})();
// tijdens het spel is de rand van het beeld minder wazig, anders zijn verre tegels slecht te lezen
const tilt0=__kaart.tilt;__kaart.tilt=()=>tilt0()*(document.body.classList.contains('playing')?.25:1);
const toast=t=>{const e=document.getElementById('toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),4000)};
// de eerste keer: zijn eigen indeling ophalen en die aan de wereld geven
window.__spelVoor=D=>klaar||(klaar=(async()=>{try{await delen;await BordKaart.boot(D.layout);if(!BordKaart.L)return;await Regels.laadHoogte();Preview3D.init(BordKaart.ref);window.__indeling=Preview3D.metGraaf(BordKaart.L)}catch(e){console.error('spel laadt niet',e)}})());
async function speel(){if(bezig)return;bezig=true;bS.disabled=true;try{if(w.modus()!=='free')w.setMode('free');w.labels.visible=false;
  await Play.open({getLayout:()=>BordKaart.L,boards:BordKaart.borden(),board:()=>BordKaart.cur,setBoard:BordKaart.wissel,ref:BordKaart.ref,imgUrl:BordKaart.img,onClose:async()=>{Preview3D.opruimen();w.labels.visible=true;await Preview3D.bouw(BordKaart.L);bS.focus()}})}
 catch(e){console.error(e);document.body.classList.remove('playing');toast('Het spel kon niet starten')}bS.disabled=false;bezig=false}
function kaart(){BordKaart.open(async naar=>{const nieuw=await Preview3D.bouw(BordKaart.L);if(nieuw)toast('De wereld staat nu volgens '+BordKaart.naam);if(naar){const p=w.toW(naar.lat,naar.lon);__kaart.vlieg({x:p.x,z:p.z,d:90,k:.95})}bK.focus()})}
bS.onclick=speel;bK.onclick=kaart;
window.__spel={speel,kaart,nieuw(n){w=n;if(!window.Preview3D||!BordKaart.L)return;Preview3D.nieuw(n);if(document.body.classList.contains('playing')){n.labels.visible=false;if(n.modus()!=='free')n.setMode('free')}bS.disabled=bK.disabled=false},beeld(dt){if(window.Preview3D)Preview3D.beeld(dt)}};
})();
