// Koppelt de minigames aan de M!XUP-app. Dit bestand is van de app, de rest komt uit het artifact (scripts/kopieer-minigames.mjs).
// kanaal.js vraagt net als in het artifact om window.claude.use('room'). Hier komt die kamer uit Supabase Realtime:
//   - wie er is en wat er klaarstaat gaat via één kanaal per spel, alleen als er iets verandert
//   - metingen (m) en de stand van de bobs (b) gaan rechtstreeks tussen telefoon en groot scherm (WebRTC)
//   - lukt rechtstreeks niet, dan gaan ze via Supabase, met zo weinig berichten dat het gratis abonnement het aankan
(function(){
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const vraag=new URLSearchParams(location.search);let spel=vraag.get('spel'),test=vraag.get('test')?'1':'';
try{if(UUID.test(spel||'')){sessionStorage.setItem('wb-mini',spel);sessionStorage.setItem('wb-mini-test',test)}else{spel=sessionStorage.getItem('wb-mini');test=sessionStorage.getItem('wb-mini-test')||''}}catch(e){}
if(!UUID.test(spel||'')||!window.supabase)return; // zonder spel werkt alles op dit ene toestel, net als buiten het artifact
const erbij=test?'?test=1':'';
window.WBAPP={kort:location.host,link:`${location.origin}/spel/${spel}/telefoon${erbij}`,qr:`/winterberg/mini/qr/${spel}${erbij}`};
// een test heeft een eigen kamer, zodat de telefoons van een lopend spel er niets van merken
const kamer='wb-mini:'+spel+(test?':test':'');

const SNEL=['m','b'],ik=Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
const mijn={},P=new Map(),luister=[],lijn=[];let kan=null,open=false,klant=null;
const tv=()=>mijn.rol==='tv',traag=()=>{const t={...mijn};for(const k of SNEL)delete t[k];return t};
const later=(f,ms)=>{let t=0;return()=>{if(!t)t=setTimeout(()=>{t=0;f()},ms)}};
const meld=later(()=>{const peers=[{peer:ik,kind:'viewer',sameTab:true,presence:mijn},...[...P].map(([id,p])=>({peer:id,kind:'viewer',sameTab:false,presence:p.s}))];luister.forEach(f=>f({peers}))},0);
const zend=(event,payload)=>{if(open)kan.send({type:'broadcast',event,payload:{van:ik,...payload}})};
const zegStaat=later(()=>zend('staat',{s:traag()}),60);

function peer(id){let p=P.get(id);if(!p)P.set(id,p={s:{},dc:null,pc:null,relais:null,los:0});return p}
function weg(id){const p=P.get(id);if(!p)return;p.pc?.close();if(p.relais)klant.removeChannel(p.relais);P.delete(id);meld()}
function neem(id,s){const p=peer(id),snel={};for(const k of SNEL)if(k in p.s)snel[k]=p.s[k];p.s={...s};
 // m hoort bij een telefoon die meedoet, b bij een rit; is dat voorbij dan is de oude waarde niets meer waard
 if('m' in snel&&s.sensor)p.s.m=snel.m;if('b' in snel&&s.fase==='rij')p.s.b=snel.b;meld();verbind()}
function snelIn(id,d){const p=P.get(id);if(!p)return;for(const k of SNEL)if(k in d)p.s[k]=d[k];meld()}

/* ---- rechtstreeks: de telefoon belt het grote scherm ---- */
const IJS={iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]};
const baas=()=>[...P].filter(([,p])=>p.s.rol==='tv').sort((a,b)=>(+b[1].s.sinds||0)-(+a[1].s.sinds||0))[0]?.[0];
let bij=null,beurt=0;
const klaarMetIjs=pc=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,1500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}})});
function kabel(id,p,dc){dc.onopen=()=>{p.dc=dc;if(p.relais){klant.removeChannel(p.relais);p.relais=null}if(!tv()&&mijn._r)zet({_r:null})};dc.onmessage=e=>{try{snelIn(id,JSON.parse(e.data))}catch(_){}};dc.onclose=()=>{if(p.dc===dc){p.dc=null;if(!tv()&&bij===id){bij=null;setTimeout(verbind,500)}}}}
async function verbind(){if(tv()||!open)return;const id=baas();if(!id||bij===id)return;const oud=bij&&P.get(bij);if(oud){oud.pc?.close();oud.dc=oud.pc=null}bij=id;const nr=++beurt,p=peer(id);
 const omweg=()=>{if(nr===beurt&&bij===id&&!p.dc)relais(id,p)};if(!window.RTCPeerConnection)return omweg();
 try{const pc=p.pc=new RTCPeerConnection(IJS);kabel(id,p,pc.createDataChannel('m',{ordered:false,maxRetransmits:0}));
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'&&p.pc===pc){p.dc=null;omweg()}};
  await pc.setLocalDescription(await pc.createOffer());await klaarMetIjs(pc);if(nr!==beurt)return;zend('bel',{aan:id,nr,sdp:pc.localDescription.sdp});setTimeout(omweg,5000)}catch(e){omweg()}}
async function neemOp(d){const p=peer(d.van);p.pc?.close();p.dc=null;try{const pc=p.pc=new RTCPeerConnection(IJS);pc.ondatachannel=e=>kabel(d.van,p,e.channel);
 await pc.setRemoteDescription({type:'offer',sdp:d.sdp});await pc.setLocalDescription(await pc.createAnswer());await klaarMetIjs(pc);if(p.pc===pc)zend('hoor',{aan:d.van,nr:d.nr,sdp:pc.localDescription.sdp})}catch(e){}}

/* ---- omweg via Supabase: per telefoon een eigen kanaal, zodat de anderen de metingen niet krijgen ---- */
function relais(tel,p){if(p.relais)return;const c=p.relais=klant.channel(`${kamer}:${tv()?tel:ik}`,{config:{broadcast:{self:false}}});c.on('broadcast',{event:'snel'},({payload:d})=>snelIn(d.van,d.v));c.subscribe(s=>{p.relaisOpen=s==='SUBSCRIBED'});if(!tv())zet({_r:1})}
// het gratis abonnement staat 100 berichten per seconde toe, verstuurd en ontvangen samen
const omwegen=()=>Math.max(1,tv()?[...P.values()].filter(p=>p.relais&&!p.dc).length:+P.get(bij)?.s._n||1);
function snelUit(v){for(const [id,p] of P){if(!tv()&&id!==bij)continue;
  if(p.dc?.readyState==='open'){if(p.dc.bufferedAmount<4000)p.dc.send(JSON.stringify(v));continue}
  if(!p.relaisOpen||!p.relais)continue;const nu=performance.now(),per=tv()?Math.min(8,12/omwegen()):Math.min(15,28/omwegen());if(nu-p.los<1000/per)continue;p.los=nu;p.relais.send({type:'broadcast',event:'snel',payload:{van:ik,v}})}}

function zet(q){let langzaam=false;const v={};let snel=false;
 for(const k in q){if(q[k]===null)delete mijn[k];else mijn[k]=q[k];if(SNEL.includes(k)&&q[k]!==null){v[k]=q[k];snel=true}else if(!SNEL.includes(k))langzaam=true}
 if(snel)snelUit(v);if(langzaam)zegStaat();meld()}

/* ---- het kanaal van dit spel ---- */
function lijnStaat(aan){if(open===aan)return;open=aan;lijn.forEach(f=>f(aan))}
async function begin(){const r=await fetch('/api/winterberg/mini');if(!r.ok)throw new Error('verbinding '+r.status);const {url,sleutel}=await r.json();
 klant=window.supabase.createClient(url,sleutel,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 kan=klant.channel(kamer,{config:{broadcast:{self:false},presence:{key:ik}}});
 kan.on('broadcast',{event:'hoi'},({payload:d})=>{neem(d.van,d.s);if(tv()||d.s.rol==='tv')zegStaat()})
  .on('broadcast',{event:'staat'},({payload:d})=>{neem(d.van,d.s);if(tv()&&d.s._r){relais(d.van,peer(d.van));const n=omwegen();if(mijn._n!==n)zet({_n:n})}})
  .on('broadcast',{event:'bel'},({payload:d})=>{if(d.aan===ik)neemOp(d)})
  .on('broadcast',{event:'hoor'},({payload:d})=>{const p=P.get(d.van);if(d.aan===ik&&d.nr===beurt&&p?.pc)p.pc.setRemoteDescription({type:'answer',sdp:d.sdp}).catch(()=>{})})
  .on('presence',{event:'leave'},({key})=>{
   // even geen internet is geen vertrek: pas weg als hij wegblijft en ook de directe lijn stil is
   if(key!==ik)setTimeout(()=>{if(!(key in kan.presenceState())&&P.get(key)?.dc?.readyState!=='open'){weg(key);if(bij===key){bij=null;verbind()}}},2000)})
  .subscribe(s=>{if(s==='SUBSCRIBED'){lijnStaat(true);kan.track({t:1}).catch(()=>{});zend('hoi',{s:traag()});verbind()}else lijnStaat(false)})}

let start=null;
window.claude={use:async w=>{if(w!=='room')return null;await(start=start||begin());
 return {presence:async p=>zet(p),onPeers:f=>{luister.push(f);meld()},onConnection:f=>{lijn.push(f);f(open)}}}};
// een telefoon die uit de slaap komt, meldt zich opnieuw
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&open)zend('hoi',{s:traag()})});
window.WBAPP.net=()=>({ik,open,bij,peers:[...P].map(([id,p])=>({id,rol:p.s.rol,direct:p.dc?.readyState==='open',omweg:!!p.relais}))});
})();
