// De Bobbaan van Winterberg: alles rond de ijsbaan (WB.bobtrack uit voertuigen.js).
//   const plan = WB.bobplan({track, height, vrij:(x,z)=>bool, scale});         zoekt plekken voor starthuis, tribunes en finishhuis
//   plan.plekken = [{soort,x,y,z,ry,r}]  maak daar het terrein vlak, en roep daarna aan:
//   const a = WB.bobarena({track, plan, height, scale, windowMaterial});  scene.add(a.group);
//   a.update(dt,tijd,volk,nacht,{tijd:sec|null, s:plek van de bob});       publiek, klok, startlicht en lampen
// Nodig: mensen.js, liften.js, voertuigen.js (borden), gebouwen.js (bouwdoos), speciaal.js (WB.STIJL).
(function(){
const V=THREE.Vector3,M4=THREE.Matrix4,{PI,sin,cos,min,max,abs,hypot,atan2}=Math,TAU=PI*2,Q=WB.bouwdoos,{RB,BX,CY,SP,mat,win,door}=Q;
const ST=WB.STIJL,SNOW=ST.sneeuw,HOUT=ST.hout,HOUTD=ST.houtDonker,STAAL=ST.staal,GRIJS=ST.steen,ROOD=ST.bob.hoofd,BLAUW=ST.bob.tweede,GEEL=ST.geel,DARK=ST.donker,WIT=ST.wit,RS=WB.hex(ROOD),BS=WB.hex(BLAUW);
const dirs=P=>P.map((p,i)=>{const a=P[max(0,i-1)],b=P[min(P.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1;return [(b.x-a.x)/l,(b.z-a.z)/l]});
// bochten: stukken waar de baan duidelijk draait; geeft de top, de buitenkant (+1 = links) en het begin en eind
function bochten(P,D){const n=P.length,K=D.map((_,i)=>{let s=0;for(let j=-3;j<=3;j++){const a=D[max(0,min(n-1,i+j-1))],b=D[max(0,min(n-1,i+j+1))];s+=a[0]*b[1]-a[1]*b[0]}return s/7}),B=[];let i=4;while(i<n-4){if(abs(K[i])<.045){i++;continue}const t=Math.sign(K[i]);let j=i,m=i,som=0;while(j<n-2&&K[j]*t>.03){som+=abs(K[j])/2;if(abs(K[j])>abs(K[m]))m=j;j++}if(som>.32)B.push({a:i,b:j,m:(i+j)>>1,t,som});i=j+1}return B}

WB.bobplan=function({track,height,vrij=()=>true,scale:S=1,lus=true}){const P=track.pts,n=P.length,D=dirs(P),B=bochten(P,D),st=[];
 const bezet=(x,z,r)=>st.some(q=>hypot(q.x-x,q.z-z)<q.r+r+.5*S);
 // zoek naast punt i een vrij en liefst vlak stuk; voorkant kijkt naar de baan
 function zoek(soort,van,tot,r,kant=0){let best=null;for(let i=van;i<=tot;i+=2)for(const k of kant?[kant]:[1,-1])for(let o=r+3.6*S;o<r+10*S;o+=1.2*S){const x=P[i].x+D[i][1]*o*k,z=P[i].z-D[i][0]*o*k;if(bezet(x,z,r))continue;let fout=0,lo=1e9,hi=-1e9;for(let a=0;a<TAU;a+=.45)for(const q of [.55,1]){const X=x+cos(a)*r*q,Z=z+sin(a)*r*q;if(!vrij(X,Z))fout++;const y=height(X,Z);lo=min(lo,y);hi=max(hi,y)}if(P.some(p=>hypot(p.x-x,p.z-z)<r+2.4*S))continue;const y=(lo+hi)/2,c=fout*1.5+(hi-lo)*.5+abs(y-P[i].y-.4*S)*.7+o*.35;if(!best||c<best.c)best={c,soort,x,z,y,r,i,ry:atan2(P[i].x-x,P[i].z-z),fout}}if(best&&best.fout<6){st.push(best);return best}return null}
 const d=D[0];st.push({soort:'start',x:P[0].x-d[0]*4.6*S,z:P[0].z-d[1]*4.6*S,y:P[0].y-.12*S,r:5.4*S,ry:atan2(d[0],d[1]),i:0});
 const e=n-1;st.push({soort:'finish',x:P[e].x+D[e][0]*5.2*S,z:P[e].z+D[e][1]*5.2*S,y:P[e].y-.1*S,r:4.6*S,ry:atan2(-D[e][0],-D[e][1]),i:e});
 // grote tribune bij de scherpste bocht (de Kreisel), een kleinere bij de finish
 const g=[...B].sort((a,b)=>b.som-a.som)[0];if(g)zoek('tribune',max(4,g.a-4),min(n-5,g.b+4),5.2*S);zoek('tribune',max(4,n-34),n-10,5.2*S);zoek('tribune',max(4,(n*.2)|0),(n*.4)|0,5.2*S);zoek('scherm',max(4,n-26),n-5,3*S);
 return {plekken:st,bochten:B,D}};

WB.bobarena=function({track,plan,height,scale:S=1,windowMaterial,rnd=Math.random,titel='WINTERBERG',kreisel=true}){
 const P=track.pts,n=P.length,D=plan.D,G=new THREE.Group(),L=[],W=[],LAMP=[],folk=[],lit=windowMaterial||WB.liftMaterials.window,q=new V();
 const lok=(s)=>new M4().makeRotationY(s.ry).scale(new V(S,S,S)).setPosition(s.x,s.y,s.z);
 const zet=(lijst,m,extra)=>extra.forEach(o=>lijst.push({...o,m:o.m?m.clone().multiply(o.m):m}));
 const bord=(m,x,y,z,ry,t,o)=>{const b=WB.sign(t,o);b.applyMatrix4(m.clone().multiply(mat(x,y,z,ry)));G.add(b);return b};
 const naast=(i,o,y=0)=>new V(P[i].x+D[i][1]*o,P[i].y+y,P[i].z-D[i][0]*o);
 /* ---- starthuis: houten hal met glas, de slee komt er onderdoor naar buiten ---- */
 function start(s){const B=[],w=[],m=lok(s),add=(g,c,p,r)=>B.push({g,c,p,r});
  add(RB(10.4,7,8.6,.1),GRIJS,[0,-3.45,-.2]);for(const x of [-3.7,3.7]){add(BX(2.6,3.1,7),HOUT,[x,1.55,-.4]);for(let i=0;i<9;i++)add(BX(.06,3.05,.05),HOUTD,[x-1.2+i*.3,1.55,3.12])}
  add(BX(4.8,3.1,.3),HOUTD,[0,1.55,-3.8]);add(RB(10.2,.35,7.6,.08),STAAL,[0,3.25,-.35]);add(BX(9.4,2.5,5.6),WIT,[0,4.6,-.9]);
  for(let i=0;i<7;i++)w.push({g:BX(1.12,1.7,.08),p:[-3.9+i*1.3,4.65,1.93]});for(let i=0;i<8;i++)add(BX(.12,2.1,.14),DARK,[-4.55+i*1.3,4.65,1.95]);for(const y of [3.62,5.62])add(BX(9.4,.14,.16),DARK,[0,y,1.95]);
  for(const k of [-1,1])for(const z of [-2.4,-.6]){win(B,w,k*5.02,1.8,z,k*PI/2,1,1.1,{f:DARK})}
  // schuin dak met sneeuw en een luifel boven de startbaan
  add(RB(11,.28,8.2,.06),HOUTD,[0,6.25,-.3],[.09,0,0]);add(RB(10.7,.42,7.9,.16),SNOW,[0,6.52,-.32],[.09,0,0]);
  add(RB(9.6,.16,2.1,.05),HOUTD,[0,3.5,3.6]);add(RB(9.4,.2,1.95,.08),SNOW,[0,3.66,3.6]);for(const x of [-4.4,-2.35,2.35,4.4])add(CY(.1,.1,3.5,8),STAAL,[x,1.75,4.4]);
  // vloer met startgroeven en rood-blauwe duwlijnen
  add(BX(4.6,.06,8),0xe4f0fb,[0,.08,.2]);for(const x of [-.35,.35])add(BX(.07,.02,7.8),0x8fb6dc,[x,.12,.2]);for(const [z,c] of [[2.2,ROOD],[3.6,BLAUW]])add(BX(4.4,.02,.14),c,[0,.13,z]);
  // hek op het balkon en vlaggen op het dak
  for(let i=0;i<=12;i++)add(CY(.03,.03,.8,5),STAAL,[-4.6+i*.767,3.95,2.95]);add(BX(9.3,.06,.06),STAAL,[0,4.36,2.95]);[ROOD,WIT,BLAUW,GEEL,0x27a567].forEach((c,i)=>{const x=-4+i*2;add(CY(.04,.05,2.4,6),STAAL,[x,7.6,-2]);add(BX(1.05,.62,.04),c,[x+.55,8.4,-2])});
  zet(L,m,B);zet(W,m,w);bord(m,0,5.0+1.62,3.62,0,'BOBBAHN '+titel,{w:6.6,h:.72,bg:RS,fg:'#ffffff'});bord(m,0,3.08,4.42,0,'START',{w:3,h:.5,bg:'#ffffff',fg:BS});
  // startlicht
  const licht=new THREE.Mesh(new THREE.SphereGeometry(.2*S,12,8),new THREE.MeshBasicMaterial({color:0xff3322}));licht.position.set(2.15,2.45,4.55).applyMatrix4(m);G.add(licht);L.push({g:RB(.6,.6,.14,.04),c:DARK,p:[2.15,2.45,4.42],m});
  for(const [x,z,k] of [[-3.3,4.9,'cheer'],[3.6,5.1,'wave'],[-4.2,5.3,'idle']])folk.push({p:new V(x,.05,z).applyMatrix4(m),ry:s.ry+(x<0?1.2:-1.2),k});return licht}
 /* ---- finishhuis met jurytoren en podium ---- */
 function finish(s){const B=[],w=[],m=lok(s),add=(g,c,p,r)=>B.push({g,c,p,r});add(RB(8,7,6.6,.1),GRIJS,[0,-3.45,-.4]);add(BX(6.2,2.8,3.6),HOUT,[0,1.4,-1.5]);for(let i=0;i<20;i++)add(BX(.05,2.75,.04),HOUTD,[-3+i*.316,1.4,.32]);
  for(const x of [-2,2])win(B,w,x,1.6,.36,0,1.3,1.1,{f:DARK});door(B,w,0,.05,.32,0,BLAUW);add(RB(7,.26,4.6,.06),HOUTD,[0,2.95,-1.5]);add(RB(6.8,.36,4.4,.14),SNOW,[0,3.2,-1.5]);
  add(BX(2.4,2.2,2.4),WIT,[1.6,4.4,-1.6]);w.push({g:BX(2.1,1,.06),p:[1.6,4.6,-.38]});for(const x of [.5,1.6,2.7])add(BX(.1,1.2,.12),DARK,[x,4.6,-.36]);add(RB(3,.22,3,.06),HOUTD,[1.6,5.6,-1.6]);add(RB(2.8,.34,2.8,.13),SNOW,[1.6,5.85,-1.6]);
  // podium
  for(const [x,h,c] of [[-2.3,.9,GEEL],[-3.35,.62,GRIJS],[-1.25,.42,0xc98a52]]){add(BX(1,h,.9),WIT,[x,h/2,2]);add(BX(1.02,.12,.92),c,[x,h,2])}
  zet(L,m,B);zet(W,m,w);bord(m,-1.3,3.55,.84,0,'ZIEL',{w:2.6,h:.75,bg:BS,fg:'#ffffff'});for(const [x,y,k] of [[-2.3,.96,'cheer'],[-3.35,.68,'cheer'],[-1.25,.48,'wave'],[2.6,.06,'photo']])folk.push({p:new V(x,y,2).applyMatrix4(m),ry:s.ry,k})}
 /* ---- tribune: vijf rijen, dak op stalen spanten ---- */
 function tribune(s,nr){const B=[],m=lok(s),add=(g,c,p,r)=>B.push({g,c,p,r}),w=8.6;for(let i=0;i<5;i++){const y=.35+i*.52,z=1.9-i*.95;add(BX(w,y+6,.95),i%2?0x8c95a8:0x9aa3b5,[0,y/2-3,z]);add(BX(w-.4,.1,.42),[ROOD,WIT,BLAUW,WIT,GEEL][i],[0,y+.36,z-.12]);for(const x of [-3.4,0,3.4])add(BX(.1,.34,.3),STAAL,[x,y+.17,z-.12]);
   for(let k=0;k<8;k++)if(rnd()<.62)folk.push({p:new V(-3.7+k*1.05+(rnd()-.5)*.25,y+.02,z+.22).applyMatrix4(m),ry:s.ry+(rnd()-.5)*.5,k:'publiek',wie:rnd()<.16?'kid':'walker'})}
  for(const x of [-4,0,4]){add(CY(.1,.12,5.4,8),STAAL,[x,2.7,-2.75]);add(BX(.12,.16,5),STAAL,[x,5.15,-.6],[-.12,0,0])}add(RB(w+.8,.14,5.4,.05),ROOD,[0,5.3,-.6],[-.12,0,0]);add(RB(w+.6,.3,5.2,.12),SNOW,[0,5.5,-.62],[-.12,0,0]);
  add(BX(w,.75,.1),WIT,[0,.75,2.5]);zet(L,m,B);bord(m,0,.78,2.57,0,nr||!kreisel?titel+'  '+titel:titel+' · KREISEL',{w:w-.3,h:.62,bg:nr?BS:RS,fg:'#ffffff',glow:false});for(const x of [-4,4])W.push({g:SP(.16,8,6),p:[x,4.8,1.6],m})}
 /* ---- tijdscherm ---- */
 let klok=null;function scherm(s){const B=[],m=lok(s),add=(g,c,p,r)=>B.push({g,c,p,r});for(const x of [-1.7,1.7])add(BX(.24,5.4,.24),STAAL,[x,1.6,0]);add(RB(5,2.7,.35,.08),DARK,[0,4,0]);add(RB(5.1,.24,.6,.1),SNOW,[0,5.45,0]);zet(L,m,B);
  const c=document.createElement('canvas');c.width=512;c.height=256;const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;const o=new THREE.Mesh(new THREE.PlaneGeometry(4.7,2.4),new THREE.MeshBasicMaterial({map:t}));o.applyMatrix4(m.clone().multiply(mat(0,4,.19)));G.add(o);klok={c,t,oud:'',best:null};teken('00,00','KLAAR VOOR DE START')}
 function teken(a,b){if(!klok||klok.oud===a+b)return;klok.oud=a+b;const g=klok.c.getContext('2d');g.fillStyle='#0b1430';g.fillRect(0,0,512,256);g.fillStyle=RS;g.fillRect(0,0,512,52);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='800 32px "Alegreya Sans",system-ui,sans-serif';g.fillText('BOBBAHN '+titel,256,28);g.font='800 116px ui-monospace,Menlo,monospace';g.fillStyle='#ffc53d';g.fillText(a,256,132);g.font='700 30px "Alegreya Sans",system-ui,sans-serif';g.fillStyle='#cfe0ff';g.fillText(b,256,220);klok.t.needsUpdate=true}
 let licht=null,nt=0;for(const s of plan.plekken){if(s.soort==='start')licht=start(s);else if(s.soort==='finish')finish(s);else if(s.soort==='tribune')tribune(s,nt++);else scherm(s)}
 /* ---- langs de baan: lichtmasten, bochtnummers, houten zonneschermen op de grote bochten, meetpoorten en reclameborden ---- */
 const kruis=(i,x,z)=>P.some((p,j)=>abs(j-i)>8&&hypot(p.x-x,p.z-z)<2.6*S),dicht=(x,z)=>plan.plekken.some(s=>hypot(s.x-x,s.z-z)<s.r);
 for(let i=6,k=1;i<n-6;i+=max(6,Math.round(13*S/(track.len/n)))){let p=naast(i,2.9*S*k);if(kruis(i,p.x,p.z)||dicht(p.x,p.z)){k=-k;p=naast(i,2.9*S*k)}if(kruis(i,p.x,p.z)||dicht(p.x,p.z))continue;const g=height(p.x,p.z),h=max(5.2*S,P[i].y-g+4.4*S),r=atan2(-D[i][1]*k,D[i][0]*k);L.push({g:CY(.09*S,.13*S,h,7),c:STAAL,p:[p.x,g+h/2,p.z]},{g:BX(.12*S,.12*S,1.5*S),c:STAAL,p:[p.x-D[i][1]*k*.65*S,g+h,p.z+D[i][0]*k*.65*S],r:[0,r,0]},{g:RB(.5*S,.14*S,.8*S,.03),c:DARK,p:[p.x-D[i][1]*k*1.3*S,g+h,p.z+D[i][0]*k*1.3*S],r:[0,r,0]});LAMP.push({g:BX(.38*S,.06*S,.66*S),p:[p.x-D[i][1]*k*1.3*S,g+h-.1*S,p.z+D[i][0]*k*1.3*S],r:[0,r,0]});k=-k}
 plan.bochten.forEach((b,nr)=>{const u=b.t>0?1:-1;// buitenkant van de bocht
  const p=naast(b.m,2.7*S*u);if(!kruis(b.m,p.x,p.z)&&!dicht(p.x,p.z)){const g=height(p.x,p.z),h=P[b.m].y-g+3.4*S,a=atan2(-D[b.m][1]*u,D[b.m][0]*u);L.push({g:CY(.07*S,.07*S,h,6),c:STAAL,p:[p.x,g+h/2,p.z]});const m=new M4().makeRotationY(a).scale(new V(S,S,S)).setPosition(p.x,g+h,p.z);L.push({g:CY(.62,.62,.1,24).rotateX(PI/2),c:ROOD,m});for(const f of [0,PI]){const t=WB.sign(String(nr+1),{w:.78,h:.78,bg:RS,fg:'#ffffff',glow:false});t.applyMatrix4(m.clone().multiply(mat(0,0,0,f)).multiply(mat(0,0,.06)));G.add(t)}}
  if(b.som<.75)return;// houten scherm dat het ijs in de zon houdt, over de buitenwand
  for(let i=b.a+1;i<b.b-1;i+=2){const o0=naast(i,2.05*S*u,1.9*S),o1=naast(i+2,2.05*S*u,1.9*S),i0=naast(i,.95*S*u,2.75*S),i1=naast(i+2,.95*S*u,2.75*S);if(P.some((q,j)=>abs(j-i)>8&&hypot(q.x-o0.x,q.z-o0.z)<3.2*S&&q.y>P[i].y))continue;
   for(const [dy,c,f] of [[0,HOUT,1],[.12*S,SNOW,0]]){const t=[o0,o1,i0,i1].map(q=>q.clone().setY(q.y+dy)),g=new THREE.BufferGeometry(),v=[[0,1,2],[1,3,2],[0,2,1],[1,2,3]].flatMap(k=>k.flatMap(x=>[t[x].x,t[x].y,t[x].z]));g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();L.push({g,c})}
   if((i-b.a)%4===1){const g=height(o0.x,o0.z),h=max(.4,o0.y-g);L.push({g:BX(.13*S,h,.13*S),c:HOUTD,p:[o0.x,g+h/2,o0.z]})}}});
 // meetpoorten: rood-witte bogen
 for(const f of [.12,.38,.66,.9]){const i=(n*f)|0,m=new M4().makeRotationY(atan2(D[i][0],D[i][1])).scale(new V(S,S,S)).setPosition(P[i].x,P[i].y,P[i].z),eind=f===.9;if(P.some((q,j)=>abs(j-i)>8&&hypot(q.x-P[i].x,q.z-P[i].z)<5*S))continue;for(const x of [-2,2]){const a=naast(i,x*S),h=P[i].y-height(a.x,a.z);L.push({g:BX(.24,3.3+h/S,.24),c:eind?BLAUW:ROOD,p:[x,1.65-h/S/2,0],m})}for(let k=0;k<8;k++)L.push({g:BX(.55,.42,.26),c:k%2?WIT:eind?BLAUW:ROOD,p:[-1.93+k*.55,3.3,0],m});L.push({g:BX(4.7,.14,.4),c:SNOW,p:[0,3.58,0],m});if(eind)for(const r of [0,PI])bord(m,0,3.95,r?-.05:.05,r,'ZIEL',{w:2.4,h:.7,bg:'#ffffff',fg:BS})}
 // uitloop: schuimblokken en vlaggen naast de laatste meters
 for(let i=((n*.92)|0);i<n-2;i+=3)for(const k of [-1,1]){const p=naast(i,1.55*S*k,.62*S);L.push({g:RB(.34*S,.5*S,1.5*S,.08),c:(i/3|0)%2?ROOD:WIT,p:[p.x,p.y,p.z],r:[0,atan2(D[i][0],D[i][1]),0]})}
 const M=(l,m,sch)=>{if(!l.length)return null;const o=new THREE.Mesh(WB.merge(l),m);o.castShadow=o.receiveShadow=sch;G.add(o);return o};M(L,WB.liftMaterials.body,true);M(W,lit,false);
 const lm=new THREE.MeshBasicMaterial({color:0xfff2cf});M(LAMP,lm,false);
 // 's nachts een zachte lichtplas op het ijs onder elke mast
 const pos=[],idx=[];for(let i=0;i<n;i++)for(const o of [-1.5,1.5]){const p=naast(i,o*S,.16*S+abs(o)*.18*S);pos.push(p.x,p.y,p.z);if(i&&o>0){const a=i*2;idx.push(a-2,a-1,a,a-1,a+1,a)}}const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));gg.setIndex(idx);const gm=new THREE.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}),gloed=new THREE.Mesh(gg,gm);G.add(gloed);
 let kt=0;const wit=new THREE.Color(0xfff2cf),uit=new THREE.Color(0xaab4c6);
 return {group:G,folk,bochten:plan.bochten,update(dt,T,volk,nacht=0,run={}){nacht=+nacht;lm.color.copy(uit).lerp(wit,nacht).multiplyScalar(1+nacht*.9);gm.opacity=nacht*.5;gloed.visible=nacht>.02;
   if(licht)licht.material.color.setHex(run.tijd===null||run.tijd===undefined?0xff3322:0x33ff66);kt-=dt;if(kt<0){kt=.08;if(run.tijd===null||run.tijd===undefined){if(klok&&klok.laatst){if(!klok.best||klok.laatst<klok.best)klok.best=klok.laatst;teken(klok.laatst.toFixed(2).replace('.',','),'BESTE TIJD  '+klok.best.toFixed(2).replace('.',','));}}else{if(klok&&!run.klaar)klok.laatst=run.tijd;teken(run.tijd.toFixed(2).replace('.',','),run.klaar?'FINISH':'BOB '+(run.nr||1)+' OP DE BAAN')}}
   if(volk)folk.forEach((f,i)=>{const h=f.wie||'walker';f.look=f.look||WB.look(h,rnd,h==='walker'?{f:0}:undefined);let k=f.k;if(k==='publiek'){// het publiek juicht als de bob langskomt
      let d=99;if(run.p)d=hypot(run.p.x-f.p.x,run.p.z-f.p.z);k=d<26*S?'cheer':(i*7+(T/6|0))%11===0?'cheer':h==='kid'?'cheer':'idle'}volk.put(h,f.p.x,f.p.y,f.p.z,f.ry,S*(h==='kid'?.68:.95),k,WB.at(h,k,T+i*.37),f.look)})}}};
})();
