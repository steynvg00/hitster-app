// @ts-nocheck: letterlijk uit het console-artifact (intro/hunt/), niet hier aanpassen
// Winternacht om het bord: hemel met noorderlicht, bergen, dorp, sparren en vallende sneeuw.
//   const d=maakDecor(); scene.add(d.group);  per beeld: d.update(dt,noorderlicht 0..1)
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GROND,ruis} from './bord.js';
const C=s=>new THREE.Color(s),ss=THREE.MathUtils.smoothstep;let zaad=11;const rnd=()=>(zaad=(zaad*16807)%2147483647)/2147483647,tus=(a,b)=>a+rnd()*(b-a);
const fbm=(x,y)=>ruis(x,y)*.55+ruis(x*2.1+7,y*2.1)*.28+ruis(x*4.3,y*4.3+3)*.17;
export const hoogte=(x,z)=>{const r=Math.hypot(x,z),d=(ruis(x*.11+5,z*.11)-.5)*1.1*ss(r,8,18)+(ruis(x*.4,z*.4)-.5)*.16,h=ss(r,36,60)*(3+7*fbm(x*.05+3,z*.05)),b=ss(r,66,112),rug=1-Math.abs(2*fbm(x*.032+20,z*.032+4)-1);return GROND+d+h+b*(2+19*Math.pow(rug,2)+2.5*ruis(x*.13,z*.13))};
const verf=(g,k)=>{const c=C(k),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');return g.index?g.toNonIndexed():g};
export function maakDecor(){
  zaad=11;const group=new THREE.Group();group.name='decor';const U={uT:{value:0},uA:{value:1}};
  // hemel
  const hemel=new THREE.Mesh(new THREE.SphereGeometry(190,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform float uT,uA;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 v=normalize(d);float a=atan(v.x,-v.z),y=asin(clamp(v.y,-1.,1.));
      vec3 c=mix(vec3(.060,.030,.115),vec3(.014,.014,.062),smoothstep(.02,.34,y));c=mix(c,vec3(.004,.007,.026),smoothstep(.3,.95,y));
      vec2 g=vec2(a*46.*cos(y),y*46.),q=floor(g);float s=h(q);if(s>.955){vec2 o=fract(g)-.5-(vec2(h(q+3.),h(q+9.))-.5)*.6;c+=vec3(.75,.85,1.)*smoothstep(.085,.0,length(o))*(s-.955)*22.*(.7+.3*sin(uT*2.+s*900.))*smoothstep(.03,.2,y);}
      vec3 licht=vec3(0.);for(int i=0;i<3;i++){float f=float(i),b=.235+f*.085+.075*sin(a*(1.9+f*.6)+f*2.1+uT*.05)+.045*sin(a*4.3-uT*.09+f),e=y-b,st=n(vec2(a*(26.+f*9.)+sin(y*9.+uT*.2)*.5+uT*.25,f*7.+uT*.12)),br=n(vec2(a*2.3+f*5.-uT*.06,f));
        float I=smoothstep(-.018,.02,e)*exp(-max(e,0.)*(9.-4.*st))*(.3+.9*st)*smoothstep(.22,.75,br);licht+=mix(vec3(.05,.72,.36),mix(vec3(.04,.5,.75),vec3(.38,.12,.62),smoothstep(.08,.26,e)),smoothstep(.0,.16,e)+f*.12)*I*(.62-f*.12);}
      c+=licht*uA;
      vec3 mz=normalize(vec3(.47,.3,-1.));vec3 mx=normalize(cross(mz,vec3(0,1,0))),my=cross(mx,mz);vec2 m=vec2(dot(v,mx),dot(v,my))/.03;if(dot(v,mz)>0.){float r=length(m);c+=vec3(1.,.95,.82)*(smoothstep(1.04,.96,r)*smoothstep(.92,1.02,length(m-vec2(-.42,.2)))*.95+.05*exp(-r*.55));}
      gl_FragColor=vec4(c,1.);}`}));group.add(hemel);
  // land: sneeuwveld, beboste heuvels, bergen
  const na=300,R=[];for(let r=0;r<44;r+=1.1)R.push(r);for(let r=44;r<150;r+=2.3)R.push(r);const p=[],ix=[];for(const r of R)for(let i=0;i<=na;i++){const a=i/na*Math.PI*2,q=r+(r>44?(ruis(i*.9,r)-.5)*2*Math.min(1,Math.min(i,na-i)/6):0),x=Math.sin(a)*q,z=Math.cos(a)*q;p.push(x,hoogte(x,z),z)}
  for(let j=0;j<R.length-1;j++)for(let i=0;i<na;i++){const a=j*(na+1)+i,b=a+na+1;ix.push(a,b,a+1,b,b+1,a+1)}
  let lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(p,3));lg.setIndex(ix);
  const glad=lg.clone();glad.computeVertexNormals();
  const maakLand=(g,bin)=>{const P=g.attributes.position,Nn=g.attributes.normal,c=new Float32Array(P.count*3),k=C('#fff'),L=new THREE.Vector3(-.55,.55,.62).normalize(),W=C('#8fa6d8'),S=C('#2b3763'),B=C('#16203f'),H=C('#1a2549'),Z=C('#dbe7ff');
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),r=Math.hypot(x,z),li=Math.max(0,Nn.getX(i)*L.x+Nn.getY(i)*L.y+Nn.getZ(i)*L.z);
      if(bin)k.copy(Z);else{const sneeuwig=ss(y+Nn.getY(i)*9+6*ruis(x*.15,z*.15),4,11);k.copy(B).lerp(C('#3b4a7c'),li*.6);k.lerp(S.clone().lerp(W,Math.pow(li,1.4)*1.15),sneeuwig);k.lerp(H,.62*(1-ss(y,-4,20)))}c.set([k.r,k.g,k.b],i*3)}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
  const binnen=R.findIndex(r=>r>42),deel=(a,b)=>ix.slice(a*na*6,b*na*6);
  const g1=glad.clone();g1.setIndex(deel(0,binnen));const veld=new THREE.Mesh(maakLand(g1,true),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));veld.receiveShadow=true;veld.name='sneeuwveld';group.add(veld);
  // het veld loopt donker weg naar de heuvels
  {const c=g1.attributes.color,P=g1.attributes.position;for(let i=0;i<P.count;i++){const f=1-.72*ss(Math.hypot(P.getX(i),P.getZ(i)),14,42);c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*(f*.9+.1))}}
  const g2=new THREE.BufferGeometry();g2.setAttribute('position',lg.attributes.position);g2.setIndex(deel(binnen,R.length-1));const g3=g2.toNonIndexed();g3.computeVertexNormals();
  const ver=new THREE.Mesh(maakLand(g3,false),new THREE.MeshBasicMaterial({vertexColors:true}));ver.name='bergen';group.add(ver);
  // ronde sparren met sneeuw, zelfde vorm als in de Winterberg-wereld
  const kegel=(r,h,y)=>new THREE.LatheGeometry([[r*.9,-h/2+.02],[r*.94,-h/2],[r,-h/2+.05*h],[r*.97,-h/2+.12*h],[r*.72,-h/2+.33*h],[r*.42,-h/2+.62*h],[r*.16,-h/2+.87*h],[0,h/2]].map(q=>new THREE.Vector2(...q)),18).translate(0,y,0),T=[verf(new THREE.CylinderGeometry(.28,.38,1.2,9).translate(0,.6,0),'#4a2f22')];
  [[1.95,2.9,2.3,'#0b4a48'],[1.5,2.45,3.6,'#0e5a50'],[1,1.95,4.8,'#13695c']].forEach(([r,h,y,c],i)=>{T.push(verf(kegel(r,h,y),c));if(i<2)T.push(verf(kegel(r*.82,h*.72,y+h*.165),'#dfeaff'))});T.push(verf(kegel(.72,1.35,5.17),'#eef4ff'));
  const plek=[[-10.4,-2.6,.78],[10.6,-3,.86],[-13.6,-5,1.12],[13.9,-6,1.05],[-9,-8,.85],[9.3,-9,.95],[-17,-3,1.1],[17.2,-3.5,1.2]];while(plek.length<90){const a=rnd()*6.283,r=tus(17,41),x=Math.sin(a)*r,z=Math.cos(a)*r;if(z>-2&&(r<30||Math.abs(x)<z*.8))continue;if(z<0&&z>-31&&Math.abs(x)<27&&Math.abs(x)>7&&r<33)continue;plek.push([x,z,tus(.8,1.5)])}
  const bomen=new THREE.InstancedMesh(mergeGeometries(T),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),plek.length),o=new THREE.Object3D();plek.forEach(([x,z,s],i)=>{o.position.set(x,hoogte(x,z)-.15,z);o.scale.setScalar(s);o.rotation.set(0,rnd()*6,0);o.updateMatrix();bomen.setMatrixAt(i,o.matrix);bomen.setColorAt(i,C('#fff').multiplyScalar(1-.55*ss(Math.hypot(x,z),14,40)))});bomen.castShadow=true;bomen.name='sparren';group.add(bomen);
  // vakwerkhuisjes met licht achter de ramen
  const doek=f=>{const c=document.createElement('canvas');c.width=c.height=256;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t},ramen=[[36,150],[104,150],[176,150],[70,78],[142,78],[108,24]];
  const gevel=doek(g=>{g.fillStyle='#33384f';g.fillRect(0,0,256,256);g.fillStyle='#a26a44';g.fillRect(0,0,256,126);g.strokeStyle='#38211a';g.lineWidth=10;for(const y of[4,66,126]){g.beginPath();g.moveTo(0,y);g.lineTo(256,y);g.stroke()}for(let x=5;x<260;x+=49){g.beginPath();g.moveTo(x,0);g.lineTo(x,126);g.stroke()}g.lineWidth=7;for(const[a,b]of[[5,54],[251,202]]){g.beginPath();g.moveTo(a,66);g.lineTo(b,126);g.stroke()}g.fillStyle='#4a2a1c';g.fillRect(220,178,30,78);for(const[x,y]of ramen){g.fillStyle='#5a3a26';g.fillRect(x-4,y-4,44,50);g.fillStyle='#ffd58a';g.fillRect(x,y,36,42)}});
  const gloed=doek(g=>{g.fillStyle='#000';g.fillRect(0,0,256,256);for(const[x,y]of ramen){const q=g.createRadialGradient(x+18,y+26,3,x+18,y+26,34);q.addColorStop(0,'#ffcf7a');q.addColorStop(1,'#d97a28');g.fillStyle=q;g.fillRect(x,y,36,42);g.fillStyle='#2a140a';g.fillRect(x+16.5,y,3,42);g.fillRect(x,y+18,36,3)}});
  const muur=[],dak=[],steen=[];for(const[x,z,s,r]of[[-15.5,-12,1.15,.5],[-21.5,-17,1.35,.35],[-11.5,-21,1.1,.15],[15.2,-13,1.2,-.5],[21.8,-16,1.3,-.4],[12,-22,1.15,-.12],[-4.2,-25,1.1,.1],[4.4,-26,1.2,-.2],[-28,-24,1.4,.6],[28.5,-25,1.4,-.6]]){const b=2.2,h=3,n=5.1,l=4.6,M=new THREE.Matrix4().makeRotationY(r).scale(new THREE.Vector3(s,s,s)).setPosition(x,hoogte(x,z)-.3,z);
    const sh=new THREE.Shape([[-b,0],[b,0],[b,h],[0,n],[-b,h]].map(q=>new THREE.Vector2(...q))),g=new THREE.ExtrudeGeometry(sh,{depth:l,bevelEnabled:false}).translate(0,0,-l/2),P=g.attributes.position,Nn=g.attributes.normal;for(let i=0;i<P.count;i++)g.attributes.uv.setXY(i,Math.abs(Nn.getX(i))>.6?P.getZ(i)/l+.5:P.getX(i)/(2*b)+.5,P.getY(i)/n);muur.push(g.applyMatrix4(M));
    const k=(n-h)/b,y=q=>n-k*Math.abs(q),e=b+.5,d=new THREE.Shape([[-e,y(e)-.05],[0,n-.05],[e,y(e)-.05],[e+.05,y(e)+.25],[1.2,y(1.2)+.5],[0,n+.42],[-1.2,y(1.2)+.5],[-e-.05,y(e)+.25]].map(q=>new THREE.Vector2(...q)));dak.push(new THREE.ExtrudeGeometry(d,{depth:l+.5,bevelEnabled:true,bevelSize:.1,bevelThickness:.14,bevelSegments:3}).translate(0,0,-l/2-.25).applyMatrix4(M));steen.push(new THREE.BoxGeometry(.55,1.5,.55).translate(1.1,n+.1,-.8).applyMatrix4(M))}
  const huis=(g,m,n)=>{const q=new THREE.Mesh(mergeGeometries(g),m);q.name=n;q.castShadow=true;group.add(q)};huis(muur,new THREE.MeshStandardMaterial({map:gevel,emissiveMap:gloed,emissive:'#fff',emissiveIntensity:1.1,roughness:.9}),'huizen');huis(dak,new THREE.MeshStandardMaterial({color:'#aebfe6',roughness:.9}),'daken');huis(steen,new THREE.MeshStandardMaterial({color:'#4a3230',roughness:.9}),'schoorstenen');
  // vallende sneeuw
  const n=2600,q=new Float32Array(n*3),w=new Float32Array(n*2);for(let i=0;i<n;i++){q.set([rnd(),rnd(),rnd()],i*3);w.set([tus(.025,.075),rnd()],i*2)}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(q,3));sg.setAttribute('w',new THREE.BufferAttribute(w,2));
  const uS={uT:U.uT,uH:{value:800}},vlokken=new THREE.Points(sg,new THREE.ShaderMaterial({uniforms:uS,transparent:true,depthWrite:false,vertexShader:`attribute vec2 w;uniform float uT,uH;varying float a;void main(){vec3 p=fract(position+vec3(uT*.012+.01*sin(uT*.6+w.y*30.),-uT*(.028+w.y*.03),.006*sin(uT*.5+w.y*50.)));p=vec3(p.x*44.-22.,p.y*19.-6.6,p.z*34.-15.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float s=w.x*uH*projectionMatrix[1][1]/-m.z;a=smoothstep(1.2,3.,-m.z)*min(1.,s*.7);gl_PointSize=clamp(s,1.5,uH*.02);}`,fragmentShader:'varying float a;void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;gl_FragColor=vec4(.6,.72,.95,a*(1.-d)*.75);}'}));vlokken.frustumCulled=false;vlokken.name='sneeuwval';group.add(vlokken);
  return{group,hoogte(px){uS.uH.value=px},update(dt,a=1){U.uT.value+=dt;U.uA.value=a}};
}
// donkere nachtomgeving met een paar warme vlakken, voor de glans op goud en glas
export function nachtstudio(R){const s=new THREE.Scene(),b=(k,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:C(k).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30,16,12),new THREE.MeshBasicMaterial({color:'#141a38',side:1})));b('#ffd9a0',5,-8,8,9,7,2.5);b('#a9c4ff',3.4,10,6,6,4,7);b('#ffc98a',1.6,0,-9,9,15,2.5);b('#7fb2ff',1.3,0,8,-10,16,3);b('#8fa8ff',1,0,3,14,18,2);
  const p=new THREE.PMREMGenerator(R),t=p.fromScene(s,.04).texture;p.dispose();return t}
