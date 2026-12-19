import {T,group,V,smooth,bell,mesh} from './surface'
import {profiles} from './cast'
import {portrait} from './face'
import {bodyRig} from './body'
const {PI,sin,cos}=Math
export function actor(scene,id,lod=1){
 const def=profiles[id],root=group(scene),rig=bodyRig(root,def,lod)
 const head=group(rig.body),face=portrait(head,def,lod)
 const shadows=[]
 for(let k of [1,.476,.476]){
  let plane=mesh(root,new T.PlaneGeometry(2.44*k,1.92*k),new T.ShaderMaterial({
   uniforms:{opacity:{value:k===1?.3:.63}},transparent:true,depthWrite:false,
   vertexShader:'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform float opacity;varying vec2 u;void main(){gl_FragColor=vec4(.161,.125,.17,opacity*(1.-smoothstep(.0,.5,length(u))));}'}))
  plane.rotation.x=-PI/2;shadows.push(plane)
 }
 root.scale.setScalar(def.size)
 scene.lights.attach(root,head,def)
 return {id,def,rig,head,root,shadows,pose(p){
  const join=rig.pose(p)
  rig.body.rotation.y=p.spine||0
  head.position.set(0,def.headY+.011*p.breath-.041*p.droop,.018)
  head.rotation.set(...p.head,'YXZ')
  face(p)
  shadows[0].position.set(.105,0,-.101)
  rig.legs.forEach((leg,i)=>{const f=leg.foot.position;shadows[i+1].position.set(f.x,.002,f.z+.05)})
  if(p.seated)shadows.forEach(o=>o.visible=false)
  return join
 }}
}
