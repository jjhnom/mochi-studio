// Animation retargeting runs after the original camera and contact solvers.
// A separate render group keeps the new surfaces out of all proxy ray tests.
import {T,V,group,sat,smooth} from './surface'
import {actor} from './studio'
import {acting,emotions} from './acting'
import {restHand,pointAt} from './hands'
import {raiseArm} from './shoulder'
import {studioLight} from './lighting'
import {PAW} from '../interaction/reach'
import {dolls} from '../interaction/workstation.cjs'
const {sin,cos,min,max,abs,PI}=Math
const aliases={'폭소':'기쁨','행복':'기쁨','절망':'체념','슬픔':'체념','억울함':'당황','불안':'당황','실망':'무기력','직장인 현타':'체념','짜증':'분노','놀람':'놀람','부장님 등장':'의심'}
const local=(o,v)=>o.worldToLocal(v.clone())
const qFrom=a=>new T.Quaternion().setFromEuler(new T.Euler(...a,'ZXY'))
const angles=q=>new T.Euler().setFromQuaternion(q,'ZXY').toArray().slice(0,3)
const avg=(eyes,k)=>eyes.reduce((sum,e)=>sum+(e.uniforms[k]?.value||0),0)/eyes.length
function expression(rec,t){
 const {actor:a,m,who}=rec,e=a.emotion||{},g=a.beat||{},r=a.rig||{}
 const label=e.feeling,feel=emotions[label]?label:aliases[label]||'기대'
 const p=acting(t,{from:feel,blink:1-(r.blink??1),wave:sat(g.wave||0),
  gaze:T.MathUtils.clamp(avg(m.eyes,'gaze')*.72,-.47,.47),look:T.MathUtils.clamp(avg(m.eyes,'lookUp')*.79,-.33,.34),
  mouth:{...r.mouth,part:r.part??0}})
 if(!label)p.smile=.09+.36*(e.mood||0)
 if(label==='억울함'||label==='불안'){p.brow+=.025;p.slope=-.088;p.smile=-.68}
 p.droop=sat(p.droop+.41*(g.droopEar||0)-.42*(g.perk||0))
 p.flex+=.48*(a.secondary?.ears?.[0]?.tip||0)
 p.swing+=a.secondary?.badge||0
 p.open*=1+.11*(g.widen||0)-.23*(e.glare||0)
 p.star=who==='mochi'&&feel==='기쁨'?.55:0
 p.tail=.24*sin(t*3.28)+.22*(g.recoil||0)
 p.carry=a.carry==='backpack'||(who==='otter'&&m.tumbler?.visible&&!rec.contactDesk&&rec.contactPhone?.side!==1)
 p.seated=!!a.work&&(a.work.path?.seated??1)>.5||a.weights?.sit_desk>.5
 return p
}
function steer(arm,wrist,elbow,rotation,curl,amount=1){
 arm.wrist.lerp(wrist,amount);arm.elbow.lerp(elbow,amount)
 arm.angle=angles(qFrom(arm.angle).slerp(rotation,amount))
 arm.curl=arm.curl.map((x,j)=>x+(curl[j]-x)*amount)
}
function armPose(c,rec,p,i,t){
 const {actor:a,who,m,contactDesk}=rec,g=a.beat||{},arm=p.arms[i],s=i?1:-1
 const phone=rec.contactPhone??rec.phoneTransition
 const B=c.rig.body,side=m.side[i],def=c.def,delta=def.body-1
 const wave=i?sat(g.wave||0):0
 arm.wrist.x+=s*.646*delta;arm.elbow.x+=s*.582*delta
 arm.freeWrist=true
 raiseArm(arm,s,def.body,wave,t);restHand(arm,s,who,wave)
 const palm=local(B,side.elbow.localToWorld(PAW.clone()))
 const elbow=local(B,side.elbow.getWorldPosition(V()))
 const aim=palm.clone().sub(elbow).normalize()
 const twist=qFrom(arm.angle)
 const rot=new T.Quaternion().setFromUnitVectors(V(0,1,0).applyQuaternion(twist),aim).multiply(twist)
 const busy=sat(max(...['fold','clasp','beatHand','palm','cheek','scratch','fist','gather','grip','raise','open','shrug'].map(k=>abs(g[k]||0)),a.weights?.hold_papers||0))
 const reach=a.loco||a.motion?.speed?min(.7,abs(a.motion?.speed||0)+(a.loco?.speed||0)):0
 const grasp=sat(g.fist||g.grip||0)
 const w=a.work?1:max(busy,reach,side.contact?.weight||0)
 if(w>0)steer(arm,palm.clone().addScaledVector(aim,-.119),elbow,rot,[.28,.25,.32,.38].map(x=>x+.46*grasp),w*(1-wave))
 if(i&&g.point>0&&!a.work)pointAt(arm,sat(g.point),def.body)
 if(who==='otter'&&i&&!a.work&&p.carry){
  steer(arm,V(.749,.978,.483),V(.795,1.066,.179),qFrom([1.57,0,-1.57]),[.17,.53,.562,.54])
 }
 if(phone?.side===s){
  const n=phone.normal.clone().transformDirection(B.matrixWorld.clone().invert())
  const edge=local(B,phone.edge)
  const up=V(0,1,0).applyQuaternion(phone.rotation).transformDirection(B.matrixWorld.clone().invert())
  const across=new T.Vector3().crossVectors(up,n.clone().negate()).normalize()
  const orient=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,n.clone().negate()))
  const wrist=edge.clone().addScaledVector(n,.09).addScaledVector(up,-.119)
  steer(arm,wrist,elbow,orient,[.29,.48,.57,.64],phone.carry??1)
  arm.freeWrist=false;arm.contact=true
 }
 const desk=contactDesk?.[i]
 if(side.contact&&!desk&&phone?.side!==s){
  const {normal,weight}=side.contact
  const n=normal.clone().transformDirection(B.matrixWorld.clone().invert())
  const axis=aim.clone().addScaledVector(n,-aim.dot(n))
  if(axis.lengthSq()>.01){
   axis.normalize()
   const inside=n.negate(),across=V().crossVectors(axis,inside)
   const orientation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,axis,inside))
   steer(arm,palm.clone().addScaledVector(axis,-.114),elbow,orientation,[.27,.41,.49,.56],weight)
   arm.contact=true;arm.freeWrist=false
  }
 }
 if(desk){
  const target=local(B,desk.target)
  const wrist=target.clone().add(V(.078*s,.119,-.35))
  steer(arm,wrist,wrist.clone().add(V(s*.105,.065,-.282)),qFrom([1.625,0,s*.078]),[.36,.135,.119,.146])
  arm.shoulder=V(s*.45*def.body,1.316,.084)
  arm.freeWrist=false;arm.contact=true
 }
 return arm
}
// Measure the underside of the deformed index, including the hinge transition.
// Translate both joints together so the contact correction cannot bend the wrist.
function solveDesk(c,p,contacts,joints){
 const errors=[]
 for(const [i,ref] of contacts.entries()){
  if(!ref)continue
  const arm=c.rig.arms[i],hand=p.arms[i],body=c.rig.body
  const digit=arm.palm.digits[1],pos=digit.geo.attributes.position
  const center=digit.joint.position,v=V(),tmp=V(),bottom=V(0,Infinity,0)
  for(let k=0;k<pos.count;k++){
   v.fromBufferAttribute(pos,k)
   const blend=T.MathUtils.smoothstep(v.y,center.y-.046,center.y+.041)
   v.lerp(tmp.copy(v).sub(center).applyMatrix3(digit.skin.hinge.value).add(center),blend)
   v.applyMatrix4(digit.base.matrixWorld)
   if(v.y<bottom.y)bottom.copy(v)
  }
  const delta=local(body,ref.target).sub(local(body,bottom))
  hand.wrist.add(delta);hand.elbow.add(delta)
  const point=local(digit.base,bottom)
  joints[i]=arm.pose(hand)
  errors.push(digit.base.localToWorld(point).distanceTo(ref.target))
 }
 return errors
}
export function createCast(scene,renderer,camera){
 const layer=group(scene),pool=new Map(),center=V(),key=new T.DirectionalLight(),fill=new T.DirectionalLight()
 layer.visible=false
 layer.lights=studioLight(layer,key,fill)
 return {frame(cam){
  const d=cam.director
  if(d.mode!=='push'||d.manual.length)return
  // Keep the foreground muzzle outside a speaking close-up.
  cam.director={...d,orbit:(d.orbit??0)*.83,dist:d.dist?d.dist*1.16:undefined}
 },pose(records,data,t){
  const hidden=[],attachments=[],audit=[]
  layer.visible=true;center.set(0,0,0)
  layer.lights.tint.set(...(data.set==='office_night'?[.39,.51,.73]:data.set==='office_dusk'?[1,.89,.8]:[.95,.96,.97]))
  const director=data.camera?.director
  const close=director?.mode==='push'&&!director.manual.length
  const lens=camera.projectionMatrix.clone()
  for(const c of pool.values())c.root.visible=false
  for(const rec of records.values()){
   const {m,who,actor:a}=rec
   if(!pool.has(who))pool.set(who,actor(layer,who))
   const c=pool.get(who),p=expression(rec,a.poseTime??t),body=c.rig.body
   m.root.updateWorldMatrix(true,true)
   c.root.visible=true;c.root.position.copy(m.root.position);c.root.quaternion.copy(m.root.quaternion)
   c.root.scale.copy(m.root.scale)
   const offset=m.body.position.clone();offset.y+=p.seated?.22:.226
   p.bob=offset.y;p.sway=offset.x;p.spine=m.body.rotation.y
   body.position.copy(offset);body.quaternion.copy(m.body.quaternion);body.scale.copy(m.body.scale)
   body.updateWorldMatrix(true,false)
   p.arms.forEach((_,i)=>armPose(c,rec,p,i,t))
   p.walk=m.side.map((side,i)=>{
    const pt=local(m.root,side.foot.getWorldPosition(V()))
    return [pt.x-(i?1:-1)*dolls[who].hip,pt.y-.13,pt.z]
   })
   p.head=new T.Euler().setFromQuaternion(m.head.quaternion,'YXZ').toArray().slice(0,3)
   const single=director?.dialogueCast>2&&['reaction','shoulder'].includes(director.mode)&&!director.manual.length
   const subject=(close||single)&&director.subject===who
   if(subject&&!a.manualTurn){
    const view=local(body,camera.position)
    const front=Math.atan2(view.x,view.z),delta=p.head[1]-front
    const offset=Math.atan2(sin(delta),cos(delta))
    const limit=single?.86:.63
    const shown=T.MathUtils.clamp(offset,-limit,limit)
    p.head[1]=front+shown
    if(!a.manualGaze)p.gx=T.MathUtils.clamp(p.gx+(single?.65:.24)*(offset-shown),-.43,.43)
   }
   const joints=c.pose(p)
   body.position.copy(offset);body.quaternion.copy(m.body.quaternion)
   c.head.position.y+=m.head.position.y-2.25
   c.shadows.forEach(o=>o.visible=false)
   if(who==='otter'){
    c.rig.pack.visible=true;c.rig.pack.scale.x=-1
    c.rig.cup.position.x=.55
   }
   c.root.updateWorldMatrix(true,true)
   const contact=rec.contactDesk?solveDesk(c,p,rec.contactDesk,joints):[]
   // Keep authored accessories independent of which body meshes are visible.
   for(const prop of [m.chair,m.papers?.root])if(prop?.visible){
    const owner=prop.parent,index=owner.children.indexOf(prop)
    const holder=group(layer)
    holder.matrixAutoUpdate=false;holder.matrix.copy(owner.matrixWorld)
    holder.add(prop);attachments.push({owner,index,prop,holder})
   }
   center.add(c.head.getWorldPosition(V()))
   // Auto singles use only the speaker when a foreground partner would mask the lips.
   if(close&&!subject&&!rec.contactPhone&&!a.work&&abs(c.root.position.clone().project(camera).x)>1)c.root.visible=false
   if(subject){
    const center=c.head.getWorldPosition(V()).project(camera)
    const forward=c.head.getWorldDirection(V()).transformDirection(camera.matrixWorldInverse)
    const lead=director.dialogueCast>2?.285*forward.x:Math.sign(sin(m.root.rotation.y))*(who==='bear'?.152:.084)
    camera.projectionMatrix.elements[8]+=center.x*.92+lead
    camera.projectionMatrix.elements[9]+=.059
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   }
   const face=c.head.localToWorld(V(0,-.22,.71)).project(camera)
   audit.push({who,part:p.part,feeling:a.emotion?.feeling,seat:p.seated,face:[face.x,face.y],wrist:joints.map(j=>j.flex),join:max(...joints.map(j=>j.join)),phone:!!rec.contactPhone,desk:!!rec.contactDesk,contact})
   hidden.push([m.root,m.root.visible]);m.root.visible=false
  }
  center.divideScalar(max(1,records.size));center.y-=.44
  window.v14Report=audit
  return ()=>{
   for(const {owner,index,prop,holder} of attachments.reverse()){
    owner.add(prop);owner.children.splice(index,0,owner.children.pop());holder.removeFromParent()
   }
   camera.projectionMatrix.copy(lens);camera.projectionMatrixInverse.copy(lens).invert()
   layer.visible=false;for(const [o,v] of hidden)o.visible=v
  }
 },light(){
  const sun=scene.children.find(o=>o.isDirectionalLight)
  layer.lights.prepare(renderer,sun?Math.atan2(sun.position.x,sun.position.z):-.78,center)
 }}
}
