import {collectCopies} from './copier.js'
import {attendConference} from './conference.js'
import {serveMeal} from './meal.js'
import {workAtDesk} from './workstation.js'
// V9 Beta interactions in the browser: runs once per frame after every actor is posed (stage.js), so it sees the real
// transforms of everyone in the shot. Order: body (pant, lean, look torso and head) -> prop pose -> arms reach the
// prop on the real rig (reach.js) -> sleeves redraped -> face (eyes, mouth, cheeks, ears, tears) -> measurements.
// Nothing here keeps state between frames except the bite check, which is a pure function of the bite frame and is
// worked out before any later frame is drawn (episode.js asks pending()), so any frame can be drawn in any order.
import * as T from 'three'
import plan from './plan.cjs'
import {reach,palm,PAW} from './reach.js'
import {pawPress,eyeAnchor,gazeDirection,applyTargetGaze,measureTargetGaze,lookAvoidance} from '../animation/expression.js'
import attention from '../animation/attention.cjs'
import {prepareDaily,playDaily} from './daily'
import dailyPlan from './daily.cjs'
import {build} from './props.js'
const {PROPS,HANDS}=plan
const {abs,min,max,atan2,hypot,PI,sin,cos}=Math
const RAD=PI/180
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const arr=v=>[v.x,v.y,v.z]
const clamp=(x,a,b)=>max(a,min(b,x))
const r4=x=>Math.round(x*1e4)/1e4
// Paw ellipsoid in elbow space (v4 plush paw).
const PAW_R=V(.114,.152,.115)
const MOUTH=V(0,-.247,.65)
// Closest the drawn heads of two actors may come while a look turns them (metres, sampled mesh points).
const HEAD_GAP=.03,TOUCH=.02,SOFT_GAP=.05

// Weight (0..1) of a prop held in this actor's hands at time t, from the plan alone (any frame in any order): the
// giver of a handoff while it holds the prop (from the start of the action until it lets go), the receiver from the
// offer on. The stage keeps those arms and the body out of the emotion's lean and arm acting, which would otherwise
// swing the carried prop back and forth (giver) or pull the paws off a prop posed in the world (receiver).
export function carrying(list,who,t){
 let w=0
 for(const it of list||[])if(it.type==='handoff'){
  const ph=plan.phase(it,t)
  // The receiver stands ready from the offer (its arms would spread with a listening reaction just before the reach).
  // A desk handoff: the receiver gets ready only after the giver has laid the prop down.
  const from=it.desk?it.times.reach:it.t0??it.times.offer
  if(it.receiver===who)w=Math.max(w,ph.receiver,t>=from-.3?plan.smoother((t-from+.3)/.3):0)
  // The giver holds the prop from the start of the action (a desk giver already holds the board out over the table
  // edge at t0, so its arm is fully held from t0).
  const gfrom=it.t0??it.times.offer
  if(it.giver===who&&t>=gfrom-.3)w=Math.max(w,ph.giver*plan.smoother((t-gfrom+.3)/.3))
 }else if(it.fitPair&&(it.type==='pat'||it.type==='hug')&&(it.who===who||it.partner===who)){
  // A second pat or a held hug should stay on the sleeve even as the expression changes.
  w=Math.max(w,dailyPlan.phase(it,t).reach)
 }else if(it.type==='stick'&&it.who===who&&t>=it.t0&&t<it.t1){
  // V12.1: the paw pressing a paper on the clock is placed from the standing shoulder, so the emotion lean and roll
  // (which moved the shoulder up to 9 cm) fade out while the paw reaches and come back as it retracts.
  w=Math.max(w,dailyPlan.stickPhase(it,t).reach)
 }
 return w
}
export function createInteractions(scene){
 const props=new Map(),tears=new Map(),bites=new Map()
 const saved=[],values=[],vectors=[]
 function restore(){
  for(const [o,p,r] of saved){o.position.copy(p);o.rotation.copy(r)}
  for(const [u,v] of values)u.value=v
  for(const [u,v] of vectors)u.copy(v)
  saved.length=0;values.length=0;vectors.length=0
 }
 let current=null
 function prop(key,type,message){
  if(!props.has(key)){const p={...build[type](message),id:key,type};scene.add(p.root);p.root.visible=false;props.set(key,p)}
  return props.get(key)
 }
 // ------------------------------------------------------------ measures on the real rig
 // Gap between a head and another actor (its head and body, not its arms, which the handoff measures itself) on the
 // drawn meshes: closest pair of sampled vertices (head, ears, snout, glasses, clothes and fur strands). Vertices are
 // sampled every few (fur strands sit 1-2 cm apart), so under ~2 cm reads as touching. Only points inside the other
 // set's box (plus 15 cm) are compared, through a 5 cm grid.
 const meshSets=new Map()
 function points(m,part){
  const key=m.root.uuid+part
  let list=meshSets.get(key)
  if(!list){
   list=[];let total=0
   const arms=new Set(m.side.map(x=>x.arm))
   const walk=o=>{if(part==='body'&&arms.has(o))return
    if((o.isMesh||o.isPoints||o.isLine)&&o.geometry?.attributes?.position){list.push(o);total+=o.geometry.attributes.position.count}
    for(const c of o.children)walk(c)}
   walk(part==='head'?m.head:m.root)
   list.stride=Math.max(1,Math.ceil(total/(part==='head'?30000:45000)));meshSets.set(key,list)
  }
  m.root.updateMatrixWorld(true)
  const out=[],v=V()
  for(const o of list){
   let vis=true;for(let q=o;q;q=q.parent)if(!q.visible){vis=false;break}
   if(!vis)continue
   // Only the drawn vertices: a surface rebuilt every frame (soft-body.js marching cubes cloth, a 90000-vertex buffer)
   // keeps an earlier frame's vertices past its draw range, so reading the whole buffer made the head gap (and the
   // head turn it limits) depend on the frame drawn before (V12.1, EP.11 seek). Other meshes draw their whole buffer.
   const P=o.geometry.attributes.position,[from,to]=plan.drawnRange(o.geometry)
   for(let i=from;i<to;i+=list.stride){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);out.push(v.x,v.y,v.z)}
  }
  return out
 }
 // Closest approach of either head to the other actor.
 function headGap(ma,mb,reach=.15){
  const x=setGap(points(ma,'head'),points(mb,'body'),reach),y=setGap(points(mb,'head'),points(ma,'body'),reach)
  if(x)x.part='first head';if(y)y.part='second head'
  const g=!x?y:!y?x:x.d<=y.d?x:y
  if(g)g.touch=[...x?.touch??[],...y?.touch??[]]
  return g
 }
 function setGap(a,b,reach=.15){
  if(!a.length||!b.length)return null
  const box=p=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){lo[k]=min(lo[k],p[i+k]);hi[k]=max(hi[k],p[i+k])}return [lo,hi]}
  const near=(p,[lo,hi],m)=>{const o=[];for(let i=0;i<p.length;i+=3)if(p[i]>lo[0]-m&&p[i]<hi[0]+m&&p[i+1]>lo[1]-m&&p[i+1]<hi[1]+m&&p[i+2]>lo[2]-m&&p[i+2]<hi[2]+m)o.push(p[i],p[i+1],p[i+2]);return o}
  const ba=box(a),bb=box(b),A=near(a,bb,reach),B=near(b,ba,reach)
  if(!A.length||!B.length)return {d:reach,at:[(ba[0][0]+bb[0][0])/2,(ba[0][1]+bb[0][1])/2,(ba[0][2]+bb[0][2])/2],far:true}
  // Grid of B's points (5 cm cells); each A point looks at its own and neighbouring cells.
  const C=.05,key=(x,y,z)=>x+','+y+','+z,grid=new Map()
  for(let j=0;j<B.length;j+=3){const k=key(Math.floor(B[j]/C),Math.floor(B[j+1]/C),Math.floor(B[j+2]/C));let c=grid.get(k);if(!c)grid.set(k,c=[]);c.push(j)}
  // touch: every A point within TOUCH of B (the midpoint to its nearest B point), so a camera check can test them all.
  let best=C*C,at=null,ends=null
  const touch=[]
  for(let i=0;i<A.length;i+=3){
   const cx=Math.floor(A[i]/C),cy=Math.floor(A[i+1]/C),cz=Math.floor(A[i+2]/C)
   let own=TOUCH*TOUCH,mid=null
   for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
    const c=grid.get(key(cx+x,cy+y,cz+z));if(!c)continue
    for(const j of c){const dx=A[i]-B[j],dy=A[i+1]-B[j+1],dz=A[i+2]-B[j+2],d=dx*dx+dy*dy+dz*dz
     if(d<own){own=d;mid=[(A[i]+B[j])/2,(A[i+1]+B[j+1])/2,(A[i+2]+B[j+2])/2]}
     if(d<best){best=d;at=[(A[i]+B[j])/2,(A[i+1]+B[j+1])/2,(A[i+2]+B[j+2])/2];ends=[i,j]}}
   }
   if(mid)touch.push(mid)
  }
  // Nothing within one cell: report the cell size as a lower bound.
  if(!at)return {d:C,at:[(ba[0][0]+bb[1][0])/2,(ba[0][1]+bb[1][1])/2,(ba[0][2]+bb[1][2])/2],far:true}
  // head: the point on the head; other: the point on the other actor.
  return {d:Math.sqrt(best),at,head:A.slice(ends[0],ends[0]+3),other:B.slice(ends[1],ends[1]+3),touch}
 }
 function extent(m,k,n){
  const {elbow}=m.side[k];elbow.updateMatrixWorld(true)
  const e=elbow.matrixWorld.elements
  // |diag(r) M^T n| with M the linear part of the elbow's world matrix.
  const a=(e[0]*n.x+e[1]*n.y+e[2]*n.z)*PAW_R.x,b=(e[4]*n.x+e[5]*n.y+e[6]*n.z)*PAW_R.y,c=(e[8]*n.x+e[9]*n.y+e[10]*n.z)*PAW_R.z
  return hypot(a,b,c)
 }
 const sideIndex=(m,hand)=>m.side.findIndex(r=>r.s===HANDS[hand])
 function place(m){
  m.root.updateMatrixWorld(true)
  const p=m.root.getWorldPosition(V()),q=m.root.getWorldQuaternion(new T.Quaternion())
  const f=V(0,0,1).applyQuaternion(q)
  return {x:p.x,z:p.z,yaw:atan2(f.x,f.z)/RAD}
 }
 // Pose arm k toward target with weight w: joint angles blend from the stage pose to the reach solution.
 function pose(m,k,target,w,rest=null){
  const {s,arm,elbow}=m.side[k]
  if(w<=0)return null
  const from=[arm.rotation.x,arm.rotation.y,arm.rotation.z*s,elbow.rotation.x],ez=elbow.rotation.z
  const sol=reach(m,k,target,rest,rest!==null)
  const q=from.map((v,i)=>v+(sol.q[i]-v)*w)
  arm.rotation.set(q[0],q[1],s*q[2]);elbow.rotation.set(q[3],elbow.rotation.y*(1-w),ez*(1-w))
  arm.updateMatrixWorld(true)
  return sol
 }
 // Reach an attach point of a prop: refine the paw size along the normal in the solved pose.
 function grip(m,k,attach,w,keep=false,stable=false){
  const offset=ext=>{
   const side=plan.palmOffset(attach.grip,ext)+(attach.relief??0)
   return attach.roll==null?side:(ext+.006)*(1-attach.roll)+side*attach.roll
  }
  const goal=()=>attach.p.clone().addScaledVector(attach.n,offset(extent(m,k,attach.n)))
  if(w>0){
   // Recompute the target after each pass, then blend the joints.
   const {s,arm,elbow}=m.side[k]
   const from=[arm.rotation.x,arm.rotation.y,arm.rotation.z*s,elbow.rotation.x],ey=attach.roll!=null||stable&&!keep?elbow.rotation.y:0,ez=elbow.rotation.z
   // keep: prefer the stage pose among the arm poses that reach (no snap when the reach starts from the carry).
   // A single elbow-down branch across the entire transfer, independent of the previous draw.
   const rest=attach.rest??(stable?[0,-s*.38,.05,-1.85]:keep?from.slice():null)
   reach(m,k,goal(),rest,stable)
   // A rolling grip changes the projected paw radius as the elbow bends.
   if(attach.relief!=null)reach(m,k,goal(),rest,stable)
   const sol=reach(m,k,goal(),rest,stable)
   const q=from.map((v,i)=>v+(sol.q[i]-v)*w)
   arm.rotation.set(q[0],q[1],s*q[2]);elbow.rotation.set(q[3],ey*(1-w),ez*(1-w))
   arm.updateMatrixWorld(true)
  }
  const c=palm(m,k),ext=extent(m,k,attach.n),end=attach.p.clone().addScaledVector(attach.n,offset(ext))
  if(w>0)m.side[k].contact={weight:w,normal:attach.n.clone(),point:attach.p.clone(),grip:attach.grip}
  return {centre:c,ext,error:c.distanceTo(end),gap:c.clone().sub(attach.p).dot(attach.n)-ext}
 }
 function attachOf(type,root,name){
  const a=PROPS[type].attach[name]
  root.updateMatrixWorld(true)
  return {p:V(...a.p).applyMatrix4(root.matrixWorld),n:V(...a.n).normalize().transformDirection(root.matrixWorld),grip:a.grip}
 }
 // On a table a horizontal pinch would bury half the paw in the top.
 // Start on the upper edge and roll onto the side as the board rises.
 function deskGrip(at,it,raised=0){
  const top=V(0,1,0),half=PROPS[it.prop].size[1]/2
  const rise=plan.holdPoint(it,1)[1]-it.desk.p[1]
  const roll=plan.smoother((raised-.065)/clamp(rise-.065,.08,.26))
  at.p.y+=half*(1-roll)
  at.n.lerp(top,1-roll).normalize()
  at.roll=roll
  return at
 }
 function setProp(p,pose){
  p.root.visible=true
  p.root.position.set(...pose.p)
  p.root.rotation.set(pose.pitch??0,pose.yaw*RAD,0,'YXZ')
  p.root.scale.setScalar(1)
  p.root.updateMatrixWorld(true)
 }
 function transformOf(o){
  o.updateMatrixWorld(true)
  const p=V(),q=new T.Quaternion(),s=V();o.matrixWorld.decompose(p,q,s)
  return {p:arr(p).map(r4),q:[q.x,q.y,q.z,q.w].map(r4),s:arr(s).map(r4)}
 }
 // Lean the body forward about the hip (actor frame), keeping the legs where they are.
 function lean(rec,deg){
  if(!deg)return
  const {m,scale}=rec,a=deg*RAD,pivot=plan.BODY[rec.who].hip/scale
  const p=m.body.position,y=p.y-pivot,z=p.z
  p.y=pivot+y*cos(a)-z*sin(a);p.z=y*sin(a)+z*cos(a)
  m.body.rotation.x+=a
 }
 function headPoint(m,local){m.head.updateMatrixWorld(true);return m.head.localToWorld(local.clone())}

 // ------------------------------------------------------------ frame
 function frame(sceneData,cast){
  for(const {m} of cast.values())for(const side of m.side)side.contact=null
  for(const p of props.values())p.root.visible=false
  for(const t of tears.values())t.group.visible=false
  for(const {m} of cast.values())if(m.cheeks?.side){m.cheeks.side.value=0;m.cheeks.jaw.value=0}
  const list=sceneData.interactions
  current=null
  if(!list?.length&&!sceneData.workstation&&!sceneData.meal&&!sceneData.conference&&!sceneData.copier)return
  // Keep the stage's own pose of every joint this module changes, and put it back before the next frame is drawn
  // (restore()). Joints the stage does not set every frame would otherwise carry this frame into the next one,
  // and a frame would depend on the one drawn before it (seek).
  for(const {m} of cast.values()){
   const objs=[m.body,m.head,...Object.values(m.side||{}).flatMap(x=>[x.arm,x.elbow]),...(m.eyes||[]).map(x=>x.e)]
   for(const o of objs)if(o)saved.push([o,o.position.clone(),o.rotation.clone()])
   for(const x of m.eyes||[])if(x.flex)values.push([x.flex,x.flex.value])
   for(const u of [m.mouth?.part,m.cheeks])if(u&&typeof u.value==='number')values.push([u,u.value])
   if(m.mouth?.art?.value?.clone)vectors.push([m.mouth.art.value,m.mouth.art.value.clone()])
  }
  const t=sceneData.clock,log={t:r4(t),handoff:{},eat:{},look:{},tear:{},hands:[]}
  const touched=new Set(),bodyLean=new Map(),placed=new Set()
  const addLean=(who,d)=>bodyLean.set(who,(bodyLean.get(who)??0)+d)
  // Body: catching breath, and the lean a receiver or an eater needs to reach.
  for(const it of list){
   const rec=cast.get(it.who)
   if(it.type==='pant'&&rec){
    const {env,beat}=plan.pant(it,t)
    rec.m.body.position.y+=.018*env*beat/rec.scale
    addLean(it.who,env*(5+2.5*beat))
    rec.m.head.rotation.x+=.05*env*beat
    rec.pant=env*(.5+.5*beat)
   }
   if(it.type==='handoff'&&cast.has(it.receiver)){
    const ph=plan.phase(it,t),need=plan.receiverLean(it,0),hold=plan.receiverLean(it,1)
    // Sweep the clavicles around the chest without changing arm or clavicle lengths.
    const sweep=it.shoulderSweep??(it.desk?3:0)
    if(sweep)for(const {arm,s} of cast.get(it.receiver).m.side)
     arm.position.applyAxisAngle(V(0,1,0),-s*RAD*sweep*ph.receiver*(it.shoulderSweep==null?1-ph.hug:1))
    addLean(it.receiver,ph.receiver*(need+(hold-need)*ph.hug))
   }
   if(it.type==='eat'&&rec)addLean(it.who,5*plan.eatPhase(it,t).lift*(1-.5*plan.eatPhase(it,t).away))
  }
  for(const [who,d] of bodyLean){lean(cast.get(who),d);touched.add(who);log.lean={...log.lean,[who]:r4(d)}}
  const jobs=prepareDaily(list,cast,t)
  // Look: eyes, then head, then shoulders, toward actors or props (targets are read from this frame's transforms).
  const busy=new Map()
  for(const it of list)if(it.type==='handoff'){const ph=plan.phase(it,t);busy.set(it.giver,max(busy.get(it.giver)??0,ph.giver));busy.set(it.receiver,max(busy.get(it.receiver)??0,ph.receiver))}
  // Face the partner without twisting the reaching shoulder away. Apply the stance once
  // per actor even when two requests share the shot.
  const paired=new Set()
  for(const it of list)if(it.fitPair){
   for(const who of [it.who,it.partner]){
    if(paired.has(who))continue
    const rec=cast.get(who),other=cast.get(who===it.who?it.partner:it.who)
    if(!rec||!other)continue
    paired.add(who)
    busy.set(who,1)
    const sign=Math.sign(other.m.root.position.x-rec.m.root.position.x)
    rec.m.head.position.x-=sign*(it.type==='highfive'?.14:.18)
   }
  }
  const looks=[]
  for(const it of list)if(it.type==='look'&&cast.has(it.who))looks.push(it)
  // Aim along the line joining the head pivots. A forward offset on a still-turning
  // partner's face introduces parallax at close range and makes results depend on look order.
  const heads=new Map(looks.length?[...cast].map(([who,{m}])=>[who,m.head.getWorldPosition(V())]):[])
  const visualHeads=new Map(looks.some(it=>cast.get(it.who).actor.gazeActing)||window.inspectGaze?[...cast].map(([who,{m}])=>[who,eyeAnchor(m)]):[])
  const lookTarget=target=>{
   if(Array.isArray(target))return V(...target)
   if(heads.has(target))return heads.get(target).clone()
   const p=placed.has(target)&&props.get(target)
   if(p){p.root.updateMatrixWorld(true);return p.root.getWorldPosition(V())}
   return null
  }
  const offscreen=target=>sceneData.actors?.find(a=>a.who===target&&a.offscreen)
  const visualTarget=(target,final=false,modern=true)=>{
   if(Array.isArray(target))return V(...target)
   if(cast.has(target))return final?eyeAnchor(cast.get(target).m):visualHeads.get(target)?.clone()??eyeAnchor(cast.get(target).m)
   const a=modern&&offscreen(target)
   if(a){const height=plan.BODY[a.who]?.head[1]??({kongi:1.42,turtle:2.08,otter:1.59})[a.who],scale=({mochi:1,bear:1.3,kongi:.8,turtle:1.12,otter:.88,fox:1.05})[a.who],yaw=(a.loco?.yaw??a.keys?.[1]?.[2]??0)*RAD
    return V((a.x??0)+.56*scale*sin(yaw),height+(a.loco?.lift??0)+(a.loco?.dip??0),(a.z??0)+.56*scale*cos(yaw))}
   return lookTarget(target)
  }
  // Props first need their pose for a look at them: place handoff props now (from the current body pose).
  const handoffs=list.filter(it=>it.type==='handoff'&&cast.has(it.giver)&&cast.has(it.receiver))
  const eats=list.filter(it=>it.type==='eat'&&cast.has(it.who))
  for(const {m} of cast.values())m.root.updateMatrixWorld(true)
  const plans=handoffs.map(it=>{
   const G=cast.get(it.giver),R=cast.get(it.receiver),p=prop(it.id??'handoff',it.prop)
   const gk=sideIndex(G.m,it.grips.giver[0].hand)
   // Carry pose: the handle in the giver's resting paw, hanging.
   const rest=palm(G.m,gk),a=PROPS[it.prop].attach[it.grips.giver[0].at]
   const gp=place(G.m),rp=place(R.m)
   const yaw=rp.yaw
   const off=V(...a.p).applyAxisAngle(V(0,1,0),yaw*RAD)
   const an=V(...a.n).applyAxisAngle(V(0,1,0),yaw*RAD)
   const centre=rest.clone().sub(off).addScaledVector(an,-plan.palmOffset(a.grip,extent(G.m,gk,an)))
   const carry={p:arr(centre),yaw,pitch:0}
   const pose=plan.propPose(it,t,gp,rp,carry)
   setProp(p,pose);placed.add(it.id??'handoff')
   return {it,G,R,p,pose,gp,rp,carry}
  })
  const turned=[]
  for(const it of looks){
   const rec=cast.get(it.who),{m,actor}=rec,modern=!!actor.gazeActing,blend=modern?attention.blend(it,t):plan.lookBlend(it,t)
   m.root.updateMatrixWorld(true);m.head.updateMatrixWorld(true)
   const origin=heads.get(it.who),inv=m.root.getWorldQuaternion(new T.Quaternion()).invert()
   if(modern){
    const resolve=target=>visualTarget(target),target=l=>gazeDirection(m,blend[l],resolve,l)
    const active=blend.eyes.weights.some(x=>x.target!=null)
    if(!active)continue
    const free=1-(busy.get(it.who)??0),bodyGoal=target('torso'),headGoal=target('head')
    const transition=it.automatic&&actor.actionTransition
    const headWeight=(1-(rec.phoneFocus?.head??0))*(transition?.lookHead??1)
    const torsoWeight=(1-(rec.phoneFocus?.torso??0))*(transition?.lookBody??1)
    const wide=rec.dialogueTurn&&it.automatic&&!actor.manualTurn&&!actor.manualGaze&&free>.99
    const reach=wide?.55:.35
    const torso=actor.manualTurn?0:free*torsoWeight*clamp((wide?.38:.30)*(bodyGoal?.yaw??0),-reach,reach)
    m.body.rotation.y+=torso;m.head.updateWorldMatrix(true,false)
    const forward=V(0,0,1).applyQuaternion(m.head.getWorldQuaternion(new T.Quaternion())).applyQuaternion(inv)
    const baseYaw=atan2(forward.x,forward.z),basePitch=atan2(forward.y,hypot(forward.x,forward.z))
    const delta=(headGoal?.yaw??baseYaw)-baseYaw
    const hold=actor.manualTurn||!blend.head.weights.some(x=>x.target!=null)
    const prop=blend.head.weights.some(x=>typeof x.target==='string'&&!cast.has(x.target)&&x.w>.05)
    const yawLimit=wide?.88:.66
    const hy=hold?0:headWeight*clamp((wide?.945:.88)*atan2(sin(delta),cos(delta)),-yawLimit,yawLimit)
    const hp=hold?0:headWeight*clamp((prop?.94:.80)*((headGoal?.pitch??basePitch)-basePitch),prop?-.86:-.47,.28)
    m.head.rotation.y+=hy;m.head.rotation.x-=hp
    turned.push({it,rec,m,torso,hy,hp,blend,modern,wide,s:1});touched.add(it.who)
    continue
   }
   const dir=target=>{
    if(target==null)return [0,0]
    const p=lookTarget(target);if(!p)return [0,0]
    const d=p.sub(origin).applyQuaternion(inv)
    return [atan2(d.x,d.z),atan2(d.y,hypot(d.x,d.z))]
   }
   const at=l=>{const b=blend[l],a=dir(b.from),c=dir(b.to);return [a[0]+(c[0]-a[0])*b.w,a[1]+(c[1]-a[1])*b.w]}
   // Shoulders turn with the look only while the arms are free: a hand holding a prop keeps its shoulder where the
   // stance put it (a twist would move the shoulder 20 cm away from the prop).
   const free=1-(busy.get(it.who)??0)
   const torso=free*clamp(.32*at('torso')[0],-.35,.35)
   // The head turns part of the way (big heads, close partners); the eyes take the rest.
   const head=at('head'),hy=clamp(.8*(head[0]-torso),-.62,.62),hp=clamp(.55*head[1],-.45,.2)
   m.body.rotation.y+=torso;m.head.rotation.y+=hy;m.head.rotation.x-=hp
   turned.push({it,rec,m,torso,hy,hp,eye:at('eyes'),s:1});touched.add(it.who)
  }
  // Re-aim from the settled partner's eye plane. A tall neighbour can move
  // that target a full eye width by turning. Compute simultaneously, before
  // the normal clearance solver, and retain the head/eye timing difference.
  const corrections=[]
  for(const a of turned)if(a.wide){
   const {m,blend}=a
   if(!blend.head.weights.every(w=>cast.has(w.target)))continue
   const goal=gazeDirection(m,blend.head,w=>eyeAnchor(cast.get(w).m),'head')
   if(!goal)continue
   const v=goal.point.clone().sub(m.head.getWorldPosition(V())).transformDirection(m.head.parent.matrixWorld.clone().invert())
   const yaw=atan2(v.x,hypot(v.y,v.z)*Math.sign(v.z||1))
   const pitch=atan2(v.y,v.z)
   const delta=yaw-m.head.rotation.y
   const dy=clamp(atan2(sin(delta),cos(delta))*.78,-.18,.18)
   const dp=clamp((pitch+m.head.rotation.x)*.86,-.23,.23)
   corrections.push({a,dy,dp})
  }
  for(const {a,dy,dp} of corrections){
   a.hy+=dy;a.hp+=dp;a.m.head.rotation.y+=dy;a.m.head.rotation.x-=dp
  }
  // Heads keep clear of the other actor (head and body) on the real meshes: when a turned head comes closer than
  // HEAD_GAP, the head turns of both (only the part the look added) are scaled back together, as little as needed
  // (bisection, so the result depends on this frame alone); the eyes take the rest of the look. A look cannot push
  // the heads apart further than the pose without it: closer than that is the layout's doing (review: minHeadGap).
  const pairsDone=new Set()
  for(const a of turned)for(const [who,o] of cast){
   const id=[a.it.who,who].sort().join('/')
   if(o===a.rec||pairsDone.has(id))continue
   pairsDone.add(id)
   const b=turned.find(x=>x.rec===o),pair=[a,b].filter(Boolean)
   if(hypot(a.m.root.position.x-o.m.root.position.x,a.m.root.position.z-o.m.root.position.z)>2.5)continue
   const applyOne=(x,s)=>{const k=Math.min(s,x.top);x.m.head.rotation.y+=(k-x.s)*x.hy;x.m.head.rotation.x-=(k-x.s)*x.hp;x.s=k}
   const apply=s=>{for(const x of pair)applyOne(x,s)}
   for(const x of pair)x.top=x.s
   // V11.8 naturalMotion: a soft limit. The gap a turn must leave grows with the turn (HEAD_GAP + SOFT_GAP * s), so
   // the turn fades in and out over 5 cm of approach (20 cm left heads that already stand 3-8 cm apart at a handoff almost unturned) instead of switching fully on or off in one frame (the
   // hard limit snapped heads 6-16 degrees in one frame when actors moved several cm per frame).
   const soft=pair.some(x=>x.rec.actor.naturalMotion),reach=soft?.3:.15
   const gap=()=>headGap(a.m,o.m,reach)?.d??1
   const ok=s=>gap()>=HEAD_GAP+(soft?SOFT_GAP*s:0)
   if(ok(Math.max(...pair.map(x=>x.s))))continue
   let lo=0,hi=1;apply(0)
   if(ok(0)){
    const handoff=list.find(it=>it.type==='handoff'&&pair.length===2&&pair.every(x=>x.modern&&[it.receiver,it.giver].includes(x.it.who)))
    const priority=handoff&&pair.find(x=>x.it.who===handoff.receiver&&x.blend.head.target===handoff.id)
    if(priority){
     // A receiver reading what it is taking gets the available head room
     // before the giver. The original geometric gap remains mandatory.
     for(const x of [priority,pair.find(x=>x!==priority)]){let L=0,H=x.top;for(let i=0;i<10;i++){const mid=(L+H)/2;applyOne(x,mid);if(ok(mid))L=mid;else H=mid}applyOne(x,L)}
     lo=Math.min(...pair.map(x=>x.s))
    }else{for(let i=0;i<10;i++){const mid=(lo+hi)/2;apply(mid);if(ok(mid))lo=mid;else hi=mid}apply(lo)}
   }
   log.headClear={...log.headClear,[id]:r4(lo)}
  }
  for(const {it,rec,torso,hy,hp,eye,s,blend,modern} of turned){
   if(modern){rec.attention={it,blend,headRestricted:s<.999};log.look[it.who]={torso:r4(torso/RAD),head:[r4(s*hy/RAD),r4(s*hp/RAD)],eyes:null}}
   else{const ey=clamp(eye[0]-torso-s*hy,-.6,.6),ep=clamp(eye[1]-s*hp,-.5,.5)
    rec.eyes=[ey,ep];log.look[it.who]={torso:r4(torso/RAD),head:[r4(s*hy/RAD),r4(s*hp/RAD)],eyes:[r4(ey/RAD),r4(ep/RAD)]}
    if(window.inspectGaze)rec.attention={it,blend:plan.lookBlend(it,t),legacy:true}
   }
  }
  for(const {m} of cast.values())m.root.updateMatrixWorld(true)
  // Handoff: hands on the prop.
  for(const P of plans){
   const {it,G,R,p,pose}=P,ph=pose.phase
   // Re-pose after the body moved (lean, look) so the carry pose follows the giver's resting hand.
   const gk=sideIndex(G.m,it.grips.giver[0].hand)
   const rest=palm(G.m,gk),a0=PROPS[it.prop].attach[it.grips.giver[0].at],yaw=P.rp.yaw
   // Carried: the handle hangs in the giver's paw as the stage posed it (paw size measured along the handle normal).
   const an=V(...a0.n).applyAxisAngle(V(0,1,0),yaw*RAD)
   const centre=rest.clone().sub(V(...a0.p).applyAxisAngle(V(0,1,0),yaw*RAD)).addScaledVector(an,-plan.palmOffset(a0.grip,extent(G.m,gk,an)))
   const now=plan.propPose(it,t,P.gp,P.rp,{p:arr(centre),yaw,pitch:0})
   setProp(p,now)
   p.set({released:1-ph.giver})
   // Receiving paws first: the giver's paw, once it lets go, keeps clear of where they are this frame.
   const taken=[]
   for(const g of it.grips.receiver){
    const k=sideIndex(R.m,g.hand),at=attachOf(it.prop,p.root,g.at)
    const w=it.desk?ph.grasp:ph.receiver
    if(it.desk){
     const edge=at.n.clone()
     deskGrip(at,it,now.p[1]-it.desk.p[1])
     // Keep the two pads apart over the upper corners, including on the larger bear rig.
     at.n.addScaledVector(edge,.065*(1-at.roll)).normalize()
     at.p.y+=plan.BODY[it.receiver].reach*.11*(1-w)
     at.rest=[-.5,-R.m.side[k].s*.38,1.6-plan.smoother((ph.hug-.4)/.6),-1.85]
     const {arm,elbow}=R.m.side[k]
     const sign=R.m.side[k].s
     arm.rotation.x+=(-1.16-arm.rotation.x)*ph.ready
     arm.rotation.y+=(-sign*.92-arm.rotation.y)*ph.ready
     arm.rotation.z+=(sign*.72-arm.rotation.z)*ph.ready
     elbow.rotation.x+=(-1.72-elbow.rotation.x)*ph.ready
    }
    // keep: among the arm poses that reach, the one nearest the stage pose, so the wrist does not flip between
    // equally good solutions from one frame to the next.
    const r=grip(R.m,k,at,w,true,it.stableGrip||!!it.desk)
    if(R.actor.emotion?.physics)pawPress(R.m,k,w)
    taken.push({who:it.receiver,hand:g.hand,at:g.at,role:'receiver',weight:r4(w),holding:t>=it.times.contact,error:r4(r.error),gap:r4(r.gap),centre:arr(r.centre).map(r4),ext:r4(r.ext),
     joints:(({arm,elbow})=>[arm.rotation.x,arm.rotation.y,arm.rotation.z,elbow.rotation.x].map(v=>r4(v/RAD)))(R.m.side[k])})
   }
   const hands=[]
   for(const g of it.grips.giver){
    const k=sideIndex(G.m,g.hand)
    let at=attachOf(it.prop,p.root,g.at)
    let w=ph.giver
    if(it.desk){
     const edge=at.n.clone()
     deskGrip(at,it)
     // Grip the raised clip on the far edge, with the wrist outside the board.
     at.n.addScaledVector(edge,.46).normalize()
     if(it.prop==='folder')at.p.y+=.012
     // A broad shoulder level with the top needs a folded elbow before the slide.
     const profile=plan.BODY[it.giver]
     at.rest=profile.shoulder[0]>profile.reach&&it.desk.p[1]>=profile.shoulder[1]-.04
      ?[-.2,-G.m.side[k].s*.25,1.6,-1.6]:[.2,-G.m.side[k].s*.25,1.6,-1.2]
     // After release rise off the board, clear the edge, then return to the stage pose.
     const u=clamp((t-it.times.release)/(it.retract-it.times.release),0,1)
     const back=G.m.root.position.clone().sub(at.p);back.y=0
     at.p.addScaledVector(back.normalize(),.19*plan.smoother(u/.64))
     at.p.y+=.045*plan.smoother(u/.35)
     w=1-plan.smoother((u-.27)/.73)
     const {arm,elbow}=G.m.side[k],fold=1-plan.smoother((u-.6)/.4)
     arm.rotation.z+=(-G.m.side[k].s*.21-arm.rotation.z)*fold
     arm.rotation.x+=(-.10-arm.rotation.x)*fold
     elbow.rotation.x+=(-2.36-elbow.rotation.x)*fold
    }else if(ph.owner==='receiver'){
     // Let go: from where the handle was at release the paw backs off along the grip's normal (off the edge it
     // held), rises, comes back toward its resting place while coming down (a paw next to the shoulder is out of
     // reach), all in world space: an arc, not a blend of joint angles that could sweep through the receiver's
     // paws. Only the last fifth blends the joints into the stage pose.
     const rel=plan.propPose(it,it.times.release,P.gp,P.rp,{p:arr(centre),yaw,pitch:0})
     const ghost=new T.Object3D();ghost.position.set(...rel.p);ghost.rotation.set(rel.pitch,rel.yaw*RAD,0,'YXZ');ghost.updateMatrixWorld(true)
     at=attachOf(it.prop,ghost,g.at)
     const u=clamp((t-it.times.release)/(it.retract-it.times.release),0,1)
     const start=at.p.clone(),home=palm(G.m,k).addScaledVector(at.n,-plan.palmOffset(at.grip,extent(G.m,k,at.n)))
     const back=start.clone().addScaledVector(at.n,.08*plan.ease(clamp(u/.3,0,1)))
     const across=plan.ease(clamp((u-.2)/.55,0,1)),down=plan.ease(clamp((u-.3)/.6,0,1))
     const y=back.y+.1*Math.sin(PI*min(1,u/.55))
     at.p=V(back.x+(home.x-back.x)*across,y+(home.y-y)*down,back.z+(home.z-back.z)*across)
     // Keep the palm (attach point plus the grip offset) at least 3 cm clear of each receiving paw.
     const off=plan.palmOffset(at.grip,extent(G.m,k,at.n))
     for(const h of taken){
      const c=V(...h.centre),pal=at.p.clone().addScaledVector(at.n,off),d=pal.clone().sub(c),n=d.clone().normalize()
      const need=extent(R.m,sideIndex(R.m,h.hand),n)+extent(G.m,k,n)+.03
      if(d.length()<need)at.p.addScaledVector(n,need-d.length())
     }
     w=u<.8?1:1-plan.smoother((u-.8)/.2)
    }else{
     // While only carried, the paw is the stage's (running arms swing freely); the reach fades in as the offer starts.
     w=ph.giver*plan.smoother((t-it.times.offer)/.3)
    }
    let r=grip(G.m,k,at,w,true,!!it.desk)
    if(ph.owner==='giver'&&w<1){
     // Not reaching fully yet (carried, or the reach fading in): the prop hangs from the paw where it is.
     const d=r.centre.clone().sub(at.p.clone().addScaledVector(at.n,plan.palmOffset(at.grip,r.ext)))
     p.root.position.add(d);p.root.updateMatrixWorld(true)
     r=grip(G.m,k,attachOf(it.prop,p.root,g.at),0)
    }
    if(G.actor.emotion?.physics)pawPress(G.m,k,ph.giver)
    hands.push({who:it.giver,hand:g.hand,at:g.at,role:'giver',weight:r4(w),holding:ph.owner==='giver'||ph.owner==='shared',error:r4(r.error),gap:r4(r.gap),centre:arr(r.centre).map(r4),ext:r4(r.ext)})
   }
   hands.push(...taken)
   touched.add(it.giver);touched.add(it.receiver)
   // Clearance between paws (ellipsoid sizes along the line between them).
   let clear=Infinity,pair=null
   const active=hands.filter(h=>h.weight>.5)
   for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    const A=active[i],B=active[j],a=V(...A.centre),b=V(...B.centre),d=b.clone().sub(a),n=d.clone().normalize()
    const ma=cast.get(A.who).m,mb=cast.get(B.who).m
    const c=d.length()-extent(ma,sideIndex(ma,A.hand),n)-extent(mb,sideIndex(mb,B.hand),n)
    if(c<clear){clear=c;pair=A.who+':'+A.hand+'/'+B.who+':'+B.hand}
   }
   const hg=headGap(G.m,R.m)
   touches.set(it.id??'handoff',hg?.touch??[])
   log.handoff[it.id??'handoff']={owner:ph.owner,prop:transformOf(p.root),hands,pawClearance:Number.isFinite(clear)?r4(clear):null,closestPaws:pair,headGap:hg&&{metres:r4(hg.d),at:hg.at.map(r4),head:hg.part==='first head'?it.giver:it.receiver,headPoint:hg.head?.map(r4),otherPoint:hg.other?.map(r4)}}
   log.hands.push(...hands)
  }
  // Eating: the food is fixed to the paw; the paw reaches so the bite point meets the mouth.
  for(const it of eats){
   const rec=cast.get(it.who),{m}=rec,k=sideIndex(m,it.hand),ph=plan.eatPhase(it,t),s=HANDS[it.hand]
   const key=(it.id??'eat')+'@'+it.times.bite
   const food=prop(it.id??'eat','drumstick'),A=PROPS.drumstick.attach
   // A full-length bone puts the grip inside a small actor's minimum elbow radius.
   const portion=rec.scale<1?rec.scale*.95:1
   // Head bows to the food while it comes up.
   m.head.rotation.x+=.42*ph.lift*(1-.55*ph.away)
   m.root.updateMatrixWorld(true)
   const me=place(m),toW=p=>V(...plan.toWorld(me,p))
   const b=plan.BODY[it.who],sh=V(...plan.toWorld(me,plan.shoulder(it.who,it.hand)))
   const mouth=headPoint(m,MOUTH)
   const hq=m.head.getWorldQuaternion(new T.Quaternion()),fwd=V(0,0,1).applyQuaternion(hq)
   const frameOf=(y,z0)=>{const yw=y.clone().normalize(),zw=z0.clone().addScaledVector(yw,-z0.dot(yw)).normalize(),xw=V().crossVectors(yw,zw);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xw,yw,zw))}
   const rq=m.root.getWorldQuaternion(new T.Quaternion())
   // Local +Y points down the shaft toward the paw. Roll the cut face out on withdrawal.
   const restQ=frameOf(V(s*.52,-1,-.29).applyQuaternion(rq),V(0,0,-1).applyQuaternion(rq))
   const biteQ=frameOf(sh.clone().sub(mouth),fwd.clone().negate())
   const showQ=frameOf(V(s*.44,-1,-.32).applyQuaternion(rq),V(-s,0,.85).applyQuaternion(rq))
   const q=restQ.clone().slerp(biteQ,ph.lift).slerp(showQ,ph.away)
   const fy=plan.torsoFront(it.who,s*.27,b.shoulder[1]-.12)
   const restPalm=toW([s*.32,b.shoulder[1]-.18,fy+.17]),showPalm=toW([s*.34,b.shoulder[1]-.15,fy+.18])
   const ext=extent(m,k,V(0,1,0).applyQuaternion(q))
   const off=V(...A.bone.p).multiplyScalar(portion).add(V(...A.bone.n).multiplyScalar(plan.palmOffset('grasp',ext))).applyQuaternion(q)
   const nb=V(...A.bite.n).normalize().applyQuaternion(q)
   const press=.006*ph.press
   const bitePalm=mouth.clone().sub(V(...A.bite.p).multiplyScalar(portion).applyQuaternion(q)).add(off).addScaledVector(nb,press)
   const target=restPalm.clone().lerp(bitePalm,ph.lift).lerp(showPalm,ph.away)
   pose(m,k,target,1)
   if(rec.actor.emotion?.physics)pawPress(m,k,1)
   const c=palm(m,k)
   const centre=c.clone().sub(off)
   food.root.visible=true;food.root.position.copy(centre);food.root.quaternion.copy(q);food.root.scale.setScalar(portion);food.root.updateMatrixWorld(true)
   const bitePoint=V(...A.bite.p).applyMatrix4(food.root.matrixWorld)
   const contact=bitePoint.distanceTo(mouth)
   // Bite mark: only once the food touched the mouth at the bite frame (measured, not assumed).
   // Whole frame numbers (30 fps), so a bite time between two frames still names exactly one frame.
   const fb=Math.round(it.times.bite*30),fn=Math.round(t*30)
   if(fn===fb&&!bites.has(key))bites.set(key,{contact,ok:contact<=it.tolerance})
   const done=bites.get(key)
   const bitten=fn>=fb&&!!done?.ok
   food.set({bitten})
   touched.add(it.who)
   rec.eat={ph,chew:plan.chew(it,t)}
   // Eyes down to the food while it comes up.
   rec.eyes=[(rec.eyes?.[0]??0),(rec.eyes?.[1]??0)-.32*ph.lift*(1-.6*ph.away)]
   log.eat[it.id??'eat']={contact:r4(contact),bitten,biteChecked:done?{contact:r4(done.contact),ok:done.ok}:null,mouth:arr(mouth).map(r4),bite:arr(bitePoint).map(r4),palmError:r4(c.distanceTo(target)),food:transformOf(food.root)}
  }
  playDaily(jobs,{t,prop,pose,palm,extent,grip,log,touched,headGap,mouth:MOUTH})
  if(sceneData.copier)collectCopies(sceneData.copier,cast,{prop,grip,palm,touched,log,t})
  if(sceneData.conference)attendConference(sceneData.conference,cast,{prop,pose,palm,extent,touched,log,t})
  if(sceneData.meal)serveMeal(sceneData.meal,cast,{prop,pose,palm,touched,log})
  if(sceneData.workstation)workAtDesk(sceneData.workstation,cast,{prop,grip,pose,palm,extent,touched,log,t})
  // Sleeves follow the arms, the backpack the body.
  for(const who of touched){const rec=cast.get(who);if(rec.soft)rec.m.drape(rec.actor.fabric);rec.repack?.()}
  // Face.
  for(const [who,rec] of cast){
   const {m,actor}=rec
   const plush=m.plush
   if(rec.eyes)for(const eye of m.eyes){eye.uniforms.gaze.value+=rec.eyes[0]/.6*(plush?.34:.503);eye.uniforms.lookUp.value+=rec.eyes[1]/.5*(plush?.32:.48)}
   const connection=actor.actionTransition
   if(connection&&!actor.manualGaze){
    const weight=1-lookAvoidance(actor)
    for(const {uniforms} of m.eyes){
     uniforms.gaze.value+=weight*(connection.eyes+connection.side*.28*connection.clock)/.6*(plush?.34:.503)
     uniforms.lookUp.value-=weight*.06*connection.clock/.5*(plush?.32:.48)
    }
   }
   const phone=rec.phoneGaze
   const shared=!!rec.phoneFocus&&!!rec.attention
   if(phone&&!shared)applyTargetGaze(m,actor,phone.point,t,phone.weight)
   if(rec.attention){
    const {it,blend,legacy,headRestricted}=rec.attention
    const layers=Object.fromEntries(['eyes','head','torso'].map(k=>{const b=blend[k];return [k,legacy?{weights:[{target:b.from,w:1-b.w},{target:b.to,w:b.w}],target:b.to??b.from,progress:b.w}:b]}))
    const eye=layers.eyes,resolve=target=>visualTarget(target,true,!legacy),aim=gazeDirection(m,eye,resolve),goal=resolve(eye.target)
    const action=!legacy&&!!(rec.eat||rec.eyes||(phone&&!shared))
    const status=!legacy&&!action
     ?applyTargetGaze(m,actor,aim?.point,t,(it.automatic?actor.actionTransition?.lookEyes:1)??1,shared?phone:null)
     :{avoid:legacy?lookAvoidance(actor):0,limited:false}
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    const transition=(it.automatic&&connection?.lookEyes<.999)||rec.phoneFocus?.torso>0||['eyes','head','torso'].some(k=>layers[k].progress<.999||!same(layers[k].target,eye.target))
    const candidates=[...cast].filter(([w])=>w!==who).map(([who,{m}])=>({who,point:eyeAnchor(m)}))
    const meta=k=>({target:layers[k].target,progress:r4(layers[k].progress),start:layers[k].start??null,role:layers[k].cue?.role??null,line:layers[k].cue?.line??null})
    const record=measureTargetGaze(m,actor,{target:eye.target,goal,aim:aim?.point,phase:transition?'transition':'steady',...status,headRestricted,candidates,action:action||rec.phoneFocus?.eyes>0,offscreenTarget:!legacy&&!!offscreen(eye.target),headLayer:meta('head'),eyeLayer:meta('eyes'),torsoLayer:meta('torso')})
    log.look[who].gaze=record
    if(!legacy)log.look[who].eyes=record.eyes.map(e=>[e.gaze,e.lookUp])
   }
   const speaking=!!actor.speaking
   if(rec.pant&&!speaking){m.mouth.part.value=max(m.mouth.part.value,.22+.3*rec.pant)}
   if(rec.eat&&!speaking){
    const {ph,chew}=rec.eat
    const open=.62*ph.open,bite=ph.press
    m.mouth.part.value=max(.04,open+.28*chew.jaw*chew.on+.06*bite)
    if(open>.05||chew.on>.05)m.mouth.art.value.set(.18+.1*chew.jaw,.3+.25*open,.55*open+.25*bite,1)
    if(m.cheeks?.side){m.cheeks.side.value=chew.side;m.cheeks.jaw.value=.9*open+.75*chew.jaw*chew.on;m.cheeks.value+=.12*chew.on}
    log.eat.face={part:r4(m.mouth.part.value),jaw:r4(m.cheeks?.jaw?.value??0),side:r4(m.cheeks?.side?.value??0),speaking}
   }
   if(rec.eat&&speaking)log.eat.face={speaking,yielded:true}
  }
  for(const it of list){
   const rec=cast.get(it.who);if(!rec)continue
   if(it.type==='twitch'&&rec.m.species==='rabbit'){
    const v=plan.twitch(it,t)
    for(const {e,s,flex} of rec.m.eyes){e.rotation.z+=s*.2*v;e.rotation.x+=.06*v;if(flex)flex.value=clamp(flex.value+.25*v,-.5,.5)}
    log.twitch={...log.twitch,[it.who]:r4(v)}
   }
   if(it.type==='well')log.tear[it.who]=drawTear(rec.m,it.amount,it.since,it.drop)
   if(it.type==='tear'){const a=plan.tear(it,t);if(a>0)log.tear[it.who]=drawTear(rec.m,a,t-it.t0)}
  }
  log.roots=Object.fromEntries([...cast].map(([who,r])=>[who,r4(place(r.m).yaw)]))
  current=log
 }
 // ------------------------------------------------------------ tears
 // A wet line along each lower lid and a bead at its inner end, on the eye surface itself (read from the eye patch).
 function eyeSurface(m,s){
  const mesh=m.head.children.find(o=>o.material?.uniforms?.side?.value===s&&o.material.uniforms.opening)
  if(!mesh)return null
  const pos=mesh.geometry.attributes.position,nor=mesh.geometry.attributes.normal,W=mesh.geometry.parameters.widthSegments,H=mesh.geometry.parameters.heightSegments
  return (u,v)=>{
   // PlaneGeometry rows run from v=1 (top) to v=0.
   const fx=clamp(u,0,1)*W,fy=(1-clamp(v,0,1))*H,i=Math.min(W-1,Math.floor(fx)),j=Math.min(H-1,Math.floor(fy)),a=fx-i,b=fy-j
   const at=(attr,ii,jj)=>V().fromBufferAttribute(attr,jj*(W+1)+ii)
   const mix=attr=>at(attr,i,j).multiplyScalar((1-a)*(1-b)).add(at(attr,i+1,j).multiplyScalar(a*(1-b))).add(at(attr,i,j+1).multiplyScalar((1-a)*b)).add(at(attr,i+1,j+1).multiplyScalar(a*b))
   return {p:mix(pos).applyMatrix4(mesh.matrix),n:mix(nor).transformDirection(mesh.matrix)}
  }
 }
 function drawTear(m,amount,since,drop=0){
  if(!tears.has(m)){
   const group=new T.Group(),line=new T.MeshStandardMaterial({color:'#d4ecff',emissive:'#9fd0ff',emissiveIntensity:.35,roughness:.03,metalness:.1,transparent:true,depthWrite:false})
   const bead=new T.MeshStandardMaterial({color:'#dcf0ff',emissive:'#a9d8ff',emissiveIntensity:.45,roughness:.02,metalness:.15,transparent:true,depthWrite:false})
   const eyes=[-1,1].map(s=>{const l=new T.Mesh(new T.BufferGeometry(),line);const b=new T.Mesh(new T.SphereGeometry(1,16,12),bead);const spark=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:sparkTexture()}));group.add(l,b,spark);l.renderOrder=b.renderOrder=spark.renderOrder=5;return {s,l,b,spark}})
   m.head.add(group);tears.set(m,{group,eyes,line,bead})
  }
  const T0=tears.get(m);T0.group.visible=true
  const out=[]
  for(const E of T0.eyes){
   const surf=eyeSurface(m,E.s),u=m.eyes.find(e=>e.s===E.s)?.uniforms
   if(!surf||!u){E.l.visible=E.b.visible=E.spark.visible=false;continue}
   const opening=u.opening.value,mood=u.mood.value,bear=m.species==='bear'
   const lid=x=>{const curve=Math.sqrt(max(0,1-x*x)),shut=-.23+.22*x*x+.095*x;return shut+((-.888+.173*max(mood,0))*curve+.076*x-shut)*opening}
   // p.x = x*side in the shader; inner corner at negative x.
   const pts=[]
   // Inner two thirds of the lid, where a welling tear sits.
   for(let i=0;i<=22;i++){const x=-.8+1.05*i/22,px=x*E.s,py=lid(x)+.01;const {p,n}=surf(px/2.36+.5,py/2.36+.5);pts.push(p.addScaledVector(n,.006))}
   const curve=new T.CatmullRomCurve3(pts)
   E.l.geometry.dispose();E.l.geometry=new T.TubeGeometry(curve,44,.0026+.0012*amount,6,false)
   E.l.material.opacity=.55*amount
   const xi=-.7,{p:bp,n:bn}=surf(xi*E.s/2.36+.5,(lid(xi)+.01)/2.36+.5)
   const travel=E.s<0?drop:Math.max(0,(drop-.35)/.65)
   const beadSize=amount*(1-travel**4)
   if(travel>0){
    bp.y-=.37*travel
    bp.z+=.092*Math.sin(travel*Math.PI)-.054*travel
    bp.x+=E.s*.046*travel
   }
   E.b.position.copy(bp).addScaledVector(bn,.012*amount);E.b.scale.set(.011+.024*travel,.014+.051*travel,.009+.022*travel).multiplyScalar((.35+.65*amount)*(1-travel**4))
   E.b.material.opacity=.6*beadSize
   // A glint on the bead that comes and goes.
   const flash=Math.exp(-(((since%1.3)-.55)**2)/.01)
   E.spark.position.copy(bp).addScaledVector(bn,.03);E.spark.scale.setScalar(.06*beadSize*(.35+flash));E.spark.material.opacity=amount*(.35+.65*flash)
   E.spark.onBeforeRender=(r,sc,cam)=>{E.spark.quaternion.copy(m.head.getWorldQuaternion(new T.Quaternion()).invert().multiply(cam.quaternion));E.spark.updateMatrixWorld()}
   E.l.visible=E.b.visible=E.spark.visible=!bear
   out.push({s:E.s,amount:r4(amount),bead:arr(m.head.localToWorld(bp.clone())).map(r4)})
  }
  return out
 }
 // After the camera is placed (stage.js): for each handoff whose heads came closer than HEAD_GAP this frame, whether
 // that spot is in frame and in sight (a ray from the camera; anything drawn more than 15 cm before it hides it).
 // Every head point within TOUCH of the other actor, per handoff, from this frame's headGap (not logged: too many).
 const ray=new T.Raycaster(),touches=new Map()
 function seen(camera,eye,scene,at){
  const p=V(...at),ndc=p.clone().project(camera),dir=p.clone().sub(eye),d=dir.length()
  const inFrame=ndc.z<1&&abs(ndc.x)<1.03&&abs(ndc.y)<1.03
  let hidden=false
  if(inFrame){
   ray.set(eye,dir.normalize());ray.near=0;ray.far=d-.15
   for(const hit of ray.intersectObjects(scene.children,true)){
    const o=hit.object,m=Array.isArray(o.material)?o.material[0]:o.material
    let vis=true;for(let q=o;q;q=q.parent)if(!q.visible){vis=false;break}
    if(!vis||!m||m.visible===false||m.colorWrite===false||m.transparent&&m.opacity<.5)continue
    hidden=true;break
   }
  }
  return {inFrame,hidden,ndc}
 }
 function sight(camera,scene){
  if(!current?.handoff)return
  camera.updateMatrixWorld()
  const eye=camera.getWorldPosition(V())
  for(const [id,h] of Object.entries(current.handoff)){
   const g=h.headGap;if(!g)continue
   const all=touches.get(id)??[],step=Math.max(1,Math.ceil(all.length/80))
   let tested=0,inFrame=0,shown=0,first=null
   for(let i=0;i<all.length;i+=step){const s=seen(camera,eye,scene,all[i]);tested++;if(s.inFrame)inFrame++;if(s.inFrame&&!s.hidden){shown++;first??=[r4(s.ndc.x),r4(s.ndc.y)]}}
   const c=seen(camera,eye,scene,g.at)
   // closest: the single closest spot; touching: points within TOUCH (up to 80 tested), how many in frame and in sight.
   g.view={inFrame:c.inFrame,hidden:c.hidden,ndc:[r4(c.ndc.x),r4(c.ndc.y)],touching:all.length,tested,touchInFrame:inFrame,touchShown:shown,firstShownNdc:first}
  }
 }
 // Crowd clearance (measurement only, V10.3 review): closest approach between the meshes of every two actors within
 // 2.5 m (whole bodies, arms included), and each actor's horizontal size around its root (body and head).
 function coarse(a,b){
  const C=.3,pick=p=>{const s=Math.max(1,Math.ceil(p.length/3/6000)),o=[];for(let i=0;i<p.length;i+=3*s)o.push(p[i],p[i+1],p[i+2]);return o}
  const A=pick(a),B=pick(b),grid=new Map(),key=(x,y,z)=>x+','+y+','+z
  for(let j=0;j<B.length;j+=3){const k=key(Math.floor(B[j]/C),Math.floor(B[j+1]/C),Math.floor(B[j+2]/C));let c=grid.get(k);if(!c)grid.set(k,c=[]);c.push(j)}
  let best=C*C,at=null
  for(let i=0;i<A.length;i+=3){const cx=Math.floor(A[i]/C),cy=Math.floor(A[i+1]/C),cz=Math.floor(A[i+2]/C)
   for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const c=grid.get(key(cx+x,cy+y,cz+z));if(!c)continue
    for(const j of c){const d=(A[i]-B[j])**2+(A[i+1]-B[j+1])**2+(A[i+2]-B[j+2])**2;if(d<best){best=d;at=[(A[i]+B[j])/2,(A[i+1]+B[j+1])/2,(A[i+2]+B[j+2])/2]}}}}
  return at?{d:Math.sqrt(best),at}:{d:C,at:null,bound:true}
 }
 function crowd(cast,shape=false,eye=null){
  const list=[...cast].filter(([,o])=>o.m.root.visible!==false),gaps=[],sizes={}
  const whole=m=>points(m,'whole')
  for(const [who,{m}] of list){
   const r=m.root.getWorldPosition(V()),size=(p,y0=-1e9)=>{let d=0;for(let i=0;i<p.length;i+=3)if(p[i+1]>y0)d=Math.max(d,Math.hypot(p[i]-r.x,p[i+2]-r.z));return r4(d)}
   const head=points(m,'head');let hy=0;for(let i=1;i<head.length;i+=3)hy+=head[i];hy/=head.length/3||1
   sizes[who]={body:size(whole(m)),head:size(head),headY:r4(hy-r.y)}
   // shape: horizontal silhouette in the actor's own frame (yaw removed), per 0.2 m height band: the support distance
   // (furthest point along each of 72 directions, 5 degrees apart, from the root axis). Measured once for staging.
   if(shape){
    const q=m.root.getWorldQuaternion(new T.Quaternion()).invert(),p=whole(m),v=V(),bands=[]
    for(let i=0;i<p.length;i+=3){v.set(p[i]-r.x,p[i+1]-r.y,p[i+2]-r.z).applyQuaternion(q)
     const band=Math.max(0,Math.floor(v.y/.2)),row=bands[band]??=Array(72).fill(0)
     for(let k=0;k<72;k++){const a=k*5*Math.PI/180,d=v.x*Math.sin(a)+v.z*Math.cos(a);if(d>row[k])row[k]=d}}
    sizes[who].support=[...bands].map(row=>row?row.map(x=>Math.round(x*100)/100):null)
   }
  }
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const [a,{m:ma}]=list[i],[b,{m:mb}]=list[j]
   if(Math.hypot(ma.root.position.x-mb.root.position.x,ma.root.position.z-mb.root.position.z)>2.5)continue
   const pa=whole(ma),pb=whole(mb),g=setGap(pa,pb)
   // setGap stops at 5 cm; beyond it a coarse search (every few points, 30 cm cells) gives the clearance up to 30 cm.
   const c=g&&!g.far?g:coarse(pa,pb)
   gaps.push({pair:[a,b],d:r4(c.d),at:c.at?c.at.map(r4):null,...c.bound?{atLeast:true}:{}})
  }
  // camera: the nearest actor mesh point to the lens (every few points), so a camera inside fur or a body shows.
  let camera=null
  if(eye)for(const [who,{m}] of list){
   const p=whole(m),s=Math.max(1,Math.ceil(p.length/3/8000))
   for(let i=0;i<p.length;i+=3*s){const d=Math.hypot(p[i]-eye.x,p[i+1]-eye.y,p[i+2]-eye.z);if(!camera||d<camera.d)camera={who,d}}
  }
  if(camera)camera.d=r4(camera.d)
  return {gaps,sizes,camera}
 }
 return {frame,restore,sight,crowd,
  target(id){const p=props.get(id);return p?.root.visible?p.root:null},
  prop(id){const p=props.get(id);return p?.root.visible?p:null},
  // Frames that must be posed before another one: the bite frame of each meal whose result is not known yet.
  pending(sceneData){
   const out=[]
   for(const it of sceneData.interactions||[])if(it.type==='eat'){
    const key=(it.id??'eat')+'@'+it.times.bite
    const fb=Math.round(it.times.bite*30)
    if(Math.round(sceneData.clock*30)>=fb&&!bites.has(key))out.push(fb/30)
   }
   return out
  },
  inspect:()=>current}
}
let spark=null
function sparkTexture(){
 if(spark)return spark
 const c=document.createElement('canvas');c.width=c.height=64
 const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.25,'rgba(220,240,255,.6)');grad.addColorStop(1,'rgba(200,230,255,0)')
 g.fillStyle=grad;g.fillRect(0,0,64,64)
 g.fillStyle='rgba(255,255,255,.9)';g.fillRect(30,4,4,56);g.fillRect(4,30,56,4)
 spark=new T.CanvasTexture(c);return spark
}
