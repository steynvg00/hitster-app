// Gedrag voor de Winterberg-personen: afdalen met bochten, vallen, springen en juichen, en wandelen over paden.
// Een pad is {len, at(s,o)} dat o.x, o.z en de richting o.dx, o.dz invult.
(function(){
const {sin,cos,atan2,min,max,abs,PI}=Math,TAU=PI*2;
WB.path=function(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
 return {pts,len:c[c.length-1],at(s,o){s=min(this.len,max(0,s));let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;c[m]<=s?lo=m:hi=m}const a=pts[lo],b=pts[hi],f=(s-c[lo])/((c[hi]-c[lo])||1),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;o.x=a.x+dx*f;o.z=a.z+dz*f;o.dx=dx/l;o.dz=dz/l;return o}}};

// skiërs en snowboarders op de pistes
WB.riders=function({paths,height,scale=1,rnd=Math.random,width=1.7,falls=.012,dodge=null}){const list=[],q={},tot=paths.reduce((s,p)=>s+p.len,0),S=scale;
 const reset=(r)=>{r.s=0;r.fresh=true;r.v0=(6+rnd()*5)*S;r.v=r.v0*.5;r.st='ride';r.t=0;r.amp=(.55+rnd()*.45)*width;r.f=TAU/((11+rnd()*6)*S);r.race=r.k==='skier'&&rnd()<.12;if(r.race){r.amp*=.25;r.v0*=1.45}};
 const api={list,add(n){for(let i=0;i<n;i++){let x=rnd()*tot,p=paths[0];for(const w of paths){p=w;if((x-=w.len)<0)break}const k=rnd()<.34?'boarder':'skier',r={k,p,ph:rnd()*TAU,look:WB.look(k,rnd)};reset(r);r.s=rnd()*p.len;list.push(r)}return api},
  update(dt,t,crowd,fx,slow=1){for(const r of list){let clip='ride',u=0,ry,rz=0,yaw=0;r.t+=dt;
    if(r.st==='ride'){r.v+=(r.v0-r.v)*min(1,dt*1.2);if(!r.race&&rnd()<dt*falls){r.st='fall';r.t=0}else if(r.k==='boarder'&&r.s>6*S&&r.s<r.p.len-14*S&&rnd()<dt*.07){r.st='jump';r.t=0}else if(r.p.len-r.s<3.2*S){r.st=rnd()<.4?'cheer':'idle';r.t=0;r.w=1.6+rnd()*2.2}}
    if(r.st==='fall'){r.v=max(0,r.v-dt*7*S);clip='fall';u=WB.at(r.k,'fall',r.t);if(u<.35&&fx&&fx.spray&&rnd()<dt*40)puff(r,1.8);if(u>=1){r.st='ride';r.t=0}}
    else if(r.st==='jump'){clip='jump';u=WB.at(r.k,'jump',r.t);if(u>=1){r.st='ride';r.t=0;for(let i=0;i<5;i++)puff(r,1.6)}}
    else if(r.st==='cheer'||r.st==='idle'){r.v=max(0,r.v-dt*9*S);clip=r.v>1?'ride':r.st;u=WB.at(r.k,clip,r.t);if(r.t>r.w)reset(r)}
    if(r.st!=='jump'&&r.st!=='fall'&&clip==='ride')r.w0=r.s*r.f+r.ph;else r.w0=r.s*r.f+r.ph;
    r.s=min(r.p.len,r.s+r.v*dt*slow);const w=r.w0;let off=sin(w)*r.amp;const sl=cos(w)*r.amp*r.f;if(dodge){// met een boog om een speltegel op de piste heen
     for(const o of dodge.get(r.p)||[]){const k=Math.exp(-(((r.s-o.s)/(o.r*1.15))**2));off=off*(1-k)+(o.lat+(r.ph>PI?1:-1)*(o.r+.5+(r.amp%.5)))*k}}
    r.p.at(r.s,q);const x=q.x-q.dz*off,z=q.z+q.dx*off;ry=atan2(q.dx-q.dz*sl,q.dz+q.dx*sl);
    if(clip==='ride'){if(r.race){clip='tuck';u=WB.at(r.k,'tuck',t+r.ph)}else u=((w/TAU)%1+1)%1}
    const y=height(x,z),e=.8*S,pitch=atan2(y-height(x+sin(ry)*e,z+cos(ry)*e),e),fade=min(1,r.s/(1.5*S)+.01,r.st==='cheer'||r.st==='idle'?(r.w-r.t)*3:1);
    r.x=x;r.y=y;r.z=z;r.ry=ry;if(fade>0)crowd.put(r.k,x,y+.03*S,z,ry,S*max(.01,fade),clip,u,r.look,pitch);
    if(clip==='ride'&&!r.race&&abs(sin(w))>.7&&rnd()<dt*(r.k==='boarder'?20:13))puff(r,1,Math.sign(off))}
   function puff(r,k,sd=0){if(!fx||!fx.spray||r.x===undefined)return;fx.spray.emit({x:r.x+(rnd()-.5)*.4*S,y:r.y+.1*S,z:r.z+(rnd()-.5)*.4*S,vx:(rnd()-.5)*2*S-cos(r.ry)*sd*2.2*S,vy:(1+rnd()*1.6)*S,vz:(rnd()-.5)*2*S+sin(r.ry)*sd*2.2*S,g:6*S,c:[.92,.96,1],s:.3*S*k,grow:.75*S*k,a:.8,life:.55})}}};
 return api};

// stuk van een pad, zodat mensen niet midden in een speltegel of station beginnen
WB.trim=(p,a,b=a)=>p.len>a+b+4?{len:p.len-a-b,at:(s,o)=>p.at(s+a,o),src:p,from:a}:p;
// wandelaars, kinderen met slee en de boswachter over een pad heen en weer
WB.walkers=function({paths,height,scale=1,rnd=Math.random}){const list=[],q={},S=scale,STOP={walker:['wave','photo','idle'],kid:['throw','cheer','idle'],ranger:['idle','tell','point']};
 return {list,add(k,n,p){for(let i=0;i<n;i++){const w=p||paths[(rnd()*paths.length)|0],s=S*(k==='kid'?.66+rnd()*.12:.94+rnd()*.12);list.push({k,p:w,s:rnd()*w.len,d:rnd()<.5?1:-1,sc:s,off:(rnd()-.3)*.5*S,v:s*(k==='ranger'?.8:1)*(.85+rnd()*.3),look:WB.look(k,rnd),ph:rnd()*9,next:3+rnd()*14,stop:null,t:0,dist:rnd()*3,turn:0})}return this},
  update(dt,t,crowd){for(const r of list){r.t+=dt;let clip=r.k==='kid'?'pull':'walk',u;const L=r.p.len,m=min(2*S,L*.2);
    if(r.stop){clip=r.stop;u=WB.at(r.k,clip,r.t);if(r.t>r.w){r.stop=null;r.t=0;r.next=8+rnd()*18}}
    else{r.s+=r.v*dt*r.d;r.dist+=r.v*dt;u=(r.dist/(WB.STRIDE[r.k]*r.sc))%1;if(r.s>L-m){r.s=L-m;r.d=-1}if(r.s<m){r.s=m;r.d=1}if(r.t>r.next){const a=STOP[r.k];r.stop=a[(rnd()*a.length)|0];const D=WB.clips[r.k][r.stop].dur;r.w=max(D,Math.round(3/D)*D);r.t=0}}
    r.p.at(r.s,q);const tgt=atan2(q.dx*r.d,q.dz*r.d);if(r.ry===undefined)r.ry=tgt;let dr=tgt-r.ry;dr=atan2(sin(dr),cos(dr));r.ry+=dr*min(1,dt*4);
    const o=r.off+.3*S*r.d,x=q.x-q.dz*o,z=q.z+q.dx*o;r.x=x;r.z=z;r.y=height(x,z);crowd.put(r.k,x,r.y,z,r.ry,r.sc,clip,u,r.look)}}}};
})();
