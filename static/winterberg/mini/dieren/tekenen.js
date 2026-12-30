// Tekenblad: lijnen in vaste maat (1000 x 700), zodat ze op elk scherm en in het overzicht hetzelfde zijn.
(function(){
const B=1000,H=700,KLEUR=[['Zwart','#1d1a1a'],['Bruin','#7a4a28'],['Grijs','#8b8f98'],['Oranje','#e8731f'],['Rood','#c8262b'],['Geel','#f2c230'],['Groen','#3f8a45'],['Blauw','#2f6fc4']],PAPIER='#fdf8ea';
const c=document.getElementById('papier'),blad=document.getElementById('blad'),g=c.getContext('2d');let lijnen=[],terug=[],bezig=null,kleur=0,dik=0,gum=false,pen=false,sch=1;const DIK=[8,24];
function lijn(g,l){g.strokeStyle=g.fillStyle=l.k;g.lineWidth=l.d;g.lineCap=g.lineJoin='round';const p=l.p;g.beginPath();if(p.length<4){g.arc(p[0],p[1],l.d/2,0,7);g.fill();return}g.moveTo(p[0],p[1]);for(let i=2;i<p.length-2;i+=2)g.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);g.lineTo(p[p.length-2],p[p.length-1]);g.stroke()}
const alles=(g,L,s)=>{g.setTransform(s,0,0,s,0,0);g.fillStyle=PAPIER;g.fillRect(0,0,B,H);for(const l of L)lijn(g,l)};
const teken=()=>alles(g,lijnen,sch);
function maat(){const r=blad.getBoundingClientRect();if(!r.width)return;const w=Math.min(r.width,r.height*B/H),d=Math.min(2,devicePixelRatio||1);c.style.width=w+'px';c.style.height=w*H/B+'px';c.width=Math.round(w*d);c.height=Math.round(w*d*H/B);sch=c.width/B;teken()}
new ResizeObserver(maat).observe(blad);
const punt=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)/r.width*B,(e.clientY-r.top)/r.height*H].map(v=>Math.round(v*10)/10)};
c.addEventListener('pointerdown',e=>{if(e.pointerType==='pen')pen=true;else if(pen&&e.pointerType==='touch')return;// met een Pencil telt de handpalm niet mee
 if(bezig)return;e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(_){}bezig={id:e.pointerId,k:gum?PAPIER:KLEUR[kleur][1],d:gum?60:DIK[dik],p:punt(e)};lijnen.push(bezig);terug=[];teken();knoppen()});
c.addEventListener('pointermove',e=>{if(!bezig||e.pointerId!==bezig.id)return;for(const q of e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e]){const [x,y]=punt(q),p=bezig.p,n=p.length;if(Math.hypot(x-p[n-2],y-p[n-1])>2)p.push(x,y)}teken()});
for(const n of ['pointerup','pointercancel'])c.addEventListener(n,e=>{if(bezig&&e.pointerId===bezig.id)bezig=null});
const doos=document.getElementById('spullen');doos.innerHTML=`<div class="verf">${KLEUR.map((k,i)=>`<button data-k="${i}" style="--k:${k[1]}" aria-label="${k[0]}"></button>`).join('')}</div>
<div class="dun"><button data-d="0" aria-label="Dunne stift"><u style="width:26px;height:4px"></u></button><button data-d="1" aria-label="Dikke stift"><u style="width:26px;height:13px"></u></button><button data-a="gum">Gum</button><button data-a="terug">Stap terug</button></div>
<button class="goed" data-s="goed">Geraden!</button><div class="dun"><button data-s="kijk">Kijk nog eens</button><button data-s="over">Sla over</button></div>`;
function knoppen(){doos.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',!gum&&+b.dataset.k===kleur));doos.querySelectorAll('[data-d]').forEach(b=>b.setAttribute('aria-pressed',!gum&&+b.dataset.d===dik));doos.querySelector('[data-a=gum]').setAttribute('aria-pressed',gum)}
doos.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.k){kleur=+d.k;gum=false}else if(d.d){dik=+d.d;gum=false}else if(d.a==='gum')gum=!gum;else if(d.a==='terug'){lijnen.pop();bezig=null;teken()}else if(d.s)Blad.op(d.s);knoppen()});knoppen();
window.Blad={op(){},get lijnen(){return lijnen},open(L=[]){lijnen=L;bezig=null;gum=false;kleur=0;dik=0;knoppen();maat();teken()},plaatje(L){const k=document.createElement('canvas');k.width=400;k.height=280;alles(k.getContext('2d'),L,.4);return k}};
})();
