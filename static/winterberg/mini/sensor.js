// Bewegingssensoren van de telefoon. Moet vanuit een tik starten: iOS vraagt dan om toestemming.
window.BW=window.BW||{};
BW.Sensor={aan:false,hz:0,
 async start(op){if(this.aan){this.op=op;return}
  const D=window.DeviceMotionEvent;if(!D)throw {code:'geen'};
  // iOS wil de vraag direct in de tik; de vraag van claude.ai gaat daarom alleen voor als die nog openstaat
  const perm=BW.perm;if(perm&&BW.permStaat!=='granted'){const r=await perm.request(['motion']).catch(()=>null);const s=r&&r.motion;if(s==='unavailable')throw {code:'app'};if(s==='denied')throw {code:'nee'};BW.permStaat=s}
  if(D.requestPermission){let r;try{r=await D.requestPermission()}catch(e){throw {code:e?.name==='NotAllowedError'?'tik':'app'}}if(r!=='granted')throw {code:'nee'}}
  this.op=op;let n=0,t0=performance.now();const eerste=new Promise((ok,nee)=>{const k=setTimeout(()=>nee({code:'app'}),2000);this.l=e=>{const a=e.accelerationIncludingGravity;if(!a||a.x===null)return;clearTimeout(k);ok();n++;const t=performance.now();if(t-t0>1000){this.hz=n;n=0;t0=t}this.op({x:a.x,y:a.y,z:a.z,t:t/1000})}});
  addEventListener('devicemotion',this.l);try{await eerste}catch(e){removeEventListener('devicemotion',this.l);throw e}this.aan=true}};
BW.SENSFOUT={app:'De sensoren komen hier niet door. Open de link in Safari (iPhone) of Chrome (Android), niet in een andere app.',nee:'De sensoren zijn geweigerd. Sluit dit tabblad, open de link opnieuw en kies Sta toe.',geen:'Dit apparaat heeft geen bewegingssensor.',tik:'Tik nog een keer op de knop.'};
