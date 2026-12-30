// Graafplekken: vaste plekken naast de route, elk met een eigen paadje vanaf de dichtstbijzijnde tegel.
// Een indeling bewaart ze in L.graaf = [{id,lat,lon}]. Staat er niets, dan maakt voorstel() er een set van.
(function(){
const G=window.Regels,ML=111320,MO=111320*Math.cos(51.19*Math.PI/180);
const xy=p=>[p.lon*MO,p.lat*ML],af=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const segAf=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};
const kruist=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
// alle routes als lijnstukjes in meters: [soort, a, b]
function lijnen(L){const nd=Object.fromEntries(L.nodes.map(n=>[n.id,n])),uit=[];
 for(const e of L.edges){const a=nd[e.from],b=nd[e.to];if(!a||!b||a.type==='graaf'||b.type==='graaf')continue;const p=[xy(a),...(e.via||[]).map(([lat,lon])=>xy({lat,lon})),xy(b)];for(let i=1;i<p.length;i++)uit.push([e.type,p[i-1],p[i],e])}
 for(const b of L.banen||[])for(let i=1;i<b.pts.length;i++)uit.push(['baan',xy({lat:b.pts[i-1][0],lon:b.pts[i-1][1]}),xy({lat:b.pts[i][0],lon:b.pts[i][1]})]);return uit}
// aan welke tegel hangt het paadje? De dichtstbijzijnde waarvoor het paadje geen piste, lift, weg of baan kruist.
function tegel(L,g,lij=lijnen(L),max=1e9){const p=xy(g),r=L.nodes.filter(n=>n.type!=='start'&&n.type!=='graaf').map(n=>[n,xy(n)]).map(([n,q])=>[n,q,af(p,q)]).filter(x=>x[2]<max).sort((a,b)=>a[2]-b[2]);
 const vrij=([n,q])=>{const s=[q[0]+(p[0]-q[0])*.12,q[1]+(p[1]-q[1])*.12];return !lij.some(([t,a,b])=>t!=='pad'&&kruist(s,p,a,b))};return (r.slice(0,8).find(vrij)||(max<1e9?null:r[0])||[null])[0]}
const plekken=(L,REF)=>L.graaf||(L.graaf=voorstel(L,REF));
// de indeling zoals het spel en de 3D-weergave hem zien: graafplekken als eindpunt van een klein paadje
function metPlekken(L,REF){const K=structuredClone(L),lij=lijnen(K);K.nodes=K.nodes.filter(n=>n.type!=='graaf');const g=plekken(K,REF);
 g.forEach((p,i)=>{const n=tegel(K,p,lij);if(!n)return;K.nodes.push({id:p.id,type:'graaf',name:'Graafplek '+(i+1),nr:i+1,lat:p.lat,lon:p.lon});K.edges.push({id:'gp-'+p.id,from:n.id,to:p.id,type:'pad',klein:true})});return K}
// loopt een plek een route in de weg, of blijft de hint aan het eind dubbelzinnig?
function controle(L,REF){const g=plekken(L,REF),lij=lijnen(L),fout={},groep={},vak={};g.forEach((p,i)=>{const q=xy(p);for(const [t,a,b] of lij)if((t==='piste'||t==='lift'||t==='baan')&&segAf(q,a,b)<40){fout[p.id]=t==='lift'?'ligt onder een lift':t==='piste'?'ligt op een piste':'ligt op een speciale baan';break}
  const c=G.coord(p,REF.bbox),k=c.x+'/'+c.y,z=k+'/'+c.z;(vak[k]=vak[k]||[]).push(i+1);(groep[z]=groep[z]||[]).push(i+1)});
 return {fout,vak,zelfde:Object.values(groep).filter(x=>x.length>1),vol:Object.values(vak).filter(x=>x.length>3)}}
// Voorstel: verdeel de kaart in vakken en kies per vak 1 tot 3 plekken met een andere hoogte, naast de route.
function voorstel(L,REF,aantal=32){const [N,S,W,E]=REF.bbox,bb=REF.bbox,lij=lijnen(L),nd=L.nodes.filter(n=>n.type!=='graaf').map(n=>[n,xy(n)]),marge={piste:95,lift:65,bus:60,pad:45,baan:75},dorp=xy(L.nodes.find(n=>n.type==='start')||L.nodes[0]);
 let s=20261229;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,vakken={};
 const runs=(REF.runs||[]).filter(r=>r.u!=='nordic'&&r.u!=='hike').flatMap(r=>r.c.slice(1).map((q,i)=>[xy({lat:r.c[i][0],lon:r.c[i][1]}),xy({lat:q[0],lon:q[1]})]));
 for(let y=S*ML+150;y<N*ML-150;y+=45)for(let x=W*MO+150;x<E*MO-150;x+=45){const p=[x,y];let d=1e9;for(const [,q] of nd)d=Math.min(d,af(p,q));if(d<105||d>330||af(p,dorp)<430)continue;if(lij.some(([t,a,b])=>segAf(p,a,b)<marge[t]))continue;if(runs.some(([a,b])=>segAf(p,a,b)<28))continue;
  const g={lat:+(y/ML).toFixed(5),lon:+(x/MO).toFixed(5)},n=tegel(L,g,lij,340);if(!n)continue;const q=xy(n),h=Math.atan2(p[1]-q[1],p[0]-q[0]);
  // het paadje mag niet over een andere route heen vallen
  if(lij.some(([,a,b])=>{const e=af(a,q)<1?b:af(b,q)<1?a:null;return e&&Math.abs(Math.atan2(Math.sin(h-Math.atan2(e[1]-q[1],e[0]-q[0])),Math.cos(h-Math.atan2(e[1]-q[1],e[0]-q[0]))))<.45}))continue;
  if(nd.some(([m,r])=>m!==n&&segAf(r,q,p)<60))continue;const c=G.coord(g,bb);(vakken[c.x+'/'+c.y]=vakken[c.x+'/'+c.y]||[]).push({...g,p,c,n:n.id,h:G.hoogte(g.lat,g.lon,bb),l:af(p,q)})}
 // per vak de beste groepjes van 1, 2 en 3 plekken, steeds met een andere Z
 const op={},waarde=g=>{let w=0;for(const u of g)w-=u.l*.12;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){const a=g[i],b=g[j];w+=(Math.min(40,Math.abs(a.h-b.h))*3+Math.min(320,af(a.p,b.p))*.2+(a.n!==b.n?25:0))/(g.length-1)}return w+rnd()*8};
 const past=(g,u,ruimte=150)=>g.every(v=>v.c.z!==u.c.z&&af(v.p,u.p)>=ruimte);
 for(const k in vakken){const v=vakken[k].sort(()=>rnd()-.5).slice(0,46),G1=v.map(a=>[a]),G2=[],G3=[];for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)if(past([v[i]],v[j])){G2.push([v[i],v[j]]);if(G2.length<500)for(let l=j+1;l<v.length;l++)if(past([v[i],v[j]],v[l]))G3.push([v[i],v[j],v[l]])}
  op[k]=[G1,G2,G3].map(r=>r.map(g=>[waarde(g),g]).sort((a,b)=>b[0]-a[0]).filter((x,i,r)=>i<40||i%9===0).slice(0,60))}
 // elk bruikbaar vak doet mee; meestal 2 plekken, soms 1 of 3
 const keys=Object.keys(op);let best=null;for(let r=0;r<260;r++){const mix=keys.map(k=>[rnd(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),alle=[];let w=0,vol=0;mix.forEach((k,i)=>{const wil=i%4===0?3:i%4===3?1:2;for(let n=Math.min(wil,3);n>0;n--){const o=op[k][n-1],kan=o.slice(0,30).filter(([,g])=>g.every(u=>alle.every(v=>af(u.p,v.p)>=150&&(u.n!==v.n||alle.filter(q=>q.n===u.n).length<2))));if(!kan.length)continue;const x=kan[rnd()*Math.min(5,kan.length)|0];alle.push(...x[1]);w+=x[0]*.4;vol++;break}});
  const tel=f=>{const t={};for(const u of alle)t[u.c[f]]=(t[u.c[f]]||0)+1;return Object.values(t)},maat=f=>tel(f).reduce((a,v)=>a+(v<3?(3-v)*45:0)+Math.max(0,v-alle.length*.3)*14,0),sc=vol*60+w/keys.length*2-maat('x')-maat('y')-maat('z')-Math.abs(alle.length-aantal)*9;if(!best||sc>best[0])best=[sc,alle]}
 return (best?best[1]:[]).sort((a,b)=>a.lon-b.lon).map((g,i)=>({id:'g'+(i+1),lat:g.lat,lon:g.lon}))}
window.Graaf={plekken,metPlekken,controle,voorstel,tegel,vakGrens:()=>G.STAP};
})();
