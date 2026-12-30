// Luisteren: microfoon, toonhoogte, spraakherkenning en de zangscore. Er wordt niets opgenomen of bewaard.
window.FH=window.FH||{};
(function(){
const {abs,min,max,sqrt,log2}=Math,clamp=v=>min(1,max(0,v));
FH.IOS=/iP(ad|hone|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;FH.kanWoorden=!!SR;
// De vraag om toestemming binnen claude.ai. Buiten een artifact bestaat 'permissions' niet en vraagt de browser het zelf.
let perm;FH.perm=()=>perm=perm||Promise.race([window.claude?.use?window.claude.use('permissions').catch(()=>null):Promise.resolve(null),new Promise(r=>setTimeout(()=>r(null),4000))]);
let stroom=null,an=null,bron=null,buf=null,spec=null;
FH.mic={aan:()=>!!stroom&&stroom.active,
 async start(id){const p=await FH.perm();if(p){const q=['microphone',...(FH.kanWoorden&&!FH.IOS?['speech']:[])],r=await p.request(q).catch(()=>null);if(r&&r.microphone==='unavailable')throw {code:'app'};if(r&&r.microphone==='denied')throw {code:'nee'}}
  if(!navigator.mediaDevices?.getUserMedia)throw {code:'app'};this.stop();const eis={echoCancellation:false,noiseSuppression:false,autoGainControl:false};
  try{stroom=await navigator.mediaDevices.getUserMedia({audio:{...eis,...(id?{deviceId:{exact:id}}:{})}})}catch(e){throw {code:e.name==='NotFoundError'?'geen':e.name==='NotReadableError'?'bezet':'nee'}}
  const L=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.label);this.lijst=L;this.id=stroom.getAudioTracks()[0].getSettings().deviceId;
  // liever de ingebouwde microfoon: een bluetooth-koptelefoon klinkt slecht zodra zijn eigen microfoon aan staat
  if(!id){const nu=L.find(d=>d.deviceId===this.id),i=L.find(d=>/built-in|ingebouwd|macbook|imac|ipad|iphone|internal/i.test(d.label));if(i&&nu&&i.deviceId!==nu.deviceId&&!/built-in|ingebouwd|macbook|ipad|iphone/i.test(nu.label))return this.start(i.deviceId)}
  const c=FH.ac();an=c.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=0;bron=c.createMediaStreamSource(stroom);bron.connect(an);buf=new Float32Array(2048);spec=new Float32Array(an.frequencyBinCount)},
 stop(){if(stroom)stroom.getTracks().forEach(t=>t.stop());if(bron)bron.disconnect();stroom=bron=an=null},
 // {rms, m}: volume en toon (midi, null = geen duidelijke toon)
 meet(){if(!an)return {rms:0,m:null};an.getFloatTimeDomainData(buf);let e=0;for(const v of buf)e+=v*v;const rms=sqrt(e/buf.length);return {rms,m:rms<.006?null:FH.toonhoogte(buf,FH.ac().sampleRate)}},
 band(f){an.getFloatFrequencyData(spec);const i=Math.round(f/FH.ac().sampleRate*an.fftSize);return max(spec[i-1],spec[i],spec[i+1])}};
// YIN: zoekt de herhaling in het geluid
FH.toonhoogte=function(x,sr){const W=1024,lo=Math.floor(sr/900),hi=min(1023,Math.floor(sr/70)),d=new Float32Array(hi+1);let som=0;for(let t=1;t<=hi;t++){let s=0;for(let i=0;i<W;i++){const v=x[i]-x[i+t];s+=v*v}som+=s;d[t]=som?s*t/som:1}
 let t=lo;while(t<=hi&&d[t]>.18)t++;if(t>hi)return null;while(t<hi&&d[t+1]<d[t])t++;let u=t;if(t>1&&t<hi){const a=d[t-1],b=d[t],c=d[t+1],n=a+c-2*b;if(n)u=t+(a-c)/(2*n)}return 69+12*log2(sr/u/440)};
// Meetluisteraar tijdens het zingen
FH.Oor=class{constructor(P){this.P=P;this.S=[]}
 meet(t){const q=FH.mic.meet();q.t=t;this.S.push(q);return q}
 static verschil(a,b){let d=((a-b)%12+12)%12;return d>6?12-d:d}
 noot(t){return this.P&&this.P.noten.find(n=>t>=n.van&&t<n.tot-.03)}
 // Score 0..1 voor de toon. Zoekt zelf de vertraging (bluetooth, reactietijd) tot 0,5 s. Een octaaf hoger of lager telt gewoon mee.
 toon(tol){let best=0,vertr=0;for(let d=0;d<=.5;d+=.04){let s=0,n=0;for(const q of this.S){const k=this.noot(q.t-d);if(!k)continue;n++;if(q.m!==null)s+=clamp(1-(FH.Oor.verschil(q.m,k.m)-.7)/tol)}if(n&&s/n>best){best=s/n;vertr=d}}this.vertraging=vertr;return clamp((best-FH.AF.gok)/(FH.AF.top-FH.AF.gok))}
 // Welk deel van de tijd er geluid uit de zanger kwam; voor eigen liedjes zonder melodie
 mee(van,tot){const Q=this.S.filter(q=>q.t>=van&&q.t<=tot);if(!Q.length)return 0;const st=Q.map(q=>q.rms).sort((a,b)=>a-b)[Q.length*.1|0],g=max(.012,min(.03,st*2.2));return clamp(Q.filter(q=>q.rms>g).length/Q.length/.6)}};
// AFSTELLEN. gok = wat je met willekeurig zingen al haalt, top = ruwe score die als 100 telt, tol = hoeveel halve tonen ernaast nog iets oplevert
FH.AF={gok:.22,top:.8,tol:{soepel:2.4,gewoon:1.6,streng:.9}};
/* ---------- woorden ---------- */
FH.Woorden=class{constructor(){this.vast='';this.los='';this.fout='';if(!SR)return;const r=this.r=new SR();r.lang='de-DE';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
  r.onresult=e=>{let l='';for(let i=e.resultIndex;i<e.results.length;i++){const q=e.results[i];if(q.isFinal)this.vast+=' '+q[0].transcript;else l+=' '+q[0].transcript}this.los=l};r.onerror=e=>{if(e.error!=='no-speech'&&e.error!=='aborted')this.fout=e.error};r.onend=()=>{this.vast+=' '+this.los;this.los='';if(this.loopt&&!this.fout)try{r.start()}catch(e){}};}
 start(){this.loopt=true;try{this.r&&this.r.start()}catch(e){this.fout='start'}}
 // wacht kort op de laatste woorden
 async stop(){this.loopt=false;if(!this.r)return '';await new Promise(k=>{const t=setTimeout(k,1800);this.r.addEventListener('end',()=>{clearTimeout(t);setTimeout(k,0)});try{this.r.stop()}catch(e){k()}});return (this.vast+' '+this.los).trim()}};
const maak=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z ]/g,' ').split(/\s+/).filter(Boolean);
const lev=(a,b)=>{let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[b.length]};
// Hoeveel woorden van de tekst zijn in de goede volgorde gehoord
FH.vergelijk=function(tekst,gehoord){const A=maak(tekst),B=maak(gehoord),gelijk=(a,b)=>a===b||lev(a,b)<=(max(a.length,b.length)>6?2:max(a.length,b.length)>3?1:0);let p=new Array(B.length+1).fill(0);for(const a of A){const q=[0];B.forEach((b,j)=>q[j+1]=gelijk(a,b)?p[j]+1:max(p[j+1],q[j]));p=q}return {goed:p[B.length],totaal:A.length}};
// Zangscore 0..100. Woorden kunnen de score alleen omhoog helpen, want spraakherkenning verstaat zingen slechter dan praten.
FH.zangscore=function({toon,mee,woorden}){const w=woorden&&woorden.totaal?clamp(woorden.goed/woorden.totaal/.7):null,basis=toon!==null?toon:mee*.7;return Math.round(100*(w===null?basis:max(basis,.5*basis+.5*w)))};
})();
