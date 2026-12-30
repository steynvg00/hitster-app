// Speciale locaties van Winterberg: rodelbaan, langlaufloipe en halfpipe als eenvoudige, echte 3D-banen over elk terrein.
// De bobbaan zelf staat in voertuigen.js (WB.bobtrack). De aankleding (hutten, borden, publiek) staat in aankleding.js; met kaal:true laten de banen hun eigen poort weg.
//   WB.rodelbaan({pts:[Vector3...], height, scale})   pts met hoogte y; geeft {group, len, at(s,uit)}
//   WB.loipe({pts:[{x,z}...], height, scale, dicht:true})   dicht = rondje
//   WB.halfpipe({a:Vector3, b:Vector3, height, breed, wand})   loopt recht van a (boven) naar b (onder); geeft at(s,zij,uit)
// Nodig: three.js r147, mensen.js, liften.js, gedrag.js, voertuigen.js (borden), banen.js (sweep).
// Kleuren van alle speciale locaties op één plek. Verander ze hier en Bobbaan, Rodelbaan, Langlauf en Halfpipe veranderen mee.
WB.STIJL={sneeuw:0xf6f9ff,sneeuw2:0xdfe9f9,hout:0xb9793f,houtDonker:0x6e4526,staal:0x5b6579,steen:0xc3cad6,donker:0x23273a,wit:0xf4f6fb,rood:0xd8322a,blauw:0x1f6fe0,geel:0xffc53d,groen:0x27a567,lamp:0xfff2cf,
 bob:{hoofd:0xd8322a,tweede:0x1f6fe0},rodel:{hoofd:0xf07a24,tweede:0x27a567},lang:{hoofd:0x2f8f6a,tweede:0xffc53d},half:{hoofd:0x8a3fd0,tweede:0x22c3dd}};
WB.hex=c=>'#'+c.toString(16).padStart(6,'0');
(function(){
const V=THREE.Vector3,M4=THREE.Matrix4,{PI,sin,cos,min,max,abs,hypot,atan2}=Math,body=WB.liftMaterials.body;
const SNOW=0xf4f8ff,SNOW2=0xdfe9f9,IJS=0xcfe6fa,DARK=0x23273a,ORANJE=WB.STIJL.rodel.hoofd,GROEN=WB.STIJL.lang.hoofd,PAARS=WB.STIJL.half.hoofd,WOOD=0x7a4a26;
const BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d),CY=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s);
const richting=pts=>pts.map((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],x=b.x-a.x,z=b.z-a.z,l=hypot(x,z)||1;return [x/l,z/l,(b.y-a.y)/l]});
// profiel langs punten met een eigen hoogte; een rij is [zijwaarts, omhoog, kleur], of 'grond' als hoogte om op het terrein aan te sluiten
function trek(pts,D,rij,height){const L=[],R=pts.map((_,i)=>rij(i)),k=R[0].length;for(let j=0;j<k-1;j++){const pos=[],idx=[];for(let i=0;i<pts.length;i++)for(const c of [j,j+1]){const [o,u]=R[i][c],x=pts[i].x-D[i][1]*o,z=pts[i].z+D[i][0]*o;pos.push(x,u==='grond'?height(x,z)-.25:pts[i].y+u,z)}
  for(let i=0;i<pts.length-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();L.push({g,c:R[0][j][2]})}return L}
const maak=(G,L,s=true)=>{const m=new THREE.Mesh(WB.merge(L),body);m.castShadow=m.receiveShadow=s;G.add(m);return m};
function poort(G,L,p,d,S,w,tekst,kleur){const m=new M4().makeRotationY(atan2(d[0],d[1])).scale(new V(S,S,S)).setPosition(p.x,p.y,p.z);for(const x of [-w,w])L.push({g:BX(.26,4.2,.26),c:WOOD,p:[x,1.7,0],m});L.push({g:BX(w*2+.7,.95,.22),c:kleur,p:[0,3.7,0],m},{g:BX(w*2+.9,.16,.45),c:SNOW,p:[0,4.25,0],m});
 for(const r of [0,PI]){const t=WB.sign(tekst,{w:min(5,w*1.9),h:.75,bg:'#ffffff',fg:'#'+new THREE.Color(kleur).getHexString(THREE.SRGBColorSpace)});t.applyMatrix4(m.clone().multiply(new M4().makeRotationY(r)).multiply(new M4().makeTranslation(0,3.7,.13)));G.add(t)}}
const pad=(pts,dicht)=>{const p=WB.path(pts);return p};

WB.rodelbaan=function({pts,height,scale:S=1,breed=4.6,kaal=false}){const D=richting(pts),n=pts.length,G=new THREE.Group(),w=breed/2*S,K=D.map((_,i)=>{let s=0;for(let j=-3;j<=3;j++){const a=D[max(0,min(n-1,i+j-1))],b=D[max(0,min(n-1,i+j+1))];s+=a[0]*b[1]-a[1]*b[0]}return s/7});
 // in de bocht is de buitenwand hoger, net als bij een echte rodelbaan
 const wand=(i,k)=>(.55+min(1.5,max(0,K[i]*k)*9))*S,L=trek(pts,D,i=>{const l=wand(i,1),r=wand(i,-1);return [[-w-3*S,'grond',SNOW],[-w-1.1*S,l,ORANJE],[-w-.85*S,l+.05*S,IJS],[-w*.8,l*.22,IJS],[-w*.45,.03,0xffffff],[0,0,0xffffff],[w*.45,.03,IJS],[w*.8,r*.22,IJS],[w+.85*S,r+.05*S,ORANJE],[w+1.1*S,r,SNOW],[w+3*S,'grond',SNOW]]},height);
 const P=pad(pts);for(let i=3;i<n-1;i+=5)for(const k of [-1,1]){const u=wand(i,k<0?1:-1),x=pts[i].x-D[i][1]*(w+1.3*S)*k,z=pts[i].z+D[i][0]*(w+1.3*S)*k;L.push({g:CY(.06*S,.06*S,1.3*S,6),c:ORANJE,p:[x,pts[i].y+u+.4*S,z]})}
 if(!kaal)poort(G,L,pts[1],D[1],S,breed/2+1.2,'RODELBAAN',ORANJE);maak(G,L);
 return {group:G,len:P.len,pts,breed:breed*S,at(s,zij,o){P.at(s,o);const f=min(n-1.001,max(0,P.len?s/P.len*(n-1):0)),i=f|0;o.y=pts[i].y+(pts[i+1].y-pts[i].y)*(f-i);o.x-=o.dz*zij;o.z+=o.dx*zij;o.helling=D[i][2];o.y+=max(0,abs(zij)/w-.45)*.5*S;return o}}};

WB.loipe=function({pts,height,scale:S=1,lift=.3,kaal=false}){const G=new THREE.Group(),rows=[],R=(o,u,c)=>rows.push([o*S,u*S,c]),SP=0x6f9fd8;// twee klassieke sporen aan elke kant, in het midden een vlakke baan
 R(-3.1,-.5,SNOW);R(-2.4,.22,SNOW);R(-2.0,.12,SNOW2);R(-1.62,.12,SP);R(-1.4,.02,SNOW2);R(-1.12,.12,SP);R(-.9,.02,SNOW2);R(-.66,.12,0xffffff);R(.66,.12,SNOW2);R(.9,.12,SP);R(1.12,.02,SNOW2);R(1.4,.12,SP);R(1.62,.02,SNOW2);R(2.0,.12,SNOW);R(2.4,.22,SNOW);R(3.1,-.5,SNOW);
 const m=new THREE.Mesh(WB.merge(WB.sweep({pts,height,rows,lift,taper:0})),body);m.receiveShadow=true;G.add(m);const D=richting(pts),L=[],P=pad(pts),o={};
 for(let s=6*S,i=0;s<P.len-3*S&&!kaal;s+=13*S,i++){P.at(s,o);const k=i%2?1:-1,x=o.x-o.dz*2.9*S*k,z=o.z+o.dx*2.9*S*k,y=height(x,z);L.push({g:CY(.07*S,.07*S,2*S,6),c:GROEN,p:[x,y+.9*S,z]},{g:CY(.32*S,.32*S,.1*S,14).rotateX(PI/2).rotateY(atan2(o.dx,o.dz)),c:0xffffff,p:[x,y+2*S,z]},{g:CY(.23*S,.23*S,.13*S,14).rotateX(PI/2).rotateY(atan2(o.dx,o.dz)),c:GROEN,p:[x,y+2*S,z]})}
 const p=pts[2];if(!kaal)poort(G,L,new V(p.x,height(p.x,p.z)+lift,p.z),D[2],S,3,'LANGLAUF',GROEN);maak(G,L);
 return {group:G,len:P.len,at:(s,o)=>P.at(s,o),pts}};

WB.halfpipe=function({a,b,height,breed=17,wand=4.6,scale:S=1,kaal=false}){const len=hypot(b.x-a.x,b.z-a.z),n=Math.ceil(len/1.5),pts=[],G=new THREE.Group(),w=breed/2,vl=w*.42,r=w-vl;for(let i=0;i<=n;i++)pts.push(a.clone().lerp(b,i/n));const D=richting(pts),N=9;
 const hoog=z=>{const q=min(1,max(0,(abs(z)-vl)/r));return wand*(1-Math.sqrt(1-q*q*.985))/(1-Math.sqrt(.015))};// vlakke bodem en ronde wanden die bijna recht eindigen
 const L=trek(pts,D,()=>{const R=[[-w-9,'grond',SNOW],[-w-2.6,wand+.15,SNOW2],[-w-.35,wand+.1,0x2b7de0]];for(let i=0;i<=N;i++){const z=-w+r*i/N;R.push([z,hoog(z),i===N?0xffffff:i===4?0x5f9fe0:0xc4dcf5])}for(let i=0;i<=N;i++){const z=vl+r*i/N;R.push([z,hoog(z),i===N?0x2b7de0:i===4?0x5f9fe0:0xc4dcf5])}R.push([w+.35,wand+.1,SNOW2],[w+2.6,wand+.15,SNOW],[w+9,'grond',SNOW]);return R},height);
 for(let i=2;i<pts.length&&!kaal;i+=5)for(const k of [-1,1]){const x=pts[i].x-D[i][1]*(w+2.2)*k,z=pts[i].z+D[i][0]*(w+2.2)*k;L.push({g:CY(.06*S,.06*S,2*S,6),c:WOOD,p:[x,pts[i].y+wand+1*S,z]},{g:BX(.05*S,.5*S,.85*S).rotateY(atan2(D[i][0],D[i][1])),c:i%2?PAARS:0xffc53d,p:[x+D[i][0]*.45*S,pts[i].y+wand+1.7*S,z+D[i][1]*.45*S]})}
 if(!kaal)poort(G,L,new V(pts[0].x,pts[0].y+.4,pts[0].z),D[0],S,w/S*.72,'HALFPIPE',PAARS);maak(G,L);
 return {group:G,len,breed,wand,pts,hoog,at(s,zij,o){const f=min(n-.001,max(0,s/len*n)),i=f|0,d=D[i];o.x=pts[i].x+(pts[i+1].x-pts[i].x)*(f-i)-d[1]*zij;o.z=pts[i].z+(pts[i+1].z-pts[i].z)*(f-i)+d[0]*zij;o.y=pts[i].y+(pts[i+1].y-pts[i].y)*(f-i)+hoog(zij);o.dx=d[0];o.dz=d[1];o.helling=d[2];return o}}};
})();
