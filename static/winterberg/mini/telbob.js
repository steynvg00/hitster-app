// De telefoon in de bob: duwen, daarna meekijken vanaf je eigen stoel, leunen en duiken.
(function(){
const PIJL={links:'M14 3 5 12l9 9v-6h6V9h-6z',rechts:'M10 3l9 9-9 9v-6H4V9h6z',duik:'M12 21l9-9h-5V4H8v8H3z'},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
BW.TelBob=class{
 constructor(ui,K){this.ui=ui;this.K=K;this.leun=new BW.Leun();this.meter=null;this.vinger=null;this.duikN=0;this.tv=null;this.stoel=-1;this.los=0;this.fase='';this.g=null;this.tikt=0}
 // tv = toestand van het grote scherm, i = bob, j = stoel
 zet(tv,team,j){const f=tv.fase+tv.ronde;this.tv=tv;this.team=team;this.i=tv.teams.indexOf(team);
  if(j!==this.stoel||tv.id!==this.id){this.weg();this.id=tv.id}this.stoel=j;
  if(f!==this.fase){this.fase=f;if(tv.fase==='tel'){this.meter=new BW.Duwmeter({rustig:tv.niveau==='rustig'});this.tikt=0;this.leun.zet(screen.orientation?.angle??window.orientation??0);this.maak()}if(tv.fase==='rij'){this.leun.v=0;this.duikN=this.leun.duikN=0;this.maak();this.rij()}if(tv.fase==='tel'||tv.fase==='duw')navigator.vibrate?.(tv.fase==='duw'?200:60)}
  if(tv.fase==='rij'&&Array.isArray(tv.b))this.pak(tv.b)}
 // één keer per spel de wereld bouwen; blijft staan voor een revanche
 maak(){if(this.g)return;try{if(!this.rd){this.rd=BW.maakRenderer(document.getElementById('stage'));this.rd.shadowMap.enabled=false;this.pr=Math.min(2,devicePixelRatio||1)}const p=this.tv.ploeg||{};this.g=new BW.Bob({teams:this.tv.teams,leden:this.tv.teams.map(t=>(p[t]||[1,1,1,1]).map(Boolean)),eigen:{i:this.i,j:this.stoel},licht:true})}catch(e){console.warn('geen 3D op dit toestel',e);this.g=null}}
 pak(l){const nu=performance.now();this.net=l.map(q=>({s:+q[0]||0,v:+q[1]||0,a:+q[2]||0,l:Array.isArray(q[3])?q[3]:[],d:Array.isArray(q[4])?q[4]:[]}));this.nt=nu}
 rij(){this.ui.innerHTML=`<div class="bobtel"><div class="boven"><b id="bs">0 km/u</b><span id="bp"></span></div><div class="hint" id="bh"></div><div class="waag"><i id="bd"></i><u id="bw"></u></div>${this.vinger?'<button id="duik">Duik!</button>':''}</div>`;this.ui.classList.add('door');const d=this.ui.querySelector('#duik');if(d)d.onpointerdown=e=>{e.stopPropagation();this.duikN++};
  if(this.loopt)return;this.loopt=true;this.pos=null;let v=0,n=0,sm=0;const lus=nu=>{if(!this.loopt)return;requestAnimationFrame(lus);const dt=Math.min(.05,(nu-v)/1000||.016);if(v&&nu-v<300){sm+=nu-v;if(++n===40){const f=1000*n/sm;n=sm=0;if(f<32&&this.pr>.75){this.pr*=.8;this.maat()}}}v=nu;this.beeld(dt,nu)};this.maat();requestAnimationFrame(lus)}
 maat(){if(this.rd){this.rd.setPixelRatio(this.pr);this.rd.setSize(innerWidth,innerHeight,false)}}
 beeld(dt,nu){const N=this.net,g=this.g,B=BW.BAAN,x=this.lees();if(!N)return;
  if(!this.pos||this.pos.length!==N.length)this.pos=N.map(q=>({...q}));const oud=Math.min(.6,(nu-this.nt)/1000);
  this.pos.forEach((p,i)=>{const q=N[i];p.v+=(q.v-p.v)*Math.min(1,dt*8);p.s+=p.v*dt;const f=q.s+q.v*oud-p.s;p.s+=Math.abs(f)>6?f:f*Math.min(1,dt*5);p.a+=(q.a-p.a)*Math.min(1,dt*9)});
  if(g){this.pos.forEach((p,i)=>{const l=[...N[i].l],d=[...N[i].d];if(i===this.i){l[this.stoel]=x.l;d[this.stoel]=x.duikt?1:0}g.zet(i,{s:p.s,v:p.v,a:p.a,l,d})});if(g.fase!=='rij')g.zetFase('rij');g.stap(dt,(this.klok=(this.klok||0)+dt));if(this.rd.domElement.width!==Math.floor(innerWidth*this.rd.getPixelRatio()))this.maat();g.teken(this.rd,innerWidth,innerHeight)}
  const p=this.pos[this.i],e=id=>document.getElementById(id);if(!p||!e('bs'))return;e('bs').textContent=Math.round(p.v*3.6)+' km/u';if(this.pos.length>1)e('bp').textContent=this.pos.every((q,i)=>i===this.i||q.s<=p.s)?'Jullie liggen voor':'Jullie liggen achter';
  const L=BW.BOBNIVEAU[this.tv.niveau]||BW.BOBNIVEAU.gewoon,h=p.s<B.FIN?(L.hint?BW.BobSim.hint(p.s,p.v,L):''):'fin',nodig=B.nodig(p.s),goed=h==='duik'?x.duikt:h&&Math.abs(nodig)>.3&&Math.abs(nodig-x.l)<.5;
  if(h!==this.h){this.h=h;e('bh').innerHTML=h==='fin'?'Binnen!':h?`<svg viewBox="0 0 24 24" fill="currentColor"><path d="${PIJL[h]}"/></svg>${{links:'Leun links',rechts:'Leun rechts',duik:'Duik!'}[h]}`:''}
  e('bh').className='hint'+(h?' aan':'')+(goed?' goed':'');e('bw').style.left=50-x.l*42+'%';const D=e('bd');D.style.display=L.hint?'':'none';D.style.left=50-nodig*42+'%'}
 lees(){const nu=performance.now(),n=this.duikN+(this.vinger?0:this.leun.duikN);if(n!==this.dn){this.dn=n;this.dt=nu}return {l:this.vinger?this.vinger.l:-this.leun.x,duikt:nu-(this.dt||-9e9)<700,n}}
 // elke sensormeting; stuurt hooguit 15 keer per seconde
 op(m){this.leun.meet(m);if(this.tv?.fase==='duw'&&this.meter)this.meter.meet(m);this.stuur()}
 stuur(){const f=this.tv?.fase,nu=performance.now();if(nu-this.los<66||this.stoel<0)return;if(f==='duw'&&this.meter){this.los=nu;if(this.vinger){this.tikt*=.93;}const p=this.vinger?Math.min(1,this.tikt):this.meter.push;this.duw=Math.max(p,(this.duw||0)*.98);this.K.zet({m:{r:this.tv.ronde,k:this.k=(this.k||0)+1,p:+p.toFixed(2)}});const e=document.getElementById('mt');if(e)e.style.height=p*100+'%'}
  else if(f==='rij'){this.los=nu;const x=this.lees();this.K.zet({m:{r:this.tv.ronde,k:this.k=(this.k||0)+1,l:+x.l.toFixed(2),d:x.n}})}}
 // zonder sensoren: slepen is leunen, tikken is duwen
 metVinger(){if(this.vinger)return;this.vinger={l:0};let x0=null;addEventListener('pointerdown',e=>{if(this.tv?.fase==='duw')this.tikt=Math.min(1,this.tikt+.13);x0=e.clientX});addEventListener('pointermove',e=>{if(x0!==null&&this.tv?.fase==='rij')this.vinger.l=clamp(-(e.clientX-x0)/(innerWidth*.3),-1,1)});const los=()=>{x0=null;this.vinger.l=0};addEventListener('pointerup',los);addEventListener('pointercancel',los);setInterval(()=>this.stuur(),66)}
 stil(){this.loopt=false;this.ui.classList.remove('door');this.h=null;this.net=null;if(this.g)BW.Geluid.wind(0)}
 weg(){this.stil();if(this.g){this.g.weg();this.g=null}}
};
})();
