import * as T from 'three'
import definition from './prop-camera.cjs'
import {createPropVisibility} from './prop-visibility.js'
import {HEAD_MIN} from './review.cjs'
import {faceAt} from '../animation/cinematography.js'

const {PARTS}=definition
const V=(...a)=>new T.Vector3(...a)
const radians=Math.PI/180
function aim(camera,view){
 camera.position.fromArray(view.eye)
 camera.lookAt(...view.at)
 camera.fov=35
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld()
}
function proposals(camera,scene,prop,insert,cast,log){
 const centre=prop.root.getWorldPosition(V())
 const heading=camera.position.clone().sub(centre)
 const base=Math.atan2(heading.x,heading.z)
 const faces=(insert.speakers??[]).map(id=>faceAt(camera,scene,cast,id)).filter(Boolean)
 const reach=faces.length?[5.4,6.8]:[prop.type==='drumstick'?2.7:3]
 const heights=faces.length?[.05,.45]:prop.type==='papers'?[.48,1.1]:prop.type==='drumstick'?[.18,.53]:[.07,.40]
 const offsets=faces.length?[0,-18,18,-34,34]:[0,-28,28,-47,47]
 const at=centre.clone().add(V(0,prop.type==='drumstick'?.18:prop.type==='chicken_bag'?.10:.02,0))
 if(faces.length){
  const sum=faces.reduce((p,q)=>p.add(q.centre),V()).multiplyScalar(1/faces.length)
  at.lerp(sum,.48)
 }
 const hands=log.handoff?.[prop.id]?.hands
 const roots=['giver','receiver'].map(role=>cast.get(hands?.find(h=>h.role===role)?.who)?.m.root.getWorldPosition(V()))
 const sameSide=(eye)=>{
  if(roots.some(p=>!p))return true
  const [a,b]=roots,side=p=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
  return side(eye)*side(camera.position)>=0
 }
 return reach.flatMap(distance=>heights.flatMap(rise=>offsets.flatMap(offset=>{
  const angle=base+offset*radians
  const eye=at.clone().add(V(distance*Math.sin(angle),rise,distance*Math.cos(angle)))
  return sameSide(eye)?[{eye:eye.toArray(),at:at.toArray(),offset,rise,distance}]:[]
 })))
}
function fitted(camera,p){
 const n=V(...p).project(camera)
 return Math.abs(n.x)<.92&&n.y>-.52&&n.y<.88&&n.z>-1&&n.z<1
}
function score(prop,parts){
 const identity=Object.entries(parts).filter(([key])=>PARTS[prop.type][key]==='identity').map(([,v])=>v)
 return identity.reduce((n,v)=>n+v.visible,0)
}
function unsafe(camera,scene,cast,prop,log,insert){
 const entry=log.handoff?.[prop.id],gap=entry?.headGap
 if(gap?.metres<HEAD_MIN&&(gap.view?.touchShown||gap.view?.inFrame&&!gap.view?.hidden))return 'head-contact-visible'
 const hands=entry?.hands.filter(h=>h.weight>.5).map(h=>h.centre)??[log.eat?.[prop.id]?.mouth].filter(Boolean)
 if(hands.some(p=>!fitted(camera,p)))return 'contact-outside-safe-frame'
 if(insert.speakers?.some(id=>!faceAt(camera,scene,cast,id)?.clear))return 'speaking-face-cropped-or-hidden'
 return null
}
function clipped(prop,parts){
 const identity=Object.entries(parts).filter(([key])=>PARTS[prop.type][key]==='identity').map(([,v])=>v)
 if(identity.some(v=>!v.projected||v.inFrame/v.projected<.97))return 'prop-cropped'
 return null
}
export function createPropCamera(renderer){
 const measure=createPropVisibility(renderer)
 function test(scene,camera,cast,interactions,insert,trial){
  scene.updateMatrixWorld(true)
  const prop=interactions.prop(insert.id)
  if(!prop){trial.reason='prop-unavailable';return}
  const base=score(prop,measure(scene,camera,prop))
  if(!trial.views)trial.views=proposals(camera,scene,prop,insert,cast,interactions.inspect()).map(view=>({view,gain:0}))
  const lens=camera.clone()
  for(const option of trial.views){
   if(option.reason)continue
   aim(lens,option.view)
   interactions.sight(lens,scene)
   option.reason=unsafe(lens,scene,cast,prop,interactions.inspect(),insert)
   if(option.reason)continue
   const parts=measure(scene,lens,prop)
   option.reason=clipped(prop,parts)
   const gain=score(prop,parts)-base
   if(gain<Math.max(8,base*.08))option.reason??='insufficient-visibility-gain'
   option.gain+=gain
  }
 }
 function choose(trial){
  const best=trial.views?.filter(x=>!x.reason).sort((a,b)=>b.gain-a.gain)[0]
  return best?{view:best.view,gain:best.gain}:{reason:trial.reason??'no-safe-improvement',
   rejected:trial.views?.map(({view,reason})=>({offset:view.offset,rise:view.rise,reason}))??[]}
 }
 function verify(scene,camera,cast,interactions,insert,selection){
  const prop=interactions.prop(insert.id)
  if(!prop)return 'prop-unavailable'
  scene.updateMatrixWorld(true)
  aim(camera,selection.view)
  interactions.sight(camera,scene)
  return unsafe(camera,scene,cast,prop,interactions.inspect(),insert)
 }
 function apply(scene,camera,cast,cam,selection,insert){
  if(!selection?.view)return
  const {view}=selection
  aim(camera,view)
  const dist=camera.position.distanceTo(V(...view.at))
  let mode='insert',subject=insert.id
  if(insert.speakers?.length){
   // A talking face and the prop share the shot; keep the existing director's actor focus.
   mode='prop-reframe';subject=cam.director.subject
   const focus=cam.film?.weights??{[subject]:1}
   const diopters=Object.entries(focus).reduce((sum,[id,w])=>sum+w/(faceAt(camera,scene,cast,id)?.depth??dist),0)
   cam.focusDistance=diopters>0?1/diopters:dist
  }else{
   cam.director={...cam.director,mode,focus:subject}
   cam.focusDistance=dist
  }
  Object.assign(cam,{dist,fov:35,focusBand:.52,aperture:.48})
  if(window.inspectCamera)window.inspectCamera({mode,subject,focusTarget:subject,
   position:camera.position.toArray(),aim:camera.getWorldDirection(V()).toArray(),depth:cam.focusDistance,cut:true})
 }
 function inspect(scene,camera,interactions,insert,selection){
  if(!window.inspectProps)return
  const log=interactions.inspect()
  if(!log)return
  const props={}
  for(const id of [...Object.keys(log.handoff??{}),...Object.keys(log.eat??{})]){
   const prop=interactions.prop(id)
   if(!prop)continue
   props[id]={type:prop.type,parts:measure(scene,camera,prop)}
  }
  window.inspectProps({props,insert:insert?{...insert,...selection}:null})
 }
 return {test,choose,verify,apply,inspect}
}
