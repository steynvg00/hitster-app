// Lichaamsbesturing: van herkende lichaamspunten naar {x, jumpN, duck}. Geen 3D, geen camera, dus los te testen.
//   const l = new BW.Lichaam({rustig}); l.punten(lijst van 33 punten in beeldverhouding, tijd in seconden)
// Punten: x loopt van links naar rechts in het beeld ZOALS DE SPELER HET ZIET (gespiegeld), beide assen in dezelfde eenheid.
window.BW=window.BW||{};
(function(){
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),vis=p=>p&&(p.visibility===undefined||p.visibility>.5);
BW.Lichaam=class{
 constructor(o={}){this.rustig=!!o.rustig;this.reset()}
 reset(){this.ok=false;this.x=0;this.jumpN=0;this.duck=false;this.base=null;this.buf=[];this.lost=0;this.last=0;this.air=0;this.dy=0;this.still=0}
 maat(p){const s=mid(p[11],p[12]),hv=vis(p[23])&&vis(p[24]),sw=Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y);let T=sw*1.45;if(hv){const h=mid(p[23],p[24]);T=Math.max(Math.hypot(h.x-s.x,h.y-s.y),sw*.9)}return {x:s.x,y:s.y,T}}
 punten(p,t){const dt=clamp(t-this.last,.001,.2);this.last=t;if(!p||!vis(p[11])||!vis(p[12])){this.lost+=dt;if(this.lost>.5)this.ok=false;return this}
  this.lost=0;const m=this.maat(p);this.ok=true;this.buf.push({...m,t});while(this.buf.length&&t-this.buf[0].t>1.2)this.buf.shift();
  if(!this.base)return this;const b=this.base;this.dy=(b.y-m.y)/b.T;// omhoog = positief, in romplengtes
  const old=this.buf.find(q=>t-q.t<=.17)||m,vy=(old.y-m.y)/b.T/Math.max(.03,t-old.t);
  // opzij: een stap van ongeveer 60 cm is de hele baan, in rustig is leunen genoeg
  this.x=clamp((m.x-b.x)/b.T/(this.rustig?.5:1.15),-1,1);
  this.air=Math.max(0,this.air-dt);if(!this.duck&&this.air===0&&this.dy>.13&&vy>.7){this.jumpN++;this.air=.7}
  this.duck=this.duck?this.dy<-.2:this.dy<-.34;
  // langzaam meebewegen met wie naar voren of achteren schuift, alleen als hij gewoon rechtop staat
  if(Math.abs(this.dy)<.12&&Math.abs(vy)<.15){const k=Math.min(1,dt/5);b.y+=(m.y-b.y)*k;b.T+=(m.T-b.T)*k}
  return this}
 // 0..1: hoe lang iemand al stil en goed in beeld staat
 klaar(){const b=this.buf;if(!this.ok||b.length<4)return 0;const T=b[b.length-1].T,xs=b.map(q=>q.x),ys=b.map(q=>q.y),r=a=>Math.max(...a)-Math.min(...a);return r(xs)<T*.3&&r(ys)<T*.2?clamp((b[b.length-1].t-b[0].t)/1.1,0,1):0}
 ijk(){const b=this.buf,md=k=>{const a=b.map(q=>q[k]).sort((x,y)=>x-y);return a[a.length>>1]};this.base={x:md('x'),y:md('y'),T:md('T')};this.jumpN=0;this.duck=false}
};
// Poses vergelijken. Een truc is {l:[bovenarm,onderarm], r:[...], been}: graden, 0 = omlaag, 90 = opzij, 180 = omhoog.
// l is de rechterkant van het scherm (de linkerarm van het poppetje), dus bij de speler in spiegelbeeld de rechterarm.
BW.LEDEN=[['l',12,14,16,1],['r',11,13,15,-1]];
BW.poseScore=function(p,truc){if(!p)return {score:0,delen:[]};const hoek=(a,b,sd)=>{let d=Math.atan2((b.x-a.x)*sd,b.y-a.y)*180/Math.PI;return d},fout=(a,b)=>{const d=Math.abs(((a-b)%360+540)%360-180);return d},pt=e=>clamp(1-(e-14)/46,0,1),delen=[];
 for(const [k,s,e,w,sd] of BW.LEDEN){delen.push({k,i:0,v:vis(p[s])&&vis(p[e])?pt(fout(hoek(p[s],p[e],sd),truc[k][0])):0});delen.push({k,i:1,v:vis(p[e])&&vis(p[w])?pt(fout(hoek(p[e],p[w],sd),truc[k][1])):0})}
 if(truc.been){const a=p[27],b=p[28],T=Math.hypot(p[11].x-p[23].x,p[11].y-p[23].y);delen.push({k:'been',i:0,v:vis(a)&&vis(b)?clamp((Math.abs(a.y-b.y)/T-.1)/.25,0,1):0})}
 return {score:delen.reduce((s,d)=>s+d.v,0)/delen.length,delen}};
BW.TRUCS=WB_TRUCS();
function WB_TRUCS(){const T=[{id:'adelaar',naam:'De Adelaar',l:[95,95],r:[95,95],rustig:1},{id:'raket',naam:'De Raket',l:[172,178],r:[172,178],rustig:1},{id:'spierbal',naam:'De Spierbal',l:[92,175],r:[92,175],rustig:1},{id:'wijzer',naam:'De Wijzer',l:[135,135],r:[45,45],rustig:1},
 {id:'egypte',naam:'De Egyptenaar',l:[92,175],r:[88,5],rustig:1},{id:'theepot',naam:'De Theepot',l:[55,-55],r:[110,150],rustig:1},{id:'cactus',naam:'De Cactus',l:[92,5],r:[92,5],rustig:1},{id:'egypte2',naam:'De Farao',l:[88,5],r:[92,175],rustig:1},{id:'wijzer2',naam:'De Andere Wijzer',l:[45,45],r:[135,135],rustig:1},{id:'vlag',naam:'De Vlag',l:[92,92],r:[172,178]},{id:'indy2',naam:'De Omgekeerde Indy',l:[165,172],r:[12,-8]},{id:'indy',naam:'De Indy',l:[12,-8],r:[165,172]},{id:'ooievaar',naam:'De Ooievaar',l:[92,92],r:[92,92],been:1}];(window.WB=window.WB||{}).TRUCS=T;return T}
})();
