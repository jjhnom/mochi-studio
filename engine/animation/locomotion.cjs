// Procedural locomotion for the compact (design v4) cast: walk, run, two-foot hop and skid brake, plus inertia for the
// ears, the backpack, the badge and the tail pom.
//
// A track is defined once per episode in global time (ep.locomotion.<name>). It is baked at a fixed 1/120 s step
// from t=0, so every frame is a pure function of the frame number: sequential play, random seeks, reverse seeks
// and re-renders give identical transforms. Planted feet are world-space targets that the stage reaches with leg IK,
// which is what keeps them from sliding.
const DT=1/120,STEPS=4
const {sin,cos,PI,atan2,hypot,max,min,abs,floor,sqrt}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
// Soft limit: linear near zero, approaches lim without flattening the peak's timing.
const soft=(x,lim)=>lim*Math.tanh(x/lim)
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
const smoother=u=>{u=clamp(u,0,1);return u*u*u*(u*(6*u-15)+10)}
const rad=PI/180
// Compact rig: leg length (hip to ankle pivot), hip half-width and world scale. Mirrors dolls/scale in stage.js.
const BUILD={mochi:[.414,.208,1],kongi:[.359,.215,.8],bear:[.487,.25,1.3],turtle:[.37,.235,1.12],otter:[.4,.205,.88],fox:[.44,.2,1.05]}
// Ankle pivot above the floor with the sole flat, and the sole below the pivot (rig units, before scale).
const ANKLE=.133,SOLE=.13
const DEFAULTS={
 gait:{cadence:[1.55,.68],duty:[.64,-.13,.3,.62],lift:.17,bob:.06,flight:.04,lean:.27,arms:.62,start:.04,crouch:.03},
 hop:{crouch:.22,gather:.45,land:.2,depth:.1,tuck:.16,back:.04,ahead:.03},
 brake:{skid:.2,slide:.16,feet:0,dip:.06,pre:.08},
 inertia:{ears:1,bag:1,badge:1,body:1,arms:1,pom:1}
}
const merge=(base,over)=>{const out={};for(const k in base)out[k]=over?.[k]??base[k];return out}

// Monotone cubic (Fritsch-Carlson) through [time, distance] keys: C1, never runs backwards, stops with zero speed
// on repeated distances.
function curve(keys,restEnds=false){
 const t=keys.map(k=>k[0]),s=keys.map(k=>k[1]),n=keys.length,d=[]
 for(let i=0;i<n-1;i++)d.push((s[i+1]-s[i])/(t[i+1]-t[i]))
 const m=Array(n).fill(0)
 if(n>1&&!restEnds){m[0]=d[0];m[n-1]=d[n-2]}
 for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2
 for(let i=0;i<n-1;i++){
  if(d[i]===0){m[i]=0;m[i+1]=0;continue}
  const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b
  if(h>9){const k=3/sqrt(h);m[i]=k*a*d[i];m[i+1]=k*b*d[i]}
 }
 return x=>{
  if(n===1||x<=t[0])return [s[0],0]
  if(x>=t[n-1])return [s[n-1],0]
  let i=0;while(t[i+1]<x)i++
  const h=t[i+1]-t[i],u=(x-t[i])/h,u2=u*u,u3=u2*u
  const pos=(2*u3-3*u2+1)*s[i]+(u3-2*u2+u)*h*m[i]+(-2*u3+3*u2)*s[i+1]+(u3-u2)*h*m[i+1]
  const vel=(6*u2-6*u)/h*s[i]+(3*u2-4*u+1)*m[i]+(-6*u2+6*u)/h*s[i+1]+(3*u2-2*u)*m[i+1]
  return [pos,vel]
 }
}
// Smoothly interpolated value keys ([time, value]); held before the first and after the last key.
function keyed(keys,fallback=0){
 if(!keys?.length)return ()=>fallback
 return x=>{
  if(x<=keys[0][0])return keys[0][1]
  for(let i=1;i<keys.length;i++)if(x<keys[i][0]){
   const [a,p]=keys[i-1],[b,q]=keys[i]
   return p+(q-p)*smooth((x-a)/(b-a))
  }
  return keys.at(-1)[1]
 }
}
// Polyline path in world x/z. Heading blends across corners within 0.3 m.
function polyline(points){
 const seg=[],total=[0]
 for(let i=1;i<points.length;i++){
  const [ax,az]=points[i-1],[bx,bz]=points[i],len=hypot(bx-ax,bz-az)
  seg.push({ax,az,dx:(bx-ax)/len,dz:(bz-az)/len,len,yaw:atan2(bx-ax,bz-az)/rad})
  total.push(total.at(-1)+len)
 }
 const find=s=>{let i=0;while(i<seg.length-1&&s>total[i+1])i++;return i}
 return {
  length:total.at(-1),
  at(s){const i=find(s),g=seg[i],u=s-total[i];return [g.ax+g.dx*u,g.az+g.dz*u]},
  yaw(s){
   const i=find(s);let y=seg[i].yaw
   const r=.3
   if(i<seg.length-1&&s>total[i+1]-r){let next=seg[i+1].yaw;while(next-y>180)next-=360;while(y-next>180)next+=360;y+=(next-y)*smooth((s-total[i+1]+r)/(2*r))}
   if(i>0&&s<total[i]+r){let prev=seg[i-1].yaw;while(prev-y>180)prev-=360;while(y-prev>180)prev+=360;y=prev+(y-prev)*smooth((s-total[i]+r)/(2*r))}
   return y
  }
 }
}
// Damped spring integrated at the fixed step: x'' = w^2 (target - x) - 2 z w x' + drive.
// Ear springs: [Hz, damping ratio] for the root (fast) and the tip (slow, lags the root); pseudo-force gains for
// braking and going; how far running sweeps them back (rad, tip bend); foot-strike bounce on the tip.
const EAR={root:[1.6,.34],tip:[1,.26],brake:[2,1.5],go:[18,7.5],drag:[.1,.12],bounce:.6,lift:.9}
function spring(hz,zeta){
 const w=2*PI*hz
 let x=null,v=0
 return {
  step(target,drive=0){if(x===null)x=target;v+=DT*(w*w*(target-x)-2*zeta*w*v+drive);x+=DT*v;return x},
  kick(j){v+=j},
  get value(){return x??0}
 }
}
function validateTrack(name,tr){
 const ok=(c,msg)=>{if(!c)throw Error('Locomotion '+name+': '+msg)}
 ok(BUILD[tr.who],'unknown actor '+tr.who)
 ok(Array.isArray(tr.path)&&tr.path.length>=2&&tr.path.every(p=>p.length===2&&p.every(Number.isFinite)),'path needs two or more [x,z] points')
 for(let i=1;i<tr.path.length;i++)ok(hypot(tr.path[i][0]-tr.path[i-1][0],tr.path[i][1]-tr.path[i-1][1])>.01,'repeated path point')
 ok(Array.isArray(tr.keys)&&tr.keys.length>=1,'keys needs [time, distance] pairs')
 tr.keys.forEach((k,i)=>{
  ok(k.length===2&&k.every(Number.isFinite)&&k[0]>=0,'invalid key '+JSON.stringify(k))
  if(i){ok(k[0]>tr.keys[i-1][0],'key times must increase');ok(k[1]>=tr.keys[i-1][1],'distance must not decrease')}
 })
 for(const field of ['face','crouch','lean','grip'])if(tr[field]!=null){
  ok(Array.isArray(tr[field]),field+' must be [time, value] keys')
  tr[field].forEach((k,i)=>ok(k.length===2&&k.every(Number.isFinite)&&(!i||k[0]>tr[field][i-1][0]),'invalid '+field+' key'))
 }
 if(tr.walk!=null)ok(typeof tr.walk==='boolean','walk must be boolean')
 if(isWalk({...tr,name}))ok(!tr.hops?.length&&!tr.brake,'walk cannot include hops or a skid brake')
 let last=-1
 for(const h of tr.hops||[]){
  ok(['t','air','height'].every(k=>Number.isFinite(h[k]))&&h.air>.05&&h.height>=0&&h.t>last,'hop needs increasing t, air > 0.05 s and height >= 0')
  last=h.t+h.air+(h.land??DEFAULTS.hop.land)
 }
 if(tr.brake)ok(Number.isFinite(tr.brake.t)&&tr.brake.t>last,'brake.t must come after the last hop')
 for(const k of tr.twitch||[])ok(Number.isFinite(k),'twitch times must be numbers')
 for(const group of ['gait','hop','brake','inertia'])if(tr[group])for(const [k,v] of Object.entries(tr[group]))if(group!=='brake'||k!=='t'){
  ok(k in DEFAULTS[group],'unknown '+group+'.'+k)
  ok(Array.isArray(v)?v.every(Number.isFinite):Number.isFinite(v),'invalid '+group+'.'+k)
 }
}
// Saved studio exits predate the explicit walk flag. Other tracks keep their authored gait.
const isWalk=tr=>tr.walk??(tr.name?.startsWith('v10_exit_')===true)

// Separate the two oval shoes along the lateral axis halfway between their headings.
// The offset, toe-out and radii follow the compact shoes in stage.js. Only move the free foot.
function clearShoe(pos,yaw,k,other,hipX,scale){
 const sign=k===0?-1:1,axis=(yaw+other.yaw)*rad/2
 const dx=sign*cos(axis),dz=-sign*sin(axis),toe=sign*(yaw-other.yaw)*rad/2+.136
 const width=hipX*hypot(.94*cos(toe),1.33*sin(toe))-.059*sin(toe)
 const gap=(pos[0]-other.pos[0])*dx+(pos[1]-other.pos[1])*dz
 const extra=max(0,2*width*scale-gap)
 return [pos[0]+extra*dx,pos[1]+extra*dz]
}

// Plan alternating swings by distance travelled by the outside hip. A turn in place
// needs steps too. Work in unwrapped angles so a corner across +/-180 stays continuous.
function walking(S,heading,leg,hipX,scale,footAt,start,end,open){
 const n=S.length,Y=new Float64Array(n),yaw=new Float64Array(n)
 const shift=new Float64Array(n),load=new Float64Array(n),stride=new Float64Array(n)
 const radius=round(.3/DT)
 for(let i=0;i<n;i++){
  const raw=heading(i)
  Y[i]=i?raw+360*round((Y[i-1]-raw)/360):raw
 }
 // Ease into the heading ahead of the corner, then finish the rotation as the feet catch up.
 for(let i=0;i<n;i++){
  let sum=0
  for(let j=-radius;j<=radius;j++)sum+=Y[clamp(i+j,0,n-1)]
  yaw[i]=sum/(2*radius+1)
 }
 for(let i=1;i<n;i++){
  const turn=abs(yaw[i]-yaw[i-1])*rad
  const travel=S[i]-S[i-1]+turn*hipX*scale
  if(travel>1e-8)stride[i]=max(DT/.38,travel/(leg*scale*.76),turn/.53)
 }
 for(let a=0;a<n-1;){
  if(!stride[a+1]){a++;continue}
  let b=a,total=0
  while(b+1<n&&stride[b+1])total+=stride[++b]
  const steps=min(b-a,max(2,Math.ceil(total)))
  const edges=[a]
  let progress=0
  for(let i=a+1;i<b;i++){
   progress+=stride[i]
   if(edges.length<steps&&progress>=edges.length*total/steps)edges.push(i)
  }
  edges.push(b)
  // Bring weight onto the support leg just before lift-off. The last two
  // landings form a stable stance at the destination, even on a short walk.
  const first=yaw[edges[1]]<yaw[a]?0:1
  const balance=[[max(0,a-round(.18/DT)),0]]
  for(let j=0;j<edges.length-1;j++){
   const k=(first+j)%2,lo=edges[j],hi=edges[j+1]
   const touch=hi-round(.14*(hi-lo))
   const mid=j>=edges.length-3?b:round((touch+edges[j+2])/2)
   end(k,lo)
   const goal=footAt(S[mid],yaw[mid],k)
   const landing=clearShoe(goal,yaw[mid],k,open[1-k],hipX,scale)
   start(k,touch,landing,'walk',{yaw:yaw[mid]})
   balance.push([lo+round(.23*(hi-lo)),k===0?1:-1])
   for(let i=lo;i<hi;i++)load[i]=sin(PI*(i-lo)/(hi-lo))**2
  }
  balance.push([b,0])
  const bias=keyed(balance)
  for(let i=balance[0][0];i<=b;i++)shift[i]=bias(i)*.026*scale
  a=b
 }
 return {yaw,shift,load}
}
// Bake the whole track. frames[f] is the state at frame f (30 fps); ticks are 1/120 s.
function bake(tr,count){
 const [leg,hipX,scale]=BUILD[tr.who]
 const gait=merge(DEFAULTS.gait,tr.gait),hopCfg=merge(DEFAULTS.hop,tr.hop),brakeCfg=tr.brake?{...merge(DEFAULTS.brake,tr.brake),t:tr.brake.t}:null
 const inertia=merge(DEFAULTS.inertia,tr.inertia)
 const weight=tr.weight?.mode==='weight'?tr.weight:null
 const walk=isWalk(tr)
 const path=polyline(tr.path),dist=curve(tr.keys,walk),face=keyed(tr.face),crouchKey=keyed(tr.crouch),leanKey=keyed(tr.lean),grip=keyed(tr.grip)
 const N=count*STEPS+STEPS,T=i=>i*DT
 const cadence=v=>gait.cadence[0]+gait.cadence[1]*v
 const duty=v=>clamp(gait.duty[0]+gait.duty[1]*v,gait.duty[2],gait.duty[3])
 const S=new Float64Array(N),V=new Float64Array(N)
 for(let i=0;i<N;i++)[S[i],V[i]]=dist(T(i))
 const sAt=t=>dist(t)[0]
 const headingAt=i=>path.yaw(S[i])+face(T(i))
 const side=[-1,1]
 // Foot position for a body distance s and facing yaw: the hip line, offset sideways from the path.
 function footAt(s,yaw,k,ahead=0){
  const [x,z]=path.at(s+ahead),a=yaw*rad,off=side[k]*hipX*scale
  return [x+off*cos(a),z-off*sin(a)]
 }
 const hops=(tr.hops||[]).map(h=>{
  const c={...hopCfg,...h}
  const tg=c.t-c.crouch,tp=tg+c.gather*c.crouch,tl=c.t+c.air,tr2=tl+c.land
  return {...c,tg,tp,tl,tr:tr2}
 })
 const brake=brakeCfg&&(()=>{
  const final=tr.keys.at(-1)[1]+brakeCfg.feet
  return {...brakeCfg,start:brakeCfg.t,stop:brakeCfg.t+brakeCfg.skid,from:final-brakeCfg.slide,to:final}
 })()
 // 1. Contacts. Each foot keeps a list of stances {on, off, pos, kind, slide?}.
 const contacts=[[],[]],open=[null,null],phase=new Float64Array(N)
 const start=(k,i,pos,kind,extra={})=>{const c={on:i,off:null,pos,kind,...extra};contacts[k].push(c);open[k]=c;return c}
 const end=(k,i)=>{if(open[k]){open[k].off=i;open[k]=null}}
 for(const k of [0,1])start(k,0,footAt(S[0],headingAt(0),k),'stand',{yaw:headingAt(0)})
 const steps=walk?walking(S,headingAt,leg,hipX,scale,footAt,start,end,open):null
 const yawAt=steps?i=>steps.yaw[i]:headingAt
 function position(i){
  const p=path.at(S[i])
  if(steps){
   const a=yawAt(i)*rad
   p[0]+=steps.shift[i]*cos(a);p[1]-=steps.shift[i]*sin(a)
  }
  return p
 }
 let phi=0,mode='gait',hopIndex=0,pending=[],turnAt=[-1,-1]
 for(let i=0;!walk&&i<N;i++){
  const t=T(i),h=hops[hopIndex]
  if(brake&&t>=brake.start-brake.pre&&mode!=='brake'&&mode!=='braced'){
   for(const k of [0,1])end(k,i)
   mode='brake'
  }
  if(mode==='brake'&&t>=brake.start){
   // Brace feet land in the current stance and skid into the stance the body will settle in.
   const settle=min(N-1,round(max(brake.stop,stopTime())/DT))
   for(const k of [0,1])start(k,i,footAt(brake.from,yawAt(i),k),'brace',{slide:{to:footAt(brake.to,yawAt(settle),k),t0:brake.start,t1:brake.stop}})
   mode='braced'
  }
  if(mode==='gait'&&h&&t>=h.tg){for(const k of [0,1])end(k,i);mode='hop'}
  if(mode==='hop'){
   // Takeoff and landing feet sit under the body at the middle of their stance.
   if(t>=h.tp&&!h.planted){h.planted=true;for(const k of [0,1])start(k,i,footAt(sAt((h.tp+h.t)/2)-h.back,yawAt(i),k),'takeoff')}
   if(t>=h.t&&!h.flying){h.flying=true;for(const k of [0,1])end(k,i)}
   if(t>=h.tl&&!h.landed){h.landed=true;for(const k of [0,1])start(k,i,footAt(sAt((h.tl+h.tr)/2)+h.ahead,yawAt(i),k),'land')}
   if(t>=h.tr){
    // Resume the gait as if foot 0 were finishing a stance: both feet leave the landing almost together.
    phi=floor(phi)+1+duty(V[i])-.02
    end(1,i)
    mode='gait';hopIndex++
   }
  }
  if(mode==='gait'){
   const v=V[i],moving=v>gait.start
   pending=pending.filter(p=>{if(i>=p.at){start(p.k,i,footAt(S[i],yawAt(i),p.k),'stand',{yaw:yawAt(i)});return false}return true})
   const settling=(!open[0]||!open[1])&&!pending.length
   if(moving||settling){
    // Each foot's phase is phi (foot 0) or phi + 0.5 (foot 1). Touchdown when it wraps, lift-off at the duty factor.
    const prev=phi
    phi+=DT*cadence(moving?v:0)
    for(const k of [0,1]){
     const before=prev+k*.5,after=phi+k*.5,D=duty(v),fa=after-floor(after),fb=before-floor(before)
     if(!open[k]&&!pending.some(p=>p.k===k)&&floor(after)>floor(before)){
      if(moving)start(k,i,null,'gait')
      else start(k,i,footAt(S[i],yawAt(i),k),'stand',{yaw:yawAt(i)})
     }else if(open[k]&&(open[k].kind!=='stand'||moving)&&fa>=D&&open[k].on<i)end(k,i)
    }
   }else{
    // Standing still: re-plant a foot (the other one planted) when the body has turned more than 18 degrees.
    for(const k of [0,1]){
     const c=open[k]
     if(c?.kind==='stand'&&open[1-k]&&!pending.length&&abs(yawAt(i)-c.yaw)>18){
      end(k,i);turnAt[k]=i
      pending.push({k,at:i+round(.12/DT)})
     }
    }
   }
  }
  phase[i]=phi
 }
 for(const k of [0,1])if(open[k])open[k].off=N-1
 // Gait stances land where the body will be at mid-stance.
 for(const k of [0,1])for(const c of contacts[k])if(!c.pos){
  const mid=min(N-1,round((c.on+c.off)/2))
  c.pos=footAt(S[mid],yawAt(mid),k)
 }
 // 2. Per-tick foot targets, root lift and dip.
 const hopAt=t=>hops.find(h=>t>=h.tg&&t<h.tr+.4)
 const ground=ANKLE*scale
 function foot(k,i){
  const t=T(i),list=contacts[k]
  let j=list.findIndex(c=>c.on<=i&&i<=c.off)
  if(j>=0){
   const c=list[j],u=(i-c.on)/max(1,c.off-c.on)
   let [x,z]=c.pos,skid=false,pitch=0
   if(c.slide){
    const w=smoother((t-c.slide.t0)/(c.slide.t1-c.slide.t0))
    // Keep the braced ankle just ahead of the advancing pelvis, including on short legs.
    const eased=tr.weight?clamp((S[i]-sAt(c.slide.t0))/Math.max(.001,sAt(c.slide.t1)-sAt(c.slide.t0)),0,1):1-(1-w)**2
    x+=(c.slide.to[0]-x)*eased;z+=(c.slide.to[1]-z)*eased
    skid=t<c.slide.t1
    pitch=-.38*(1-smooth((t-c.slide.t1)/.3))
   }else if(c.kind==='gait'){
    const span=(c.off-c.on)*DT
    pitch=-.22*(1-smooth((t-T(c.on))/(.25*span)))+.42*smooth((t-T(c.on)-.62*span)/(.38*span))
   }else if(c.kind==='takeoff'){
    const h=hops.find(h=>abs(h.tp-T(c.on))<DT*1.5)
    pitch=.5*smooth((t-(h.t-.08))/.08)
   }else if(c.kind==='land')pitch=.3*(1-smooth((t-T(c.on))/.09))
   return {x,y:ground,z,pitch,planted:true,skid,kind:c.kind,...(walk?{yaw:c.yaw}:{})}
  }
  // Swing between the previous stance and the next one.
  const prev=list.filter(c=>c.off<i).at(-1),next=list.find(c=>c.on>i)
  const from=prev?endPos(prev):list[0].pos,to=next?next.pos:from
  const a=prev?prev.off:0,b=next?next.on:i+1,u=clamp((i-a)/max(1,b-a),0,1)
  const w=smoother(u),span=hypot(to[0]-from[0],to[1]-from[1])
  if(walk){
   const arc=sin(PI*u)**2,height=min(.22*leg*scale,.035*scale+.11*span)
   return {x:from[0]+(to[0]-from[0])*w,z:from[1]+(to[1]-from[1])*w,y:ground+height*arc,
    yaw:prev.yaw+(next.yaw-prev.yaw)*w,pitch:.19*sin(2*PI*u)*arc,planted:false,skid:false,kind:'swing'}
  }
  let y=ground+clamp(.25*span+.02,.025,gait.lift)*scale*sin(PI*u)**.9
  let pitch=.35*(1-smooth(u/.5))-.18*smooth((u-.7)/.3)
  const h=hops.find(h=>i>=h.t/DT-.5&&i<=h.tl/DT+.5)
  if(prev?.kind==='takeoff'&&next?.kind==='land'&&h){
   y=ground+lift(i)+h.tuck*scale*sin(PI*u)**.8
   pitch=.3*sin(PI*u)
  }
  return {x:from[0]+(to[0]-from[0])*w,y,z:from[1]+(to[1]-from[1])*w,pitch,planted:false,skid:false,kind:'swing'}
 }
 function endPos(c){return c.slide?c.slide.to:c.pos}
 function lift(i){
  const t=T(i)
  for(const h of hops)if(t>h.t&&t<h.tl){const u=(t-h.t)/h.air;return h.height*scale*4*u*(1-u)}
  return 0
 }
 // 3. Run the springs and record the frames.
 // Lower natural frequencies lag further behind the root: torso, then ear roots, ear tips, then the bag.
 const body=weight?spring(...weight.spring):spring(3.2,.38),armFling=spring(2,.32),badge=spring(2.2,.2),bagQ=spring(.9,walk ? .46 : .24),bagY=spring(2.2,walk ? .42 : .22),pom=spring(3,.2)
 const ears=[[spring(EAR.root[0],EAR.root[1]),spring(EAR.tip[0],EAR.tip[1])],[spring(EAR.root[0]*.92,EAR.root[1]*.94),spring(EAR.tip[0]*.92,EAR.tip[1]*.94)]]
 // Pseudo-force gain: braking (ff > 0) and starting (ff < 0) are tuned separately.
 const push=(ff,brake,go)=>ff>0?brake*ff:go*ff
 const earGain=[[1,1],[1.12,1.1]]
 const kicks=(tr.twitch||[]).map(t=>round(t/DT))
 const frames=[],rootY=new Float64Array(N)
 const flightOf=new Int32Array(N).fill(-1)
 const feetAt=[]
 for(let i=0;i<N;i++){
  const f=[foot(0,i),foot(1,i)]
  if(walk)for(const k of [0,1])if(!f[k].planted){
   const other=f[1-k],p=f[k]
   const [x,z]=clearShoe([p.x,p.z],p.yaw,k,{pos:[other.x,other.z],yaw:other.yaw},hipX,scale)
   p.x=x;p.z=z
  }
  feetAt.push(f)
 }
 // Running flight windows: neither foot planted while moving and not inside a hop.
 const flights=[]
 for(let i=0,a=-1;i<N;i++){
  const air=!feetAt[i][0].planted&&!feetAt[i][1].planted&&!hops.some(h=>T(i)>=h.t&&T(i)<=h.tl)
  if(air&&a<0)a=i
  if(!air&&a>=0){flights.push([a,i]);a=-1}
 }
 const dipAt=new Float64Array(N)
 for(let i=0;i<N;i++){
  const t=T(i),v=V[i]
  let dip=-crouchKey(t)*scale-gait.crouch*scale*min(1,v/1.5),up=lift(i)
  if(steps)dip-=.018*abs(steps.shift[i])/.026+.012*scale*steps.load[i]
  for(const k of [0,1]){
   const f=feetAt[i][k],c=contacts[k].find(c=>c.on<=i&&i<=c.off)
   if(f.planted&&c?.kind==='gait'){const u=(i-c.on)/max(1,c.off-c.on);dip-=gait.bob*scale*min(1,v/1.2)*sin(PI*u)}
  }
  for(const [a,b] of flights)if(i>=a&&i<b&&V[i]>1){up+=gait.flight*scale*min(1,v/2)*sin(PI*(i-a)/(b-a));break}
  for(const h of hops){
   if(t>=h.tg&&t<h.t)dip-=h.depth*scale*smooth((t-h.tg)/(.8*h.crouch))*(1-smooth((t-(h.t-.07))/.07))
   if(t>=h.tl&&t<h.tr+.12)dip-=h.depth*1.15*scale*sin(PI*clamp((t-h.tl)/(h.tr+.12-h.tl),0,1)**.7)
  }
  if(brake&&weight){
   const load=smooth((t-brake.start+.045)/weight.load)
   const rise=smoother((t-brake.stop+.04)/weight.recover)
   const rebound=weight.rebound*leg*scale*sin(PI*rise)
   dip+=rebound-brake.dip*scale*load*(1-rise)
  }else if(brake&&t>=brake.start)dip-=brake.dip*scale*smooth((t-brake.start)/.08)*(1-smooth((t-brake.stop-.1)/.25))
  dipAt[i]=dip;rootY[i]=up
 }
 // Keep every planted foot within reach: lower the hips where a stance foot would straighten the leg, blended
 // over a longer window on walking turns so the pelvis eases into and out of a deep stance.
 const reach=.985*leg*scale,hip=(leg+.13)*scale,need=new Float64Array(N)
 for(let i=0;i<N;i++){
  const [x,z]=position(i),a=yawAt(i)*rad
  for(const k of [0,1]){
   const f=feetAt[i][k]
   if(!f.planted)continue
   const d=(f.x-x)*sin(a)+(f.z-z)*cos(a)
   const lateral=walk?(f.x-x)*cos(a)-(f.z-z)*sin(a)-side[k]*hipX*scale:0
   const top=f.y+sqrt(max(0,reach*reach-d*d-lateral*lateral))
   need[i]=max(need[i],rootY[i]+hip+dipAt[i]-top)
  }
 }
 const W=round((walk ? .12 : .06)/DT)
 for(let i=0;i<N;i++){
  let extra=0
  for(let j=max(0,i-W);j<=min(N-1,i+W);j++)if(need[j]>0)extra=max(extra,need[j]*(.5+.5*cos(PI*(j-i)/W)))
  dipAt[i]-=extra
 }
 for(let i=0;i<N;i++){
  const t=T(i),v=V[i]
  const a=i>0&&i<N-1?(V[i+1]-V[i-1])/(2*DT):0
  const y=i>0&&i<N-1?(rootY[i+1]+dipAt[i+1]-2*(rootY[i]+dipAt[i])+rootY[i-1]+dipAt[i-1])/(DT*DT):0
  const ff=-clamp(a,-40,40)/scale,fy=-clamp(y,-60,60)/scale
  if(kicks.includes(i))for(const [,tip] of ears)tip.kick(-2.2)
  const lean=body.step(gait.lean*min(1,v/2.4)+leanKey(t),inertia.body*((weight?weight.spring[0]**2*.67:12.9)*max(ff,0)+3*min(ff,0)))
  const fling=armFling.step(0,inertia.arms*push(ff,8,4))
  const bq=bagQ.step(0,inertia.bag*push(ff,2.4,4.6)),by=bagY.step(0,inertia.bag*.9*fy)
  const bd=badge.step(0,inertia.badge*push(ff,9,9))
  const pm=pom.step(0,inertia.pom*1.1*fy)
  const earState=ears.map(([root,tip],k)=>{
   const g=earGain[k],drive=walk ? .56 : 1
   // Running sweeps the ears back a little (drag), so the stop releases them forward on top of the pseudo-force.
   // Foot strikes (downward pseudo-force) flop the tips forward, push-offs flick them back.
   const sweep=inertia.ears*min(1,v/2.4)
   const p=root.step(-EAR.drag[0]*sweep,inertia.ears*drive*g[0]*(push(ff,EAR.brake[0],EAR.go[0])-EAR.lift*fy))
   const b=tip.step(-EAR.drag[1]*sweep,inertia.ears*drive*g[1]*(push(ff,EAR.brake[1],EAR.go[1])-EAR.bounce*fy))
   return {pitch:soft(p,.7),tip:soft(b,.45)}
  })
  if(i%STEPS)continue
  const [x,z]=position(i),yaw=yawAt(i),feet=feetAt[i]
  // Arms: opposite to the leg on the same side, scaled by speed; hop and brake add their own swing.
  const heading=[sin(yaw*rad),cos(yaw*rad)]
  const rel=feet.map(f=>((f.x-x)*heading[0]+(f.z-z)*heading[1])/(.14*scale))
  const run=min(1,v/.8),hop=hopAt(t)
  let hopArm=0
  if(hop){
   hopArm+=.75*smooth((t-hop.tg)/(.7*hop.crouch))*(1-smooth((t-hop.t+.05)/.1))
   hopArm-=1.15*smooth((t-hop.t+.05)/.12)*(1-smooth((t-hop.tl+.05)/.15))
   hopArm-=.45*smooth((t-hop.tl+.05)/.1)*(1-smooth((t-hop.tr)/.25))
  }
  const arms=side.map((s,k)=>{
   if(walk)return {swing:-.46*gait.arms*run*clamp(rel[1-k],-1,1)-.45*fling,bend:-.3-.28*run,out:.055*run}
   const swing=gait.arms*run*clamp(rel[1-k],-1.2,1.2)*(hop?1-smooth((t-hop.tg)/.1)*(1-smooth((t-hop.tr)/.2)):1)
   return {swing:clamp(-swing+hopArm-fling,-1.9,1.1),bend:-.3-.75*run-.35*abs(hopArm)/1.15,out:.1*run+.3*max(0,-hopArm)}
  })
  const squash=clamp(-dipAt[i]/scale*.55-(rootY[i]>.05*scale?.035:0),-.05,.07)
  frames.push({t,x,z,yaw,s:S[i],speed:v,accel:a,lift:rootY[i],dip:dipAt[i],lean,squash,grip:clamp(grip(t),0,1),
   feet,...(steps?{turnLead:clamp((yawAt(min(i+14,N-1))-yaw)*rad,-.32,.32)}:{}),
   arms,ears:earState,bag:{q:soft(bq,.6),y:soft(by,.08)},badge:soft(bd,.6),pom:soft(pm,.05),phase:phase[i],ground})
 }
 return {frames,contacts:contacts.map(list=>list.map(c=>({on:c.on*DT,off:c.off*DT,pos:c.pos,kind:c.kind,slide:c.slide||null}))),
  hops:hops.map(({tg,tp,t,tl,tr:end,air,height})=>({gather:tg,plant:tp,takeoff:t,land:tl,recover:end,air,height})),
  brake:brake&&{start:brake.start,feetStop:brake.stop,rootStop:stopTime(),from:brake.from,to:brake.to},
  scale,leg,hipX,ground,sole:SOLE*scale,flights:flights.map(([a,b])=>[a*DT,b*DT])}
 function stopTime(){const k=tr.keys;for(let i=k.length-1;i>0;i--)if(k[i][1]!==k[i-1][1])return k[i][0];return k[0][0]}
}
function round(x){return Math.round(x)}
const baked=new WeakMap()
function sample(track,frame){
 if(!baked.has(track))baked.set(track,bake(track,track.frames))
 const b=baked.get(track)
 return b.frames[clamp(frame,0,b.frames.length-1)]
}
function plan(track){
 if(!baked.has(track))baked.set(track,bake(track,track.frames))
 return baked.get(track)
}
// Camera follow: a critically damped filter on a point ahead of the actor, baked from t=0 like the track itself.
// The filter lags a steady run by `smooth` seconds, so it aims lead + smooth ahead and the net lead is `lead`.
const followed=new WeakMap()
function follow(spec,frame){
 if(!followed.has(spec)){
  const b=plan(spec.track),path=polyline(spec.track.path),dist=curve(spec.track.keys,isWalk(spec.track))
  const w=2/max(.02,spec.smooth??.3),lead=spec.lead??.3,[ox,oz]=spec.offset??[0,0]
  let x=null,z=null,vx=0,vz=0
  const out=[]
  for(let i=0;i<b.frames.length*STEPS;i++){
   const [tx,tz]=path.at(dist(i*DT+lead+(spec.smooth??.3))[0])
   const gx=tx+ox,gz=tz+oz
   if(x===null){x=gx;z=gz}
   vx+=DT*(w*w*(gx-x)-2*w*vx);vz+=DT*(w*w*(gz-z)-2*w*vz)
   x+=DT*vx;z+=DT*vz
   if(i%STEPS===0)out.push([x,z])
  }
  followed.set(spec,out)
 }
 const out=followed.get(spec)
 return out[clamp(frame,0,out.length-1)]
}
const bearingOffset=(tr,t)=>keyed(tr.face)(t)
module.exports={bearingOffset,isWalk,validateTrack,bake,sample,plan,follow,curve,polyline,BUILD,ANKLE,SOLE,DT,DEFAULTS}
