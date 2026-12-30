// Verbinding tussen het grote scherm en de telefoons. Alleen dit bestand kent het netwerk; de rest gebruikt:
//   const k = BW.kanaal();  is meteen bruikbaar, ook als de verbinding nog bezig is
//   k.zet({...})     deelt mijn toestand (velden worden samengevoegd, null haalt een veld weg)
//   k.op(f)          f([{id, mij, s}]) bij elke verandering, met iedereen die er nu is
//   k.staat          'bezig' | 'open' | 'dicht';  k.opStaat(f) bij verandering;  k.sinds = wanneer het begon
// Nu: de 'room' van een artifact. Buiten een artifact, voor testen: tabbladen in dezelfde browser.
// Later in de M!XUP-app: hier een derde vorm bij met Supabase Realtime (Presence en Broadcast). Zie LEESMIJ.md.
window.BW=window.BW||{};
BW.kanaal=function(){
 const wens={},fs=[],gs=[];let net=null,laatst=[];
 const K={staat:'bezig',soort:'',sinds:Date.now(),zet(p){for(const k in p)p[k]===null?delete wens[k]:wens[k]=p[k];if(net)net(p)},op(f){fs.push(f);if(laatst.length)f(laatst)},opStaat(f){gs.push(f);f(K.staat)}};
 const zeg=s=>{if(K.staat!==s){K.staat=s;gs.forEach(f=>f(s))}},meld=l=>{laatst=l;fs.forEach(f=>f(l))};
 const kamer=room=>{K.soort='room';net=p=>{room.presence(p).catch(()=>{})};net({...wens});
  room.onPeers(c=>meld(c.peers.filter(p=>p.kind==='viewer').map(p=>({id:p.peer,mij:p.sameTab,s:p.presence}))),()=>zeg('dicht'));
  // korte onderbrekingen zijn normaal, dus pas na drie seconden melden
  let t=0;room.onConnection(aan=>{clearTimeout(t);if(aan)zeg('open');else t=setTimeout(()=>zeg('bezig'),3000)},()=>zeg('dicht'))};
 const tabblad=()=>{if(!window.BroadcastChannel)return zeg('dicht');K.soort='tabblad';const bc=new BroadcastChannel('bw'),id=Math.random().toString(36).slice(2),P=new Map([[id,wens]]),alle=()=>meld([...P].map(([i,s])=>({id:i,mij:i===id,s:{...s}})));
  bc.onmessage=({data:d})=>{if(d.weg)P.delete(d.id);else P.set(d.id,d.s);if(d.hoi)bc.postMessage({id,s:wens});alle()};net=()=>{bc.postMessage({id,s:wens});alle()};bc.postMessage({id,s:wens,hoi:1});addEventListener('pagehide',()=>bc.postMessage({id,weg:1}));zeg('open');alle()};
 if(window.claude?.use)window.claude.use('room').then(r=>r?kamer(r):zeg('dicht'),()=>zeg('dicht'));else tabblad();
 return K};
// Eén sensor per team (Rodelbaan): wie het team als eerste kiest, houdt het. Valt die telefoon weg of geeft hij door, dan is de volgende aan de beurt.
// tel = [{id, team, sensor}] in volgorde van binnenkomst. Geeft {team: id}.
BW.wijsSensoren=function(tel,teams,nu={}){const uit={};for(const t of teams){const k=tel.filter(p=>p.team===t&&p.sensor),h=k.find(p=>p.id===nu[t]);const w=h||k[0];if(w)uit[t]=w.id}return uit};
// Hele ploeg (Bobbaan): vier stoelen per team. Wie zit blijft zitten, nieuwe telefoons vullen de eerste lege of nagebootste stoel.
// Geeft {team: [id | 'nep' | null, x4]}. schuif = lege plekken vooraan opvullen (alleen voor de start)
BW.verdeelPloeg=function(tel,teams,nu={},{nep=false,schuif=true}={}){const uit={};for(const t of teams){const er=tel.filter(p=>p.team===t).map(p=>p.id);let q=(nu[t]||[null,null,null,null]).map(id=>er.includes(id)?id:null);if(schuif){q=q.filter(Boolean);while(q.length<4)q.push(null)}for(const id of er)if(!q.includes(id)){const j=q.indexOf(null);if(j>=0)q[j]=id}uit[t]=q.map(id=>id||(nep?'nep':null))}return uit};
