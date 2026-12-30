// Spelregels van "De verloren schat van Winterberg", los van het scherm (play.js gebruikt dit).
// Alles in DEFAULTS is voorlopig en aan te passen in het startscherm onder "Spelregels".
(function(){
const DEFAULTS={startmunten:0,stappen:4,pad:1,bus:1,lift:2,hutGoed:3,hutFout:1,hutStukken:'een',hutFoutStuk:'ja',hutBlijf:'ja',boosts:'ja',pExtra:2,pLift:2,pTaxi:4,pSchild:2,mis:0,bobPrijs:3,lijst:'3-2-1-1',schat:'?',verdeling:'team',kist:'iedereen',transport:'schep'};
const BERGEN=['Kahler Asten','Bremberg','Sürenberg','Poppenberg'];
const STUKKEN=['x','y','z','foto','sleutel','graaf'];
// Minigames op de speciale locaties. klaar: er is een speelbare versie; anders kiezen de teams zelf een winnaar en tikken ze die aan.
const DUELS='https://claude.ai/artifact/FDRYGc6sFEPd5YPWAEFESg',MINI='https://claude.ai/artifact/6JwRBtMqZ7kMPWGoCFHjnx#';
const SPELLEN={
 bobbaan:{n:'Bobbaan',win:'de bobrace',klaar:true,hoe:'Speel met het hele team op jullie telefoons, of met één speler per team en een controller.',links:'Links, rode bob',rechts:'Rechts, blauwe bob',url:[['Met telefoons',MINI+'bobbaan'],['Met controllers',DUELS]]},
 rodelbaan:{n:'Rodelbaan',win:'de rodelrace',klaar:true,hoe:'Elk team kiest één speler. Speel om de beurt voor de camera.',url:[['Open de Rodelbaan',MINI+'rodelbaan']]},
 langlauf:{n:'Langlauf',win:'de langlaufrace',klaar:true,hoe:'Elk team kiest één speler. Veeg op de iPad, elk op je eigen helft, of speel op de tv met twee controllers.',url:[['Open Langlauf',MINI+'langlauf']]},
 slalom:{n:'Skislalom',win:'de slalom',klaar:true,hoe:'Eén skiër per team, tegelijk naar beneden met de controllers.',links:'Links, rode baan',rechts:'Rechts, blauwe baan',url:[['Open de slalom',MINI+'slalom']]},
 halfpipe:{n:'Halfpipe',win:'de halfpipe',klaar:true,hoe:'Elk team kiest één speler. Speel om de beurt, de meeste punten wint.',url:[['Open de Halfpipe',MINI+'halfpipe']]},
 feesthut:{n:'Feesthut',win:'de zangstrijd',klaar:true,hoe:'Open de feesthut in Chrome of Safari en kies jullie twee teams. Koptelefoon op en zingen: elk team één liedje, de hoogste score wint.',url:[['Open de feesthut',MINI+'feesthut']]},
 mijn:{n:'Mijn',win:'de mijnpuzzel',hoe:'Een korte puzzel over de verdwenen mijneigenaar. Hoe die gaat is nog open.'},
 boswachter:{n:'Boswachtershuisje',win:'het tekenspel',klaar:true,hoe:'Elk team kiest een tekenaar en speelt om de beurt op de iPad. Aan het eind zie je welk team gewonnen heeft.',url:[['Open het tekenspel',MINI+'dieren']]},
 open:{n:'Minigame',win:'de minigame',hoe:'Welke minigame hier komt is nog open.'}};
// welke minigame hoort bij dit punt? Gekozen in de editor, of voor oudere indelingen afgeleid van de naam
const spelVan=n=>n.spel&&SPELLEN[n.spel]?n.spel:n.type!=='speciaal'?null:([[/bob/i,'bobbaan'],[/rodel/i,'rodelbaan'],[/lang/i,'langlauf'],[/slalom/i,'slalom'],[/half/i,'halfpipe'],[/feest/i,'feesthut'],[/\bmijn\b/i,'mijn'],[/boswacht/i,'boswachter']].find(([r])=>r.test(n.name||''))||[0,'open'])[1];
// Hoe speel je hier? 'duel' = team tegen team, 'lijst' = ranglijst: elk team speelt één keer en krijgt een plek tussen de teams die er al waren.
// Steyn 29-12: alleen de Kahler Asten heeft een ranglijst, omdat elk team daar komt.
const wijzeVan=n=>n.wijze||(n.type==='skihut'?'lijst':'duel');
const plekOp=(lijst,score)=>1+lijst.filter(r=>r.score>score).length;
const lijstPrijs=(cfg,plek)=>+String(cfg.lijst).split('-')[Math.min(3,plek-1)]||0;
const FORM=[
 ['startmunten','Munten bij de start (0 = eerst aan het rad draaien)',[0,1,2,3,4,5,6]],['stappen','Maximaal aantal stappen per beurt',[3,4,5,6]],['lift','Een lift kost',[1,2,3]],['bus','Een busrit kost (per halte)',[0,1,2]],
 ['boosts','Boosts kopen met munten',[['ja','Ja'],['nee','Nee, alleen uit lootboxen']]],['pExtra','Boost Vers gewaxt kost',[1,2,3,4]],['pLift','Boost Dagskipas kost',[1,2,3,4]],['pTaxi','Boost Sneeuwtaxi kost',[2,3,4,5,6]],['pSchild','Boost Geluksklaver kost',[1,2,3,4]],
 ['hutStukken','Schatstukken per bezoek aan een skihut',[['een','Eén stuk per opdracht'],['alle','Alle stukken die er liggen']]],['hutBlijf','Tweede opdracht in dezelfde skihut',[['ja','Blijven mag, dat kost een beurt'],['nee','Eerst weg en later terugkomen']]],['hutFoutStuk','Fout antwoord geeft ook een schatstuk',[['ja','Ja, maar minder munten'],['nee','Nee, probeer het later opnieuw']]],
 ['hutGoed','Skihut goed beantwoord: munten',[2,3,4,5]],['hutFout','Skihut fout beantwoord: munten',[0,1,2]],['mis','Mis graven kost (naast de beurt)',[[0,'Niets'],[1,'1 munt'],[2,'2 munten'],[3,'3 munten']]],['bobPrijs','Minigame winnen: munten',[1,2,3,4,5,6]],['lijst','Ranglijst: munten voor plek 1, 2, 3 en 4',[['3-2-1-1','3, 2, 1 en 1'],['4-3-2-1','4, 3, 2 en 1'],['5-3-2-1','5, 3, 2 en 1'],['3-2-1-0','3, 2, 1 en 0']]],
 ['verdeling','Welk schatstuk ligt in welke skihut',[['team','Willekeurig, voor elk team anders'],['zelfde','Willekeurig, voor elk team gelijk']]],['schat','De schat ligt bij',[['?','Verrassing'],...Array.from({length:40},(_,i)=>[String(i+1),`Graafplek ${i+1}`])]],
 ['kist','Opgegraven kist zonder sleutel',[['iedereen','Blijft staan, elk team met sleutel kan hem openen'],['eigen','Alleen voor het team dat hem opgroef']]],
 ['transport','Graafmiddel',[['schep','Schep'],['sneeuwscooter','Sneeuwscooter']]]];

/* ---- coördinaten: X = oost, Y = noord, per 100 m vanaf de hoek linksonder; Z = hoogte in meters.
   De kaart is verdeeld in vakken (STAP). X en Y wijzen samen één vak aan, en in elk vak liggen 1 tot 3 plekken op verschillende hoogtes, dus Z beslist.
   Een coördinaat is de ondergrens van het vak: x 12 betekent 12 tot 18. ---- */
const STAP={x:6,y:6,z:40},VAN={x:0,y:0,z:0};
let TER=null;
async function laadHoogte(){if(TER)return;const t=await fetch('spel/terrain.json').then(r=>r.json()),b=atob(t.b64),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);TER={w:t.w,h:t.h,v:new Int16Array(u.buffer)}}
function hoogte(lat,lon,[N,S,W,E]){const x=Math.min(TER.w-1.001,Math.max(0,(lon-W)/(E-W)*(TER.w-1))),y=Math.min(TER.h-1.001,Math.max(0,(N-lat)/(N-S)*(TER.h-1))),i=x|0,j=y|0,fx=x-i,fy=y-j,g=(a,b)=>TER.v[b*TER.w+a]/10;
 return (g(i,j)*(1-fx)+g(i+1,j)*fx)*(1-fy)+(g(i,j+1)*(1-fx)+g(i+1,j+1)*fx)*fy}
const ML=111320,MO=111320*Math.cos(51.19*Math.PI/180);
function coord(n,bbox){const op=(v,k)=>Math.floor((v-VAN[k])/STAP[k])*STAP[k]+VAN[k];return {x:op((n.lon-bbox[2])*MO/100,'x'),y:op((n.lat-bbox[1])*ML/100,'y'),z:op(hoogte(n.lat,n.lon,bbox),'z')}}
const bereikTekst=(k,v)=>`${v}–${v+STAP[k]}`;
const lonVanX=(x,bbox)=>bbox[2]+x*100/MO,latVanY=(y,bbox)=>bbox[1]+y*100/ML;
// L is hier de indeling met de graafplekken erin (Graaf.metPlekken)
function kiesSchat(L,keuze,bbox){const p=L.nodes.filter(n=>n.type==='graaf').map(n=>({nr:n.nr,id:n.id,...coord(n,bbox)})),k=p.find(q=>q.nr===+keuze)||p[Math.random()*p.length|0];
 return {k:k.nr,id:k.id,x:k.x,y:k.y,z:k.z,dug:[],leeg:[],plekken:p}}
// de zes schatstukken liggen willekeurig in de skihutten: per team anders, of voor iedereen gelijk
const HUTPLEK=['Bremberg','Sürenberg','Sürenberg','Poppenberg','Kahler Asten','Kahler Asten'];
function verdeel(){const k=[...STUKKEN];for(let i=k.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[k[i],k[j]]=[k[j],k[i]]}return Object.fromEntries(k.map((x,i)=>[x,HUTPLEK[i]]))}
// welke graafplekken kunnen het voor dit team nog zijn?
const over=(s,t)=>s.plekken.filter(p=>!s.leeg.includes(p.nr)&&['x','y','z'].every(k=>!t.stuk[k]||p[k]===s[k]));
const gewoon=n=>!['start','skihut','loot','speciaal','graaf'].includes(n.type);
const bergVan=n=>BERGEN.find(b=>n.name.includes(b))||null;

/* ---- bewegen ---- */
const skill=t=>(t.cards.find(c=>c.kind==='skill')||{}).id;
function dicht(e,t,blocks){if(skill(t)==='skill-pistenbully')return false;return blocks.some(b=>(b.n[t.i]||0)>0&&(b.e==='bus'?e.type==='bus':b.e===e.id))}
function prijs(e,t,cfg,blocks,gratis){if(dicht(e,t,blocks))return Infinity;const s=skill(t);
 if(e.type==='bus'&&s==='skill-helikopter')return Infinity;
 if(e.type==='piste'||e.type==='off')return 0;
 if(gratis)return e.type==='lift'?2:1;
 if(e.type==='lift'&&t.nu&&t.nu.lift)return 0; // boost Dagskipas
 if(e.type==='lift')return Math.max(0,cfg.lift-(s==='skill-vroegboeker'?1:0)+(s==='skill-gastekarte'?1:0));
 if(e.type==='bus')return s==='skill-gastekarte'?0:cfg.bus;
 return cfg.pad}
function graaf(L){const adj={};for(const n of L.nodes)adj[n.id]=[];for(const e of L.edges){if(!adj[e.from]||!adj[e.to])continue;adj[e.from].push([e.to,e]);if(e.type==='pad'||e.type==='bus')adj[e.to].push([e.from,e])}return adj}
// Alle bereikbare tegels: per aantal stappen de goedkoopste route, zodat een korte dure route niet wegvalt tegen een lange goedkope.
function bereik(L,van,budget,maxStap,prijsVan,extra=[]){const adj=graaf(L),lagen=[{[van]:{c:0}}];
 for(let h=0;h<maxStap;h++){const nu=lagen[h],nx={};
  for(const id in nu)for(const [to,e] of (h===0?[...adj[id],...extra]:adj[id])){const c=nu[id].c+prijsVan(e);if(c>budget)continue;if(!nx[to]||c<nx[to].c)nx[to]={c,f:id,e}}
  lagen.push(nx)}
 const best={};lagen.forEach((l,h)=>{for(const id in l)if(id!==van&&(!best[id]||l[id].c<best[id][0]))best[id]=[l[id].c,h]});
 return {best,path(id){const p=[];let h=best[id][1],c=id;while(h>0){const s=lagen[h][c];p.unshift({from:s.f,to:c,e:s.e});c=s.f;h--}return p}}}
const meter=(a,b)=>Math.hypot((a.lat-b.lat)*ML,(a.lon-b.lon)*MO);
// Freerider: hoogstens 3 tegels binnen 400 m zonder directe verbinding
function offpiste(L,van){const me=L.nodes.find(n=>n.id===van),nb=new Set(graaf(L)[van].map(a=>a[0]));
 return L.nodes.filter(n=>n.type!=='graaf'&&n.id!==van&&!nb.has(n.id)&&meter(n,me)<=400).sort((a,b)=>meter(a,me)-meter(b,me)).slice(0,3).map(n=>[n.id,{id:'off',type:'off'}])}

/* ---- secrets: worden aan het eind van elke eigen beurt nagekeken ---- */
const SECRET={
 'secret-bobbaan-held':{munt:4,ster:2,ok:t=>!!t.bobHeld},
 'secret-rodelkoning':{munt:4,ster:2,ok:t=>!!t.rodelHeld},
 'secret-langlaufer':{munt:3,ster:1,ok:(t,v)=>/langlauf/i.test(v.tegel.name)},
 'secret-bushopper':{munt:3,ster:1,ok:(t,v)=>v.busTotaal>0&&t.ev.bus>=v.busTotaal},
 'secret-thuisberg':{munt:2,ster:3,ok:(t,v)=>t.ev.hutEerste===t.n},
 'secret-schatjager':{munt:2,ster:2,ok:t=>t.loots>=2},
 'secret-gelukszoeker':{munt:3,ster:1,ok:(t,v)=>v.tegel.type==='kans_goud'},
 'secret-verkenner':{munt:2,ster:2,ok:t=>t.bezocht.has('Herrlohkopf')&&t.bezocht.has('Kappe')},
 'secret-spaarvarken':{munt:0,ster:2,ok:t=>t.coins>=10},
 'secret-huttenprofi':{munt:3,ster:2,ok:t=>!!t.ev.hutGoed}};
const punten=t=>t.punten.hut+t.punten.ster+t.punten.loot;
function uitslag(teams,winnaar){return [...teams].sort((a,b)=>(b.i===winnaar)-(a.i===winnaar)||punten(b)-punten(a)||b.coins-a.coins)}
window.Regels={terrein:()=>TER,DEFAULTS,BERGEN,STUKKEN,FORM,SPELLEN,spelVan,wijzeVan,plekOp,lijstPrijs,SECRET,laadHoogte,hoogte,coord,bereikTekst,STAP,VAN,over,verdeel,lonVanX,latVanY,kiesSchat,gewoon,bergVan,skill,dicht,prijs,graaf,bereik,offpiste,punten,uitslag};
})();
