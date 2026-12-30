// Het bord op de tv: dezelfde wereld, maar alleen om naar te kijken. Van de app, net als koppeling.js.
// De tv-pagina stuurt { teams:[{naam,tegel}], beurt } via postMessage; hier staan de pionnen en de camera.
(function(){
const START=JSON.parse(document.getElementById('app-spel').textContent);
// niets bewaren op de tv, en niets terugsturen
const la={'wb-cur':START.bord},S=Storage.prototype,lees=S.getItem,zet=S.setItem,weg=S.removeItem,wb=k=>String(k).startsWith('wb-');
S.getItem=function(k){return wb(k)?la[k]??null:lees.call(this,k)};
S.setItem=function(k,v){if(wb(k))la[k]=String(v);else zet.call(this,k,v)};
S.removeItem=function(k){if(wb(k))delete la[k];else weg.call(this,k)};
const doc=p=>({async get(){const d=p==='layouts/'+START.bord&&START.layout?{layout:START.layout}:null;return {exists:!!d,data:()=>d,metadata:{fromCache:false}}},async set(){}});
window.claude={use:async w=>w==='db'?{doc}:null};
const st=document.createElement('style');st.textContent='body>*:not(#stage):not(#load){display:none!important}#stage{pointer-events:none}';document.head.append(st);

let stand=null,pion={},beurt='',terug=0;
const TEAM=['Kahler Asten','Bremberg','Sürenberg','Poppenberg'];
const plek=t=>{const P=Preview3D,v=P.pos&&P.pos[t.tegel];if(!v)return null;const a=Math.max(0,TEAM.indexOf(t.naam))*Math.PI/2+Math.PI/4,p=v.clone();p.x+=Math.cos(a)*1.9*P.M;p.z+=Math.sin(a)*1.9*P.M;p.y=Math.max(p.y,P.hAt(p.x,p.z))+.5;return p};
function toon(){if(!stand||!window.__w||!window.Preview3D||!Preview3D.pos||!window.makePawn)return;
 for(const t of stand.teams){const doel=plek(t);if(!doel)continue;let p=pion[t.naam];
  if(!p){p=pion[t.naam]={g:makePawn(t.naam)};p.g.scale.setScalar(.62*Preview3D.M*1.35);p.g.position.copy(doel)}
  if(p.g.parent!==__w.sc)__w.sc.add(p.g);
  if(p.doel&&p.doel.distanceTo(doel)<.01)continue;p.van=p.g.position.clone();p.doel=doel;p.t=0}
 // een nieuwe beurt: even bij dat team kijken, daarna weer de filmcamera
 if(stand.beurt!==beurt){const t=stand.teams.find(x=>x.naam===stand.beurt),v=t&&Preview3D.pos[t.tegel];beurt=stand.beurt;if(v){__kaart.vlieg({x:v.x,z:v.z,d:62,k:.95},2.2);clearTimeout(terug);terug=setTimeout(()=>__w.setMode('tour'),15000)}}}
function loop(dt){for(const k in pion){const p=pion[k];if(!p.doel||p.t>=1)continue;const ver=p.van.distanceTo(p.doel);p.t=Math.min(1,p.t+dt/Math.max(.8,Math.min(5,ver/45)));
  const u=p.t*p.t*(3-2*p.t),q=p.g.position.lerpVectors(p.van,p.doel,u);q.y=Math.max(q.y,Preview3D.hAt(q.x,q.z)+.5)+Math.sin(u*Math.PI)*Math.min(14,ver*.12)}}
addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data&&e.data.wbStand){stand=e.data.wbStand;toon()}});
// klaar zodra de wereld staat en het laadscherm weg is
const kijk=setInterval(async()=>{if(!window.__w||!window.Preview3D||!window.BordKaart||!BordKaart.L||!window.makePawn||!document.getElementById('load').classList.contains('off'))return;clearInterval(kijk);
 const L=BordKaart.L;await Preview3D.update(Graaf.metPlekken(L,BordKaart.ref));Preview3D.hooks.push(loop);toon();parent.postMessage({wbKlaar:true},location.origin)},300);
})();
