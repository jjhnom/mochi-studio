import * as T from 'three'
// The frame already contains the oscillator samples; drawing a frame never advances time.
const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
// carry (0..1): a prop is held in the actor's hands (interaction carrying); the body keeps its lean and roll so the
// paws stay on it. Head and face still act.
export function bodyAct(m,e,bodyFree,carry=0,free=bodyFree){
 if(!e)return
 m.body.rotation.x+=(1-carry)*e.lean*.38
 m.body.rotation.z+=(1-carry)*e.roll*.29
 m.head.rotation.x+=e.pitch-.025*e.air
 m.head.rotation.z+=e.roll*.62
 const g=e.gesture
 if(g){
  m.body.rotation.x+=bodyFree*g.lean
  m.body.rotation.z+=bodyFree*g.tilt
  m.head.rotation.z-=bodyFree*.55*g.tilt
 }
 const pose=e.hang!=null
 if(pose){
  // V11.7 bodyPosture: spine and head carry the held emotion; the side lean counters with the head.
  m.body.rotation.x+=(1-carry)*(.18*e.slump-.08*e.open)
  m.body.rotation.z+=(1-carry)*.075*e.shift*e.side
  m.head.rotation.x+=.1*e.slump-.06*e.open
  m.head.rotation.z-=.055*e.shift*e.side
 }
 for(const [i,{arm,elbow,s}] of m.side.entries()){
  if(pose){
   arm.rotation.x+=free*(.22*e.hang-.25*e.raise-1.45*e.cover)
   arm.rotation.z+=s*free*(-.14*e.hang+1.5*e.raise-.3*e.cover)
   elbow.rotation.x+=free*(.18*e.hang-.3*e.raise-1.9*e.cover)
   elbow.rotation.z-=s*free*.5*e.cover
   arm.position.y+=free*(.07*e.shrug-.03*e.slump)
  }
  if(e.fidget!=null&&free>0){
   const pinch=e.fidget*free
   arm.rotation.x-=.34*pinch
   elbow.rotation.x-=(.87+.18*s*e.finger)*pinch
   elbow.rotation.z-=s*(.52+.12*e.finger)*pinch
   if(e.squeeze>0)pawPress(m,i,e.squeeze*free*2)
  }
  arm.position.y+=free*(.066*e.air+.28*e.sink)
  arm.rotation.z+=s*free*(e.spread-.25*e.curl)
  arm.rotation.x-=free*(.36*e.curl+.3*e.spread)
  elbow.rotation.x-=free*(e.curl+.4*e.spread)
  elbow.rotation.z-=s*free*.31*e.curl
  if(g){
   const w=free*g.weight,[ax,az,ex,ez]=s<0?g.left:g.right
   arm.position.y+=free*g.lift
   arm.rotation.x+=(ax-arm.rotation.x)*w
   arm.rotation.z+=(s*az-arm.rotation.z)*w
   elbow.rotation.x+=(ex-elbow.rotation.x)*w
   elbow.rotation.z+=(s*ez-elbow.rotation.z)*w
   elbow.rotation.y*=1-w
  }
 }
}
export function faceAct(m,e,speaking,secondary){
 const c=m.cheeks
 if(c){
  c.heat.value=e?.blush??0
  c.wind.value=e?.flutter??0
  if(e)c.value+=(secondary?0:.45*e.soft)+.09*e.air
 }
 for(const {s,e:ear,uniforms:u,flex} of m.eyes){
  if(!e)continue
  u.opening.value*=limit(1+e.lid-e.weight,.25,1.26)
  if(u.pupil)u.pupil.value=limit(u.pupil.value+e.pupil,.31,.66)
  u.gaze.value+=.32*(e.gaze+e.micro)
  u.lookUp.value+=.29*e.up+.01*e.air
  if(flex){
   const alert=Math.max(0,s*(e.earSide??0))
   ear.rotation.y+=s*.6*alert
   ear.rotation.x-=.28*alert
   const fall=(secondary?e.droop+.1*e.pitch:e.ear)+s*e.asym-.32*alert
   ear.rotation.z+=-s*fall+(secondary?0:.38*e.sway)+.045*e.lip
   ear.rotation.x+=.31*fall-(secondary?0:.26*e.soft)
   flex.curl.value=limit(flex.curl.value+.72*fall,0,1)
   flex.value=limit(flex.value+.31*fall+(secondary?0:.47*e.tip+.15*e.flutter),-.5,.5)
  }
 }
 if(e&&!speaking){
  m.mouth.mood.value=limit(m.mouth.mood.value+.073*e.lip,-1,1)
  m.mouth.part.value=limit(m.mouth.part.value+.043*e.lip,0,1)
 }
}
// Compress just the surface around the palm centre; leave elbow, IK and arm length alone.
export function pawPress(m,index,weight){
 const side=m.side[index]
 if(!side.pad){
  const pieces=(side.wrist??side.elbow).children.filter(o=>o.isMesh&&(o.position.y<-.25||o.name==='pawFur'))
  side.pad=pieces.map(o=>({o,y:o.position.y,scale:o.scale.clone()}))
 }
 for(const {o,y,scale} of side.pad){
  o.position.y=y+(-.318-y)*.045*weight
  o.scale.copy(scale);o.scale.y*=1-.045*weight
  o.scale.x*=1+.018*weight
 }
}

// V11.2 visual gaze. The shader positions its iris in p units, centred at
// (gaze - .081*side, .014 + lookUp). The neutral offset is already included in
// optic.origin. This is a painted-eye optical model, not a rotating eyeball.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const degrees=180/Math.PI,rad=Math.PI/180
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const round=x=>Math.round(x*1e4)/1e4
const angle=(a,b)=>a.angleTo(b)*degrees
const pointArray=v=>v.toArray().map(round)
export function eyeAnchor(m,origin=false){
 m.head.updateWorldMatrix(true,false)
 const p=V()
 for(const eye of m.eyes)p.add(m.head.localToWorld((origin?eye.optic.origin:eye.optic.neutral).clone()))
 return p.multiplyScalar(1/m.eyes.length)
}
export function gazeDirection(m,layer,resolve,part='eyes'){
 const origin=part==='head'?m.head.getWorldPosition(V()):part==='torso'?m.root.getWorldPosition(V()):eyeAnchor(m,true),q=m.root.getWorldQuaternion(new T.Quaternion()),inv=q.clone().invert()
 const base=m.head.getWorldQuaternion(new T.Quaternion())
 let direction=null,distance=0,weight=0,missing=false
 for(const {target,w} of layer.weights){
  if(w<=1e-8)continue
  const at=target==null?origin.clone().add(V(0,0,2).applyQuaternion(base)):resolve(target)
  if(!at){missing=true;continue}
  const v=at.clone().sub(origin).applyQuaternion(inv)
  const d=v.length();if(d<.02)continue
  v.normalize()
  if(!direction)direction=v
  else{
   const fraction=w/(weight+w),dot=limit(direction.dot(v),-1,1),a=Math.acos(dot)
   // Shortest 3-D arc. The exactly opposite case uses the root-front
   // half-plane, avoiding a discontinuity at the vertical pole.
   if(dot<-.9999){let side=V(0,0,1).addScaledVector(direction,-direction.z);if(side.lengthSq()<1e-8)side=V(0,1,0).addScaledVector(direction,-direction.y);side.normalize();direction.multiplyScalar(Math.cos(Math.PI*fraction)).addScaledVector(side,Math.sin(Math.PI*fraction)).normalize()}
   else if(a<1e-6)direction.lerp(v,fraction).normalize()
   else direction.multiplyScalar(Math.sin((1-fraction)*a)/Math.sin(a)).addScaledVector(v,Math.sin(fraction*a)/Math.sin(a)).normalize()
  }
  distance+=d*w;weight+=w
 }
 if(!weight)return null
 const yaw=Math.atan2(direction.x,direction.z),pitch=Math.atan2(direction.y,Math.hypot(direction.x,direction.z));distance/=weight
 const final=direction.multiplyScalar(distance).applyQuaternion(q).add(origin)
 const exact=layer.weights.length===1&&layer.weights[0].target!=null?resolve(layer.weights[0].target):null
 return {yaw:wrap(yaw),pitch,point:exact??final,missing}
}
function aperture(eye,m,gaze){
 const u=eye.uniforms,x=(gaze-.081*eye.s)*eye.s,curve=Math.sqrt(Math.max(0,1-x*x))
 const opening=u.opening.value,mood=u.mood.value,glare=u.glare.value,bear=m.species==='bear'
 const shut=bear?.216-.60*Math.abs(x):-.23+.22*x*x+.095*x
 const mix=(a,b,w)=>a+(b-a)*w
 const q=limit(opening/.56,0,1),sm=q*q*(3-2*q)
 const upper=mix(shut,curve*.99+.092*x-.18*x*Math.max(-mood,0)*curve+glare*(.64*x-.13)*curve,opening)
 const lower=mix(bear?mix(shut,-.23+.22*x*x,sm):shut,(-.888+.173*Math.max(mood,0))*curve+.076*x,opening)
 return {lower,upper,opening}
}
function opticRay(m,eye){
 const u=eye.uniforms,{origin,depth,rx,ry}=eye.optic
 const p=m.head.localToWorld(origin.clone()),d=V(rx*u.gaze.value,ry*u.lookUp.value,depth).transformDirection(m.head.matrixWorld)
 const a=aperture(eye,m,u.gaze.value),cy=.014+u.lookUp.value
 return {origin:p,direction:d,gaze:u.gaze.value,lookUp:u.lookUp.value,opening:a.opening,
  centreVisible:a.opening>=.12&&Math.abs(u.gaze.value-.081*eye.s)<=1&&cy>=a.lower-.022&&cy<=a.upper+.04}
}
export function lookAvoidance(actor){
 const g=actor.beat
 return actor.manualGaze?1:limit(Math.max(g?.avert??0,g?.roll??0,.85*(g?.down??0)),0,1)
}
function pupilAim(m,eye,{local,common},t){
  const {origin,rx,ry,depth}=eye.optic,target=local.clone().sub(origin)
  const denom=Math.max(.035,target.z),central=Math.max(.035,common.z)
  // Wide-set stylised eyes cannot converge like human eyeballs at a prop
  // just under the chin. Give them a shared direction and bounded vergence.
  const cx=depth/rx*common.x/central,cy=depth/ry*common.y/central
  const x=cx+limit(depth/rx*target.x/denom-cx,-.13,.13),y=cy+limit(depth/ry*target.y/denom-cy,-.07,.07)
  const gx=limit(x,-.50,.50),gy=limit(y,-.41,.41)
  const micro=.008*Math.sin(7.8*t+eye.s*.17)+.009*Math.sin(2.4*t)
  const bx=limit(gx+micro,-.50,.50)
  const a=aperture(eye,m,bx)
  // During a blink the intended eye direction is unchanged; never drive the
  // pupil to a lid edge just to satisfy a numerical angle.
  const by=a.opening>.18?limit(gy+.006*Math.sin(3.4*t),Math.min(a.lower+.035,a.upper)-.014,Math.max(a.upper-.035,a.lower)-.014):gy
  return {x:bx,y:by,limited:Math.abs(gx-x)>.015||Math.abs(by-y)>.02||target.z<=0}
}
export function applyTargetGaze(m,actor,point,t,weight=1,phone=null){
 const avoid=lookAvoidance(actor),result={avoid,limited:false}
 if(!point)return phone?applyTargetGaze(m,actor,phone.point,t,phone.weight):result
 m.head.updateWorldMatrix(true,false)
 const mid=V()
 for(const eye of m.eyes)mid.add(eye.optic.origin)
 mid.multiplyScalar(1/m.eyes.length)
 const target=p=>{
  const local=m.head.worldToLocal(p.clone())
  return {local,common:local.clone().sub(mid)}
 }
 const primary=target(point),screen=phone?.weight>0?target(phone.point):null
 for(const eye of m.eyes){
  const u=eye.uniforms,goal=pupilAim(m,eye,primary,t)
  // Blend bounded pupil positions so a nearby screen and a distant face
  // share one continuous path. Apply intentional gaze avoidance only once.
  if(screen){
   const next=pupilAim(m,eye,screen,t)
   goal.x=goal.x*(1-phone.weight)+next.x*phone.weight
   goal.y=goal.y*(1-phone.weight)+next.y*phone.weight
   goal.limited=(phone.weight<1&&goal.limited)||next.limited
  }
  result.limited||=goal.limited
  const retain=1-weight+avoid*weight,aim=(1-avoid)*weight
  u.gaze.value=u.gaze.value*retain+goal.x*aim
  u.lookUp.value=u.lookUp.value*retain+goal.y*aim
 }
 return result
}
export function measureTargetGaze(m,actor,{target,goal,aim,phase,avoid=0,limited=false,headRestricted=false,candidates=[],action=false,offscreenTarget=false,headLayer,eyeLayer,torsoLayer}){
 m.head.updateWorldMatrix(true,false)
 const rays=m.eyes.map(eye=>opticRay(m,eye))
 const visible=rays.filter(x=>x.centreVisible),used=visible.length?visible:rays
 const origin=V(),direction=V()
 for(const r of used){origin.add(r.origin);direction.add(r.direction)}
 origin.multiplyScalar(1/used.length);direction.normalize()
 const measure=point=>point?angle(direction,point.clone().sub(origin)):null
 const error=measure(goal),aimError=measure(aim)
 const ranked=candidates.map(x=>({who:x.who,error:measure(x.point)})).filter(x=>x.error!=null).sort((a,b)=>a.error-b.error)
 const nearest=ranked[0]
 const wrong=typeof target==='string'&&ranked.some(x=>x.who===target)&&nearest?.who!==target&&nearest?.error<17&&error-nearest.error>7?nearest.who:null
 const closed=rays.every(r=>r.opening<.12)||actor.rig?.blink<.12
 // applyTargetGaze keeps the intended pupil pose under a closing/reopening
 // lid below .18. Such a blink transition is neither a steady visible
 // pupil nor a bad aim. Require the actual blink signal as well as aperture.
 const blinkTransition=!closed&&(actor.rig?.blink??1)<.45&&rays.every(r=>r.opening<=.18)
 const state=action?'action':avoid>=.16?'intentional':closed?'closed':blinkTransition?'blink-transition':!goal?'unavailable':offscreenTarget?'offscreen-plan':phase==='transition'?'transition':'steady'
 const forward=V(0,0,1).transformDirection(m.head.matrixWorld)
 return {target,state,phase,offscreenTarget,blink:round(actor.rig?.blink??1),limited:limited||headRestricted,limitReasons:[...(limited?['pupil-range']:[]),...(headRestricted?['head-clearance']:[])],avoid:round(avoid),error:error==null?null:round(error),aimError:aimError==null?null:round(aimError),
  nearest:nearest?.who??null,wrongActor:wrong??null,pupilClipped:!closed&&!blinkTransition&&visible.length===0,
  goal:goal?pointArray(goal):null,aim:aim?pointArray(aim):null,headDirection:pointArray(forward),
  binocular:{origin:pointArray(origin),direction:pointArray(direction)},candidates:candidates.map(x=>({who:x.who,point:pointArray(x.point)})),
  individualErrors:goal?rays.map(r=>round(angle(r.direction,goal.clone().sub(r.origin)))):null,
  layers:{eyes:eyeLayer,head:headLayer,torso:torsoLayer},eyes:rays.map(r=>({origin:pointArray(r.origin),direction:pointArray(r.direction),gaze:round(r.gaze),lookUp:round(r.lookUp),opening:round(r.opening),centreVisible:r.centreVisible}))}
}
