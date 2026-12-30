// Dieren van de boswachter: spelverloop. Eén iPad, om de beurt, geen telefoons nodig.
// Zoeken met de zaklamp -> onthouden -> tekenen -> team raadt -> volgend dier, tot de tijd om is.
{
const CFG={ // alles om aan te draaien
 tijden:[60,120,180],tijd:120,      // seconden per team
 zoeken:true,                       // false = het dier meteen laten zien
 rooster:[1,2,1,3,2,1,2,3],         // moeilijkheid van de dieren op volgorde, voor beide teams gelijk
 beslissing:60};                    // seconden in de beslissingsronde
const TEAMS=[['kahlerasten','Kahler Asten'],['bremberg','Bremberg'],['surenberg','Sürenberg'],['poppenberg','Poppenberg']].map(([id,n])=>({id,n,img:`a/t-${id}.png`}));
const $=i=>document.getElementById(i),ov=$('ov'),nl=s=>s.toFixed(1).replace('.',',');
let opsl={};try{opsl=JSON.parse(localStorage.getItem('wb-dieren'))||{}}catch(e){}
const bewaar=()=>{try{localStorage.setItem('wb-dieren',JSON.stringify(opsl))}catch(e){}};
const keus={a:TEAMS.some(t=>t.id===opsl.a)?opsl.a:null,b:TEAMS.some(t=>t.id===opsl.b)?opsl.b:null,tijd:CFG.tijden.includes(opsl.tijd)?opsl.tijd:CFG.tijd,zoeken:opsl.zoeken??CFG.zoeken};
if(keus.a===keus.b)keus.b=null;
const team=id=>TEAMS.find(t=>t.id===id);

/* ---- geluid ---- */
let AC=null;const au=()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){}};
function toon(f,d=.12,w=0,v=.07,type='triangle'){if(!AC)return;const n=AC.currentTime+w,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g).connect(AC.destination);o.start(n);o.stop(n+d+.02)}
// geritsel uit de richting van het dier
function ritsel(pan,v){if(!AC)return;const n=AC.currentTime,len=AC.sampleRate*.5|0,b=AC.createBuffer(1,len,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(Math.max(0,Math.sin(i/len*Math.PI*5)),3)*(1-i/len);const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=3200;f.Q.value=.7;g.gain.value=v;s.connect(f).connect(g);if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=pan;g.connect(p).connect(AC.destination)}else g.connect(AC.destination);s.start(n)}
const juich=()=>[523,659,784,1047].forEach((f,i)=>toon(f,.22,i*.09));

/* ---- schermen ---- */
function scherm(html,{dicht=false,onder=false}={}){ov.hidden=false;ov.className=dicht?'dicht':onder?'onder':'';ov.innerHTML=`<div class="kaart">${html}</div>`;ov.scrollTop=0;return ov.firstChild}
const knop=(t,f,stil)=>{const b=document.createElement('button');b.className='btn'+(stil?' stil':'');b.textContent=t;b.onclick=()=>{au();f()};return b};
const rij=(...k)=>{const d=document.createElement('div');d.className='rij';d.append(...k);return d};
let S=null;// lopend spel
const vlak=m=>{$('zoek').hidden=m!=='zoek';$('teken').hidden=m!=='teken';$('balk').hidden=!['zoek','dier','teken','dek'].includes(m)};
function melding(t,f,label){const m=$('melding');clearTimeout(melding.t);m.replaceChildren();if(!t)return;m.append(t+' ');if(f){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{melding();f()};m.append(b)}melding.t=setTimeout(()=>melding(),5000)}

function menu(){S=null;melding();vlak('');Bos.weg();Bos.pauze=false;Bos.naar('menu');const k=scherm(`<h1>Dieren van de boswachter</h1><p>Zoek een dier in het donkere bos, teken het en laat je team raden. Het team met de meeste dieren wint.</p>`);k.append(rij(knop('Bekijk de dieren',()=>kijkboek(0),1),knop('Spelen',opzet)));ov.classList.add('begin')}

function opzet(){vlak('');Bos.naar('menu');const k=scherm(`<div class="kaart vak"><h2>Welke twee teams spelen?</h2><div class="teams"></div><div class="keus" id="kT"><span>Tijd per team</span></div><div class="keus" id="kZ"><span>Dier zoeken in het bos</span></div></div>`),t=k.querySelector('.teams');
 const start=knop('Beginnen',()=>begin(keus.a,keus.b));
 const groep=(id,ks,k2)=>{for(const [v,l] of ks){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{keus[k2]=v;ver()};b.dataset.v=v;$(id).append(b)}};
 groep('kT',CFG.tijden.map(s=>[s,s/60===1?'1 minuut':s/60+' minuten']),'tijd');groep('kZ',[[true,'Ja'],[false,'Nee, meteen laten zien']],'zoeken');
 for(const m of TEAMS){const b=document.createElement('button');b.className='tm';b.dataset.id=m.id;b.innerHTML=`<img src="${m.img}" alt="">${m.n}<small></small>`;b.onclick=()=>{if(keus.a===m.id){keus.a=keus.b;keus.b=null}else if(keus.b===m.id)keus.b=null;else if(!keus.a)keus.a=m.id;else keus.b=m.id;ver()};t.append(b)}
 function ver(){t.querySelectorAll('.tm').forEach(b=>{const i=b.dataset.id===keus.a?1:b.dataset.id===keus.b?2:0;b.setAttribute('aria-pressed',!!i);b.querySelector('small').textContent=i?(i===1?'Begint':'Daarna'):''});for(const [id,v] of [['kT',keus.tijd],['kZ',keus.zoeken]])$(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));start.disabled=!keus.a||!keus.b;Object.assign(opsl,keus);bewaar()}
 k.append(rij(knop('Terug',menu,1),start));ver()}

/* ---- spel ---- */
// dieren die het langst niet gespeeld zijn komen eerst
function trek(rooster,niet=[]){const oud=opsl.gezien||{},over=DIER.lijst.filter(d=>!niet.includes(d.id)).map(d=>({...d,r:(oud[d.id]||0)+Math.random()*.5})).sort((a,b)=>a.r-b.r);return rooster.map(m=>{let i=over.findIndex(d=>d.moeilijk===m);if(i<0)i=0;return over.splice(i,1)[0]?.id}).filter(Boolean)}
// verstopplekken: elke volgende plek ligt minstens een kwartslag verder
function route(n){const r=[],P=Bos.PLEKKEN;let h=0;for(let i=0;i<n;i++){const k=P.map((p,j)=>j).filter(j=>{const d=Math.abs(((P[j][0]-h)%360+540)%360-180);return d>=75&&!r.slice(-3).includes(j)}),j=k[Math.random()*k.length|0]??(r.at(-1)+3)%P.length;r.push(j);h=P[j][0]}return r}
function begin(a,b){const n=CFG.rooster.length,x=trek(CFG.rooster),y=trek(CFG.rooster,x);S={duur:keus.tijd,ronde:0,route:route(n),draai:Array.from({length:n},()=>(Math.random()<.5?-1:1)*(.45+Math.random()*.3)),beurt:0,t:[{m:team(a),dieren:x,uit:[]},{m:team(b),dieren:y,uit:[]}]};overdracht()}
const T=()=>S.t[S.beurt],punten=t=>t.uit.filter(u=>u.goed).length;
function overdracht(){vlak('');melding();Bos.weg();Bos.naar('uit');const m=T().m,besl=S.ronde>0,k=scherm(`<div class="rij"><img src="${m.img}" alt="" style="height:calc(var(--u)*11)"><h1>Team ${m.n}</h1></div><p>${besl?`Beslissing: één dier. Het snelste team wint, met hoogstens ${CFG.beslissing} seconden.`:`Kies een tekenaar en geef die de iPad. Jullie krijgen ${S.duur<=60?'1 minuut':S.duur/60+' minuten'}.`}</p>
 <ol class="stap"><li><b>${keus.zoeken?'Zoek':'Kijk'}</b>${keus.zoeken?'Alleen de tekenaar kijkt. Sleep met de zaklamp door het bos. Let op oogjes in het donker en luister waar het ritselt.':'Alleen de tekenaar kijkt. Je ziet een dier: onthoud het goed.'}</li><li><b>Teken</b>Draai de iPad naar je team en teken het dier. Niet praten, geen letters, geen gebaren.</li><li><b>Raad</b>Goed? Tik op Geraden, draai de iPad weer naar je toe en ga door met het volgende dier.</li></ol><p>Het andere team mag meekijken en let op of er eerlijk wordt gespeeld.</p>`,{dicht:true});
 k.append(knop('Ik ben de tekenaar, start',()=>{const t=T();t.nr=0;t.rest=S.duur;t.gebruikt=0;S.fase='';Bos.start(0);$('bT').src=m.img;$('bN').textContent=m.n;volgend()}))}
function volgend(){const t=T();if(t.nr>=t.dieren.length||(S.ronde&&t.nr>0))return klaar();ov.hidden=true;Bos.zet(t.dieren[t.nr],S.route[t.nr],S.draai[t.nr]);S.lijnen=[];S.dierTijd=0;if(keus.zoeken){S.fase='zoek';Bos.naar('zoek');$('hint').textContent='Alleen de tekenaar kijkt. Sleep om te zoeken.';vlak('zoek');ritselOver=.8}else dek('Alleen de tekenaar kijkt','Draai de iPad naar je toe.')}
function toonDier(){const d=DIER.info(T().dieren[T().nr]);S.fase='dier';vlak('dier');if(Bos.modus!=='dier')Bos.naar('dier');const k=scherm(`<div class="vak rij" style="gap:calc(var(--u)*3)"><h2>Je ziet ${d.een}</h2></div>`,{onder:true});k.firstChild.append(knop('Onthouden, ik ga tekenen',tekenen))}
function tekenen(){S.fase='teken';ov.hidden=true;Bos.naar('uit');vlak('teken');Blad.open(S.lijnen)}
// dekblad: pas na een tik is het dier weer te zien
function dek(titel,tekst){S.fase='dek';Bos.naar('uit');vlak('dek');scherm(`<h1>${titel}</h1><p>${tekst} De tijd loopt door.</p>`,{dicht:true}).append(knop('Laat het dier zien',toonDier))}
Bos.opVangst=()=>{if(!S||S.fase!=='zoek')return;toon(880,.12);toon(1175,.2,.09);toonDier()};
Blad.op=k=>{if(!S||S.fase!=='teken')return;const t=T(),id=t.dieren[t.nr];if(k==='kijk')return dek('Team, even wegkijken','Alleen de tekenaar kijkt.');
 const u={id,goed:k==='goed',lijnen:S.lijnen,duur:S.dierTijd};t.uit.push(u);t.nr++;if(u.goed)juich();else toon(220,.2);const spel=S,na=S.dierTijd;volgend();
 if(S.fase!=='klaar')melding(u.goed?'Geraden!':'Overgeslagen.',()=>{if(S!==spel||S.fase==='klaar'||t!==T()||t.uit.at(-1)!==u)return;t.uit.pop();t.nr--;S.lijnen=u.lijnen;S.dierTijd=na;Bos.zet(id,S.route[t.nr],S.draai[t.nr]);tekenen()},'Terug naar de tekening')};
function klaar(){const t=T();if(t.nr<t.dieren.length&&!(S.ronde&&t.nr>0))t.uit.push({id:t.dieren[t.nr],goed:false,tijd:true,lijnen:S.lijnen,duur:S.dierTijd});S.fase='klaar';melding();vlak('');Bos.weg();Bos.naar('uit');
 opsl.gezien=opsl.gezien||{};for(const u of t.uit)opsl.gezien[u.id]=(opsl.gezien[u.id]||0)+1;bewaar();
 const n=punten(t),k=scherm(`<h1>${t.rest<=0?'De tijd is om':'Klaar'}</h1><p>${S.ronde?(n?`Team ${t.m.n} had het dier in ${nl(t.uit[0].duur)} seconden.`:`Team ${t.m.n} heeft het dier niet geraden.`):`Team ${t.m.n} heeft ${n} ${n===1?'dier':'dieren'} geraden.`}</p>`,{dicht:true});k.append(platen(t));
 // werd het net op de bel geraden? dan kan het hier nog goed
 const l=t.uit.at(-1);if(l&&l.tijd&&l.lijnen.length&&!S.ronde)k.append(rij(knop(`${DIER.info(l.id).naam} was net op tijd geraden`,()=>{l.goed=true;l.tijd=false;klaarNog(t)},1)));
 k.append(knop(S.beurt?'Naar de uitslag':`Nu team ${S.t[1].m.n}`,verder))}
function klaarNog(t){const n=punten(t),k=scherm(`<h1>De tijd is om</h1><p>Team ${t.m.n} heeft ${n} ${n===1?'dier':'dieren'} geraden.</p>`,{dicht:true});k.append(platen(t),knop(S.beurt?'Naar de uitslag':`Nu team ${S.t[1].m.n}`,verder));juich()}
function verder(){if(!S.beurt){S.beurt=1;overdracht()}else uitslag()}
function platen(t){const d=document.createElement('div');d.className='platen';for(const u of t.uit){const f=document.createElement('figure');f.className='plaat'+(u.goed?'':' mis');f.append(Blad.plaatje(u.lijnen));const c=document.createElement('figcaption');c.textContent=DIER.info(u.id).naam;const s=document.createElement('small');s.textContent=u.goed?`Geraden in ${Math.round(u.duur)} s`:u.tijd?'Tijd om':'Overgeslagen';c.append(s);f.append(c);d.append(f)}return d}
function uitslag(){const [a,b]=S.t,s=t=>S.ronde?(t.uit[0]&&t.uit[0].goed?-t.uit[0].duur:-1e3):punten(t),w=Math.abs(s(a)-s(b))<.05?null:s(a)>s(b)?a:b;
 const k=scherm(`<h1>${w?`Team ${w.m.n} wint`:'Gelijkspel'}</h1><p>${w?`Tik in het spel op team ${w.m.n} als winnaar.`:'Speel een beslissing: elk team één dier, de snelste wint.'}</p><div class="stand"></div>`,{dicht:true});
 for(const t of S.t){const e=document.createElement('section');e.className='vak'+(t===w?' win':'');e.innerHTML=`<img src="${t.m.img}" alt=""><h2>${t.m.n}</h2><div class="groot">${S.ronde?(t.uit[0]&&t.uit[0].goed?nl(t.uit[0].duur)+' s':'Mis'):punten(t)}</div>`;e.append(platen(t));k.querySelector('.stand').append(e)}
 if(w){juich();k.append(rij(knop('Nog een keer',opzet,1),knop('Klaar',menu)))}else k.append(rij(knop('Stoppen',menu,1),knop('Beslissing spelen',beslis)))}
function beslis(){const al=[...S.t.flatMap(t=>t.uit.map(u=>u.id)),...(S.al||[])],n=al.length>13?[]:al,x=trek([1],n),y=trek([1],[...n,...x]);S.al=n;S.ronde++;S.duur=CFG.beslissing;S.beurt=0;S.route=route(1);S.t.forEach((t,i)=>{t.dieren=i?y:x;t.uit=[]});overdracht()}

/* ---- klok ---- */
const loopt=()=>S&&!Bos.pauze&&['zoek','dier','teken','dek'].includes(S.fase);
let vorig=performance.now(),ritselOver=2,tik=0;
function klok(){const nu=performance.now(),dt=Math.min(1,(nu-vorig)/1000);vorig=nu;requestAnimationFrame(klok);if(!loopt())return;const t=T();t.rest-=dt;S.dierTijd+=dt;
 $('bK').style.transform=`scaleX(${Math.max(0,t.rest/S.duur)})`;const s=Math.max(0,Math.ceil(t.rest)),tx=`${s/60|0}:${String(s%60).padStart(2,'0')}`;if($('bS').textContent!==tx){$('bS').textContent=tx;$('balk').classList.toggle('bijna',s<=10);if(s<=10&&s>0&&s!==tik){tik=s;toon(660,.06,0,.05)}}
 $('bP').textContent=S.ronde?'Beslissing':punten(t)+' geraden';
 if(S.fase==='zoek'){$('vul').style.strokeDasharray=`${Bos.vang*100} 100`;ritselOver-=dt;if(ritselOver<=0){ritselOver=2.2+Math.random()*1.2;const k=Bos.kijk,d=k.dier-k.yaw;ritsel(Math.sin(d)*.95,.1+.1*Math.max(0,Math.cos(d)))}}
 if(t.rest<=0){toon(196,.7,0,.12,'sawtooth');klaar()}}
requestAnimationFrame(klok);
function pauze(){if(!loopt())return;Bos.pauze=true;$('teken').style.visibility='hidden';$('melding').hidden=true;const d=document.createElement('div');d.id='pz';d.className='dicht';d.style.cssText='position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:#1c1109';const k=document.createElement('div');k.className='kaart';k.innerHTML='<h1>Pauze</h1><p>De tijd staat stil.</p>';const dicht=()=>{d.remove();$('teken').style.visibility='';$('melding').hidden=false;Bos.pauze=false};k.append(rij(knop('Spel stoppen',()=>{dicht();menu()},1),knop('Verder',dicht)));d.append(k);document.body.append(d)}
$('bPauze').onclick=pauze;document.addEventListener('visibilitychange',()=>{if(document.hidden)pauze()});

/* ---- alle dieren bekijken ---- */
function kijkboek(i){const L=DIER.lijst,n=L.length,d=L[(i+n)%n];vlak('');Bos.zet(d.id,0,.6);Bos.naar('dier');const k=scherm(`<div class="vak rij"></div>`,{onder:true}).firstChild,h=document.createElement('h2');h.textContent=d.naam;h.style.minWidth='7em';k.append(knop('Vorige',()=>kijkboek(i-1+n),1),h,knop('Volgende',()=>kijkboek(i+1),1),knop('Terug',menu,1))}
window.Dieren={get S(){return S},keus,CFG};
menu();
}
