// V11.1: one acceleration-driven spring per secondary-motion axis. All values
// are baked in episode time; the renderer never advances a spring.
const loco=require('./locomotion.cjs')
const {acting}=require('../acting.cjs')
const {lookBlend,propPose0}=require('../interaction/plan.cjs')
const attention=require('./attention.cjs')
const {PI,sin,cos,abs,hypot}=Math
const rad=PI/180,dt=1/120
const clamp=(x,a=-1,b=1)=>Math.max(a,Math.min(b,x))
const diff=(a,b)=>((a-b+180)%360+360)%360-180
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const profile={
 mochi:{ear:1,tip:1,roll:1},bear:{ear:.28,tip:.25,roll:.32},kongi:{ear:.36,tip:.3,roll:.45},
 turtle:{ear:0,tip:0,roll:0},otter:{ear:.34,tip:.3,roll:.4},fox:{ear:.68,tip:.4,roll:.68}
}
function oscillator(bank,k,target,hz,zeta,cap){
 const q=bank[k]??={x:0,v:0},w=2*PI*hz
 for(let i=0;i<4;i++){
  q.v+=(w*w*(clamp(target,-cap,cap)-q.x)-2*zeta*w*q.v)*dt
  q.x+=q.v*dt
  if(abs(q.x)>cap){q.x=clamp(q.x,-cap,cap);if(Math.sign(q.x)===Math.sign(q.v))q.v=0}
 }
 return q.x
}
function motion(p,f,shot,sample){
 const q=sample(p.tracks,(f-shot.at)/30),m=p.loco?loco.sample(p.loco,f):null
 return {q,m,x:m?.x??q.x??0,z:m?.z??q.z??q.move??0,yaw:m?.yaw??q.yaw??0,
  y:(m?.lift??0)+(m?.dip??0)+(q.lift??0),lean:m?.lean??q.lean??0}
}
// Actor/point targets can be sampled without changing the look/IK system.
// For handoffs only the planned contact position is available here; the real
// prop's carry and reach pose is still solved by the browser.
function gazeTurn(p,shot,f,sample,me){
 if(p.gazeActing&&p.manualTurn)return 0
 const look=shot.interactions?.find(x=>x.type==='look'&&x.who===p.who)
 if(!look)return 0
 const at=p.gazeActing?attention.blend(look,f/30).head:lookBlend(look,f/30).head
 const angle=target=>{
  const other=shot.players.find(x=>x.who===target)
  const give=shot.interactions?.find(x=>x.type==='handoff'&&x.id===target)
  const receiver=give&&shot.players.find(x=>x.who===give.receiver)
  const planned=receiver?propPose0(give,motion(receiver,f,shot,sample)).p:null
  const xy=other?motion(other,f,shot,sample):Array.isArray(target)?{x:target[0],z:target[2]}:planned?{x:planned[0],z:planned[2]}:null
  return xy?clamp(.63*diff(Math.atan2(xy.x-me.x,xy.z-me.z)/rad,me.yaw),-35.5,35.5):0
 }
 return at.weights?at.weights.reduce((sum,q)=>sum+q.w*angle(q.target),0):angle(at.from)+(angle(at.to)-angle(at.from))*at.w
}
function source(p,shot,f,sample,posesAt){
 const a=motion(p,f,shot,sample)
 const act=shot.motion==='spring'?acting(p,shot.end-shot.at,f-shot.at,sample,posesAt):null
 a.head=a.yaw+.88*(act?.yaw??a.q.turn??0)+gazeTurn(p,shot,f,sample,a)
 // Nods and expressive leans move the face even with both feet planted.
 const e=p.expression?.[f-shot.at]
 a.nod=a.lean+(e?.pitch??0)+.38*(e?.lean??0)+(e?.gesture?.lean??0)
 return a
}
function prepare(ep,shots,sample,posesAt,gust){
 const memory=new Map()
 for(const [i,shot] of shots.entries())for(const [j,p] of shot.players.entries()){
  const s=ep.shots[i],a=s.actors[j],enabled=a.secondaryMotion??s.secondaryMotion??ep.secondaryMotion??false
  const follow=enabled==='follow'
  if(typeof enabled!=='boolean'&&!follow)throw Error('secondaryMotion must be boolean or "follow"')
  if(a.resetSecondary!=null&&typeof a.resetSecondary!=='boolean')throw Error('resetSecondary must be boolean')
  if(!enabled)continue
  if(!['v4','soft','doll'].includes(ep.design))throw Error('secondaryMotion needs the compact design')
  const wind=a.wind??s.wind??ep.wind??0,keys=a.windKeys??s.windKeys
  const fabric=a.fabric??s.fabric??ep.fabric??(keys!=null)
  if(typeof fabric!=='boolean')throw Error('Expected boolean fabric')
  if(fabric&&keys!=null&&(!Array.isArray(keys)||!keys.every((q,k)=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&q[0]>=0&&q[0]<=(shot.end-shot.at)/30&&(!k||q[0]>keys[k-1][0])&&Math.abs(q[1])<=1)))throw Error('Invalid windKeys')
  const old=memory.get(p.who),same=old?.end===shot.at&&old.set===shot.set&&old.scene===s.scene&&!a.resetSecondary
  const bank=same?old.bank:{},kind=profile[p.who],scale=loco.BUILD[p.who][2]
  // Do not resume a suspended sideways swing after a legacy-only shot.
  if(same&&!follow)for(const k of ['earSide0','earSide1','bagRoll','cheekSide'])delete bank[k]
  // Keep the spring on a camera cut. Only differentiate across it when the
  // physical placement agrees; discontinuous staging is not an impact.
  const first=source(p,shot,shot.at,sample,posesAt)
  const continuous=same&&(old.track&&old.track===p.loco||hypot(first.x-old.prev.x,first.z-old.prev.z)<.16&&abs(diff(first.yaw,old.prev.yaw))<30)
  let prev=continuous?old.prev:null,vel=continuous?old.vel:[0,0,0,0,0,0],ready=continuous&&old.ready
  if(continuous&&abs(first.nod-prev.nod)>.09){prev={...prev,nod:first.nod};vel=[...vel];vel[5]=0}
  if(continuous&&abs(diff(first.head,prev.head))>8){prev={...prev,head:first.head};vel=[...vel];vel[4]=0}
  if(a.resetFabric)for(const k of ['hem','cuff','lift','drag','belly','fur','fluff'])delete bank[k]
  p.secondary=[]
  const phase=(p.seed%127)*.17
  for(let f=shot.at;f<shot.end;f++){
   const v=source(p,shot,f,sample,posesAt),clock=f/30
   const raw=prev?[(v.x-prev.x)*30,(v.z-prev.z)*30,(v.y-prev.y)*30,diff(v.yaw,prev.yaw)*30*rad,diff(v.head,prev.head)*30*rad,(v.nod-prev.nod)*30]:[0,0,0,0,0,0]
   // Filter the sampled derivative, avoiding alternating acceleration spikes from
   // the discrete foot contacts. Springs themselves still run at 120 Hz.
   const next=raw.map((x,k)=>vel[k]+.56*(x-vel[k]))
   const acc=ready?next.map((x,k)=>(x-vel[k])*30):[0,0,0,0,0,0]
   const theta=v.yaw*rad,front=sin(theta),forward=cos(theta)
   const linear=clamp((-(acc[0]*front+acc[1]*forward))/scale/17)
   const longitudinal=v.m?clamp(-v.m.accel/scale/17):linear
   const lateral=clamp((-acc[0]*forward+acc[1]*front)/scale/12)
   const vertical=clamp(-acc[2]/scale/27)
   const turn=clamp(-acc[3]/22-.13*next[3]),head=clamp(-acc[4]/24-.12*next[4])
   const nod=follow?clamp(-acc[5]/24-.14*next[5]):0
   const speed=v.m?.speed??hypot(next[0],next[1]),drag=clamp(speed/3,0,1)
   const air=fabric?gust(keys,(f-shot.at)/30,wind)*(.88+.12*sin(clock*7+phase)):0
   const sw=air*cos(theta),fw=air*sin(theta)
   const limits=p.loco?.inertia??{},gain=k=>limits[k]??1
   const tw=(p.loco?.twitch??[]).reduce((n,t)=>n+Math.exp(-(((clock-t)/.065)**2)),0)
   const spring=(k,target,hz,z,cap)=>oscillator(bank,k,target,hz,z,cap)
   const ears=[0,1].map(k=>{
    const e=kind.ear*gain('ears'),tip=kind.tip*gain('ears')
    const pitch=spring('ear'+k,e*(.41*longitudinal+.046*vertical-.085*drag+.045*fw+.125*nod),2.65-k*.14,.54,.27)
    const roll=spring('earRoll'+k,kind.roll*gain('ears')*(-.095*lateral-.105*head-.052*turn-.048*sw),2.75-k*.12,.58,.17)
    // Local +x is opposite positive ear roll. Drive the tip from the stem
    // so its bend peaks later and dies away without looping idle motion.
    const side=follow?spring('earSide'+k,-.92*roll,2.12-k*.09,.59,.135):0
    return {pitch,roll,...(follow?{side}:{}),tip:spring('earTip'+k,tip*(.19*longitudinal+.12*vertical-.05*drag-.17*tw)+.62*pitch,1.65-k*.09,.50,.28)}
   })
   const bagQ=spring('bagQ',gain('bag')*(.53*longitudinal-.16*drag+.055*vertical),1.35,.50,.33)
   const bagY=spring('bagY',gain('bag')*(.047*vertical+.010*abs(longitudinal)),2.25,.60,.045)
   const grip=v.m?.grip??0,release=1-smooth(grip)
   // The pack sits behind the yaw axis. A head-only turn leaves it still.
   const bagRoll=follow?spring('bagRoll',gain('bag')*(.16*lateral-.23*turn)*release,1.68,.62,.19):0
   const badge=spring('badge',gain('badge')*(.32*lateral+.28*turn+.19*sw),2.1,.52,.48)
   const badgePitch=spring('badgePitch',gain('badge')*(.52*longitudinal-.11*drag+.09*vertical+.14*fw),2.0,.53,.42)
   const hem=spring('hem',-.63*lateral-.37*turn+.72*sw,2.3,.56,1)
   const cuff=spring('cuff',.62*hem-.25*turn,3.45,.62,1)
   const lift=spring('lift',.63*vertical+.29*abs(longitudinal),2.85,.58,1)
   const clothDrag=spring('drag',.65*longitudinal-.36*drag+.63*fw,2.45,.56,1)
   const belly=spring('belly',.48*vertical+.31*longitudinal,3.1,.68,.65)
   const cheek=spring('cheek',.54*vertical+.18*longitudinal+.38*nod,4.4,.66,.65)
   const cheekSide=follow?spring('cheekSide',.91*head+.5*lateral,4.8,.68,.85):0
   const fur=spring('fur',.5*sw-.5*turn-.25*lateral,5.1,.66,1)
   const fluff=spring('fluff',.47*vertical+.16*abs(air)*sin(clock*17+phase),6,.62,1)
   p.secondary.push({ears,bag:{q:bagQ*release,y:bagY*release,...(follow?{roll:bagRoll*release}:{})},badge,badgePitch,cheek,...(follow?{cheekSide}:{}),grip,
    flow:{hem,cuff,lift,badge,drag:clothDrag,belly,fur,fluff,phase:clock*9+phase},
    drive:{longitudinal,lateral,vertical,turn,head,speed,bodyLean:v.lean,headYaw:v.head}})
   ready=!!prev;prev=v;vel=next
  }
  memory.set(p.who,{bank,end:shot.end,set:shot.set,scene:s.scene,track:p.loco,prev,vel,ready})
 }
}
module.exports={prepare,oscillator}
