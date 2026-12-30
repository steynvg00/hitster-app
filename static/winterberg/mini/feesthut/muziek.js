// Begeleiding: rekent een liedje om naar geluid in feesthutstijl (accordeon, tuba, trom). Geen geluidsbestanden nodig.
window.FH=window.FH||{};
(function(){
const hz=m=>440*2**((m-69)/12),AK={C:[48,52,55],F:[53,57,60],G:[55,59,62,65]};
let ac=null;FH.ac=()=>{if(!ac){try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch(e){}ac=new (window.AudioContext||webkitAudioContext)()}if(ac.state!=='running')ac.resume();return ac};
FH.maakMuziek=async function(l){const P=FH.partituur(l),sr=44100,c=new (window.OfflineAudioContext||webkitOfflineAudioContext)(1,Math.ceil(P.duur*sr),sr),uit=c.createDynamicsCompressor();uit.threshold.value=-14;uit.connect(c.destination);
 const ruis=c.createBuffer(1,sr*.3,sr),rd=ruis.getChannelData(0);for(let i=0;i<rd.length;i++)rd[i]=Math.random()*2-1;
 const toon=(f,t,d,v,type,lp,at=.012)=>{const o=c.createOscillator(),g=c.createGain(),q=c.createBiquadFilter();o.type=type;o.frequency.value=f;q.type='lowpass';q.frequency.value=lp;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.setValueAtTime(v,Math.max(t+at,t+d-.05));g.gain.linearRampToValueAtTime(0,t+d);o.connect(q).connect(g).connect(uit);o.start(t);o.stop(t+d+.02)};
 const trom=t=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);g.gain.setValueAtTime(.55,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(uit);o.start(t);o.stop(t+.22)};
 const tik=(t,f,v,d)=>{const s=c.createBufferSource(),q=c.createBiquadFilter(),g=c.createGain();s.buffer=ruis;q.type='bandpass';q.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(q).connect(g).connect(uit);s.start(t);s.stop(t+d)};
 for(let i=0;i<Math.floor(P.eersteMaat-(l.op||0)+.01);i++)toon(i%P.maat?880:1320,i*P.T,.09,.25,'triangle',6000,.002);
 for(const n of P.noten){const d=n.tot-n.van-.03;for(const [k,v] of [[-.06,.085],[.06,.085]])toon(hz(n.m+k),n.van,d,v,'sawtooth',2600,.02);toon(hz(n.m+12),n.van,d,.035,'square',3000,.02)}
 P.akk.forEach((A,i)=>{for(let k=0;k<P.maat;k++){const b=P.eersteMaat+i*P.maat+k;if(b>=P.beats+.01)return;const a=AK[A[A.length>1&&k>=P.maat/2?1:0]],t=b*P.T;
  if(P.maat===3){if(!k){trom(t);toon(hz(a[0]-12),t,P.T*.9,.3,'triangle',900)}else{for(const m of a)toon(hz(m+12),t,P.T*.35,.045,'sawtooth',1900);tik(t,5000,.07,.06)}}
  else{trom(t);toon(hz((k%2?a[2]-12:a[0])-12),t,P.T*.8,.28,'triangle',900);for(const m of a)toon(hz(m+12),t+P.T/2,P.T*.3,.045,'sawtooth',1900);tik(t+P.T/2,7000,.06,.05);if(k%2)tik(t,1800,.16,.12)}}});
 return {buffer:await c.startRendering(),partituur:P}};
// korte geluidjes; alleen buiten het zingen
FH.toon=(f,d=.2,v=.12,t=0)=>{const c=FH.ac(),o=c.createOscillator(),g=c.createGain(),T=c.currentTime+t;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(v,T);g.gain.exponentialRampToValueAtTime(.0008,T+d);o.connect(g).connect(c.destination);o.start(T);o.stop(T+d)};
FH.speel=function(buffer,van=0,duur){const c=FH.ac(),s=c.createBufferSource();s.buffer=buffer;s.connect(c.destination);const t0=c.currentTime+.15;s.start(t0,van,duur);const lat=c.outputLatency||c.baseLatency||0;return {tijd:()=>c.currentTime-t0-lat,stop(){try{s.stop()}catch(e){}}}};
})();
