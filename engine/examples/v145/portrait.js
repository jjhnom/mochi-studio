import * as T from 'three'
import {actor} from '../../v14/studio'
import {studioLight} from '../../v14/lighting'
import {acting,blink} from '../../v14/acting'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1060,1060)
const stage=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.1,30)
stage.background=new T.Color('#8eb9bb')
const sun=new T.DirectionalLight(0xffe2ca,1.63),fill=new T.DirectionalLight(0xe8f5ff,.69)
fill.position.set(2.2,3,2)
stage.add(new T.HemisphereLight(0xfffaff,0xffe7d4,1.52),sun,fill)
stage.lights=studioLight(stage,sun,fill)
let c
window.shot=(id,t=0)=>{
 if(c?.id!==id){if(c)c.root.removeFromParent(); c=actor(stage,id);c.root.scale.setScalar(1)}
 const a=t*Math.PI*2
 const p=acting(t,{turn:.25+.36*Math.sin(a),nod:.052*Math.sin(2*a),blink:blink(t,.48),gaze:-.12+.09*Math.sin(a),from:'기대'})
 c.pose(p)
 const center=new T.Vector3(0,c.def.headY+.05,0)
 camera.position.copy(center);camera.position.z+=4.77;camera.lookAt(center)
 stage.lights.prepare(renderer,-.86+.28*Math.sin(a),center)
 renderer.render(stage,camera)
 return renderer.domElement.toDataURL('image/jpeg',.985).split(',')[1]
}
