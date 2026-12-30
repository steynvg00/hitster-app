// De lijst van minigames. Een spel toevoegen = één regel hier, plus a/bg-<id>.jpg en a/i-<id>.png.
// app: draait in deze pagina (scherm.js). pagina: eigen pagina in een submap. Beide zijn te openen met #<id> achter de link.
window.BW=window.BW||{};
BW.SPELLEN=[
 {id:'bobbaan',app:'bob',naam:'Bobbaan',tekst:'Het hele team in één bob. Duw samen, leun samen en duik samen.',nodig:'TV en ieders telefoon'},
 {id:'rodelbaan',app:'slee',naam:'Rodelbaan',tekst:'Ontwijk rotsen, spring over stammen en buk onder balken door echt te bewegen.',nodig:'TV met camera, of je telefoon'},
 {id:'halfpipe',app:'pipe',naam:'Halfpipe',tekst:'Spring af en doe in de lucht een reeks trucs na. Foutloos geeft een combo.',nodig:'TV met camera'},
 {id:'slalom',pagina:'ski/slalom.html',naam:'Skislalom',tekst:'Tegelijk naar beneden, door de ogen van de skiër. Mis geen poort.',nodig:'Toetsenbord of twee controllers'},
 {id:'langlauf',pagina:'ski/langlauf.html',naam:'Langlauf',tekst:'Elke goede toets of veeg is een pas. Wie is het eerst over de finish?',nodig:'Toetsenbord, iPad of twee controllers'},
 {id:'feesthut',pagina:'feesthut/index.html',naam:'Feesthut',tekst:'Zing een Duits liedje mee met de koptelefoon op. Raadt je team het?',nodig:'Koptelefoon en microfoon'},
 {id:'dieren',pagina:'dieren/index.html',naam:'Boswachtershuisje',tekst:'Zoek een dier in het donkere bos, teken het en laat je team raden.',nodig:'iPad'}
];
/* De carrousel: gewone zijwaartse scroll met snap, dus vegen, pijltjes, muis en controller werken allemaal. */
BW.carrousel=(el,kies)=>{
 const L=BW.SPELLEN;let nu=0;try{nu=Math.max(0,L.findIndex(s=>s.id===localStorage.getItem('mg-laatst')))}catch(e){}
 el.innerHTML=`<div class="car"><div class="lucht"></div><div class="lucht"></div><header><h1>Winterberg Mini-games</h1></header>
 <div class="baan" tabindex="-1">${L.map((s,i)=>`<button class="loc" data-i="${i}" aria-label="${s.naam}. ${s.tekst} Nodig: ${s.nodig}."><span class="ph" style="background-image:url(a/bg-${s.id}.jpg)"><img src="a/i-${s.id}.png" alt=""></span><b>${s.naam}</b><span class="tx">${s.tekst}</span><em>${s.nodig}</em></button>`).join('')}</div>
 <footer><button class="pijl" data-d="-1" aria-label="Vorig spel"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><button class="btn" id="speel"></button><button class="pijl" data-d="1" aria-label="Volgend spel"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg></button><div class="stip">${L.map(()=>'<i></i>').join('')}</div></footer></div>`;
 const car=el.firstChild,baan=el.querySelector('.baan'),K=[...el.querySelectorAll('.loc')],st=[...el.querySelectorAll('.stip i')],lu=[...el.querySelectorAll('.lucht')],sp=el.querySelector('#speel');let laag=0,doel=null;
 const leeft=()=>car.isConnected,mid=k=>k.offsetLeft+k.offsetWidth/2;
 function toon(i){nu=i;K.forEach((k,j)=>{k.classList.toggle('nu',j===i);k.tabIndex=j===i?0:-1});st.forEach((s,j)=>s.classList.toggle('nu',j===i));sp.textContent='Speel '+L[i].naam;laag^=1;lu[laag].style.backgroundImage=`url(a/bg-${L[i].id}.jpg)`;lu[laag].classList.add('aan');lu[laag^1].classList.remove('aan')}
 function maat(){const m=baan.scrollLeft+baan.clientWidth/2,b=K[0].offsetWidth;let best=0,d0=1e9;K.forEach((k,j)=>{const d=(mid(k)-m)/b,a=Math.min(1,Math.abs(d));k.style.transform=`scale(${1-a*.2})`;k.style.setProperty('--dim',a*.5);if(Math.abs(d)<d0){d0=Math.abs(d);best=j}});if(best!==nu)toon(best)}
 function ga(i,vlug){i=Math.max(0,Math.min(L.length-1,i));doel=i;baan.scrollTo({left:mid(K[i])-baan.clientWidth/2,behavior:vlug||matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}
 const stap=d=>ga((doel??nu)+d),start=i=>{try{localStorage.setItem('mg-laatst',L[i].id)}catch(e){}kies(L[i])};
 baan.addEventListener('scroll',maat,{passive:true});baan.addEventListener('scrollend',()=>doel=null);
 K.forEach((k,i)=>k.onclick=()=>i===nu?start(i):ga(i));sp.onclick=()=>start(nu);el.querySelectorAll('.pijl').forEach(p=>p.onclick=e=>{stap(+p.dataset.d);if(e.detail)p.blur()});
 const toets=e=>{if(!leeft())return removeEventListener('keydown',toets);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stap(e.key==='ArrowLeft'?-1:1)}else if(e.key==='Enter'&&!e.repeat&&!e.target.closest?.('.pijl')){e.preventDefault();start(nu)}};addEventListener('keydown',toets);
 const past=()=>{if(!leeft())return removeEventListener('resize',past);ga(nu,true);maat()};addEventListener('resize',past);
 toon(nu);ga(nu,true);maat();doel=null;
 // controller: stick of pijltjes = kiezen, kruis = spelen. Een knop die al ingedrukt was, telt niet.
 let was=null;const pad=()=>{if(!leeft())return;let P=[];try{P=[...navigator.getGamepads()].filter(Boolean)}catch(e){return}const b=n=>P.some(p=>p.buttons[n]?.pressed),x=P.map(p=>p.axes[0]||0).find(v=>Math.abs(v)>.6)||0,n={l:b(14)||x<0,r:b(15)||x>0,k:b(0)};if(was){if(n.l&&!was.l)stap(-1);if(n.r&&!was.r)stap(1);if(n.k&&!was.k)return start(nu)}was=n;requestAnimationFrame(pad)};requestAnimationFrame(pad);
};
