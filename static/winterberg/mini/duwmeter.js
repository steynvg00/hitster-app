// Telefoonsensoren naar spelbesturing. Geen 3D en geen netwerk, dus los te gebruiken.
//   const d = new BW.Duwmeter({rustig}); d.meet({x,y,z,t, lineair}); d.uitslag() geeft {push:0..1, kmh, kracht, ritme}
//   const s = new BW.Slee(); s.meet({x,y,z,t}); s.x (-1..1), s.jumpN, s.duckN
// x,y,z in m/s². lineair = true als de zwaartekracht er al af is.
window.BW=window.BW||{};
(function(){
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
BW.DUW={sec:5,tau:1.35,vol:{gewoon:15,rustig:6},kmhMax:42,rust:.9};
BW.Duwmeter=class{
 constructor(o={}){this.vol=BW.DUW.vol[o.rustig?'rustig':'gewoon'];this.g=null;this.e=0;this.push=0;this.som=0;this.dur=0;this.stap=0;this.hoog=false;this.t=null}
 meet(m){if(this.t===null){this.t=m.t;this.g={x:m.x,y:m.y,z:m.z};return this}const dt=clamp(m.t-this.t,0,.1);this.t=m.t;if(!dt)return this;let a=m;
  if(!m.lineair){const k=1-Math.exp(-dt/.5);for(const q of 'xyz')this.g[q]+=(m[q]-this.g[q])*k;a={x:m.x-this.g.x,y:m.y-this.g.y,z:m.z-this.g.z}}
  const n=Math.hypot(a.x,a.y,a.z);this.e+=(n-this.e)*(1-Math.exp(-dt/.3));this.som+=n*dt;this.dur+=dt;
  if(!this.hoog&&n>Math.max(2.2,this.e*1.15)){this.hoog=true;this.stap++}else if(this.hoog&&n<this.e*.8)this.hoog=false;
  // snelheid bouwt op zolang je duwt en zakt terug als je stopt
  const p=Math.sqrt(clamp((this.e-BW.DUW.rust)/this.vol,0,1.25));this.push=clamp(this.push+(Math.min(1.12,p)-this.push)*(1-Math.exp(-dt/BW.DUW.tau)),0,1);return this}
 uitslag(){return {push:+this.push.toFixed(3),kmh:Math.round(this.push*BW.DUW.kmhMax),kracht:+(this.dur?this.som/this.dur:0).toFixed(1),ritme:Math.round(this.dur?this.stap/this.dur*60:0)}}
};
// De telefoon plat in twee handen, scherm naar boven: kantelen stuurt, snel optillen springt, snel laten zakken bukt.
BW.Slee=class{
 constructor(){this.x=0;this.jumpN=0;this.duckN=0;this.g=null;this.v=0;this.t=null;this.nul=0;this.rust=0;this.sg=1;this.plat=false}
 ijk(){if(this.g){this.sg=this.g.z<0?-1:1;this.nul=this.hoek()}}
 hoek(){const n=Math.hypot(this.g.x,this.g.y,this.g.z)||1;return Math.asin(clamp(-this.sg*this.g.x/n,-1,1))*180/Math.PI}
 meet(m){if(this.t===null){this.t=m.t;this.g={x:m.x,y:m.y,z:m.z};this.ijk();return this}const dt=clamp(m.t-this.t,0,.1);this.t=m.t;if(!dt)return this;const k=1-Math.exp(-dt/.12);if(!this.traag)this.traag={...this.g};const k2=1-Math.exp(-dt/.8);
  for(const q of 'xyz'){this.g[q]+=(m[q]-this.g[q])*k;this.traag[q]+=(m[q]-this.traag[q])*k2}
  const T=this.traag,n=Math.hypot(T.x,T.y,T.z)||1;this.plat=Math.abs(this.g.z)/Math.hypot(this.g.x,this.g.y,this.g.z)>.7;
  this.x=clamp((this.hoek()-this.nul)/24,-1,1);
  const av=(m.x*T.x+m.y*T.y+m.z*T.z)/n-n;this.v=(this.v+av*dt)*Math.exp(-dt/.35);this.rust=Math.max(0,this.rust-dt);
  if(this.rust===0){if(this.v>.6){this.jumpN++;this.rust=.85}else if(this.v<-.6){this.duckN++;this.rust=.85}}else if(this.rust<.25)this.v*=.8;return this}
};
})();
// Bob: de telefoon rechtop als een stuur (of plat). Naar links of rechts kantelen is leunen, snel laten zakken is duiken.
// Werkt op iPhone en Android, want alleen de richting van de zwaartekracht telt. De stand van het scherm wordt vastgezet met zet().
(function(){const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
BW.Leun=class{
 constructor(){this.x=0;this.duikN=0;this.g=null;this.T=null;this.v=0;this.t=null;this.rust=0;this.sg=1;this.hoek=0}
 zet(h=0){this.hoek=((h%360)+360)%360}
 meet(m){const [X,Y]=this.hoek===90?[-m.y,m.x]:this.hoek===270?[m.y,-m.x]:this.hoek===180?[-m.x,-m.y]:[m.x,m.y],q={x:X,y:Y,z:m.z};if(this.t===null){this.t=m.t;this.g={...q};this.T={...q}}
  const dt=clamp(m.t-this.t,0,.1);this.t=m.t;if(!dt)return this;const k=1-Math.exp(-dt/.1),k2=1-Math.exp(-dt/.8);for(const c of 'xyz'){this.g[c]+=(q[c]-this.g[c])*k;this.T[c]+=(q[c]-this.T[c])*k2}
  const G=this.g,T=this.T,n=Math.hypot(T.x,T.y,T.z)||1;if(Math.abs(T.y+T.z)>n*.4)this.sg=Math.sign(T.y+T.z);
  const a=Math.asin(clamp(-this.sg*G.x/(Math.hypot(G.x,G.y,G.z)||1),-1,1))*180/Math.PI;this.x=clamp((Math.abs(a)<3?0:a-Math.sign(a)*3)/22,-1,1);
  const av=(q.x*T.x+q.y*T.y+q.z*T.z)/n-n;this.v=(this.v+av*dt)*Math.exp(-dt/.35);this.rust=Math.max(0,this.rust-dt);if(this.rust===0){if(this.v<-.65){this.duikN++;this.rust=.9}else if(this.v>.65)this.rust=.6}else if(this.rust<.2)this.v*=.8;return this}
}})();
