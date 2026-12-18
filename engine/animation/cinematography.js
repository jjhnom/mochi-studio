import * as T from 'three'
import film from './film.cjs'
import director from './director.cjs'
const {sin,cos,PI,hypot,max,min}=Math
const V=(...v)=>new T.Vector3(...v),rad=PI/180
const round=x=>Math.round(x*10000)/10000
const ray=new T.Raycaster()
function blocked(scene,camera,at,exclude){
 const dir=at.clone().sub(camera.position)
 ray.near=.03;ray.far=dir.length()-.018
 ray.set(camera.position,dir.normalize())
 function visit(o){
  if(!o.visible||o===exclude)return false
  if(o.isMesh&&o.material?.visible!==false&&o.material?.colorWrite!==false&&!(o.material?.transparent&&o.material.opacity<.45)){
   if(ray.intersectObject(o,false).length)return true
  }
  return o.children.some(visit)
 }
 return visit(scene)
}
function anchor(id,cast,interactions){
 const actor=cast.get(id)
 if(actor){
  const head=actor.m.head,centre=head.getWorldPosition(V())
  // Eye patches are curved meshes; read the central vertex after head/torso posing.
  const eyes=head.children.filter(o=>o.material?.uniforms?.opening).map(o=>{
   const p=o.geometry.attributes.position
   return o.localToWorld(V().fromBufferAttribute(p,Math.floor(p.count/2)))
  })
  if(!eyes.length)eyes.push(centre)
  return {id,centre,forward:V(0,0,1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion())),scale:actor.scale,exclude:head,points:eyes,root:actor.m.root.getWorldPosition(V())}
 }
 const root=interactions.target(id)
 if(!root)throw Error('Inactive camera target '+id)
 const centre=root.getWorldPosition(V())
 const label=root.children.find(o=>o.geometry?.type==='BoxGeometry'&&Array.isArray(o.material))
 const point=label?label.localToWorld(V(0,0,label.geometry.parameters.depth/2)):centre
 return {id,centre,scale:1,exclude:root,points:[point],root:centre}
}
// Front of the face in head space: nose and mouth (as the mouth probe in stage.js) and the widest cheek points of the
// head skin (the large patch mesh; ears and fur tufts are separate objects, so an ear crop never counts here).
const cheekCache=new WeakMap()
function facePoints(actor){
 const head=actor.m.head
 if(!cheekCache.has(head)){
  const skin=head.children.find(o=>o.geometry?.type==='PlaneGeometry'&&o.geometry.attributes.position.count>5000)
  let r=.6
  if(skin){skin.geometry.computeBoundingBox();r=Math.max(-skin.geometry.boundingBox.min.x,skin.geometry.boundingBox.max.x)*skin.scale.x*.9}
  cheekCache.set(head,r)
 }
 const r=cheekCache.get(head)
 return {nose:head.localToWorld(V(0,-.083,.8)),mouth:head.localToWorld(V(0,-.247,.65)),
  cheeks:[head.localToWorld(V(-r,-.12,.32)),head.localToWorld(V(r,-.12,.32))]}
}
export function setFaceSamples(cast){
 return new Map([...cast].map(([id,actor])=>{
  const a=anchor(id,cast,null),f=facePoints(actor)
  return [id,[...a.points,f.nose,f.mouth,...f.cheeks]]
 }))
}
// Uses the same facial landmarks and visibility test as the production camera review.
// V12.1 review: a world point on the picture (0..1 frame coordinates) and whether anything hides it from the lens.
// exclude: an object (with its children) that does not count as hiding the point, e.g. the clock with its own papers.
export function sightOf(camera,scene,p,exclude=null){
 const n=p.clone().project(camera)
 return {x:round(.5+.5*n.x),y:round(.5-.5*n.y),front:n.z>=-1&&n.z<=1,blocked:blocked(scene,camera,p,exclude)}
}
export function faceAt(camera,scene,cast,id){
 if(!cast.has(id))return null
 const a=anchor(id,cast,null),f=facePoints(cast.get(id))
 const depth=p=>-p.clone().applyMatrix4(camera.matrixWorldInverse).z
 const eye=a.points.reduce((p,q)=>depth(p)<depth(q)?p:q)
 const frontal=camera.position.clone().sub(a.centre).normalize().dot(a.forward)>=-.28
 const whole=[...a.points,f.nose,f.mouth,...f.cheeks].every(p=>{
  const n=p.clone().project(camera)
  return Math.abs(n.x)<.94&&Math.abs(n.y)<.94&&n.z>=-1&&n.z<=1
 })
 return {eye,depth:depth(eye),centre:a.centre,clear:frontal&&whole&&!blocked(scene,camera,eye,a.exclude)}
}
export function compose(cam,cast,interactions){
 const d=cam.director,cache=new Map()
 const get=id=>{if(!cache.has(id))cache.set(id,anchor(id,cast,interactions));return cache.get(id)}
 // A reaction cut poses only the actor who reacts: a partner who is not on stage is left out of the framing.
 const a=get(d.subject),b=d.partner&&(cast.has(d.partner)||interactions.target?.(d.partner))?get(d.partner):null
 // V10 planner (face): place and aim the camera from where the actors stand (root x/z at head height), not from the
 // heads themselves, so acting (a laugh, a turn of the head, a lean) does not swing the camera around them.
 const steady=v=>d.face&&v.root?V(v.root.x,v.centre.y,v.root.z):v.centre
 const A=steady(a),B=b?steady(b):undefined,k=a.scale
 // Direction between the two actors for the camera angle: from the shot's starting stance when the plan gives it.
 const st=d.stance,line=st?.[d.subject]&&b&&st[b.id]?[st[b.id][0]-st[d.subject][0],st[b.id][1]-st[d.subject][1]]:B?[B.x-A.x,B.z-A.z]:null
 const set=(key,value)=>{if(!d.manual.includes(key))cam[key]=value}
 const mode=d.mode
 if(mode!=='frame'){
  let subject=A.clone(),orbit=d.orbit??0,dist=5.18*k,eye=A.y,drop=.14*k
  if(mode==='pair'){
   subject.lerp(B,.5)
   const [dx,dz]=line
   orbit=d.orbit??director.bearing(dx,dz,d.side,90,d.axis)
   dist=(hypot(dx,dz)+1.53*(a.scale+b.scale)*.5)/.35
   eye=subject.y;drop=.24
  }else if(mode==='shoulder'||mode==='reaction'&&b){
   orbit=d.orbit??director.bearing(line[0],line[1],d.side,mode==='shoulder'?42:61,d.axis)
   const right=V(cos(orbit*rad),0,-sin(orbit*rad))
   const sign=Math.sign(B.clone().sub(A).dot(right))
   subject.addScaledVector(right,sign*k*(mode==='shoulder'?.34:.17))
   dist=(mode==='shoulder'?5.68:4.75)*k
   eye=A.y+.32*(B.y-A.y)
  }else if(mode==='group'){
   // Every checked actor: aim at the middle of the group from the front (or d.orbit), back far enough for the spread
   // across the frame (portrait width), at the mean head height; the face fit below moves back further if needed.
   const all=d.check.map(get).map(steady)
   subject=all.reduce((p,q)=>p.add(q),V()).multiplyScalar(1/all.length)
   orbit=d.orbit??0
   const right=V(cos(orbit*rad),0,-sin(orbit*rad)),across=all.map(p=>p.clone().sub(subject).dot(right))
   dist=(max(...across)-min(...across)+2.2*k)/.354
   eye=subject.y;drop=.3
  }else if(mode==='track'){
   subject.copy(a.root);subject.y=A.y*.82
   dist=7.45*k;drop=0;eye=subject.y
  }else if(mode==='insert'){dist=2.43;drop=0;eye=A.y+.08}
  else if(mode==='reaction')dist=4.75*k
  const push=d.push??({reaction:.135,push:.125,track:0,shoulder:.052,pair:.045,insert:.07,group:.03}[mode])
  set('x',subject.x);set('z',subject.z);set('height',subject.y-drop)
  set('eyeY',eye+(d.rise??0));set('orbit',orbit);set('dist',(d.dist??dist*(d.distScale??1))*(1-push*d.progress))
 }
 set('aperture',d.aperture??(mode==='pair'||mode==='group'?.5:1.15))
 // Lens (V10.3): only a group shot sets one (the planner widens it when the set is too small to back away).
 set('fov',d.fov??35)
 cam.focusBand=d.band??(d.rack ? .09 : .25)
 return (camera,scene)=>{
  const depth=p=>-p.clone().applyMatrix4(camera.matrixWorldInverse).z
  const back=a=>a.forward&&camera.position.clone().sub(a.centre).normalize().dot(a.forward)<-.28
  const near=a=>back(a)?a.centre.clone().addScaledVector(a.forward,-.61*a.scale):a.points.reduce((p,q)=>depth(p)<depth(q)?p:q)
  const focus=id=>depth(near(get(id)))
  const rack=d.rack,weights=cam.film?.weights
  const checks=[...new Set([...d.check,...(weights&&!d.focus?Object.keys(weights):[]),...(rack?[d.pull<.5?rack.from:rack.to]:[])])].map(get)
  // Limit optical shift to the safe rectangle. Never change explicitly keyed compositions.
  const margin=d.margin??.075,limit=1-2*margin
  // face (V10 planner only): keep each checked actor's eyes, nose, mouth and cheeks in frame, not just one eye point.
  // An automatic composition first dollies back until the face fits the safe width and height, then shifts.
  // Runs before focusing, so the focus distance is measured from the final camera position.
  const face=d.face&&mode!=='frame'&&!d.manual.some(key=>['x','z','height','eyeY','orbit','dist'].includes(key))
  const points=a=>{
   if(!face||!a.forward||back(a))return [near(a)]
   const f=facePoints(cast.get(a.id))
   return [...a.points,f.nose,f.mouth,...f.cheeks]
  }
  if(face){
   cam.dolly=0
   const away=camera.getWorldDirection(V()).negate()
   // Screen span shrinks with distance, so moving back by depth*(ratio-1) fits it; a continuous function of the pose
   // (no steps), refined twice for perspective.
   for(let i=0;i<3;i++){
    const ndc=checks.flatMap(points).map(p=>p.clone().project(camera))
    const span=axis=>max(...ndc.map(p=>p[axis]))-min(...ndc.map(p=>p[axis]))
    const ratio=max(span('x'),span('y'))/(2*limit)
    if(ratio<=1.001)break
    // A group shot stays where the planner put it (inside the set) and widens the lens instead, up to 62 degrees.
    if(mode==='group'){
     const fov=min(62,2*Math.atan(Math.tan(camera.fov*rad/2)*ratio)/rad)
     if(fov<=camera.fov+1e-6)break
     camera.fov=fov;camera.updateProjectionMatrix();cam.fov=round(fov*100)/100
     continue
    }
    const step=depth(A)*(ratio-1)
    camera.position.addScaledVector(away,step);camera.updateMatrixWorld()
    cam.dolly=round((cam.dolly??0)+step)
   }
  }
  if(!d.manual.includes('focusZ')||rack||d.focus)
   cam.focusDistance=max(.04,rack?focus(rack.from)*(1-d.pull)+focus(rack.to)*d.pull:focus(d.focus??d.subject))
  if(weights&&!d.focus&&!rack){
   // Pull in diopters, continuously tracking both moving eye planes.
   const entries=Object.entries(weights)
   cam.focusDistance=1/entries.reduce((sum,[id,w])=>sum+w/max(.04,focus(id)),0)
   if(d.band==null)cam.focusBand=.146
  }else if(cam.film&&rack)cam.focusDistance=film.distance(max(.04,focus(rack.from)),max(.04,focus(rack.to)),d.pull)
  const targets=checks.flatMap(points).map(p=>p.clone().project(camera))
  const adjust=axis=>{
   const values=targets.map(p=>p[axis]),lo=max(...values)-limit,hi=min(...values)+limit
   return lo>hi?0:max(-.26,min(.26,max(lo,min(0,hi))))
  }
  if(mode!=='frame'&&!d.manual.some(key=>['x','z','height','eyeY','orbit'].includes(key))){
   const dx=adjust('x'),dy=adjust('y')
   camera.projectionMatrix.elements[8]+=dx;camera.projectionMatrix.elements[9]+=dy
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  if(!window.inspectCamera)return
  scene.updateMatrixWorld(true)
  const samples=checks.map(a=>{
   const p=near(a),ndc=p.clone().project(camera)
   const inside=ndc.z>=-1&&ndc.z<=1&&Math.abs(ndc.x)<=limit&&Math.abs(ndc.y)<=limit
   return {id:a.id,point:a.forward?(back(a)?'back':'eye'):'prop',x:round(.5+.5*ndc.x),y:round(.5-.5*ndc.y),depth:round(depth(p)),inside,blocked:inside?blocked(scene,camera,p,a.exclude):null}
  })
  window.inspectCamera({mode,subject:d.subject,focusTarget:d.focus??null,rack:rack?{from:rack.from,to:rack.to}:null,cut:!!d.cut&&d.cut===true,dolly:cam.dolly??0,film:cam.film,depth:round(cam.focusDistance??cam.dist-cam.focusZ),
   distances:rack?[round(focus(rack.from)),round(focus(rack.to))]:null,orbit:round(cam.orbit??0),pull:round(d.pull??0),samples,
   position:camera.position.toArray().map(round),aim:camera.getWorldDirection(V()).toArray().map(round)})
 }
}

// Measurement only (V10.1 review); never moves the camera. For every posed actor: eyes, nose, mouth and cheeks on
// screen (0..1 frame coordinates), the eye depth and whether the eye is hidden, and the focus distance the lens
// really used (the same value cinema.js reads). Works for director, keyed and default cameras alike.
export function survey(camera,scene,cam,cast,cinema){
 if(!window.inspectLens)return
 scene.updateMatrixWorld(true)
 const depth=p=>-p.clone().applyMatrix4(camera.matrixWorldInverse).z
 const at=p=>{const n=p.clone().project(camera);return {x:round(.5+.5*n.x),y:round(.5-.5*n.y),front:n.z>=-1&&n.z<=1}}
 const actors=[]
 for(const [id] of cast){
  const a=anchor(id,cast,null)
  const back=camera.position.clone().sub(a.centre).normalize().dot(a.forward)<-.28
  const eye=back?a.centre.clone().addScaledVector(a.forward,-.61*a.scale):a.points.reduce((p,q)=>depth(p)<depth(q)?p:q)
  const f=facePoints(cast.get(id))
  actors.push({id,back,eye:{...at(eye),depth:round(depth(eye)),blocked:blocked(scene,camera,eye,a.exclude)},
   nose:at(f.nose),mouth:at(f.mouth),cheeks:f.cheeks.map(at)})
 }
 const d=cam?.director
 window.inspectLens({lens:cinema&&cam?{focus:round(cam.focusDistance??(cam.dist-(cam.focusZ??.6))),aperture:cam.aperture??.9}:null,
  camera:!cam?'default':d?'director':cam.keys||cam.dist!=null?'keyed':'default',
  director:d?{mode:d.mode,subject:d.subject,focus:d.focus??null,rack:d.rack?{from:d.rack.from,to:d.rack.to,pull:round(d.pull??0)}:null,cut:d.cut===true,dolly:cam.dolly??0}:null,
  weights:cam?.film?.weights??null,actors})
}
