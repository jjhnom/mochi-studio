import * as T from 'three'
// V11.5 furLight: fur edges, ear translucency, eye catchlights and contact shadows read the lights that really
// light the actor pass (direction and colour), instead of a camera-locked side light and fixed warm/cool colours.
// Off (look.on = 0) every shader takes its old branch, so the picture is the same as before.
// Parts: contact (blob shadow colour and direction), fur (fur edge and ear transmission), eyes (catchlights).
export const LIGHTS=5
const vec=()=>new T.Vector3()
export const look={
 on:{value:0},fur:{value:0},
 dirs:{value:Array.from({length:LIGHTS},vec)},colors:{value:Array.from({length:LIGHTS},vec)},
 sky:{value:vec()},
}
const lin=c=>new T.Vector3(c.r,c.g,c.b)
const lum=v=>.2126*v.x+.7152*v.y+.0722*v.z
// Default contact shadow: tinted for the dusk office hemisphere ground colour, falling away from the back sun.
const GROUND=lin(new T.Color('#ddafbb')),GROUND_LUM=lum(GROUND)
const tmp=vec(),tmp2=vec(),q=new T.Quaternion()
// Every light that reaches the actors this frame: world direction toward the light and linear colour*intensity.
// A point light (the night monitor) counts as a directional light from its position to the actor at `at`.
export function sample(scene,at){
 const list=[]
 let sky=null,ground=null
 // The rig lights are direct children of the actor scene (dusk.js rig, studio rim, monitor light).
 for(const o of scene.children){
  if(!o.isLight||!o.visible||o.intensity<=0)continue
  if(o.isHemisphereLight){sky=lin(o.color).multiplyScalar(o.intensity);ground=lin(o.groundColor).multiplyScalar(o.intensity);continue}
  if(o.isDirectionalLight){
   const d=o.getWorldPosition(vec()).sub(o.target.getWorldPosition(tmp)).normalize()
   list.push({dir:d,color:lin(o.color).multiplyScalar(o.intensity),point:false})
  }else if(o.isPointLight&&at){
   const p=o.getWorldPosition(vec()),d=p.clone().sub(at),r=d.length()
   const fall=o.distance>0?Math.pow(Math.max(0,1-r/o.distance),o.decay||1):1
   if(fall>0)list.push({dir:d.normalize(),color:lin(o.color).multiplyScalar(o.intensity*fall),point:true})
  }
 }
 list.sort((a,b)=>lum(b.color)-lum(a.color))
 return {lights:list.slice(0,LIGHTS),sky:sky??vec(),ground:ground??GROUND.clone()}
}
export function apply(state,parts){
 look.on.value=parts?1:0
 look.fur.value=parts?.fur?1:0
 for(let i=0;i<LIGHTS;i++){
  const l=state?.lights[i]
  look.dirs.value[i].copy(l?.dir??tmp.set(0,1,0))
  look.colors.value[i].copy(l?.color??tmp.set(0,0,0))
 }
 // Fill for the shadow side: the sky light's hue (half way to white) at the old constant fill level, dimmed by at
 // most 45% when the sky is darker than in the dusk office (night stays readable; the old fill ignored the room).
 const sky=state?.sky,l=sky?lum(sky):0
 if(l>1e-4){
  const k=Math.min(1,Math.max(.55,l/1.25))
  look.sky.value.copy(sky).multiplyScalar(1/l).lerp(tmp.set(1,1,1),.5).multiplyScalar(k)
 }else look.sky.value.set(0,0,0)
}
// Catchlight in the eye shader's iris space: the cornea point whose normal is the half vector between the strongest
// frontal light and the camera, in head space (x right, y up, z out of the face). Weighted by how much each light
// faces the camera, so the night monitor takes over when it is brighter than the room.
export function catchlight(state,head,eye,camera){
 head.getWorldQuaternion(q).invert()
 const view=camera.position.clone().sub(eye).normalize()
 const L=vec(),C=vec();let total=0
 for(const l of state.lights){
  const w=lum(l.color)*Math.max(0,l.dir.dot(view)+.25)**2
  if(w<=0)continue
  L.addScaledVector(l.dir,w);C.addScaledVector(l.color,w);total+=w
 }
 if(total<=0||L.lengthSq()<1e-8)return null
 L.normalize().applyQuaternion(q)
 const V=view.applyQuaternion(q),H=tmp2.copy(L).add(V).normalize()
 // Kept off the pupil centre (a light straight ahead, such as a monitor, would otherwise sit on the pupil and
 // flatten the eye) and inside the iris.
 const at=new T.Vector2(.75*H.x,.75*H.y)
 if(at.length()<.3)at.lengthSq()<1e-6?at.set(-.21,.21):at.setLength(.3)
 if(at.length()>.52)at.setLength(.52)
 C.multiplyScalar(1/total)
 const m=Math.max(C.x,C.y,C.z,1e-6)
 C.multiplyScalar(1/m)
 // Highlights stay near white; the light colour only tints them.
 const tint=new T.Vector3(1,1,1).lerp(C,.35)
 // Lower crescent: the colour of the strongest back light (the sun in the dusk office), as the old warm/cool pair.
 const back=state.lights.find(l=>l.dir.dot(view)<0)?.color??state.lights[0]?.color
 const b=back?back.clone():new T.Vector3(1,.43,.11)
 b.multiplyScalar(.78/Math.max(b.x,b.y,b.z,1e-6))
 return {at,tint,bounce:b}
}
// Contact shadow colour: the default texture tint scaled by how the hemisphere ground colour differs from the
// dusk office one, and darker where the room is brighter than its sky light. Direction: away from the strongest
// downward light (the shadow-casting sun), along the ground.
export function contact(state){
 const g=state.ground,l=lum(g)||1
 const tint=new T.Color(
  Math.min(2,Math.max(.3,g.x/l/(GROUND.x/GROUND_LUM))),
  Math.min(2,Math.max(.3,g.y/l/(GROUND.y/GROUND_LUM))),
  Math.min(2,Math.max(.3,g.z/l/(GROUND.z/GROUND_LUM))))
 const sun=state.lights.filter(x=>!x.point&&x.dir.y>.15).sort((a,b)=>lum(b.color)-lum(a.color))[0]
 let dir=null,length=1
 if(sun){
  const h=Math.hypot(sun.dir.x,sun.dir.z)
  if(h>.05){dir=[-sun.dir.x/h,-sun.dir.z/h];length=Math.min(1.3,Math.max(.6,h/sun.dir.y/1.05))}
 }
 return {tint,dir,length}
}
