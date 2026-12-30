// Winterberg-banen: piste, busweg en wandelpad als losse bouwstukken over elk terrein.
//   const p = WB.piste({pts:[{x,z}...], height:(x,z)=>y, color:'blauw'|'rood'|'zwart', width:7});  scene.add(p.group);
//   const w = WB.road({pts, height, sign:'Winterberg'});   const d = WB.trail({pts, height, sign:['Kahler Asten','Bremberg']});
// Alle drie geven {group, path, lamps}. path.at(s,uit) werkt samen met WB.riders, WB.walkers en de voertuigen.
// Extra: scale, lift (hoogte boven het terrein), step (fijnheid) en props:false voor alleen het vlak.
// Nodig: three.js r147, RoundedBoxGeometry, mensen.js, liften.js, gedrag.js, voertuigen.js (borden).
(function(){
const V=THREE.Vector3,M4=THREE.Matrix4,{PI,sin,cos,min,max,abs,hypot,atan2}=Math,TAU=PI*2;
const RB=(w,h,d,r=.04)=>min(w,h,d)<.09?new THREE.BoxGeometry(w,h,d):new THREE.RoundedBoxGeometry(w,h,d,1,min(r,w/2.01,h/2.01,d/2.01)),BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s),SP=(r,a=10,b=6)=>new THREE.SphereGeometry(r,a,b);
const SNOW=0xf4f8ff,SNOW2=0xdfe9f9,DARK=0x23273a,WOOD=0x7a4a26,WOODD=0x4d2f1b,ORANGE=0xff7a1a,STEEL=0x8d97ab;
const PCOL={blauw:0x1f6fe0,rood:0xe0302a,zwart:0x20222e},body=WB.liftMaterials.body,lit=WB.liftMaterials.window;
// gelijkmatig verdeelde punten langs een vloeiende lijn
const line=(pts,step)=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new V(p.x,0,p.z)),false,'centripetal');return c.getSpacedPoints(max(3,Math.ceil(c.getLength()/step)))};
// een dwarsprofiel langs een lijn trekken. rows = [[zijwaarts, omhoog, kleur]...]; de kleur geldt tot de volgende rij
WB.sweep=function({pts,height,rows,lift=0,taper=0}){const n=pts.length,D=pts.map((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)],x=b.x-a.x,z=b.z-a.z,l=hypot(x,z)||1;return [x/l,z/l]}),E=pts.map((p,i)=>{if(!taper)return 1;const t=min(1,min(hypot(p.x-pts[0].x,p.z-pts[0].z),hypot(p.x-pts[n-1].x,p.z-pts[n-1].z))/taper);return t*t*(3-2*t)}),L=[];
 for(let a=0;a<rows.length-1;){let b=a+1;while(b<rows.length-1&&rows[b][2]===rows[a][2])b++;const m=b-a+1,pos=[],idx=[];
  for(let i=0;i<n;i++)for(let k=a;k<=b;k++){const [o,u]=rows[k],x=pts[i].x-D[i][1]*o,z=pts[i].z+D[i][0]*o;pos.push(x,height(x,z)+(u+lift)*E[i]-(1-E[i])*.3,z)}
  for(let i=0;i<n-1;i++)for(let k=0;k<m-1;k++){const p=i*m+k,q=p+m;idx.push(p,p+1,q,p+1,q+1,q)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();L.push({g,c:rows[a][2]});a=b}
 return L};
const make=(G,L,cast,m=body)=>{if(!L.length)return null;const q=new THREE.Mesh(WB.merge(L),m);q.castShadow=cast;q.receiveShadow=true;G.add(q);return q};
const place=(path,height,lift,S)=>{const o={};return (s,off,up=0,turn=0)=>{path.at(s,o);const x=o.x-o.dz*off,z=o.z+o.dx*off;return new M4().makeRotationY(atan2(o.dx,o.dz)+turn).scale(new V(S,S,S)).setPosition(x,height(x,z)+lift+up,z)}};
const add=(L,m,...q)=>{for(const [g,c,p,r,k] of q)L.push({g,c,p,r,k,m})};

/* ---------- piste ---------- */
WB.piste=function({pts,height,color='blauw',width=7,scale:S=1,lift=0,step=1.4,band=.5,props=true,number=null,gun=false,rnd=Math.random,taper=2}){
 const P=line(pts,step*S),path=WB.path(P),G=new THREE.Group(),w=width/2,c=PCOL[color]||color,at=place(path,height,lift,S),rows=[],L=[];
 const R=(o,u,k)=>rows.push([o*S,u*S,k]);R(-w-1.7,-.6,SNOW);R(-w-1.05,.2,SNOW);R(-w-.6,.27,SNOW);const RB2=SNOW2;R(-w-.22,.12,c);R(-w,.09,RB2);
 const n=Math.round(width/band);for(let i=0;i<n;i++){const o=-w+i*width/n;R(o,.09,RB2);R(o+width/n*.42,.035,0xffffff)}R(w,.09,c);R(w+.22,.12,SNOW);R(w+.6,.27,SNOW);R(w+1.05,.2,SNOW);R(w+1.7,-.6,SNOW);
 make(G,WB.sweep({pts:P,height,rows,lift,taper:taper*S}),false);
 if(props){for(let s=3*S,i=0;s<path.len-2*S;s+=8*S,i++)for(const k of [-1,1]){const m=at(s,k*(w+.75)*S);add(L,m,[CY(.055,.055,1.7),c,[0,.95,0]],[SP(.075,8,4),SNOW,[0,1.82,0]]);if(k<0)add(L,m,[CY(.062,.062,.42),ORANGE,[0,1.55,0]])}
  if(number!==null){const m=at(2*S,(w+1.35)*S,0,PI);add(L,m,[CY(.05,.06,2.6),WOODD,[0,1.3,0]],[CY(.52,.52,.08,28),0xffffff,[0,2.5,0],[PI/2,0,0]],[CY(.46,.46,.1,28),c,[0,2.5,0],[PI/2,0,0]],[RB(.7,.14,.2),SNOW,[0,3.03,0]]);for(const r of [0,PI]){const t=WB.sign(String(number),{w:.5,h:.5,bg:'#'+new THREE.Color(c).getHexString(THREE.SRGBColorSpace),fg:'#ffffff',glow:false});t.applyMatrix4(m.clone().multiply(new M4().makeRotationY(r)).multiply(new M4().makeTranslation(0,2.5,.056)));G.add(t)}}
  if(gun){const m=at(path.len*.45,(w+2.1)*S,0,PI/2);add(L,m,[CY(.09,.13,1.7,10),STEEL,[0,.8,0]],[RB(1.0,.16,1.0),DARK,[0,.08,0]],[CY(.52,.42,1.15,20),0xf5b52e,[0,1.95,0],[PI/2-.22,0,0]],[CY(.44,.44,.06,20),DARK,[0,2.07,.56],[PI/2-.22,0,0]],[new THREE.TorusGeometry(.5,.06,6,20),STEEL,[0,2.08,.57],[-.22,0,0]],[RB(.5,.4,.5),0x1f6fe0,[0,1.35,-.35]]);const e=new V(0,2.1,.75).applyMatrix4(m),d=new V(0,.35,1).transformDirection(m);G.userData.gun={p:e,d}}
  make(G,L,true)}
 return {group:G,path,width:width*S,lamps:null,gun:G.userData.gun||null}};

/* ---------- busweg ---------- */
WB.road=function({pts,height,width=6.4,scale:S=1,lift=0,step=1.6,props=true,sign=null,rails=true,taper=0}){const P=line(pts,step*S),path=WB.path(P),G=new THREE.Group(),w=width/2,at=place(path,height,lift,S),rows=[],R=(o,u,k)=>rows.push([o*S,u*S,k]),A=0x474d60,A2=0x3b4153,o={},a={},b={};
 R(-w-2.1,-.6,SNOW);R(-w-1.3,.42,SNOW);R(-w-.75,.5,SNOW);R(-w-.2,.1,SNOW2);R(-w-.04,.05,0xffffff);R(-w+.14,.05,A);R(-w*.72,.07,A2);R(-w*.42,.08,A);R(0,.1,A);R(w*.42,.08,A2);R(w*.72,.07,A);R(w-.14,.05,0xffffff);R(w+.04,.05,SNOW2);R(w+.2,.1,SNOW);R(w+.75,.5,SNOW);R(w+1.3,.42,SNOW);R(w+2.1,-.6,SNOW);
 make(G,WB.sweep({pts:P,height,rows,lift,taper:taper*S}),false);const L=[],D=[];
 for(let s=2*S;s<path.len-1.5*S;s+=4*S){path.at(s,o);path.at(s-.8*S,a);path.at(s+.8*S,b);const pitch=atan2(height(a.x,a.z)-height(b.x,b.z),1.6*S);D.push({g:BX(.16*S,.03*S,1.7*S),c:0xffc21e,m:new M4().makeRotationFromEuler(new THREE.Euler(pitch,atan2(o.dx,o.dz),0,'YXZ')).setPosition((a.x+b.x)/2,(height(a.x,a.z)+height(b.x,b.z))/2+lift+.112*S,(a.z+b.z)/2)})}make(G,D,false);
 if(props){for(let s=4*S;s<path.len-2*S;s+=10*S)for(const k of [-1,1])add(L,at(s,k*(w+.62)*S,.3*S),[RB(.14,1.15,.1,.03),0xffffff,[0,.5,0]],[RB(.145,.22,.105,.02),DARK,[0,.86,0]],[BX(.08,.13,.13),k>0?0xffffff:ORANGE,[0,.86,0]]);
  // vangrail aan de buitenkant van bochten en langs de afgrond
  if(rails)for(const k of [-1,1])for(let s=3*S;s<path.len-5*S;s+=2.4*S){path.at(s-3*S,a);path.at(s+3*S,b);const t=a.dx*b.dz-a.dz*b.dx;path.at(s,o);const y=height(o.x,o.z),e=(w+4.5)*S*k,drop=y-height(o.x-o.dz*e,o.z+o.dx*e);if(!(t*k<-.16||drop>1.7*S))continue;const q=(w+1.02)*S*k,p0=new V(),p1=new V();path.at(s,a);path.at(s+2.4*S,b);p0.set(a.x-a.dz*q,0,a.z+a.dx*q);p1.set(b.x-b.dz*q,0,b.z+b.dx*q);p0.y=height(p0.x,p0.z)+lift+.95*S;p1.y=height(p1.x,p1.z)+lift+.95*S;const d=p1.clone().sub(p0),l=d.length(),m=new M4().makeRotationFromEuler(new THREE.Euler(-Math.asin(d.y/l),atan2(d.x,d.z),0,'YXZ')).setPosition(p0.clone().add(p1).multiplyScalar(.5));L.push({g:RB(.1*S,.3*S,l*1.02,.04*S),c:0xb9c2d2,m},{g:BX(.13*S,.07*S,l*1.02),c:STEEL,m},{g:BX(.12*S,1.1*S,.12*S),c:STEEL,p:[p0.x,p0.y-.45*S,p0.z]})}
  if(sign){const m=at(5*S,-(w+1.5)*S,.2*S,PI);add(L,m,[CY(.05,.05,1.7),STEEL,[-.75,.8,0]],[CY(.05,.05,1.7),STEEL,[.75,.8,0]],[RB(2.3,.95,.07,.02),DARK,[0,2.1,0]],[RB(2.3,.14,.2),SNOW,[0,2.64,0]]);for(const r of [0,PI]){const t=WB.sign(sign,{w:2.2,h:.85,bg:'#ffd21e',fg:'#1b1d26',glow:false});t.applyMatrix4(m.clone().multiply(new M4().makeRotationY(r)).multiply(new M4().makeTranslation(0,2.1,.045)));G.add(t)}}
  make(G,L,true)}
 return {group:G,path,width:width*S,lamps:null}};

/* ---------- wandelpad ---------- */
WB.trail=function({pts,height,width=2,scale:S=1,lift=0,step=1.2,props=true,sign=null,fence=true,lanterns=true,rnd=Math.random,taper=0,prints=true,lampMaterial,vrij}){const P=line(pts,step*S),path=WB.path(P),G=new THREE.Group(),w=width/2,at=place(path,height,lift,S),rows=[],R=(o,u,k)=>rows.push([o*S,u*S,k]),A=0xd3bf9f,A2=0xc4ac88,L=[],W=[],F=[];
 R(-w-1.1,-.5,SNOW);R(-w-.55,.2,SNOW);R(-w-.2,.22,SNOW);R(-w,.09,A);R(-w*.45,.05,A2);R(0,.035,A2);R(w*.45,.05,A);R(w,.09,SNOW);R(w+.2,.22,SNOW);R(w+.55,.2,SNOW);R(w+1.1,-.5,SNOW);make(G,WB.sweep({pts:P,height,rows,lift,taper:taper*S}),false);
 if(prints){const g=new THREE.CircleGeometry(.12,7).rotateX(-PI/2).scale(.62,1,1.25),h=new THREE.CircleGeometry(.07,6).rotateX(-PI/2).translate(0,0,-.2);for(let s=1*S,i=0;s<path.len-1*S;s+=.62*S,i++)for(const k of [-1,1]){const m=at(s+(k>0?.2:0)*S,(k*.42+(i%2?.12:-.12)+(rnd()-.5)*.1)*S,.09*S,k>0?PI:0);F.push({g,c:0x9b7e58,m},{g:h,c:0x9b7e58,m})}make(G,F,false)}
 if(props){if(lanterns)for(let s=8*S;s<path.len-4*S;s+=16*S){const m=at(s,(w+.55)*S,0,-PI/2);add(L,m,[RB(.14,2.3,.14,.03),WOODD,[0,1.1,0]],[RB(.1,.1,.6,.02),WOODD,[0,2.12,.2]],[new THREE.ConeGeometry(.2,.17,6),DARK,[0,2.0,.42]],[CY(.12,.1,.04,6),DARK,[0,1.62,.42]],[RB(.26,.1,.26),SNOW,[0,2.29,0]]);W.push({g:CY(.11,.09,.28,6),p:[0,1.78,.42],m})}
  if(fence)for(let f=14*S;f<path.len-14*S;f+=30*S){if(vrij&&[0,4,8].some(d=>{const q=path.at(f+d*S,{});return !vrij(q.x,q.z)}))continue;for(let i=0;i<=4;i++){const m=at(f+i*2*S,-(w+.75)*S);add(L,m,[RB(.13,1.15,.13,.03),WOOD,[0,.5,0]],[RB(.17,.09,.17),SNOW,[0,1.1,0]]);if(i<4){const p=new V().setFromMatrixPosition(m),q=new V().setFromMatrixPosition(at(f+(i+1)*2*S,-(w+.75)*S)),d=q.clone().sub(p),l=d.length(),z=new M4().makeRotationFromEuler(new THREE.Euler(-Math.asin(d.y/l),atan2(d.x,d.z),0,'YXZ')).setPosition(p.add(q).multiplyScalar(.5));for(const y of [.45,.82])L.push({g:RB(.07*S,.13*S,l*1.03,.02),c:0x8f5c33,p:[0,y*S,0],m:z});L.push({g:RB(.12*S,.07*S,l*.96,.03),c:SNOW,p:[0,.91*S,0],m:z})}}}
  if(sign){const m=at(2.4*S,(w+.7)*S,0,PI);add(L,m,[RB(.16,2.6,.16,.03),WOODD,[0,1.25,0]],[RB(.26,.12,.26),SNOW,[0,2.6,0]]);[].concat(sign).forEach((t,i)=>{const k=i%2?-1:1,y=2.25-i*.42,r=k*.3;const q=m.clone().multiply(new M4().makeRotationY(r));add(L,q,[RB(1.5,.34,.07,.02),0xd99b45,[k*.6,y,.1]],[CY(.2,.2,.07,3),0xd99b45,[k*1.4,y,.1],[PI/2,k>0?PI/2:-PI/2,0]]);const u=WB.sign(t,{w:1.42,h:.29,bg:'#d99b45',fg:'#3a2210',glow:false});u.applyMatrix4(q.clone().multiply(new M4().makeTranslation(k*.6,y,.14)));G.add(u)})}
  make(G,L,true)}
 const lamps=make(G,W,false,lampMaterial||lit);return {group:G,path,width:width*S,lamps}};
})();
