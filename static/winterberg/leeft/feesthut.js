// De grote feesthut: berghut met veel terras, podium, lichtslingers en lichtbundels die je van ver ziet.
//   const h = WB.feesthut({scale:1, naam:'FEESTHÜTTE'});  scene.add(h.group);  h.update(dt,tijd,nacht,{smoke},energie);
// Voorkant is +z, de grond ligt op y=0. energie 0..1 laat licht en speakers harder meedoen.
// h.podium = plek van de zanger, h.dans / h.zit / h.sta = plekken voor publiek als [x,y,z,draai].
// Nodig: three.js r147, RoundedBoxGeometry, mensen.js, liften.js, voertuigen.js (WB.sign), gebouwen.js.
(function(){
const {PI,sin,cos,max,min,abs}=Math,TAU=PI*2,V=THREE.Vector3;
WB.feesthut=function(o={}){
 const {PL,BEAM,SNOW,STONE,STONE2,LOG,LOG2,WOOD,WOODD,GREEN,RED,GOLD,RB,BX,CY,SP,mat,gable,roof,win,door,lantern,chimney,table}=WB.bouwdoos;
 const g=new THREE.Group(),B=[],W=[],S=o.scale||1,add=(q,c,p,r)=>B.push({g:q,c,p,r});
 const b=.9,w=18,d=11,z0=-d/2,h1=3.3,h2=2.8,rh=4.6,top=b+h1+h2,TW=30,TD=17;
 // sokkel en huis: onder steen en pleister, boven hout
 add(RB(w+.5,b+1.4,d+.5,.1),STONE,[0,b/2-.7,z0]);add(BX(w,h1,d),PL,[0,b+h1/2,z0]);add(BX(w+.15,h2,d+.15),LOG2,[0,b+h1+h2/2,z0]);
 for(let i=0;i<9;i++){const y=b+h1+.17+i*.31,c=i%2?LOG:0x8a572a;for(const s of [1,-1]){add(BX(w+.3,.27,.12),c,[0,y,z0+s*(d/2+.09)]);add(BX(.12,.27,d+.3),c,[s*(w/2+.1),y,z0])}}
 add(gable(w,rh,d),LOG2,[0,top,z0]);for(const s of [1,-1])for(let i=0;i<31;i++){const x=-w/2+.6+i*.56,H=rh*(1-abs(x)/(w/2))-.06;if(H>.15)add(BX(.46,H,.1),i%2?LOG:0x8a572a,[x,top+H/2,z0+s*(d/2+.06)])}
 roof(B,w,rh,d,top,{m:mat(0,0,z0),over:1.5,c:0x4a3427,trim:WOODD});
 for(const x of [-w/2,-w/4,w/4,w/2])add(RB(.32,h1,.3,.05),WOODD,[x,b+h1/2,.06]);add(RB(w+.4,.34,.34,.06),WOODD,[0,b+h1,.08]);
 // ramen: groot onder, met luiken boven
 for(const x of [-6.6,6.6])for(const k of [-1.05,1.05])win(B,W,x+k,b+1.75,.06,0,1.75,2.1,{f:0xf3e6cf});for(const x of [-3.2,3.2])win(B,W,x,b+1.75,.06,0,1.3,2.1,{f:0xf3e6cf});
 for(const x of [-7,-4.6,-2.2,2.2,4.6,7])win(B,W,x,b+h1+1.45,.18,0,.95,1.25,{s:RED,f:0xf3e6cf});win(B,W,0,b+h1+1.35,.18,0,1.5,1.7,{f:0xf3e6cf});
 for(const x of [-2.1,0,2.1])win(B,W,x,top+1.35,.14,0,1.1,1.2,{s:x?GREEN:0,f:0xf3e6cf});
 for(const s of [1,-1])for(const z of [-2.2,-5.5,-8.8]){win(B,W,s*(w/2+.08),b+1.75,z,s*PI/2,1.5,1.6,{f:0xf3e6cf});win(B,W,s*(w/2+.2),b+h1+1.45,z,s*PI/2,.95,1.2,{s:RED,f:0xf3e6cf})}
 for(const x of [-6,-2,2,6])win(B,W,x,b+1.75,-d-.06,PI,1.2,1.4,{f:0xf3e6cf});
 door(B,W,-.65,b,.1,0,RED);door(B,W,.65,b,.1,0,RED);for(const x of [-1.7,1.7])lantern(B,W,x,b+2.3,.42);
 // balkon met bloembakken
 const by=b+h1+.05;add(RB(w+1.2,.18,1.7,.05),WOOD,[0,by,.85]);for(let i=0;i<=20;i++)add(RB(.12,.95,.12,.03),WOODD,[-w/2-.5+i*(w+1)/20,by+.5,1.6]);for(let i=0;i<40;i++)add(BX(.24,.62,.05),i%2?0xa5713f:0x8a572a,[-w/2-.38+i*(w+.76)/39,by+.52,1.6]);add(RB(w+1.2,.12,.22,.04),WOODD,[0,by+.98,1.6]);add(RB(w+1.1,.1,.26,.05),SNOW,[0,by+1.08,1.6]);
 for(const x of [-w/2-.3,-w/4,w/4,w/2+.3])add(RB(.24,h1,.24,.04),WOODD,[x,b+h1/2,1.45]);
 for(let k=0;k<6;k++){const x=-7.5+k*3;add(RB(1.9,.24,.3,.05),WOOD,[x,by+.72,1.83]);for(let i=0;i<8;i++)add(SP(.13,7,5),i%3?RED:0xffffff,[x-.8+i*.23,by+.92,1.85])}
 chimney(B,-5.2,top+1.4,-7.6,3.0);chimney(B,5.6,top+1.2,-6,2.6);
 // terras op palen
 add(BX(TW,b-.05,TD),0x5d4029,[0,(b-.1)/2,TD/2]);for(let i=0;i<34;i++)add(BX(TW+.3,.07,.47),i%2?0xa5713f:0x986434,[0,b-.02,.3+i*.5]);
 const rail=(x,z,L,ry)=>{const m=mat(x,b,z,ry),n=Math.max(2,Math.round(L/1.9));for(let i=0;i<=n;i++)B.push({g:RB(.16,1.05,.16,.03),c:WOODD,p:[-L/2+i*L/n,.5,0],m});for(const y of [.45,.88])B.push({g:RB(L,.11,.1,.03),c:WOOD,p:[0,y,0],m});B.push({g:RB(L,.1,.22,.05),c:SNOW,p:[0,1.06,0],m})};
 for(const s of [1,-1]){rail(s*(TW/4+1.35),TD,TW/2-2.7,0);rail(s*TW/2,TD/2+.2,TD-.4,PI/2)}for(let i=0;i<4;i++)add(RB(5,.24,.42,.04),i%2?0x986434:0xa5713f,[0,b-.2-i*.24,TD+.25+i*.38]);
 // tafels: lange rijen links en rechts, midden vrij om te dansen
 const zit=[],T=[];for(const x of [-12.2,-9.1,-6,6,9.1,12.2])for(const z of [5.6,9.3,13]){table(T,x,z,PI/2);for(const s of [1,-1])for(const k of [-.55,.45])zit.push([x+s*.62,b+.5,z+k,-s*PI/2])}for(const x of [-2.4,2.4]){table(T,x,14.2,PI/2);for(const s of [1,-1])for(const k of [-.5,.5])zit.push([x+s*.62,b+.5,14.2+k,-s*PI/2])}
 for(const q of T)B.push({...q,m:mat(0,b,0).multiply(q.m)});
 // buitenbar links, vuurkorven
 const bar=mat(-12.2,b,2.1);for(const [q,c,p] of [[RB(4,1.1,.8,.06),0x8f3f2a,[0,.55,.8]],[RB(4.3,.1,1,.03),0xd9a05a,[0,1.12,.8]],[RB(4.6,.16,2.6,.05),0xb8312b,[0,2.75,.2]],[RB(4.5,.2,2.5,.1),SNOW,[0,2.9,.2]]])B.push({g:q,c,p,m:bar});for(const s of [1,-1])B.push({g:RB(.14,2.7,.14,.03),c:WOODD,p:[s*2,1.35,1.2],m:bar});W.push({g:BX(3.7,.06,.04),p:[0,.95,1.22],m:bar});for(const x of [-.8,0,.8])B.push({g:CY(.03,.03,.42,8),c:GOLD,p:[x,1.35,.7],m:bar},{g:CY(.07,.05,.17,8),c:0xf2b53a,p:[x+.35,1.24,.95],m:bar});
 const vuur=[[-14,16],[14,16],[12.2,2.4]].map(([x,z])=>{add(CY(.62,.4,.5,12),0x3a3f4d,[x,b+.5,z]);add(CY(.12,.2,.35,8),0x2b3044,[x,b+.18,z]);for(let i=0;i<3;i++)add(CY(.07,.07,.9,6),0x5a3520,[x,b+.78,z],[PI/2-.2,i*1.05,0]);return [x,b+.85,z]});
 // podium met speakers en boog
 const px=0,pz=3.6,ph=b+.75;add(RB(7,.75,3,.05),0x3a2a3f,[px,b+.37,pz]);add(RB(7.1,.1,3.1,.03),0xc98a48,[px,ph,pz]);W.push({g:BX(6.8,.08,.04),p:[px,b+.62,pz+1.53]},{g:BX(6.8,.08,.04),p:[px,b+.14,pz+1.53]});
 for(const s of [1,-1]){add(RB(.18,5.4,.18,.04),0x2b3044,[s*3.7,b+2.7,pz+1.1]);for(let i=0;i<9;i++)add(BX(.4,.05,.05),0x7f8ba3,[s*3.7,b+.5+i*.55,pz+1.1],[0,0,i%2?.6:-.6])}
 const spk=[];for(const s of [1,-1])for(const k of [0,1]){const q=new THREE.Group(),M=(L,p)=>{const m=new THREE.Mesh(WB.merge(L),WB.liftMaterials.body);if(p)m.position.set(...p);m.castShadow=true;q.add(m);return m};M([{g:RB(1.35,1.3,1.1,.06),c:0x20222e,p:[0,.65,0]}]);spk.push(M([{g:CY(.48,.48,.06,20),c:0x6a7288,r:[PI/2,0,0]},{g:CY(.4,.2,.08,20),c:0x11131c,r:[PI/2,0,0],p:[0,0,.02]},{g:SP(.14),c:0x9aa3b8,p:[0,0,.05]}],[0,.65,.56]));q.position.set(s*4.9,b+k*1.32,pz+.4);q.rotation.y=-s*.22;g.add(q)}
 // naam op de gevel boven het podium
 add(RB(9.6,1.75,.16,.06),0x1a1230,[0,b+5.35,pz+1.1]);for(const y of [-.88,.88])W.push({g:BX(9.7,.09,.2),p:[0,b+5.35+y,pz+1.12]});add(RB(9.8,.16,.45,.07),SNOW,[0,b+6.32,pz+1.1]);
 const naam=WB.sign(o.naam||'FEESTHÜTTE',{w:9.2,h:1.55,bg:'#1a1230',fg:'#ffd76a',font:'900 74px "Alegreya Sans",system-ui,sans-serif'});naam.position.set(0,b+5.35,pz+1.2);g.add(naam);
 const bol=new THREE.Mesh(new THREE.IcosahedronGeometry(.62,2),new THREE.MeshStandardMaterial({color:0xdfe8ff,emissive:0x55608a,metalness:.55,roughness:.2,flatShading:true}));bol.position.set(0,b+3.75,pz+1.1);g.add(bol);add(CY(.02,.02,.5,6),0x4a4f5e,[0,b+4.4,pz+1.1]);
 // slingers van het balkon over het hele terras
 const pt=[],pal=[0xff3b5c,0xffd23f,0x2fe08a,0x35b6ff,0xc46bff].map(c=>new THREE.Color(c)),lijn=(a,c,n,zak)=>{for(let i=0;i<=n;i++){const t=i/n;pt.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-sin(t*PI)*zak,a[2]+(c[2]-a[2])*t])}};
 const py=b+4.4;for(const x of [-14.6,-7.3,0,7.3,14.6]){if(x)add(CY(.08,.1,4.6,8),WOODD,[x,b+2.3,TD-.3]);if(x)lijn([x*.62,by+1.9,1.7],[x,py,TD-.3],26,1.1)}for(const [x,X] of [[-14.6,-7.3],[-7.3,7.3],[7.3,14.6]])lijn([x,py,TD-.3],[X,py,TD-.3],X-x>10?24:13,.8);for(const s of [1,-1]){const L=26;for(let i=0;i<=L;i++){const t=i/L;pt.push([s*(w/2+1.3)*(1-t),top-.9+(rh+1.05)*t,1.55])}}
 const lamp=new THREE.InstancedMesh(SP(.13,8,6),new THREE.MeshBasicMaterial({toneMapped:false}),pt.length),m4=new THREE.Matrix4();pt.forEach((p,i)=>{lamp.setMatrixAt(i,m4.makeTranslation(...p));lamp.setColorAt(i,pal[i%5])});g.add(lamp);
 // lichtbundels: van ver te zien
 const bun=[];for(let i=0;i<4;i++){const q=new THREE.CylinderGeometry(5.5,.35,95,20,1,true).translate(0,47.5,0),m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{c:{value:pal[[3,4,0,1][i]].clone()},k:{value:.3}},vertexShader:'varying float h;varying vec3 n,e;void main(){h=position.y/95.;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;uniform float k;varying float h;varying vec3 n,e;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),1.6);gl_FragColor=vec4(c*f*k*pow(1.-h,1.5),1.);}'}),x=new THREE.Mesh(q,m);x.position.set([-7,7,-3,3][i],top+(abs([-7,7,-3,3][i])>5?.4:2.6),-3.5);x.rotation.order='YXZ';g.add(x);bun.push(x)}
 const gloed=[[0,b+5,8,0xffb45a,2.4,30],[0,b+3.2,pz+3,0xff8ad0,1.1,13]].map(([x,y,z,c,i,r])=>{const l=new THREE.PointLight(c,i,r,1.6);l.position.set(x,y,z);l.userData.i=i;g.add(l);return l});
 const mk=(L,m,s)=>{const q=new THREE.Mesh(WB.merge(L),m);q.castShadow=q.receiveShadow=s;g.add(q);return q};mk(B,WB.liftMaterials.body,true);mk(W,o.windowMaterial||WB.liftMaterials.window,false);g.scale.setScalar(S);
 const dans=[];for(let r=0;r<4;r++)for(let i=0;i<7-r%2;i++)dans.push([(i-(6-r%2)/2)*1.25,b+.02,7+r*1.35,PI]);
 const sta=[[-10.8,b+.02,4.1,PI],[-12.4,b+.02,4.2,PI],[-13.6,b+.02,4.1,PI-.3],[11,b+.02,3.2,.8],[13.4,b+.02,3.3,-.8],[-6.5,by+.1,1,0],[-4,by+.1,1,0],[4.4,by+.1,1,0],[7,by+.1,1,0],[-1,by+.1,1,0],[1.2,by+.1,1,0]];
 const wp=new V(),c=new THREE.Color();let em=0,f0=-1;
 return {type:'feesthut',group:g,podium:[px,ph+.05,pz+.5,0],dans,zit,sta,vuur,smoke:[[-5.2,top+4.6,-7.6],[5.6,top+4,-6]],door:[0,b,1],r:19*S,height:(top+rh)*S,scale:S,bundels:bun,
  world(p,out=wp){return out.set(p[0],p[1],p[2]).applyMatrix4(g.matrixWorld)},
  update(dt,t,nacht=true,fx,en=.5){const f=t*(3+en*4)|0;if(f!==f0){f0=f;for(let i=0;i<lamp.count;i++)lamp.setColorAt(i,c.copy(pal[(i+f)%5]).multiplyScalar((i+f)%3?1.15:.5));lamp.instanceColor.needsUpdate=true}
   bol.rotation.y=t*.8;const q=1+max(0,sin(t*TAU*2))**4*(.05+.16*en);for(const s of spk)s.scale.set(q,q,1);
   bun.forEach((x,i)=>{const s=i%2?1:-1;x.rotation.set(sin(t*.31+i*1.7)*.28+.1,0,s*(.16+(i>1?.2:0))+sin(t*.43+i)*.22);x.material.uniforms.k.value=(nacht?.34:.08)*(.75+en*.7);x.visible=o.bundels!==false});
   for(const l of gloed)l.intensity=nacht?l.userData.i*(.8+en*.4):0;
   if(fx&&fx.smoke){em+=dt*4;while(em>1){em--;for(const s of this.smoke){this.world(s);fx.smoke.emit({x:wp.x,y:wp.y,z:wp.z,vx:.6+Math.random()*.4,vy:1.1*S,vz:(Math.random()-.5)*.3,c:[.36,.36,.42],s:.6*S,grow:2.6*S,a:.3,life:4})}}}
   if(fx&&fx.fire)for(const s of vuur)if(Math.random()<dt*26){this.world(s);fx.fire.emit({x:wp.x+(Math.random()-.5)*.5,y:wp.y,z:wp.z+(Math.random()-.5)*.5,vy:1.5+Math.random(),c:[1,.45+Math.random()*.25,.12],s:.75,grow:-.45,a:.8,life:.6})}}}};
})();
