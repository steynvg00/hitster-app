// Winterberg-personen: één skelet, alle bewegingen vooraf berekend in een textuur, elke soort in één teken-opdracht.
// 1 eenheid = 1 meter, een volwassene is ongeveer 1,7 hoog, kijkt naar +z en staat met de voeten op y=0.
//   const volk = WB.crowd(scene);
//   per beeld:  volk.begin(camera); volk.put('skier',x,y,z,draai,schaal,'ride',u,look); ...; volk.end();
// u loopt van 0 tot 1 door de beweging. WB.at(soort,beweging,seconden) rekent tijd om naar u.
// Nodig: three.js r147 (WebGL2).
window.WB=window.WB||{};
(function(){
const V=THREE.Vector3,M4=THREE.Matrix4,Q=THREE.Quaternion,E=THREE.Euler;
const sin=Math.sin,cos=Math.cos,PI=Math.PI,TAU=PI*2,abs=Math.abs,max=Math.max,min=Math.min;
const smooth=t=>t*t*(3-2*t);

/* ---------- geometrie samenvoegen ---------- */
// part: {g,c(kleur),b(bot),s(kleurvak),f(optie),p,r,k(schaal)}
const SLOT={vast:0,jas:1,broek:2,muts:3,huid:4,spul:5,licht:6};
WB.merge=function(parts,people){const pos=[],nor=[],col=[],inf=[],c=new THREE.Color(),o=new THREE.Object3D();
 for(const q of parts){const g=q.g.index?q.g.toNonIndexed():q.g.clone();o.position.set(...(q.p||[0,0,0]));o.rotation.set(...(q.r||[0,0,0]));const k=q.k||1;Array.isArray(k)?o.scale.set(...k):o.scale.setScalar(k);o.updateMatrix();
  g.applyMatrix4(q.m?q.m.clone().multiply(o.matrix):o.matrix);c.set(q.c===undefined?0xffffff:q.c);const P=g.attributes.position,N=g.attributes.normal,v=[0,1,2].map(()=>new V()),e=new V(),h=new V();
  for(let i=0;i<P.count;i++){if(i%3===0){// platte driehoekjes (kegelpunten, polen van bollen) overslaan
    v.forEach((w,j)=>w.fromBufferAttribute(P,i+j));if(e.subVectors(v[1],v[0]).cross(h.subVectors(v[2],v[0])).lengthSq()<1e-14){i+=2;continue}}
   pos.push(P.getX(i),P.getY(i),P.getZ(i));nor.push(N.getX(i),N.getY(i),N.getZ(i));col.push(c.r,c.g,c.b);if(people)inf.push(q.b,q.s||0,q.f||0)}}
 const g=new THREE.BufferGeometry(),A=(n,a,s)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));A('position',pos,3);A('normal',nor,3);A('color',col,3);if(people)A('aInf',inf,3);return g};

/* ---------- maten ---------- */
const HIP=.09,THIGH=.34,SHIN=.34,SHO=.215,SHY=.4,UPA=.25,FOA=.24,NECK=.45;
const [PEL,TOR,HEAD,UAL,FAL,UAR,FAR,THL,SHL,THR,SHR,FTL,FTR,POL,POR,PROP]=[...Array(16).keys()],NB=16;

/* ---------- poses ---------- */
// alle posities in meters; handen t.o.v. de romp, de rest t.o.v. de voeten
const BASE={rp:[0,0,0],rr:[0,0,0],p:[0,.735,0],pr:[0,0,0],t:[0,0,0],h:[0,0,0],fl:[.11,.08,0],fr:[-.11,.08,0],flr:[0,0,0],frr:[0,0,0],
 hl:[.3,-.02,.06],hr:[-.3,-.02,.06],kn:[0,0,1],ka:.12,el:[.5,-.2,-1],pl:[.12,-1,-.1],por:[-.12,-1,-.1],o:[0,0,0],or:[0,0,0]};
const pose=(o,b=BASE)=>Object.assign({},b,o);
function mix(a,b,t){const r={};for(const k in BASE)r[k]=typeof a[k]==='number'?a[k]+(b[k]-a[k])*t:a[k].map((v,i)=>v+(b[k][i]-v)*t);return r}
const keys=list=>u=>{let i=1;while(i<list.length-1&&list[i][0]<u)i++;const [t0,a]=list[i-1],[t1,b]=list[i];return mix(a,b,smooth(min(1,max(0,(u-t0)/(t1-t0)))))};
const mat=(p,r)=>new M4().compose(new V(...p),new Q().setFromEuler(new E(r[0],r[1],r[2],'YXZ')),new V(1,1,1));
// frame met -y langs dir en +z zo dicht mogelijk bij fwd
function along(o,dir,fwd){const y=dir.clone().normalize().negate(),x=new V().crossVectors(y,fwd);if(x.lengthSq()<1e-6)x.set(1,0,0);x.normalize();const z=new V().crossVectors(x,y);return new M4().makeBasis(x,y,z).setPosition(o)}
function limb(H,A,l1,l2,pole){const d=A.clone().sub(H),L=min(l1+l2-.002,max(.08,d.length()));d.normalize();const T=H.clone().addScaledVector(d,L);
 const pl=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),a=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(max(0,l1*l1-a*a)),K=H.clone().addScaledVector(d,a).addScaledVector(pl,h);
 return [along(H,K.clone().sub(H),pole),along(K,T.clone().sub(K),pole),T]}
function solve(P){const R=mat(P.rp,P.rr),out=[],W=(m)=>R.clone().multiply(m);
 const pel=mat(P.p,P.pr),tor=pel.clone().multiply(mat([0,.05,0],P.t)),head=tor.clone().multiply(mat([0,NECK,.01],P.h));
 out[PEL]=pel;out[TOR]=tor;out[HEAD]=head;const rot=m=>new Q().setFromRotationMatrix(m);
 for(const s of [1,-1]){const F=s>0?P.fl:P.fr,Fr=s>0?P.flr:P.frr,fm=mat(F,Fr),H=new V(s*HIP,-.03,0).applyMatrix4(pel);
  const pole=new V(P.kn[0]+s*P.ka,P.kn[1],P.kn[2]).applyQuaternion(rot(pel));const [a,b,T]=limb(H,new V(...F),THIGH,SHIN,pole);fm.setPosition(T);
  out[s>0?THL:THR]=a;out[s>0?SHL:SHR]=b;out[s>0?FTL:FTR]=fm;
  const S=new V(s*SHO,SHY,0).applyMatrix4(tor),hand=new V(...(s>0?P.hl:P.hr)).applyMatrix4(tor),ep=new V(...(s<0&&P.er?P.er:[P.el[0]*s,P.el[1],P.el[2]])).applyQuaternion(rot(tor)),[c,d,HT]=limb(S,hand,UPA,FOA,ep);
  out[s>0?UAL:UAR]=c;out[s>0?FAL:FAR]=d;out[s>0?POL:POR]=along(HT,new V(...(s>0?P.pl:P.por)),new V(0,0,1))}
 out[PROP]=mat(P.o,P.or);return out.map(W)}

/* ---------- bewegingen ---------- */
const breathe=(u,b)=>{const s=sin(u*TAU);return pose({p:[b.p[0]+sin(u*TAU)*.012,b.p[1]-.006+s*.006,b.p[2]],t:[b.t[0]+s*.015,b.t[1],b.t[2]],h:[b.h[0],b.h[1]+sin(u*TAU)*.35,b.h[2]]},b)};
// stappen: standfase over de grond, zwaaifase met opgetilde voet; stride = afgelegde weg per ronde
function step(u,A,lift){u=((u%1)+1)%1;if(u<.5)return [A*(1-4*u),0,0];const k=(u-.5)*2;return [-A+2*A*smooth(k),sin(k*PI)*lift,sin(k*PI)*.5*(k<.5?1:-.6)]}
function walk(u,A=.24,o={}){const [zl,yl,rl]=step(u,A,.1),[zr,yr,rr]=step(u+.5,A,.1),s=cos(u*TAU);
 return pose(Object.assign({p:[0,.715-abs(s)*.02,0],pr:[.05,s*.1,0],t:[.06,-s*.2,0],h:[-.05,s*.1,0],fl:[.09,.08+yl,zl],flr:[rl,0,0],fr:[-.09,.08+yr,zr],frr:[rr,0,0],hl:[.27,.0,.06-s*.2],hr:[-.27,.0,.06+s*.2]},o))}
const SKI0=pose({p:[0,.66,-.05],pr:[.2,0,0],t:[.25,0,0],h:[-.35,0,0],hl:[.33,.12,.3],hr:[-.33,.12,.3],pl:[.2,-.75,-.7],por:[-.2,-.75,-.7]});
const SKIS=pose({p:[0,.72,-.02],pr:[.06,0,0],t:[.08,0,0],h:[-.05,0,0],hl:[.31,.02,.2],hr:[-.31,.02,.2],pl:[.1,-1,.02],por:[-.1,-1,.02]});
const cheer=(b,o={})=>u=>{const j=abs(sin(u*TAU)),w=sin(u*TAU*2);return pose(Object.assign({rp:[0,j*.13,0],p:[b.p[0],.735-(1-j)*.07,b.p[2]],t:[-.08,w*.08,0],h:[-.2,0,w*.08],hl:[.3+w*.04,.78,.05],hr:[-.3+w*.04,.78,.05],el:[1,.1,.2],pl:[.6,.8,w*.2],por:[-.6,.8,-w*.2]},o),b)};
const SEAT={p:[0,.12,0],ka:.02,kn:[0,1,.25],fl:[.1,-.2,.43],fr:[-.1,-.2,.43],flr:[-.12,0,0],frr:[-.12,0,0],t:[-.06,0,0],hl:[.2,.13,.36],hr:[-.2,.13,.36],pl:[.05,-.6,.8],por:[-.05,-.6,.8]};
const sit=u=>{const s=sin(u*TAU);return pose({...SEAT,fl:[.1,-.2+s*.02,.43+s*.03],fr:[-.1,-.2-s*.02,.43-s*.03],h:[0,s*.5,0]})};
const sitHelp=u=>{const w=sin(u*TAU*2);return pose({...SEAT,t:[-.02,w*.1,w*.05],h:[-.1,w*.2,0],hl:[.34+w*.16,.78,.08],el:[1,.1,.2],pl:[.3,.9,0],fl:[.1,-.2+w*.03,.43],fr:[-.1,-.2-w*.03,.43]})};
const pull=u=>{const s=sin(u*TAU);return pose({p:[0,.69,-.05],pr:[-.1,0,0],t:[.02,0,s*.02],h:[.02,s*.3,0],fl:[.1,.08,.12+s*.02],fr:[-.1,.08,.12-s*.02],hl:[.24,.02,.22],hr:[-.24,.02,.22],pl:[.1,-.8,-.6],por:[-.1,-.8,-.6]})};
const down={rp:[.1,.17,0],rr:[0,.5,-1.42]};
const C={};
C.skier={
 ride:[32,2,u=>{const s=sin(u*TAU),c=cos(u*TAU),f=s*s,a=max(0,c)**4,b=max(0,-c)**4;
  return pose({rp:[0,.025*f,0],rr:[0,-s*.12,-s*.44],p:[s*.02,.66-.075*f,-.06],pr:[.24,-s*.05,s*.16],t:[.3,s*.1,s*.24],h:[-.4,-s*.18,s*.08],fl:[.115,.08,.07*s],fr:[-.115,.08,-.07*s],
   hl:[.35,.16+a*.06,.3+a*.1],hr:[-.35,.16+b*.06,.3+b*.1],pl:[.25,-.75,-.75+a*1.0],por:[-.25,-.75,-.75+b*1.0]},SKI0)}],
 tuck:[24,1.2,u=>{const s=sin(u*TAU);return pose({p:[0,.5+s*.012,-.16],pr:[.6,0,0],t:[.62,0,s*.02],h:[-1.0,0,0],hl:[.09,.28,.4],hr:[-.09,.28,.4],el:[.8,-.6,0],pl:[.12,-.12,-1],por:[-.12,-.12,-1]})}],
 idle:[32,4,u=>breathe(u,SKIS)],
 cheer:[24,1,cheer(SKIS)],
 fall:[64,3.4,keys([[0,SKI0],[.07,pose({rr:[-.15,0,.25],hl:[.45,.6,.1],hr:[-.5,.5,.05],pl:[.8,.4,.2],por:[-.8,.3,-.3]},SKI0)],
  [.17,pose({...down,rp:[-.1,.42,0],hl:[.35,.7,.1],hr:[-.5,.3,.2],flr:[.35,.3,0],pl:[.9,.3,-.4]},SKI0)],[.24,pose({...down,hl:[.4,.55,.25],hr:[-.45,.4,.2],flr:[.3,.4,.2],frr:[-.2,-.2,0],p:[0,.6,-.1]},SKI0)],
  [.31,pose({...down,rp:[.1,.25,0],rr:[0,1.1,-1.3],hl:[.3,.5,.3],hr:[-.4,.5,.2],flr:[-.3,.3,.3]},SKI0)],[.4,pose({...down,rr:[0,1.5,-1.42],hl:[.45,.2,.3],flr:[0,.1,0]},SKI0)],
  [.58,pose({...down,rr:[0,1.5,-1.42],h:[-.2,.5,.3],hl:[.35,.05,.35]},SKI0)],[.74,pose({rp:[.05,.05,0],rr:[0,1.2,-.6],p:[0,.42,-.1],t:[.6,0,.3],h:[-.5,0,0],hl:[.35,.05,.4],hr:[-.35,-.1,.35],pl:[.3,-1,0],por:[-.3,-1,0]},SKI0)],
  [.88,pose({rr:[0,.4,-.1],p:[0,.6,-.05],t:[.5,0,0]},SKI0)],[1,SKI0]]),1],
 sit:[32,4,sit],help:[32,1.8,sitHelp],pull:[24,3,pull]};
// snowboarder staat dwars: linkerbeen voor
const BRD=(o={})=>pose(Object.assign({p:[0,.6,0],pr:[.12,-PI/2,0],t:[.2,.55,0],h:[-.15,.75,0],fl:[0,.1,.25],fr:[0,.1,-.25],flr:[0,-1.2,0],frr:[0,-1.85,0],ka:.35,hl:[.46,.24,.16],hr:[-.46,.26,.12],el:[.3,-.8,-.5]},o));
const BSIT={...SEAT,o:[.02,-.28,.47],or:[-.1,PI/2-.15,0]};
C.boarder={
 ride:[32,2.4,u=>{const s=sin(u*TAU),f=s*s,h=max(0,s),t=max(0,-s);// s>0 = bocht naar links (hielkant)
  return BRD({rp:[0,.03*f,0],rr:[0,-s*.16,-s*.5],p:[h*.12-t*.04,.6-.08*f,0],pr:[.1+h*.22-t*.12,-PI/2,0],t:[.12+h*.4,.5+s*.15,0],h:[-.2-h*.25+t*.1,.8,0],hl:[.46,.26+.1*t,.2-.1*t],hr:[-.48,.3+.12*f,.1]})}],
 jump:[48,1.7,u=>{const k=min(1,max(0,(u-.18)/.6)),a=sin(k*PI),g=smooth(min(1,a*1.4)),c=u<.18?sin(u/.18*PI/2)*.14:u>.78?(1-(u-.78)/.22)*.15:0,b=u>=.18&&u<=.78?g*.17:0;
  return BRD({rp:[0,a*1.35,0],rr:[-.25*a*cos(k*PI),0,a*.12],p:[0,.6-c-b,0],t:[.2+g*.45,.45,0],hl:[.46,.26+g*.36,.1],hr:[-.4+g*.28,.26-g*.42,.12+g*.26],el:[.4,-.5,-.4]})}],
 idle:[32,4,u=>breathe(u,BRD({p:[0,.68,0],t:[.05,.3,0],h:[0,.5,0],hl:[.3,.0,.1],hr:[-.3,.0,.1]}))],
 cheer:[24,1,cheer(BRD({p:[0,.68,0]}),{pr:[0,-PI/2,0],t:[-.05,.4,0],h:[-.15,.5,0]})],
 fall:[64,3.4,keys([[0,BRD()],[.07,BRD({rr:[0,0,-.3],hl:[.4,.7,0],hr:[-.45,.65,0]})],[.17,BRD({rr:[0,-.2,-1.05],rp:[.1,.2,0],p:[0,.5,0],hl:[.45,.5,-.2],hr:[-.45,.5,-.2]})],
  [.25,BRD({rr:[0,-.4,-1.5],rp:[.25,.2,0],p:[0,.52,0],t:[-.1,0,0],h:[.2,0,0],hl:[.48,.4,-.05],hr:[-.48,.4,-.05]})],[.32,BRD({rr:[0,-.5,-1.38],rp:[.25,.26,0],p:[0,.45,0],hl:[.45,.6,0],hr:[-.45,.3,0]})],
  [.42,BRD({rr:[0,-.6,-1.5],rp:[.25,.2,0],p:[0,.52,0],t:[-.1,0,0],h:[.3,0,0],hl:[.48,.3,0],hr:[-.48,.3,0]})],[.6,BRD({rr:[0,-.5,-.75],rp:[.1,.02,0],p:[.12,.38,0],pr:[0,-PI/2,0],t:[.75,.1,0],h:[-.2,.4,0],hl:[.3,.0,-.1],hr:[-.3,.0,-.1]})],
  [.78,BRD({rr:[0,-.2,-.2],p:[.1,.42,0],t:[.7,.2,0],hl:[.3,.25,.35],hr:[-.35,.1,-.1]})],[1,BRD()]]),1],
 sit:[32,4,u=>pose({o:BSIT.o,or:BSIT.or,fr:[-.24,-.17,.45],fl:[.24,-.17,.45]},sit(u))],help:[32,1.8,u=>pose({o:BSIT.o,or:BSIT.or,fr:[-.24,-.17,.45],fl:[.24,-.17,.45]},sitHelp(u))],
 pull:[24,3,u=>{const s=sin(u*TAU);return BRD({p:[.04,.67,0],t:[-.02,.6,s*.03],h:[0,.8+s*.2,0],hl:[.26,.08,.2],hr:[-.2,.05,.2]})}]};
const WP={pl:[.08,-1,.05],por:[-.08,-1,.05]};
C.walker={
 walk:[32,.95,u=>{const s=cos(u*TAU);return walk(u,.24,{hl:[.29,.08,.2-s*.16],hr:[-.29,.08,.2+s*.16],pl:[.06,-1,-.3-s*.25],por:[-.06,-1,-.3+s*.25]})}],
 idle:[32,4,u=>breathe(u,pose({hl:[.29,.08,.2],hr:[-.29,.08,.2],...WP}))],
 wave:[32,1.6,u=>{const w=sin(u*TAU*2);return pose({t:[0,.1,-.05],h:[-.08,.1,w*.06],hr:[-.4+w*.13,.78,.08],hl:[.29,.08,.2],el:[1,.1,.1],por:[-.2+w*.3,-1,0],pl:[.08,-1,.05]})}],
 cheer:[24,1,cheer(pose({}))],
 photo:[32,3,u=>{const s=sin(u*TAU);return pose({t:[.08+s*.02,s*.12,0],h:[.05,0,0],hl:[.09,.42,.33],hr:[-.09,.42,.33],el:[1,-.7,0],pl:[.1,-1,.1],por:[-.1,-1,.1]})}],
 dance:[32,1,u=>{const s=sin(u*TAU),d=abs(sin(u*TAU));return pose({rp:[0,d*.07,0],p:[s*.06,.7,0],pr:[0,s*.25,s*.08],t:[0,-s*.3,-s*.12],h:[0,0,s*.15],hl:[.3,.45+s*.3,.2],hr:[-.3,.45-s*.3,.2],el:[1,-.3,0],pl:[.3,1,0],por:[-.3,1,0]})}],
 work:[32,.9,u=>{const k=u<.65?smooth(u/.65):1-((u-.65)/.35)**2;return pose({p:[0,.62,-.06],pr:[.3,0,0],t:[.4,k*.2,0],h:[-.2,0,0],hr:[-.22,.2+k*.52,.32-k*.12],hl:[.15,.1,.38],por:[0,-.1-k*.6+.9*k*2,1-k*1.1]})}],
 sit:[32,4,sit],help:[32,1.8,sitHelp]};
const SLED=-1.35;// slee achter het kind (kindermaat)
const RIDE={p:[0,.36,-.08],fl:[.13,.2,.5],fr:[-.13,.2,.5],kn:[0,1,.3],o:[0,0,0],flr:[-.5,0,0],frr:[-.5,0,0],por:[0,-.1,1]};
// zitten achter een stuur of in een rijtuig: oorsprong = zitvlak
const STEER={...SEAT,p:[0,.12,-.02],fl:[.1,-.3,.38],fr:[-.1,-.3,.38],flr:[0,0,0],frr:[0,0,0],t:[.08,0,0],hl:[.17,.2,.38],hr:[-.17,.2,.38]};
C.walker.steer=[32,3,u=>{const s=sin(u*TAU);return pose({...STEER,hl:[.17,.2+s*.05,.38],hr:[-.17,.2-s*.05,.38],h:[0,s*.25,0]})}];
// racer: helm en skibril, zonder ski's. Voor sneeuwscooter en bobslee
const SCOOT={p:[0,.12,0],kn:[0,.8,.6],ka:.7,fl:[.32,-.33,.34],fr:[-.32,-.33,.34]},BOB={p:[0,.12,0],pr:[-.12,0,0],kn:[0,1,.2],ka:.08,fl:[.11,.06,.6],fr:[-.11,.06,.6],flr:[-.3,0,0],frr:[-.3,0,0]};
const run=(u,o)=>walk(u,.33,o);
C.racer={
 drive:[32,1.6,u=>{const s=sin(u*TAU),w=abs(sin(u*TAU*2));return pose({...SCOOT,rp:[0,w*.015,0],t:[.2,0,-s*.05],h:[-.18,s*.12,0],hl:[.3,.2,.4],hr:[-.3,.2,.4],el:[.9,-.1,-.6]})}],
 hold:[32,1.9,u=>{const s=sin(u*TAU),w=abs(sin(u*TAU*2));return pose({...SCOOT,rp:[0,w*.02,0],t:[.12,0,s*.06],h:[-.05,s*.4,0],hl:[.17,.12,.36],hr:[-.17,.12,.36]})}],
 pilot:[32,1.2,u=>{const s=sin(u*TAU);return pose({...BOB,t:[.24,0,s*.03],h:[-.24,0,s*.04],hl:[.12,.08,.4],hr:[-.12,.08,.4]})}],
 crew:[32,1.2,u=>{const s=sin(u*TAU);return pose({...BOB,p:[0,.1,0],t:[.58,0,s*.03],h:[.12,0,s*.03],hl:[.24,.02,.3],hr:[-.24,.02,.3]})}],
 push:[24,.55,u=>run(u,{p:[0,.66,-.1],pr:[.35,0,0],t:[.5,0,0],h:[-.6,0,0],hl:[.17,.42,.42],hr:[-.17,.42,.42]})],
 run:[24,.6,u=>{const s=cos(u*TAU);return run(u,{p:[0,.7+abs(s)*.03,0],pr:[.12,s*.12,0],t:[.12,-s*.25,0],hl:[.28,.18,.1-s*.3],hr:[-.28,.18,.1+s*.3]})}],
 idle:[32,4,u=>breathe(u,pose({}))],cheer:[24,1,cheer(BASE)],help:[32,1.8,sitHelp]};
C.kid={
 pull:[32,.95,u=>{const s=cos(u*TAU),p=walk(u,.22,{t:[.22,-s*.12,0],hr:[-.24,-.02,-.2],hl:[.28,.02,.1-s*.2]});p.o=[0,0,SLED];p.por=[.12,-.42,-.62];return p}],
 sled:[32,1.4,u=>{const s=sin(u*TAU),w=sin(u*TAU*2);return pose({...RIDE,rp:[0,abs(w)*.02,0],rr:[w*.03,0,s*.08],t:[-.15,0,-s*.1],h:[-.05,s*.2,0],hl:[.18,.12,.36],hr:[-.18,.12,.36]})}],
 whee:[32,1.2,u=>{const s=sin(u*TAU),w=sin(u*TAU*2);return pose({...RIDE,rp:[0,abs(w)*.03,0],rr:[w*.04,0,s*.08],t:[-.25,0,s*.1],h:[-.2,0,-s*.1],hl:[.32+w*.05,.76,.05],hr:[-.32+w*.05,.76,.05],el:[1,.1,.2],por:[.25,-1,.45]})}],
 idle:[32,3,u=>{const p=breathe(u,pose({hr:[-.24,-.02,-.2]}));p.o=[0,0,SLED];p.por=[.12,-.42,-.62];return p}],
 cheer:[24,.8,u=>{const p=cheer(BASE)(u);p.o=[.75,0,.1];p.or=[0,.3,0];p.por=[-.25,-1,.2];return p}],
 throw:[48,1.8,u=>{const p=keys([[0,pose({hr:[-.26,.05,.2]})],[.3,pose({t:[-.15,-.6,0],hr:[-.4,.6,-.25],hl:[.3,.35,.3],p:[0,.72,-.05]})],[.45,pose({t:[.3,.5,0],hr:[-.1,.45,.45],hl:[.3,0,-.1],p:[0,.68,.07]})],[.6,pose({t:[.3,.4,0],hr:[0,.1,.35]})],[1,pose({hr:[-.26,.05,.2]})]])(u);p.o=[.8,0,-.2];p.or=[0,.4,0];return p}]};
// beweegspellen: achterover liggen op de slee, en vaste trucs voor de halfpipe
C.kid.duck=[32,1.4,u=>{const s=sin(u*TAU);return pose({...RIDE,p:[0,.34,.02],pr:[-1.05,0,0],t:[-.12,0,s*.04],h:[.55,0,0],fl:[.13,.2,.62],fr:[-.13,.2,.62],hl:[.26,-.02,.1],hr:[-.26,-.02,.1]})}];
for(const t of WB.TRUCS||[])C.boarder['truc-'+t.id]=[32,2,u=>{const s=sin(u*TAU),d=(a,l)=>[sin(a*PI/180)*l,-cos(a*PI/180)*l],arm=(q,sd)=>{const [x,y]=d(q[0],UPA),[x2,y2]=d(q[1],FOA*.97);return {h:[sd*(SHO+x+x2),SHY+y+y2+s*.012,.07],e:[sd*x,y,.0]}},L=arm(t.l,1),R=arm(t.r,-1);
 const k=(o)=>o.e.map((v,i)=>v*1+(i===2?-.02:0));return pose({p:[0,.62+s*.01,0],pr:[0,s*.05,0],t:[0,0,0],h:[0,s*.08,0],fl:[.27,.1,0],fr:[-.27,.1,0],flr:[0,.35,0],frr:[0,-.35,0],ka:.5,o:[0,0,0],or:[0,PI/2,0],hl:L.h,hr:R.h,el:k(L),er:k(R),pl:[.1,-1,0],por:[-.1,-1,0],...(t.been?{fr:[-.34,.3,.05],p:[.06,.64,0]}:{})})}];
const ST={hr:[-.36,.22,.24],por:[0,-1,.02],hl:[.3,.02,.12],pl:[0,-1,0]};
const RG=o=>pose(Object.assign({},ST,{p:[0,.725,0],t:[.07,0,0],h:[-.03,0,0]},o));
C.ranger={
 walk:[32,1.1,u=>{const s=cos(u*TAU);return walk(u,.21,{t:[.12,-s*.1,0],hr:[-.33,.2+max(0,s)*.05,.24+s*.1],por:[0,-1,-.1+s*.22],hl:[.3,.03,.12-s*.08],pl:[0,-1,s*.12]})}],
 idle:[32,5,u=>breathe(u,RG({}))],
 tell:[64,6,keys([[0,RG({})],[.15,RG({hl:[.42,.3,.35],t:[.05,.2,0],h:[-.1,.2,.08]})],[.3,RG({hl:[.3,.42,.4],t:[.08,-.05,0],h:[.05,-.1,-.05]})],[.45,RG({hl:[.5,.45,.2],t:[.02,.35,0],h:[-.15,.3,.05]})],[.6,RG({hl:[.25,.3,.4],t:[.14,0,0],h:[.1,0,.1]})],[.8,RG({hl:[.4,.5,.3],t:[.02,-.2,0],h:[-.1,-.25,0]})],[1,RG({})]])],
 point:[48,3,keys([[0,RG({})],[.25,RG({t:[0,-.35,0],h:[-.12,.75,0],hl:[.62,.62,.3],el:[.6,-1,-.3]})],[.75,RG({t:[0,-.32,0],h:[-.1,.6,.05],hl:[.64,.58,.28],el:[.6,-1,-.3]})],[1,RG({})]])],
 lamp:[32,3,u=>{const s=sin(u*TAU);return RG({t:[.02,.15+s*.15,0],h:[0,.1+s*.2,0],hl:[.3,.55,.38],el:[.7,-1,0],pl:[s*.12,-1,0]})}]};

// bewegingen één keer uitrekenen naar een textuur: 16 botten x 3 texels per beeld
const clips={};let rows=0;for(const k in C){clips[k]={};for(const n in C[k]){const [f,d,fn,once]=C[k][n];clips[k][n]={start:rows,n:f,dur:d,once:!!once,fn};rows+=f}}
const data=new Float32Array(rows*NB*12);
for(const k in clips)for(const n in clips[k]){const c=clips[k][n];for(let i=0;i<c.n;i++){const ms=solve(c.fn(c.once?i/(c.n-1):i/c.n));ms.forEach((m,b)=>{const e=m.elements,o=((c.start+i)*NB+b)*12;for(let r=0;r<3;r++)for(let q=0;q<4;q++)data[o+r*4+q]=e[q*4+r]})}}
const tex=new THREE.DataTexture(data,NB*3,rows,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;
WB.clips=clips;WB.at=(k,n,t)=>{const c=clips[k][n],u=t/c.dur;return c.once?min(1,max(0,u)):((u%1)+1)%1};
WB.STRIDE={walker:.96,racer:1.32,kid:.88,ranger:.84};// meters per stap-ronde bij schaal 1

/* ---------- modellen ---------- */
function build(kind,hi){const P=[],add=(b,s,g,p,r,k,c,f)=>P.push({b,s:SLOT[s],g,p,r,k,c,f});
 const cap=(r,l)=>hi?new THREE.CapsuleGeometry(r,l,3,10):new THREE.CylinderGeometry(r*.8,r*.8,l+r*1.5,5),sph=(r,t1=PI)=>new THREE.SphereGeometry(r,hi?14:6,hi?9:4,0,TAU,0,t1),cyl=(a,b,h,s=hi?10:5)=>new THREE.CylinderGeometry(a,b,h,s),box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
 const rb=(w,h,d,r)=>hi&&THREE.RoundedBoxGeometry?new THREE.RoundedBoxGeometry(w,h,d,1,r):box(w,h,d);
 const tor=(R,r,arc=TAU)=>new THREE.TorusGeometry(R,r,hi?6:3,hi?14:6,arc);
 const sk=kind==='skier',bd=kind==='boarder',rg=kind==='ranger',kid=kind==='kid',rc=kind==='racer',wk=kind==='walker';
 // romp
 add(PEL,'broek',sph(.16),[0,-.01,0],0,[1.12,.85,.95]);
 add(TOR,'jas',cap(.165,.17),[0,.215,0],0,[1.16,1,.9]);
 add(TOR,'jas',cyl(.175,.2,rg?.34:.13),[0,rg?-.05:.03,0],0,[1.08,1,.92]);
 if(hi){add(TOR,'spul',tor(.098,.032),[0,.425,0],[PI/2,0,0]);add(TOR,'vast',box(.014,.3,.01),[0,.2,.152],[-.04,0,0],1,0x2b3044);
  if(!rg)add(TOR,'spul',cyl(.186,.188,.07),[0,.29,0],0,[1.1,1,.9])}
 // hoofd
 const hs=kid?1.22:1;add(HEAD,'huid',sph(.165),[0,.15*hs,0],0,[hs*.97,hs,hs*.97]);add(HEAD,'huid',cyl(.06,.07,.1),[0,.0,0]);
 if(hi){add(HEAD,'huid',sph(.026),[0,.13*hs,.165*hs]);for(const x of [-.07,.07]){add(HEAD,'huid',sph(.033),[x*2.3*hs,.14*hs,0]);if(!sk&&!bd&&!rc)add(HEAD,'vast',sph(.02),[x*.85*hs,.175*hs,.146*hs],0,[1,1.3,.6],0x1c1a22);if(!sk&&!bd&&!rc)add(HEAD,'vast',sph(.03),[x*1.35*hs,.105*hs,.132*hs],0,[1,.7,.4],0xdd8a78)}
  add(HEAD,'vast',tor(.042,.008,PI*.8),[0,.098*hs,.151*hs],[.25,0,PI*1.1],1,0x9a3f3a)}
 if(sk||bd||rc){add(HEAD,'muts',sph(.195,PI*.56),[0,.165,-.012],[-.12,0,0]);// helm + skibril
  add(HEAD,'vast',new THREE.CylinderGeometry(.18,.176,.085,hi?18:6,1,false,-1.15,2.3),[0,.178,.004],0,1,0x10131f);
  add(HEAD,'spul',new THREE.CylinderGeometry(.186,.182,.062,hi?18:6,1,false,-1.0,2.0),[0,.178,.006]);
  if(hi)add(HEAD,'muts',cyl(.2,.2,.02),[0,.2,-.012],[-.12,0,0])}
 else if(rg){add(HEAD,'muts',cyl(.13,.165,.15),[0,.33,-.01],[-.06,0,0]);add(HEAD,'muts',cyl(.27,.28,.022),[0,.255,0],[-.06,0,0]);add(HEAD,'vast',cyl(.169,.171,.035),[0,.28,-.005],[-.06,0,0],1,0x4a2f1b);
  add(HEAD,'vast',box(.012,.2,.045),[.15,.36,-.05],[-.45,0,-.25],1,0xe9ddc4);if(hi)add(HEAD,'vast',box(.013,.09,.047),[.168,.415,-.085],[-.45,0,-.25],1,0x9b3328)}
 else{add(HEAD,'muts',sph(.183*hs,PI*.5),[0,.185*hs,-.008],[-.14,0,0]);add(HEAD,'spul',cyl(.197*hs,.197*hs,.06),[0,.205*hs,-.008],[-.14,0,0]);add(HEAD,'spul',sph(.062),[0,.395*hs,-.035])}
 const hair=0x5a3820;add(HEAD,'vast',cap(.05,.17),[0,.02,-.17*hs],[.25,0,0],1,hair,1);if(hi)add(HEAD,'vast',sph(.165),[0,.12*hs,-.03],0,[hs*.98,hs*.85,hs*.98],hair,1);
 const bc=rg?0xf3f0ea:hair,bf=rg?0:3;add(HEAD,'vast',sph(.13),[0,.045,.075],[.25,0,0],[1,rg?1.25:.75,.7],bc,bf);if(rg&&hi)for(const s of [1,-1]){add(HEAD,'vast',cap(.022,.06),[s*.045,.115,.165],[0,0,s*1.2],1,0xffffff);add(HEAD,'vast',cap(.012,.035),[s*.06,.218,.15],[0,0,s*1.4],1,0xffffff)}
 // opties: 2 = rugzak, 4 = sjaal, 5 = oranje hesje
 add(TOR,'spul',rb(.27,.34,.15,.06),[0,.22,-.2],0,1,0,2);if(hi){add(TOR,'spul',rb(.2,.13,.07,.03),[0,.15,-.29],0,1,0,2);for(const x of [-.12,.12])add(TOR,'vast',box(.035,.34,.02),[x,.25,.148],[-.08,0,0],1,0x2b3044,2)}
 add(TOR,'spul',tor(.115,.045),[0,.42,.005],[PI/2,0,0],1,0,4);add(TOR,'spul',box(.075,.26,.025),[.08,.27,.165],[-.05,0,-.1],1,0,4);
 add(TOR,'vast',cyl(.198,.205,.3),[0,.2,0],0,[1.08,1,.94],0xff7a1a,5);for(const y of [.13,.24])add(TOR,'vast',cyl(.204,.206,.035),[0,y,0],0,[1.08,1,.94],0xf4ffd0,5);
 // armen en benen
 for(const [u,f,t,s,ft] of [[UAL,FAL,THL,SHL,FTL],[UAR,FAR,THR,SHR,FTR]]){
  add(u,'jas',cap(.074,UPA-.06),[0,-UPA/2,0]);add(f,'jas',cap(.066,FOA-.09),[0,-FOA/2+.01,0]);add(f,'vast',hi?sph(.07):new THREE.OctahedronGeometry(.085),[0,-FOA,0],0,[1,1.1,.95],0x23273a);if(hi)add(f,'spul',cyl(.071,.074,.04),[0,-FOA+.065,0]);
  add(t,'broek',cap(.096,THIGH-.08),[0,-THIGH/2,0]);add(s,'broek',cap(.086,SHIN-.12),[0,-SHIN/2+.02,0]);
  const boot=sk?[.13,.2,.27]:[.13,.15,.25];add(ft,'vast',rb(...boot,.045),[0,boot[1]/2-.075,.03],0,1,rg?0x4a2f1b:kid?0x7a3b52:0x262b40);if(hi&&sk)for(const y of [.0,.06])add(ft,'spul',box(.137,.022,.09),[0,y,.1]);
  if(sk){const g=new THREE.BoxGeometry(.095,.024,1.62,1,1,hi?10:3),p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>.5){p.setY(i,p.getY(i)+(z-.5)**2*1.5);p.setX(i,p.getX(i)*(1-max(0,z-.62)*3))}else if(z>-.5)p.setX(i,p.getX(i)*.82)}g.computeVertexNormals();
   add(ft,'spul',g,[0,-.068,.08]);if(hi)add(ft,'vast',box(.085,.03,.36),[0,-.05,.02],0,1,0x1a1d2b)}}
 if(sk||wk)for(const b of [POL,POR]){const f=wk?6:0;add(b,'vast',cyl(.013,.01,1.0,hi?8:4),[0,-.4,0],0,1,0x6e7688,f);add(b,'vast',cyl(.045,.045,.012,hi?14:6),[0,-.82,0],0,1,0x23273a,f);if(hi)add(b,'vast',cyl(.022,.02,.13),[0,.05,0],0,1,0x15182a,f)}
 if(wk)add(POR,'vast',cyl(.018,.018,.34,hi?8:4),[0,-.12,0],0,1,0x8a5a32,5),add(POR,'vast',box(.07,.08,.17),[0,-.3,0],0,1,0x6b7488,5);// hamer
 if(bd){const g=new THREE.CapsuleGeometry(.135,1.22,hi?5:2,hi?12:6).rotateX(PI/2).scale(1,.1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const z=abs(p.getZ(i));if(z>.5)p.setY(i,p.getY(i)+(z-.5)**2*1.3)}g.computeVertexNormals();add(PROP,'spul',g,[0,.018,0]);
  if(hi){for(const z of [-.25,.25])add(PROP,'vast',rb(.24,.03,.15,.012),[0,.04,z],0,1,0x1a1d2b);const s=new THREE.CapsuleGeometry(.05,.75,3,10).rotateX(PI/2).scale(1,.1,1);add(PROP,'vast',s,[0,.03,0],0,1,0xffffff)}}
 if(kid){const w=0xb8763e;for(const x of [-.17,.17]){add(PROP,'vast',box(.035,.035,.95),[x,.03,0],0,1,0x7b4a24);add(PROP,'vast',box(.035,.2,.035),[x,.13,.5],[-.35,0,0],1,0x7b4a24);for(const z of [-.3,.25])add(PROP,'vast',box(.03,.16,.035),[x,.11,z],0,1,0x7b4a24)}
  for(let i=0;i<(hi?4:1);i++)add(PROP,'vast',box(hi?.085:.36,.03,.85),[hi?-.147+i*.098:0,.205,-.02],0,1,w);add(PROP,'spul',box(.4,.03,.05),[0,.22,.38]);add(POR,'vast',cyl(.008,.008,.82,4),[0,-.41,0],0,1,0xd8c49a)}
 if(rg){add(POR,'vast',cyl(.02,.026,1.6,hi?8:5),[0,-.12,0],0,1,0x6b4526);add(POR,'vast',sph(.045),[0,.69,0],0,1,0x7d5430);
  add(POL,'vast',tor(.06,.008),[0,-.06,0],0,1,0x2a2520);add(POL,'vast',cyl(.03,.075,.05),[0,-.13,0],0,1,0x2a2520);add(POL,'licht',cyl(.05,.05,.11),[0,-.21,0],0,1,0xffc15a);add(POL,'vast',cyl(.07,.075,.03),[0,-.28,0],0,1,0x2a2520);if(hi)for(const a of [0,1.57,3.14,4.71])add(POL,'vast',box(.01,.14,.01),[cos(a)*.056,-.2,sin(a)*.056],0,1,0x2a2520)}
 return WB.merge(P,true)}

/* ---------- materiaal: het skelet beweegt op de videokaart ---------- */
const HEADER=`attribute vec3 aInf;attribute vec4 iA;attribute vec3 iJ,iP,iH,iS,iG;uniform sampler2D uB;varying float vLit;
mat4 wbBone(float row){int x=int(aInf.x+.5)*3,y=int(row+.5);vec4 a=texelFetch(uB,ivec2(x,y),0),b=texelFetch(uB,ivec2(x+1,y),0),c=texelFetch(uB,ivec2(x+2,y),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 wbM(){return wbBone(iA.x)*(1.-iA.z)+wbBone(iA.y)*iA.z;}
float wbOn(){return aInf.z<.5?1.:mod(floor(iA.w/exp2(aInf.z-1.)+.01),2.);}`;
const patch=(sh,col)=>{sh.uniforms.uB={value:tex};sh.vertexShader=HEADER+'\n'+sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=(wbM()*vec4(position,1.)).xyz*wbOn();');
 if(col){sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=mat3(wbM())*normal;').replace('#include <color_vertex>','float wbS=aInf.y;vLit=step(5.5,wbS);vColor=wbS<.5||wbS>5.5?color:wbS<1.5?iJ:wbS<2.5?iP:wbS<3.5?iH:wbS<4.5?iS:iG;');
  sh.fragmentShader='varying float vLit;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vLit*vColor*2.2;')}
 else sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=normal;')};
const mtl=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62});mtl.onBeforeCompile=s=>patch(s,true);mtl.customProgramCacheKey=()=>'wb-volk';
const dep=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dep.onBeforeCompile=s=>patch(s,false);dep.customProgramCacheKey=()=>'wb-volk-d';
WB.peopleMaterial=mtl;

/* ---------- uiterlijk ---------- */
const JAS=[0xe23b32,0x1f6fe0,0xf5b52e,0x27a567,0xe8578f,0x8450d8,0xf07a24,0x12a5b0,0xffffff,0x2b3a67],BROEK=[0x232942,0x38406a,0x5a4636,0x2f4f4a,0x7b2d3a,0x3d3d48],HUID=[0xffd3ad,0xf2bd92,0xc98f62,0x8f5f3f,0xffdcc2],MUTS=[0xffffff,0x1c2030,0xe23b32,0x1f6fe0,0xf5b52e,0x27a567];
const rgb=h=>{const c=new THREE.Color(h);return [c.r,c.g,c.b]};
WB.look=function(kind,rnd=Math.random,o={}){const pk=a=>a[(rnd()*a.length)|0];let f=0;
 if(kind==='ranger')o={jas:0x3f5a38,broek:0x5a4430,muts:0x33482c,huid:0xf2bd92,spul:0x7a3a2a,...o};
 else{if(rnd()<.35)f|=1;else if(rnd()<.3&&kind!=='kid')f|=4;if(kind==='walker'){f|=32;if(rnd()<.7)f|=2}else if(rnd()<.2&&kind!=='kid')f|=2;if(kind!=='skier'&&kind!=='boarder'&&kind!=='racer'&&rnd()<.6)f|=8}
 if(kind==='racer')f&=1;if(o.f!==undefined)f=o.f;const j=o.jas||pk(JAS);let g=o.spul||pk(JAS);if(g===j)g=0xf5f5f5;let m=o.muts||pk(MUTS);if(m===g)m=g===0xffffff||g===0xf5f5f5?0x1c2030:0xffffff;
 return {j:rgb(j),p:rgb(o.broek||pk(BROEK)),h:rgb(m),s:rgb(o.huid||pk(HUID)),g:rgb(g),f}};
WB.workerLook=()=>WB.look('walker',Math.random,{jas:0x2b3a67,broek:0x232942,muts:0xf5b52e,spul:0xf5b52e,f:16});

/* ---------- menigte ---------- */
WB.crowd=function(scene,{near=34,capHi=90,cap=700,shadow=true}={}){const S={},cp=new V(),o=new THREE.Object3D();o.rotation.order='YXZ';const m4=o.matrix;let n2=near*near;
 for(const k in C)S[k]=[true,false].map(hi=>{const n=hi?capHi:cap,g=build(k,hi),im=new THREE.InstancedMesh(g,mtl,n);im.customDepthMaterial=dep;im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const at={};for(const [a,s] of [['iA',4],['iJ',3],['iP',3],['iH',3],['iS',3],['iG',3]]){at[a]=new THREE.InstancedBufferAttribute(new Float32Array(n*s),s);at[a].setUsage(THREE.DynamicDrawUsage);g.setAttribute(a,at[a])}scene.add(im);return {im,at,n,cap:n,all:[im.instanceMatrix,...Object.values(at)]}});
 const api={sets:S,
  begin(cam){cam.getWorldPosition(cp);for(const k in S)for(const s of S[k])s.n=0},
  put(k,x,y,z,ry,s,clip,u,look,rx=0,rz=0){o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.setScalar(s);o.updateMatrix();api.putM(k,m4,clip,u,look)},
  putM(k,m,clip,u,look){const e=m.elements,dx=e[12]-cp.x,dy=e[13]-cp.y,dz=e[14]-cp.z,c=clips[k][clip],hi=dx*dx+dy*dy+dz*dz<n2;let s=S[k][hi?0:1];if(s.n>=s.cap){s=S[k][1];if(s.n>=s.cap)return}
   const i=s.n++,A=s.at;m.toArray(s.im.instanceMatrix.array,i*16);const f=c.once?u*(c.n-1):u*c.n,a=min(f|0,c.n-1),b=c.once?min(a+1,c.n-1):(a+1)%c.n,q=A.iA.array;q[i*4]=c.start+a;q[i*4+1]=c.start+b;q[i*4+2]=f-a;q[i*4+3]=look.f;
   A.iJ.array.set(look.j,i*3);A.iP.array.set(look.p,i*3);A.iH.array.set(look.h,i*3);A.iS.array.set(look.s,i*3);A.iG.array.set(look.g,i*3)},
  end(){let t=0;for(const k in S)for(const s of S[k]){s.im.count=s.n;s.im.visible=s.n>0;t+=s.n;if(s.n)for(const a of s.all){a.updateRange.count=s.n*a.itemSize;a.needsUpdate=true}}api.total=t},total:0};
 return api};
WB.KINDS=Object.keys(C);
})();
