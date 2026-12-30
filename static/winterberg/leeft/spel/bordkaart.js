// Bordkaart: de bordeditor (kaart van boven, tegels en graafplekken verslepen) als scherm binnen Winterberg leeft.
// Overgenomen uit editor/index.html. Staat in een eigen shadow root, zodat namen en opmaak niet botsen met de wereld.
(function(){
const host=document.createElement('div');host.id='bordkaart';host.hidden=true;host.style.cssText='position:fixed;inset:0;z-index:50';
{const st=document.createElement('style');st.textContent='#bordkaart[hidden]{display:none}';document.head.append(st)}
const S0=host.attachShadow({mode:'open'});S0.innerHTML=`<style>
:host{color-scheme:light;--bg:light-dark(#f4ecdc,#1a130d);--ink:light-dark(#2a1a0c,#f3ead7);--panel:light-dark(#fbf6ec,#2a1e14);--line:light-dark(#d8c8a8,#4a3726);--wood:#4a2c18;--red:#a8242b;--acc:#c98a1b}
*{box-sizing:border-box;min-width:0}
.doos{position:absolute;inset:0;margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 "Alegreya Sans",system-ui,sans-serif;display:grid;grid-template-rows:auto 1fr;overflow:hidden}
header{background:var(--wood);color:#f6e7c4;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:10px 14px}
h1{font:700 26px/1.05 "Alegreya SC",serif;margin:0 8px 0 0}
.tools,.tools2{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button,select{font:700 15px "Alegreya Sans",sans-serif;min-height:40px;border-radius:8px;border:0;padding:0 12px;cursor:pointer;background:#f1e3c2;color:#2a1a0c}
button[aria-pressed=true]{background:var(--acc);color:#fff}
button:focus-visible,select:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #ffd27a;outline-offset:2px}
button.ghost{background:transparent;color:#f6e7c4;border:1px solid #8a6038}
#status{font-size:14px;opacity:.85;margin-left:auto}
main{display:grid;grid-template-columns:minmax(0,1fr) 330px;min-height:0}
.lsel{display:flex;align-items:center;gap:6px;font-weight:700;color:#f6e7c4}.lsel select{min-height:40px;border-radius:8px;font:700 15px "Alegreya Sans",sans-serif;padding:0 8px}
#mapwrap{position:relative;overflow:hidden;background:#cdd6e4;touch-action:none}
svg{width:100%;height:100%;display:block;user-select:none}
aside{background:var(--panel);border-left:1px solid var(--line);overflow:auto;padding:14px 16px 24px}
aside h2{font:700 19px "Alegreya SC",serif;margin:16px 0 6px}aside h2:first-child{margin-top:0}
label.f{display:block;font-size:14px;margin:8px 0 3px;font-weight:700}
input[type=text],textarea,aside select{width:100%;font:16px "Alegreya Sans",sans-serif;padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:light-dark(#fff,#1d150e);color:var(--ink)}
aside select{min-height:44px}
textarea{min-height:64px;resize:vertical}
.row{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.row button{background:light-dark(#efe2c6,#3a2a1c);color:var(--ink)}
.row button.danger{background:var(--red);color:#fff}
.lg{display:grid;grid-template-columns:28px 1fr;gap:4px 8px;align-items:center;font-size:14px}
.chk{display:flex;gap:8px;align-items:center;font-size:15px;min-height:32px}
.st{font-size:15px}.st b{font-variant-numeric:tabular-nums}.warn{color:var(--red);font-weight:700}
.hint{font-size:14px;opacity:.8;margin:6px 0 0}
.zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:6px}.zoom button{width:44px;min-height:44px;font-size:22px;padding:0}
#modal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:grid;place-items:center;z-index:9}#modal[hidden]{display:none}
#modal div{background:var(--panel);padding:20px;border-radius:10px;max-width:380px}
text{font-family:"Alegreya Sans",sans-serif;paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round}
#split{display:grid;min-height:0}#gemist:empty{display:none}#naar3d{background:linear-gradient(#f0c25e,#c98a1b)}
@media(max-width:820px){main{grid-template-columns:1fr;grid-template-rows:75vh auto}.doos{overflow:auto}aside{border-left:0;border-top:1px solid var(--line)}}
</style><div class="doos" tabindex="-1"><header>
 <h1>Bordkaart</h1>
 <div class="tools" role="toolbar" aria-label="Gereedschap">
  <button id="m-kies" aria-pressed="true">Kies / sleep</button>
  <button id="m-punt" aria-pressed="false">Punt neerzetten</button>
  <button id="m-verbind" aria-pressed="false">Verbinden</button>
  <button id="m-graaf" aria-pressed="false">Graafplekken</button>
 </div>
 <div class="tools2">
  <label class="lsel" for="lsel">Indeling <select id="lsel"><option value="wereld">Winterberg leeft (alle speciale locaties)</option><option value="main">Mijn indeling</option><option value="voorstel-2112">Voorstel 21-12 (43 tegels)</option><option value="voorstel-2412">Voorstel 24-12 (speciale locaties op hun plek)</option><option value="voorstel-2912">Voorstel 29-12 (meer speciale locaties)</option></select></label>
  <button id="naar3d">Terug naar de wereld</button>
  <button class="ghost" id="undo">Ongedaan maken</button>
  <button class="ghost" id="copy">Kopieer JSON</button>
  <button class="ghost" id="reset">Voorstel terugzetten</button>
 </div>
 <span id="status">Laden…</span>
</header>
<main>
 <div id="split">
 <div id="mapwrap"><svg id="svg" aria-label="Bovenaanzicht van het skigebied"></svg>
  <div class="zoom"><button id="zin" aria-label="Inzoomen">+</button><button id="zout" aria-label="Uitzoomen">−</button></div></div>
 </div>
 <aside>
  <section id="sel"></section>
  <h2>Gereedschap</h2>
  <div id="toolopts"></div>
  <h2>Routecheck</h2>
  <div id="stats" class="st"></div>
  <h2>Graafplekken</h2>
  <div id="graafinfo" class="st"></div>
  <h2>Lagen</h2>
  <label class="chk"><input type="checkbox" id="ly-graaf" checked> Graafplekken en vakken</label>
  <label class="chk"><input type="checkbox" id="ly-runs" checked> Echte pistes</label>
  <label class="chk"><input type="checkbox" id="ly-lifts" checked> Echte liften</label>
  <label class="chk"><input type="checkbox" id="ly-nordic"> Loipes (langlauf)</label>
  <h2>Legenda</h2>
  <div class="lg" id="legend"></div>
  <p class="hint">Liften gaan omhoog (kosten een skipas), pistes gaan omlaag (gratis), paden en de bus werken in beide richtingen. Wijzigingen worden vanzelf bewaard.</p>
 </aside>
</main>
<div id="modal" hidden><div><p id="mq"></p><div class="row"><button id="mok" class="danger">Ja</button><button id="mno">Annuleren</button></div></div></div>
</div>`;document.body.append(host);

const NS='http://www.w3.org/2000/svg',$=i=>S0.getElementById(i);
const svg=$('svg');let REF,IMG,VOORSTEL,V2112=null,V2412=null,V2912=null,cur=(()=>{try{return localStorage.getItem('wb-cur')||'wereld'}catch(e){return 'wereld'}})(),L,undo=[],mode='kies',sel=null,connA=null,newType='rad',newSpel='slalom',edgeType='pad',dirty=false,saveT=null,db=null,doc=null;
const NT={start:['Start','#c98a1b'],skihut:['Skihut (personen-opdracht)','#a8242b'],rad:['Rad-tegel (0, +1, +2)','#ffffff'],kans_groen:['Kans groen','#2a9d4b'],kans_goud:['Kans goud','#d4a017'],dal:['Dalstation','#4a2c18'],speciaal:['Speciale locatie (minigame)','#6b3fa0'],loot:['Lootbox (1x)','#8a5a32'],bus:['Bushalte','#e0a100'],lokaas:['Lokaas','#ffffff'],schat:['Schat (geheim)','#1f7a3a']};
const ET={lift:['Lift (omhoog)','#1a1a1a'],piste:['Piste (omlaag)','#2d6cdf'],pad:['Pad (2 kanten)','#7a4a26'],bus:['Bus (2 kanten)','#e0a100']};
const PC={blauw:'#2d6cdf',rood:'#d0262d',zwart:'#1a1a1a'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let N,S,W,E,GW,GH;
const px=(la,lo)=>[(lo-W)/(E-W)*GW,(N-la)/(N-S)*GH],ll=(x,y)=>[N-y/GH*(N-S),W+x/GW*(E-W)];
const el=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p&&p.append(e);return e};
const status=t=>$('status').textContent=t;
const nodeById=id=>L.nodes.find(n=>n.id===id);
let vb=[0,0,1400,964];const setVB=()=>svg.setAttribute('viewBox',vb.join(' '));

const LKEY=()=>cur==='main'?'wb-layout':'wb-layout-'+cur,BASE=()=>cur==='wereld'?WERELDL:cur==='voorstel-2912'?V2912:cur==='voorstel-2412'?V2412:cur==='voorstel-2112'?V2112:VOORSTEL,LNAME=()=>({'wereld':'Winterberg leeft','voorstel-2912':'Voorstel 29-12','voorstel-2412':'Voorstel 24-12','voorstel-2112':'Voorstel 21-12'}[cur]||'Mijn indeling');
let WERELDL=null;
async function boot(basis){WERELDL=structuredClone(basis);
 try{const [r,v,b,v2,v3,,v4]=await Promise.all([fetch('spel/ref.json').then(x=>x.json()),fetch('spel/voorstel.json').then(x=>x.json()),fetch('spel/hill.jpg').then(x=>x.blob()),fetch('spel/voorstel-2112.json').then(x=>x.json()).catch(()=>null),fetch('spel/voorstel-2412.json').then(x=>x.json()).catch(()=>null),Regels.laadHoogte(),fetch('spel/voorstel-2912.json').then(x=>x.json()).catch(()=>null)]);
  REF=r;VOORSTEL=v;V2112=v2;V2412=v3;V2912=v4;IMG=URL.createObjectURL(b);}catch(e){status('Kaartdata kon niet laden');return}
 if(!BASE())cur='wereld';$('lsel').value=cur;for(const [k,v] of [['voorstel-2112',V2112],['voorstel-2412',V2412],['voorstel-2912',V2912]])if(!v)$('lsel').querySelector(`[value="${k}"]`).disabled=true;
 [N,S,W,E]=REF.bbox;[GW,GH]=REF.img;vb=[0,0,GW,GH];setVB();
 let saved=null;try{saved=JSON.parse(localStorage.getItem(LKEY())||'null')}catch(e){}
 L=structuredClone(saved||BASE());drawRef();render();status(LNAME()+(saved?' (lokale versie) geladen':' geladen'));
 await connectDb(!!saved);
}
async function connectDb(hadLocal){
 const cl=window.claude;if(!cl?.use){status(LNAME()+' geladen (alleen op dit apparaat bewaard)');return}
 const t=setTimeout(()=>{if(!doc)status('Alleen lokaal bewaard (geen verbinding)')},10000);
 try{db=await Promise.race([cl.use('db'),new Promise(k=>setTimeout(k,6000))]);if(!db){clearTimeout(t);status('Alleen lokaal bewaard');return}
  doc=db.doc('layouts/'+cur);const s=await Promise.race([doc.get(),new Promise((k,n)=>setTimeout(()=>n('traag'),6000))]);clearTimeout(t);
  if(s.exists&&s.data().layout){const d=s.data();if(!dirty){L=JSON.parse(d.layout);render()}status(LNAME()+': opgeslagen versie geladen')}
  else if(!s.metadata?.fromCache){status(hadLocal?'Klaar — eerste wijziging wordt online bewaard':'Voorstel — eerste wijziging wordt bewaard')}
  if(dirty)save();
 }catch(e){clearTimeout(t);status('Alleen lokaal bewaard')}
}
function changed(){dirty=true;if(!L.graaf)L.graaf=structuredClone(plekken());try{localStorage.setItem(LKEY(),JSON.stringify(L))}catch(e){}status('Bewaren…');clearTimeout(saveT);saveT=setTimeout(save,800);render()}
let saving=false,again=false;
async function save(){if(!doc){status('Lokaal bewaard');return}if(saving){again=true;return}saving=true;
 try{await doc.set({layout:JSON.stringify(L),updated:new Date().toISOString()});status('Opgeslagen')}catch(e){status('Opslaan mislukt, lokaal bewaard')}
 saving=false;if(again){again=false;save()}}
// switch between Steyn's own layout (layouts/main) and Claude's proposals (layouts/voorstel-2112 and voorstel-2412); each keeps its own saved copy
async function switchLayout(k){if(k===cur)return;clearTimeout(saveT);if(dirty&&doc)await save();cur=k;try{localStorage.setItem('wb-cur',k)}catch(e){}
 dirty=false;undo=[];sel=null;let saved=null;try{saved=JSON.parse(localStorage.getItem(LKEY())||'null')}catch(e){}L=structuredClone(saved||BASE());render();status(LNAME()+' geladen');
 if(db){try{doc=db.doc('layouts/'+cur);const s=await doc.get();if(cur!==k)return;if(s.exists&&s.data().layout){if(!dirty){L=JSON.parse(s.data().layout);render()}status(LNAME()+': opgeslagen versie geladen')}}catch(e){status('Alleen lokaal bewaard')}}}
$('lsel').addEventListener('change',e=>switchLayout(e.target.value));
function snap(){undo.push(JSON.stringify(L));if(undo.length>60)undo.shift()}

// reference layer
let gRef,gEdges,gNodes,gVak,gGraaf;
function drawRef(){svg.textContent='';
 el('image',{href:IMG,x:0,y:0,width:GW,height:GH,preserveAspectRatio:'none'},svg);
 gRef=el('g',{},svg);gVak=el('g',{'pointer-events':'none'},svg);gEdges=el('g',{},svg);gNodes=el('g',{},svg);gGraaf=el('g',{},svg);
 const gr=el('g',{id:'ref-runs'},gRef),gn=el('g',{id:'ref-nordic',style:'display:none'},gRef),gl=el('g',{id:'ref-lifts'},gRef);
 for(const r of REF.runs){const d='M'+r.c.map(([a,b])=>px(a,b).map(v=>v.toFixed(1)).join(',')).join('L');
  if(r.u==='nordic')el('path',{d,fill:'none',stroke:'#1f7a3a','stroke-width':1.6,'stroke-dasharray':'4 3',opacity:.7},gn);
  else{const c=r.u==='sled'?'#d07a1a':({novice:'#2a9d4b',easy:'#2d6cdf',intermediate:'#d0262d',advanced:'#1a1a1a',expert:'#1a1a1a'}[r.d]||'#2d6cdf');
   el('path',{d,fill:'none',stroke:c,'stroke-width':3,opacity:.45,'stroke-linecap':'round'},gr)}}
 for(const l of REF.lifts){const p=l.c.map(([a,b])=>px(a,b));el('path',{d:'M'+p.map(v=>v.map(x=>x.toFixed(1)).join(',')).join('L'),fill:'none',stroke:'#222','stroke-width':1.6,opacity:.6},gl);
  if(l.r){const [x,y]=p[p.length-1];const t=el('text',{x:x+4,y:y-4,'font-size':11,fill:'#222',opacity:.75},gl);t.textContent=l.r}}
}
['runs','lifts','nordic'].forEach(k=>$('ly-'+k).addEventListener('change',e=>{$('ref-'+k).style.display=e.target.checked?'':'none'}));

function render(){if(!L)return;queueMicrotask(()=>p3push());gEdges.textContent='';gNodes.textContent='';
 // banen van de speciale locaties (alleen in een indeling die ze meegeeft); ze doen niet mee met de spelregels
 for(const b of L.banen||[]){const p=b.pts.map(([a,o])=>px(a,o)),d=p.length<3?'M'+p.map(v=>v.join(',')).join('L'):'M'+p[0].join(',')+p.slice(1).map((q,i)=>{const a=p[Math.max(0,i-1)],c=p[i],e=p[Math.min(p.length-1,i+2)];return `C${c[0]+(q[0]-a[0])/6},${c[1]+(q[1]-a[1])/6} ${q[0]-(e[0]-c[0])/6},${q[1]-(e[1]-c[1])/6} ${q[0]},${q[1]}`}).join('');
  el('path',{d,fill:'none',stroke:'#fff','stroke-width':b.id==='half'?16:8,opacity:.9,'stroke-linejoin':'round'},gEdges);el('path',{d,fill:'none',stroke:b.kleur,'stroke-width':b.id==='half'?11:4.5,'stroke-linejoin':'round'},gEdges);if(b.id==='half'){const [x,y]=p[0],t=el('text',{x:x+14,y:y+4,'font-size':13,'font-weight':700,fill:'#2a1a0c'},gEdges);t.textContent=b.naam}}
 for(const e of L.edges){const a=nodeById(e.from),b=nodeById(e.to);if(!a||!b)continue;const [x1,y1]=px(a.lat,a.lon),[x2,y2]=px(b.lat,b.lon);
  const col=e.type==='piste'?(PC[e.label]||ET.piste[1]):ET[e.type][1],isSel=sel&&sel.k==='e'&&sel.id===e.id;
  const g=el('g',{'data-e':e.id,style:'cursor:pointer'},gEdges);
  const pt=[[x1,y1],...(e.via||[]).map(([a,o])=>px(a,o)),[x2,y2]].map(v=>v.join(',')).join(' ');
  el('polyline',{points:pt,fill:'none',stroke:'transparent','stroke-width':16},g);
  if(isSel)el('polyline',{points:pt,fill:'none',stroke:'#ffd27a','stroke-width':9,'stroke-linecap':'round'},g);
  el('polyline',{points:pt,fill:'none',stroke:col,'stroke-width':e.type==='lift'?3:4,'stroke-dasharray':e.type==='pad'?'2 6':e.type==='bus'?'10 6':'','stroke-linecap':'round'},g);
  if(e.type==='lift'||e.type==='piste'){const mx=(x1+x2)/2,my=(y1+y2)/2,an=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
   el('path',{d:'M-7,-6 L7,0 L-7,6 Z',fill:col,stroke:'#fff','stroke-width':1.2,transform:`translate(${mx},${my}) rotate(${an})`},g);
   if(e.type==='lift'&&e.label){const t=el('text',{x:mx+8,y:my-8,'font-size':13,'font-weight':700,fill:'#1a1a1a'},g);t.textContent=e.label}}
 }
 for(const n of L.nodes){const [x,y]=px(n.lat,n.lon),isSel=sel&&sel.k==='n'&&sel.id===n.id||connA===n.id,c=NT[n.type]?.[1]||'#fff';
  const g=el('g',{'data-n':n.id,transform:`translate(${x},${y})`,style:'cursor:pointer'},gNodes);
  if(isSel)el('circle',{r:17,fill:'none',stroke:'#ffd27a','stroke-width':5},g);
  if(n.type==='skihut'){el('circle',{r:13,fill:c,stroke:'#fff','stroke-width':2.5},g);el('path',{d:'M-5,6 L0,-7 L5,6 Z',fill:'#fff'},g);if(n.spel)el('rect',{x:-5,y:-5,width:10,height:10,fill:NT.speciaal[1],stroke:'#fff','stroke-width':1.5,transform:'translate(11,-11) rotate(45)'},g)}
  else if(n.type==='start'){el('circle',{r:14,fill:c,stroke:'#fff','stroke-width':2.5},g);el('path',{d:'M0,-8 L2.4,-2.5 L8,-2.5 L3.5,1.2 L5,7 L0,3.6 L-5,7 L-3.5,1.2 L-8,-2.5 L-2.4,-2.5 Z',fill:'#fff'},g)}
  else if(n.type==='kans_groen'||n.type==='kans_goud'){el('circle',{r:10,fill:c,stroke:'#fff','stroke-width':2.5},g);const t=el('text',{x:0,y:5,'text-anchor':'middle','font-size':13,'font-weight':700,fill:'#fff',style:'stroke:none'},g);t.textContent='?'}
  else if(n.type==='loot'){el('rect',{x:-10,y:-7,width:20,height:14,rx:2,fill:c,stroke:'#f1c45a','stroke-width':2.5},g);el('line',{x1:-10,y1:-1,x2:10,y2:-1,stroke:'#f1c45a','stroke-width':2},g)}
  else if(n.type==='rad'){el('circle',{r:8,fill:'#fff',stroke:'#4a2c18','stroke-width':2.5},g);el('path',{d:'M0,-8 L0,8 M-8,0 L8,0',stroke:'#4a2c18','stroke-width':1.5},g)}
  else if(n.type==='speciaal'){el('rect',{x:-10,y:-10,width:20,height:20,fill:c,stroke:'#fff','stroke-width':2.5,transform:'rotate(45)'},g)}
  else if(n.type==='bus'){el('rect',{x:-10,y:-10,width:20,height:20,rx:4,fill:c,stroke:'#fff','stroke-width':2.5},g);const t=el('text',{x:0,y:5,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#2a1a0c',style:'stroke:none'},g);t.textContent='B'}
  else if(n.type==='lokaas'){el('circle',{r:11,fill:'#fff',stroke:'#a8242b','stroke-width':3},g);const t=el('text',{x:0,y:5,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#a8242b',style:'stroke:none'},g);t.textContent='?'}
  else if(n.type==='schat'){el('circle',{r:11,fill:c,stroke:'#fff','stroke-width':2.5},g);el('path',{d:'M-5,-5 L5,5 M5,-5 L-5,5',stroke:'#fff','stroke-width':3},g)}
  else el('circle',{r:n.type==='dal'?8:9,fill:c,stroke:n.type==='dal'?'#fff':'#4a2c18','stroke-width':2.5},g);
  if(!['rad','kans_groen','kans_goud'].includes(n.type)||isSel){const t=el('text',{x:16,y:5,'font-size':n.type==='skihut'||n.type==='start'?16:13,'font-weight':700,fill:'#2a1a0c'},g);t.textContent=n.name}
 }
 tekenGraaf();panel();stats();
}
// graafplekken: eigen laag met het raster van de vakken. Zolang je niets verandert, zie je het voorstel; daarna horen ze bij de indeling.
const eigenGraaf=()=>{if(!L.graaf)L.graaf=Graaf.voorstel(L,REF);return L.graaf};
let gVoor=null,gVoorL='';
function plekken(){if(L.graaf)return L.graaf;if(gVoor&&drag&&drag.n)return gVoor;const k=JSON.stringify([L.nodes.map(n=>[n.lat,n.lon,n.type]),L.edges.map(e=>[e.from,e.to,e.type])]);if(k!==gVoorL){gVoorL=k;gVoor=Graaf.voorstel(L,REF)}return gVoor}
const vakNaam=p=>{const c=Regels.coord(p,REF.bbox);return `X ${Regels.bereikTekst('x',c.x)}, Y ${Regels.bereikTekst('y',c.y)}`};
function tekenGraaf(){gVak.textContent=gGraaf.textContent='';const aan=$('ly-graaf').checked,g=plekken(),K={...L,graaf:g},c=Graaf.controle(K,REF),ST=Regels.STAP;
 if(aan){const x=v=>px(N,Regels.lonVanX(v,REF.bbox))[0],y=v=>px(Regels.latVanY(v,REF.bbox),W)[1];
  for(const k in c.vak){const [a,b]=k.split('/').map(Number);el('rect',{x:x(a),y:y(b+ST.y),width:x(a+ST.x)-x(a),height:y(b)-y(b+ST.y),fill:'#a8242b',opacity:mode==='graaf'?.16:.09},gVak);if(mode==='graaf'){const n=c.vak[k].length,t=el('text',{x:(x(a)+x(a+ST.x))/2,y:(y(b)+y(b+ST.y))/2+20,'text-anchor':'middle','font-size':58,'font-weight':800,fill:n>3?'#d0262d':'#4a2c18',opacity:n>3?.8:.3,style:'stroke:none'},gVak);t.textContent=n}}
  for(let v=0;x(v)<=GW;v+=ST.x){el('line',{x1:x(v),x2:x(v),y1:0,y2:GH,stroke:'#4a2c18','stroke-width':1,opacity:.35},gVak);if(mode==='graaf'){const t=el('text',{x:x(v)+4,y:14,'font-size':13,'font-weight':700,fill:'#4a2c18'},gVak);t.textContent='X '+Regels.bereikTekst('x',v)}}
  for(let v=0;y(v)>=0;v+=ST.y){el('line',{x1:0,x2:GW,y1:y(v),y2:y(v),stroke:'#4a2c18','stroke-width':1,opacity:.35},gVak);if(mode==='graaf'){const t=el('text',{x:4,y:y(v)-6,'font-size':13,'font-weight':700,fill:'#4a2c18'},gVak);t.textContent='Y '+Regels.bereikTekst('y',v)}}
  g.forEach((p,i)=>{const [a,b]=px(p.lat,p.lon),n=Graaf.tegel(L,p),isSel=sel&&sel.k==='g'&&sel.id===p.id;if(n){const [q,r]=px(n.lat,n.lon);el('line',{x1:q,y1:r,x2:a,y2:b,stroke:'#fff','stroke-width':4,opacity:.8},gVak);el('line',{x1:q,y1:r,x2:a,y2:b,stroke:'#a8242b','stroke-width':2,'stroke-dasharray':'2 5','stroke-linecap':'round'},gVak)}
   const o=el('g',{'data-g':p.id,transform:`translate(${a},${b})`,style:'cursor:pointer'},gGraaf);el('circle',{r:18,fill:'transparent'},o);if(isSel)el('circle',{r:16,fill:'none',stroke:'#ffd27a','stroke-width':5},o);el('circle',{r:11,fill:'#a8242b',stroke:c.fout[p.id]?'#ffd34d':'#fff6dc','stroke-width':c.fout[p.id]?4:2},o);const t=el('text',{x:0,y:4.5,'text-anchor':'middle','font-size':13,'font-weight':800,fill:'#fff6dc',style:'stroke:none'},o);t.textContent=i+1})}
 const nr=id=>g.findIndex(p=>p.id===id)+1,fout=Object.entries(c.fout);
 $('graafinfo').innerHTML=`<div><b>${g.length}</b> plekken in <b>${Object.keys(c.vak).length}</b> vakken${L.graaf?'':' (voorstel van Claude)'}</div>`
  +(fout.length?`<p class="warn">${fout.map(([id,t])=>`Plek ${nr(id)} ${t}`).join('. ')}.</p>`:'<p class="hint">Geen plek ligt op een piste of onder een lift.</p>')
  +(c.zelfde.length?`<p class="warn">Zelfde vak en zelfde hoogte: ${c.zelfde.map(x=>x.join(' en ')).join('; ')}. Met X, Y en Z blijven die samen over.</p>`:'<p class="hint">X, Y en Z samen wijzen altijd één plek aan.</p>')
  +(c.vol.length?`<p class="warn">Meer dan 3 in één vak: ${c.vol.map(x=>x.join(', ')).join('; ')}.</p>`:'<p class="hint">Elk gebruikt vak heeft 1 tot 3 plekken.</p>')
  +'<div class="row"><button id="gvoorstel">Voorstel opnieuw maken</button></div>';
 $('gvoorstel').onclick=()=>{const doe=()=>{snap();delete L.graaf;gVoorL='';sel=null;changed()};if(!L.graaf){status('Je ziet al het voorstel');return}$('mq').textContent='Je eigen graafplekken vervangen door een nieuw voorstel? Met "Ongedaan maken" kun je terug.';$('modal').hidden=false;modalCb=doe;$('mok').focus()}}
$('ly-graaf').addEventListener('change',()=>{if(L)tekenGraaf()});

// stats: fewest steps from start, respecting direction
function stats(){const st=L.nodes.find(n=>n.type==='start');if(!st){$('stats').innerHTML='<p class="warn">Er is geen startpunt.</p>';return}
 const adj={};L.nodes.forEach(n=>adj[n.id]=[]);
 for(const e of L.edges){if(!adj[e.from]||!adj[e.to])continue;adj[e.from].push([e.to,e.type]);if(e.type==='pad'||e.type==='bus')adj[e.to].push([e.from,e.type])}
 const dist={[st.id]:0},lifts={[st.id]:0},q=[st.id];
 while(q.length){const u=q.shift();for(const [v,t] of adj[u])if(!(v in dist)){dist[v]=dist[u]+1;lifts[v]=lifts[u]+(t==='lift'?1:0);q.push(v)}}
 const tops=L.nodes.filter(n=>n.type==='skihut'),un=L.nodes.filter(n=>!(n.id in dist));
 const cnt=t=>L.nodes.filter(n=>n.type===t).length;
 let h='<p class="hint">Stappen vanaf de start naar elke skihut (snelste route):</p>'+tops.map(n=>`<div>${esc(n.name)}: ${n.id in dist?`<b>${dist[n.id]}</b> stappen, ${lifts[n.id]} lift${lifts[n.id]==1?'':'en'}`:'<span class="warn">niet bereikbaar</span>'}</div>`).join('');
 h+=`<p class="hint">Tegels: ${cnt('rad')} rad, ${cnt('kans_groen')} kans groen, ${cnt('kans_goud')} kans goud, ${cnt('loot')} lootbox, ${cnt('speciaal')} minigame-plekken, ${cnt('bus')} bushaltes.</p><p class="hint">${L.nodes.length} punten, ${L.edges.length} verbindingen (${L.edges.filter(e=>e.type==='lift').length} liften, ${L.edges.filter(e=>e.type==='piste').length} pistes).</p>`;
 // placement rule: a lift may cross or run beside a piste/path, but never along the same track
 const mxy=n=>[(n.lon-8.479)*69900,(51.201-n.lat)*111320],sd=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};
 const lifts2=L.edges.filter(e=>e.type==='lift').map(e=>[e,nodeById(e.from),nodeById(e.to)]).filter(x=>x[1]&&x[2]),ovl=[];
 for(const e of L.edges){if(e.type!=='piste'&&e.type!=='pad')continue;const a=nodeById(e.from),b=nodeById(e.to);if(!a||!b)continue;const A=mxy(a),B=mxy(b);
  for(const [l,la,lb] of lifts2){const LA=mxy(la),LB=mxy(lb);let c=0;for(let i=0;i<=20;i++)if(sd([A[0]+(B[0]-A[0])*i/20,A[1]+(B[1]-A[1])*i/20],LA,LB)<30)c++;if(c/21>.6){ovl.push(`${esc(a.name)} → ${esc(b.name)} (lift ${esc(l.label||'')})`);break}}}
 h+=ovl.length?`<p class="warn">Liftregel: ${ovl.length} piste/pad${ovl.length>1?'en lopen':' loopt'} over hetzelfde tracé als een lift: ${ovl.join(', ')}. Kruisen of ernaast mag, eroverheen niet.</p>`:'<p class="hint">Liftregel: geen lift ligt over een piste of pad.</p>';
 // road rule: the bus road may not cross a lift or a piste
 const X=(p1,p2,p3,p4)=>{const o=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);return o(p1,p2,p3)*o(p1,p2,p4)<0&&o(p3,p4,p1)*o(p3,p4,p2)<0},bx=[];
 for(const e of L.edges){if(e.type!=='bus')continue;const a=nodeById(e.from),b=nodeById(e.to);if(!a||!b)continue;for(const f of L.edges){if(f.type!=='lift'&&f.type!=='piste')continue;const c=nodeById(f.from),d=nodeById(f.to);if(!c||!d||[c,d].includes(a)||[c,d].includes(b))continue;if(X(mxy(a),mxy(b),mxy(c),mxy(d)))bx.push(`${esc(a.name)} → ${esc(b.name)} kruist ${f.type==='lift'?'lift '+esc(f.label||''):'piste '+esc(c.name)+' → '+esc(d.name)}`)}}
 h+=bx.length?`<p class="warn">Wegregel: ${bx.join('; ')}. Verplaats een halte zodat de weg er niet overheen gaat.</p>`:'<p class="hint">Wegregel: de bus kruist geen lift of piste.</p>';
 if(un.length)h+=`<p class="warn">Niet bereikbaar vanaf de start: ${un.map(n=>esc(n.name)).join(', ')}</p>`;
 // dead ends: nodes with no way out
 const out={};L.nodes.forEach(n=>out[n.id]=adj[n.id].length);const dead=L.nodes.filter(n=>out[n.id]===0);
 if(dead.length)h+=`<p class="warn">Doodlopend (je komt er niet meer weg): ${dead.map(n=>esc(n.name)).join(', ')}</p>`;
 $('stats').innerHTML=h}

const spelOpties=()=>Object.entries(Regels.SPELLEN).map(([k,v])=>`<option value="${k}">${k==='open'?'Nog te kiezen':v.n}${v.klaar||k==='open'?'':' (spel volgt nog)'}</option>`).join('');
function panel(){const s=$('sel');
 if(sel&&sel.k==='g'){const g=plekken(),i=g.findIndex(p=>p.id===sel.id),p=g[i];if(!p){sel=null;return panel()}const n=Graaf.tegel(L,p),c=Graaf.controle({...L,graaf:g},REF);
  s.innerHTML=`<h2>Graafplek ${i+1}</h2><p class="st">Vak ${vakNaam(p)}<br>Hoogte ${Math.round(Regels.hoogte(p.lat,p.lon,REF.bbox))} meter (Z ${Regels.bereikTekst('z',Regels.coord(p,REF.bbox).z)})<br>Paadje vanaf: ${esc(n?.name||'geen tegel')}</p>${c.fout[p.id]?`<p class="warn">Deze plek ${c.fout[p.id]}. Sleep hem opzij.</p>`:''}<div class="row"><button id="pfoc">Bekijk in de wereld</button><button id="pdel" class="danger">Verwijder plek</button></div>`;
  $('pdel').onclick=delSel;$('pfoc').onclick=()=>dicht(p);
 }else if(sel&&sel.k==='n'){const n=nodeById(sel.id);if(!n){sel=null;return panel()}
  s.innerHTML=`<h2>Punt</h2><label class="f" for="pn">Naam</label><input type="text" id="pn"><label class="f" for="pt">Soort</label><select id="pt">${Object.entries(NT).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select>${n.type==='speciaal'||n.type==='skihut'?`<label class="f" for="psp">${n.type==='skihut'?'Minigame erbij':'Minigame'}</label><select id="psp">${n.type==='skihut'?'<option value="">Geen, alleen de opdracht</option>':''}${spelOpties()}</select>`:''}${Regels.spelVan(n)?`<label class="f" for="pwz">Zo speel je hier</label><select id="pwz"><option value="duel">Team tegen team</option><option value="lijst">Ranglijst</option></select>`:''}<label class="f" for="pno">Notitie</label><textarea id="pno"></textarea><div class="row"><button id="pfoc">Bekijk in de wereld</button><button id="pdel" class="danger">Verwijder punt</button></div>`;
  $('pn').value=n.name;$('pt').value=n.type;$('pno').value=n.note||'';
  if($('psp')){$('psp').value=Regels.spelVan(n)||'';$('psp').onchange=e=>{snap();const was=Regels.SPELLEN[Regels.spelVan(n)]?.n;if(e.target.value)n.spel=e.target.value;else delete n.spel;if(n.type==='speciaal'&&(n.name===was||n.name===NT.speciaal[0]))n.name=Regels.SPELLEN[n.spel].n;changed()}}
  if($('pwz')){$('pwz').value=Regels.wijzeVan(n);$('pwz').onchange=e=>{snap();n.wijze=e.target.value;changed()}}
  $('pn').onfocus=$('pno').onfocus=snap;$('pn').oninput=e=>{n.name=e.target.value;changedSoft()};$('pno').oninput=e=>{n.note=e.target.value;changedSoft()};
  $('pt').onchange=e=>{snap();n.type=e.target.value;changed()};$('pdel').onclick=delSel;$('pfoc').onclick=()=>dicht(n);
 }else if(sel&&sel.k==='e'){const e=L.edges.find(x=>x.id===sel.id);if(!e){sel=null;return panel()}const a=nodeById(e.from),b=nodeById(e.to);
  s.innerHTML=`<h2>Verbinding</h2><p class="st">${esc(a?.name)} → ${esc(b?.name)}</p><label class="f" for="et">Soort</label><select id="et">${Object.entries(ET).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select><label class="f" for="el">${e.type==='piste'?'Kleur (blauw, rood, zwart)':e.type==='lift'?'Liftnummer':'Label'}</label><input type="text" id="el"><div class="row"><button id="erev">Richting omdraaien</button><button id="edel" class="danger">Verwijder</button></div>`;
  $('et').value=e.type;$('el').value=e.label||'';$('el').onfocus=snap;$('el').oninput=x=>{e.label=x.target.value;changedSoft()};
  $('et').onchange=x=>{snap();e.type=x.target.value;changed()};$('erev').onclick=()=>{snap();[e.from,e.to]=[e.to,e.from];changed()};$('edel').onclick=delSel;
 }else s.innerHTML=`<h2>Selectie</h2><p class="hint">Klik op een punt of verbinding om het aan te passen. Sleep punten om ze te verplaatsen; sleep de kaart om te schuiven.</p>`;
 toolopts()}
let softT;function changedSoft(){dirty=true;try{localStorage.setItem(LKEY(),JSON.stringify(L))}catch(e){}status('Bewaren…');clearTimeout(saveT);saveT=setTimeout(save,800);clearTimeout(softT);softT=setTimeout(()=>{renderMapOnly();},250)}
function renderMapOnly(){const keep=sel;const p=panel;panel=()=>{};render();panel=p;stats()}
const p3push=()=>{};
function toolopts(){const t=$('toolopts');
 if(mode==='punt')t.innerHTML=`<label class="f" for="nt">Soort nieuw punt</label><select id="nt">${Object.entries(NT).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select>${newType==='speciaal'?`<label class="f" for="nsp">Minigame</label><select id="nsp">${spelOpties()}</select>`:''}<p class="hint">Klik op de kaart om het punt neer te zetten. Verbind het daarna met een pad.</p>`;
 else if(mode==='verbind')t.innerHTML=`<label class="f" for="ct">Soort verbinding</label><select id="ct">${Object.entries(ET).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select><p class="hint">${connA?'Klik nu op het tweede punt (bestemming).':'Klik op het eerste punt. Bij een lift: eerst het dal, dan de top. Bij een piste: eerst boven, dan beneden.'}</p>`;
 else if(mode==='graaf')t.innerHTML='<p class="hint">Klik op de kaart om een graafplek neer te zetten. Sleep een plek om hem te verschuiven, of klik hem aan om hem te verwijderen. Het paadje legt zichzelf naar de dichtstbijzijnde tegel.</p><p class="hint">Het grote cijfer in elk vak is het aantal plekken dat erin ligt. Houd het op 1 tot 3, elk op een andere hoogte. Dan beslist Z of de foto welke het is.</p>';
 else t.innerHTML='<p class="hint">Kies "Punt neerzetten" of "Verbinden" in de balk bovenaan.</p>';
 if($('nt')){$('nt').value=newType;$('nt').onchange=e=>{newType=e.target.value;toolopts()}}
 if($('nsp')){$('nsp').value=newSpel;$('nsp').onchange=e=>newSpel=e.target.value}
 if($('ct')){$('ct').value=edgeType;$('ct').onchange=e=>edgeType=e.target.value}}
function legend(){
 $('legend').innerHTML=[[`<circle cx="13" cy="13" r="10" fill="#c98a1b" stroke="#fff" stroke-width="2"/>`,'Start (dorp)'],[`<circle cx="13" cy="13" r="10" fill="#a8242b" stroke="#fff" stroke-width="2"/>`,'Skihut: personen-opdracht'],[`<circle cx="13" cy="13" r="7" fill="#fff" stroke="#4a2c18" stroke-width="2"/>`,'Rad-tegel: 0, +1 of +2'],[`<circle cx="13" cy="13" r="9" fill="#2a9d4b" stroke="#fff" stroke-width="2"/>`,'Kans groen'],[`<circle cx="13" cy="13" r="9" fill="#d4a017" stroke="#fff" stroke-width="2"/>`,'Kans goud'],[`<rect x="4" y="7" width="18" height="12" rx="2" fill="#8a5a32" stroke="#f1c45a" stroke-width="2"/>`,'Lootbox (1x te openen)'],[`<rect x="6" y="6" width="14" height="14" transform="rotate(45 13 13)" fill="#6b3fa0" stroke="#fff" stroke-width="2"/>`,'Speciale locatie (minigame)'],[`<circle cx="13" cy="13" r="7" fill="#4a2c18" stroke="#fff" stroke-width="2"/>`,'Dalstation'],[`<rect x="4" y="4" width="18" height="18" rx="3" fill="#e0a100"/>`,'Bushalte'],[`<circle cx="13" cy="13" r="9" fill="#fff" stroke="#a8242b" stroke-width="3"/>`,'Lokaas (Kappe)'],[`<line x1="0" y1="13" x2="26" y2="13" stroke="#1a1a1a" stroke-width="3"/>`,'Lift (omhoog)'],[`<line x1="0" y1="13" x2="26" y2="13" stroke="#d0262d" stroke-width="4"/>`,'Piste (omlaag)'],[`<line x1="0" y1="13" x2="26" y2="13" stroke="#7a4a26" stroke-width="4" stroke-dasharray="2 5"/>`,'Pad'],[`<line x1="0" y1="13" x2="26" y2="13" stroke="#e0a100" stroke-width="4" stroke-dasharray="8 4"/>`,'Bus']].map(([i,tx])=>`<svg width="26" height="26">${i}</svg><span>${tx}</span>`).join('')}
function setMode(m){mode=m;connA=null;['kies','punt','verbind','graaf'].forEach(k=>$('m-'+k).setAttribute('aria-pressed',k===m));render()}
['kies','punt','verbind','graaf'].forEach(k=>$('m-'+k).addEventListener('click',()=>setMode(k)));
function delSel(){if(!sel)return;snap();if(sel.k==='g'){const g=eigenGraaf();L.graaf=g.filter(p=>p.id!==sel.id)}else if(sel.k==='n'){L.nodes=L.nodes.filter(n=>n.id!==sel.id);L.edges=L.edges.filter(e=>e.from!==sel.id&&e.to!==sel.id)}else L.edges=L.edges.filter(e=>e.id!==sel.id);sel=null;changed()}
$('undo').addEventListener('click',()=>{const u=undo.pop();if(u){L=JSON.parse(u);sel=null;changed()}});
host.addEventListener('keydown',e=>{e.stopPropagation();const tag=S0.activeElement?.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
 if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();delSel()}
 if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();$('undo').click()}
 if(e.key==='Escape'){connA=null;sel=null;render()}});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(L,null,1));status('JSON gekopieerd')}catch(e){status('Kopiëren lukte niet')}});
let modalCb=null;$('reset').addEventListener('click',()=>{$('mq').textContent=cur==='main'?'Je eigen indeling vervangen door het oorspronkelijke voorstel? Met "Ongedaan maken" kun je terug.':'Deze indeling terugzetten naar de versie van Claude, met de graafplekken van het voorstel? Je eigen indeling blijft onaangeroerd.';$('modal').hidden=false;modalCb=()=>{snap();L=structuredClone(BASE());sel=null;changed()};$('mok').focus()});
$('mok').addEventListener('click',()=>{$('modal').hidden=true;modalCb&&modalCb()});$('mno').addEventListener('click',()=>{$('modal').hidden=true});

// pointer: drag nodes, pan, click
function svgPt(ev){const r=svg.getBoundingClientRect(),s=Math.max(vb[2]/r.width,vb[3]/r.height);const ox=(r.width*s-vb[2])/2,oy=(r.height*s-vb[3])/2;return [vb[0]+(ev.clientX-r.left)*s-ox,vb[1]+(ev.clientY-r.top)*s-oy,s]}
let drag=null;
svg.addEventListener('pointerdown',ev=>{const gg=ev.target.closest('[data-g]');if(gg&&(mode==='kies'||mode==='graaf')){sel={k:'g',id:gg.dataset.g};drag={g:sel.id,moved:false,snapDone:false};svg.setPointerCapture(ev.pointerId);render();return}
 const gn=ev.target.closest('[data-n]'),ge=ev.target.closest('[data-e]');const [x,y]=svgPt(ev);
 if(mode==='graaf'){if(gn)return;const [la,lo]=ll(x,y);if(la<S||la>N||lo<W||lo>E)return;snap();const id='g'+Date.now().toString(36);eigenGraaf().push({id,lat:+la.toFixed(5),lon:+lo.toFixed(5)});sel={k:'g',id};changed();return}
 if(gn){const id=gn.dataset.n;
  if(mode==='verbind'){if(!connA){connA=id;render()}else if(connA!==id){snap();L.edges.push({id:'e'+Date.now().toString(36),from:connA,to:id,type:edgeType,label:''});sel={k:'e',id:L.edges.at(-1).id};connA=null;changed()}return}
  sel={k:'n',id};const n=nodeById(id);drag={n,moved:false,snapDone:false};svg.setPointerCapture(ev.pointerId);render();return}
 if(ge&&mode!=='punt'){sel={k:'e',id:ge.dataset.e};render();return}
 if(mode==='punt'){snap();const [la,lo]=ll(x,y);const id='n'+Date.now().toString(36);L.nodes.push({id,name:newType==='speciaal'?Regels.SPELLEN[newSpel].n:NT[newType][0],type:newType,lat:+la.toFixed(5),lon:+lo.toFixed(5),note:'',...(newType==='speciaal'?{spel:newSpel}:{})});sel={k:'n',id};changed();setTimeout(()=>$('pn')?.select(),0);return}
 drag={pan:true,x:ev.clientX,y:ev.clientY,vb0:[...vb]};svg.setPointerCapture(ev.pointerId);if(sel){sel=null;render()}});
svg.addEventListener('pointermove',ev=>{if(!drag)return;
 if(drag.pan){const r=svg.getBoundingClientRect(),s=Math.max(vb[2]/r.width,vb[3]/r.height);vb[0]=drag.vb0[0]-(ev.clientX-drag.x)*s;vb[1]=drag.vb0[1]-(ev.clientY-drag.y)*s;setVB();return}
 const [x,y]=svgPt(ev);if(!drag.snapDone){snap();drag.snapDone=true;if(drag.g)drag.n=eigenGraaf().find(p=>p.id===drag.g)}const [la,lo]=ll(Math.max(0,Math.min(GW,x)),Math.max(0,Math.min(GH,y)));drag.n.lat=+la.toFixed(5);drag.n.lon=+lo.toFixed(5);drag.moved=true;renderMapOnly()});
svg.addEventListener('pointerup',()=>{if(drag&&drag.moved)changed();drag=null});
function zoom(f,cx,cy){const nw=Math.min(GW*1.2,Math.max(200,vb[2]*f)),k=nw/vb[2];cx??=vb[0]+vb[2]/2;cy??=vb[1]+vb[3]/2;vb=[cx-(cx-vb[0])*k,cy-(cy-vb[1])*k,nw,vb[3]*k];setVB()}
svg.addEventListener('wheel',ev=>{ev.preventDefault();const [x,y]=svgPt(ev);zoom(ev.deltaY>0?1.15:1/1.15,x,y)},{passive:false});
$('zin').onclick=()=>zoom(1/1.3);$('zout').onclick=()=>zoom(1.3);
legend();toolopts();
// ---------- koppeling met de wereld ----------
let klaarF=null;
function dicht(naar){host.hidden=true;clearTimeout(saveT);if(dirty){save()}klaarF&&klaarF(naar||null)}
$('naar3d').onclick=()=>dicht();
window.BordKaart={boot,open(cb){klaarF=cb;host.hidden=false;setVB();render();S0.querySelector('.doos').focus()},wissel:async k=>{await switchLayout(k);$('lsel').value=cur},get L(){return L},get cur(){return cur},get ref(){return REF},get img(){return IMG},get naam(){return LNAME()},get open_(){return !host.hidden},
 borden:()=>[...$('lsel').options].filter(o=>!o.disabled).map(o=>({id:o.value,naam:o.textContent}))};

})();
