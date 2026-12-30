// Bobbaan, team tegen team. Dit bestand is alleen rekenwerk: de baan, de regels en nagebootste spelers.
// Geen 3D, geen netwerk en geen telefoon, dus los te testen (zie bob3d.js voor het beeld).
//   const s = new BW.BobSim({teams:['bremberg','surenberg'], niveau:'gewoon'});
//   s.stap(dt, i => [{l,d,p}, ...])   per team een lijst met spelers: l = leunen (-1 rechts .. 1 links), d = duikt nu, p = duwkracht 0..1
window.BW=window.BW||{};
(function(){
const {sin,cos,abs,min,max,PI,atan}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
// [lengte in meters, bocht in graden (+ is links)], 'D' = lage brug: iedereen moet duiken
const SEG=[[62,0],[36,48],[30,0],[56,-92],[24,0],[54,88],[52,0,'D'],[44,-74],[16,0],[50,80],[30,0],[60,-98],[50,0,'D'],[40,66],[14,0],[40,-66],[18,0],[56,88],[54,0,'D'],[52,-46],[80,0]];
const S=1.15,R=1.35*S;
const B=BW.BAAN=(()=>{const L=SEG.reduce((s,q)=>s+q[0],0),raw=[],bochten=[],poorten=[];let s=0;for(const [len,gr,d] of SEG){for(let i=0;i<len;i++)raw.push(gr*PI/180/len);if(gr)bochten.push({van:s,tot:s+len,kant:Math.sign(gr)});if(d)poorten.push(s+len*.55);s+=len}
 // overgangen verzachten, zodat je een bocht ziet aankomen
 const w=8,k=raw.map((_,i)=>{let a=0,n=0;for(let j=-w;j<=w;j++)if(raw[i+j]!==undefined){a+=raw[i+j]*(w+1-abs(j));n+=w+1-abs(j)}return a/n});
 const x=[0],z=[0],h=[0];for(let i=0;i<L;i++){h.push(h[i]+k[i]);x.push(x[i]+sin(h[i]+k[i]/2));z.push(z[i]+cos(h[i]+k[i]/2))}
 const lees=(a,s)=>{const f=clamp(s,0,a.length-1.001),i=f|0;return lerp(a[i],a[min(a.length-1,i+1)],f-i)};
 // z loopt altijd vooruit, dus bij elke z hoort een plek op de baan
 const opZ=zz=>{if(zz<=0)return zz;let a=0,b=L;while(b-a>.5){const m=(a+b)/2;lees(z,m)<zz?a=m:b=m}return a};
 const y=zz=>-(.03*zz+.125*max(0,zz-40)-.125*9*(1-Math.exp(-max(0,zz-40)/9)));
 return {S,R,L,FIN:L-46,START:6,bochten,poorten,k:s=>lees(k,s),h:s=>lees(h,s),x:s=>s<0?0:lees(x,s),z:s=>s<0?s:lees(z,s),opZ,y,
  // hoe ver je moet leunen: 1 = helemaal naar links, -1 = helemaal naar rechts
  nodig:s=>clamp(lees(k,s)/.0265,-1,1),
  grens:k=>{const b=min(1,abs(k)*9*S);return k>0?[-(.95+b*.65),.95]:[-.95,.95+b*.65]}}})();
BW.BOBNIVEAU={rustig:{acc:2.2,top:16,duw:5,duik:false,hint:1.5,marge:1.15,uitleg:'Langzamer, zonder duiken. Kan ook zittend.'},gewoon:{acc:3,top:20.5,duw:5,duik:true,hint:1.0,marge:.95,uitleg:'Duwen, leunen en duiken. De telefoon zegt wanneer.'},wild:{acc:3.8,top:25,duw:5,duik:true,hint:0,marge:.8,uitleg:'Sneller, en je krijgt geen aanwijzingen. Zelf kijken dus.'}};
BW.STOELEN=['Piloot','Tweede stoel','Derde stoel','Remmer'];
BW.BobSim=class{
 constructor({teams,niveau='gewoon'}){this.N=BW.BOBNIVEAU[niveau]||BW.BOBNIVEAU.gewoon;this.fase='wacht';this.t=0;this.klok=0;this.ev=[];this.b=teams.map(team=>({team,s:B.START,v:0,a:0,st:0,push:0,wand:0,wt:0,boost:0,samen:0,klaar:false,tijd:0,bi:0,pi:0,sp:[],leden:[]}))}
 zet(f){this.fase=f;this.t=0;if(f==='rij')for(const b of this.b){b.start=b.push;b.v=5+b.push*10}}
 meld(i,soort,x){this.ev.push({i,soort,x})}
 lid(b,j){return b.sp[j]=b.sp[j]||{push:0,goed:0,n:0,duik:0,poort:0,bg:0,bn:0,dok:false}}
 stap(dt,lees){this.t+=dt;if(this.fase==='rij')this.klok+=dt;this.b.forEach((b,i)=>this.bob(b,i,dt,(lees(i)||[]).map((q,j)=>q&&{l:clamp(+q.l||0,-1,1),d:!!q.d,p:clamp(+q.p||0,0,1),j}).filter(Boolean)))}
 bob(b,i,dt,P){b.leden=P;const N=this.N,gem=f=>P.length?P.reduce((s,q)=>s+f(q),0)/P.length:0;
  if(this.fase==='duw'){b.push=gem(q=>q.p);for(const q of P){const m=this.lid(b,q.j);m.push=max(m.push,q.p)}b.v+=(b.push*8-b.v)*min(1,dt*3);b.s=min(B.START+30,b.s+b.v*dt);return}
  if(this.fase!=='rij'&&this.fase!=='uit')return;
  const k=B.k(b.s),need=b.klaar?0:B.nodig(b.s),fout=gem(q=>abs(need-q.l)),inB=abs(need)>.3;
  // de piloot telt dubbel, de rest elk een keer
  let w=0,st=0;for(const q of P){const g=q.j===0?2:1;w+=g;st+=q.l*g}st=w?st/w:0;b.st+=(st-b.st)*min(1,dt*9);
  if(!b.klaar){for(const q of P){const m=this.lid(b,q.j),g=clamp(1-(abs(need-q.l)-.15)/.75,0,1);if(inB){m.goed+=g*dt;m.n+=dt;m.bg+=g*dt;m.bn+=dt}}
   const c=B.bochten[b.bi];if(c&&b.s>c.tot+3){const g=P.map(q=>{const m=this.lid(b,q.j);return m.bn?m.bg/m.bn:0});for(const m of b.sp)if(m)m.bg=m.bn=0;b.bi++;const ok=g.filter(v=>v>.5).length;if(g.length&&ok*2>=g.length){b.boost=1.6*ok/g.length;if(ok===g.length){b.samen++;this.meld(i,'samen')}}}
   const p=N.duik?B.poorten[b.pi]:undefined;if(p!==undefined){if(b.s>p-b.v*.75)for(const q of P)if(q.d)this.lid(b,q.j).dok=true;if(b.s>p+.6){let mis=0;for(const q of P){const m=this.lid(b,q.j);m.poort++;if(m.dok)m.duik++;else mis++;m.dok=false}b.pi++;const f=P.length?mis/P.length:1;if(f){b.v*=1-.22*f;this.meld(i,'bonk',mis)}else{b.boost=1;this.meld(i,'duik')}}}}
  let acc=N.acc*(1-(b.v/N.top)**2)-(inB?fout*1.1:fout*.3);if(b.boost>0){b.boost-=dt;acc+=2}if(b.klaar)acc=-7;b.v=max(b.klaar?0:N.top*.5,b.v+acc*dt);b.s=min(B.L-8,b.s+b.v*dt);
  const bank=-atan(b.v*b.v*k/(9.8*S))*.6,doel=bank+(b.st-need)*1.25*N.marge;b.a+=(doel-b.a)*min(1,dt*3.2);
  const [lo,hi]=B.grens(k);b.wt-=dt;if(b.a<lo||b.a>hi){b.a=clamp(b.a,lo,hi);if(!b.klaar){b.v*=1-.15*dt;b.raak=.15;if(b.wt<=0){b.wt=1.1;b.wand++;b.v*=.93;this.meld(i,'wand')}}}b.raak=max(0,(b.raak||0)-dt);
  if(!b.klaar&&b.s>=B.FIN){b.klaar=true;b.tijd=this.klok-(b.s-B.FIN)/max(1,b.v);this.meld(i,'finish');this.eind=this.eind??this.klok+9}}
 get af(){return this.fase==='rij'&&(this.b.every(b=>b.klaar)?this.klok>max(...this.b.map(b=>b.tijd))+1.6:this.eind!==undefined&&this.klok>this.eind)}
 // wat komt eraan? voor de aanwijzing op telefoon en tv: 'links', 'rechts', 'duik' of ''
 static hint(s,v,N){const kijk=N.hint*max(8,v);if(N.duik)for(const p of B.poorten)if(p>s-.5&&p-s<max(.55,N.hint*.8)*v)return 'duik';const n=B.nodig(s),q=B.nodig(s+kijk*.55),m=abs(n)>.3?n:q;return abs(m)>.3?(m>0?'links':'rechts'):''}
 // bijdrage per speler, 0..100
 cijfer(m){if(!m)return 0;const d=[m.push,m.n?m.goed/m.n:0,m.n?m.goed/m.n:0];if(m.poort)d.push(m.duik/m.poort);return Math.round(d.reduce((a,b)=>a+b,0)/d.length*100)}
};
// Nagebootste speler, om te oefenen of een lege plek te vullen
BW.NepSpeler=class{
 constructor(r,kunde=.75){this.r=r;this.k=kunde+(r()-.5)*.25;this.l=0;this.p=0;this.max=.4+r()*.5;this.bi=-1;this.w=r()*9;this.pi=-1;this.ok=true;this.d=false}
 stap(dt,sim,b){this.w+=dt;if(sim.fase==='duw')this.p+=(this.max-this.p)*min(1,dt*1.1);const i=b.bi;if(i!==this.bi){this.bi=i;const q=this.r();this.f=q>this.k+.2?-.3:.75+this.r()*.35;this.laat=this.r()*(1.1-this.k)*6}
  const doel=b.klaar?0:B.nodig(b.s+2-(this.laat||0))*(this.f||1);this.l+=(clamp(doel,-1,1)-this.l)*min(1,dt*5);if(b.pi!==this.pi){this.pi=b.pi;this.ok=this.r()<this.k+.1}const p=B.poorten[b.pi];this.d=!!(sim.N.duik&&this.ok&&p!==undefined&&p-b.s<b.v*.5&&p-b.s>-1);
  return {l:clamp(this.l+sin(this.w*2.3)*.06,-1,1),d:this.d,p:this.p}}
};
})();
