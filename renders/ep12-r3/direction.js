import '../../engine/episode'
import {createCast} from '../../engine/v14/bridge'
import screens from './screens.cjs'
import {T,V} from '../../engine/v14/surface'
import {actor} from '../../engine/v14/studio'
import {studioLight} from '../../engine/v14/lighting'
import {office,station} from '../../engine/v14/office'
import {shot,play} from './blocking'
function makeScene(){
const canvas=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,9/16,.11,48),room=office()
const key=new T.DirectionalLight(0xffe4cf,2.18),fill=new T.DirectionalLight(0xc1deff,.827),rim=new T.DirectionalLight(0xffd68d,2.37)
rim.position.set(3,4,-3)
scene.add(key,fill,rim,new T.HemisphereLight(0xfff8ff,0xf4ad91,1.36))
scene.lights=studioLight(scene,key,fill)
const fox=actor(scene,'fox',1),boss=actor(scene,'turtle',1)
const base=.39
fox.root.position.y=base
const desk=station(scene,fox.def.size,base)
const backdrop=document.createElement('canvas'),bg=backdrop.getContext('2d')
const tex=new T.CanvasTexture(backdrop);tex.colorSpace=T.SRGBColorSpace
scene.background=tex
const {PI,sin,cos}=Math
// Test the moving tail base mesh against rigid furniture in each local frame.
const sample=V(),tmp=new T.Matrix4()
const tailMesh=fox.rig.tail.children.find(m=>m.geometry&&!m.userData.fibres)
function overlaps(){
 const vertex=tailMesh.geometry.attributes.position
 const hits=[0,0,0,0]
 for(const [i,ref] of [desk.swivel,desk.set].entries()){
  tmp.copy(ref.matrixWorld).invert().multiply(tailMesh.matrixWorld)
  for(let j=0;j<vertex.count;j++){
   const {x,y,z}=sample.fromBufferAttribute(vertex,j).applyMatrix4(tmp)
   if(i===0){
    if(Math.abs(x)<.635&&Math.abs(z-.055)<.4485&&Math.abs(y-.367)<.075)hits[0]++
    if(Math.abs(x)<.61&&Math.abs(z+.61)<.061&&Math.abs(y-1.234)<.168)hits[1]++
    if(Math.abs(Math.abs(x)-.527)<.027&&Math.abs(z+.437)<.029&&Math.abs(y-.826)<.45)hits[2]++
   }else if(Math.abs(x)<1.595&&Math.abs(z-1.465)<.797&&Math.abs(y-.953)<.064)hits[3]++
  }
 }
 return hits
}
return function render(f,voices,w,h){
 const {p,b,a,joins,mouse,down,pull,yaw}=play(fox,boss,desk,f,voices)
 const {az,x,y,z,el,h:height,blur}=shot(f)
 const d=height/(2*Math.tan(camera.fov*PI/360))
 camera.position.set(x+d*sin(az),y+el*d,z+d*cos(az))
 camera.lookAt(x,y,z);camera.updateMatrixWorld()
 if(w!==canvas.width||h!==canvas.height){
  renderer.setSize(w,h,false);backdrop.width=w;backdrop.height=h
 }
 camera.near=Math.max(.1,d-3.9);camera.updateProjectionMatrix()
 renderer.render(room,camera)
 camera.near=.11;camera.updateProjectionMatrix()
 bg.filter='blur('+blur*w/560+'px)'
 bg.drawImage(canvas,-6,-10,w+12,h+20);bg.filter='none';tex.needsUpdate=true
 scene.lights.prepare(renderer,-.895)
 renderer.render(scene,camera)
 // Sample the skinned tip surface (including the blend at the second knuckle).
 const tip=fox.rig.arms[1].palm.digits[1],aPos=tip.geo.attributes.position
 const plane=new T.Matrix4().copy(desk.set.matrixWorld).invert().multiply(tip.base.matrixWorld)
 let low=Infinity,coord
 for(let i=0;i<aPos.count;i++){
  const v=V().fromBufferAttribute(aPos,i),center=tip.joint.position
  const u=T.MathUtils.smoothstep(v.y,center.y-.046,center.y+.041)
  v.lerp(v.clone().sub(center).applyMatrix3(tip.skin.hinge.value).add(center),u).applyMatrix4(plane)
  if(v.y<low){low=v.y;coord=v.toArray()}
 }

 const row=(actor,p,joints)=>({
  who:actor.id,part:p.part,face:actor.head.localToWorld(V(0,-.22,.71)).project(camera).toArray().slice(0,2),
  wrist:joints.map(j=>j.flex),join:Math.max(...joints.map(j=>j.join)),seat:!!p.seated
 })
 window.v14Report=[{...row(fox,p,a),desk:true,down,coord,hits:overlaps()}]
 if(boss.root.visible)window.v14Report.push(row(boss,b,joins))
 return {canvas}
}
}
let scene
createCast.shot=(shot,f,voices,w,h)=>{
 if(f<713||f>=1327)return null
 scene??=makeScene()
 return scene(f,voices,w,h)
}
const setup=window.setup
window.setup=async(plan,voices)=>{
 if(plan.shots[8]?.at!==713||plan.shots[14]?.end!==1327||plan.count!==1713)throw Error('EP.12 R3 timing required')
 await setup(plan,voices,createCast)
 screens({...plan.shots.map(x=>({at:x.at})),width:plan.size[0],height:plan.size[1]})
}
