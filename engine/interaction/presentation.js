import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {eyeAnchor,gazeDirection,applyTargetGaze,measureTargetGaze} from '../animation/expression.js'
const v=(...a)=>new T.Vector3(...a)
const up=v(0,1,0),width=3.45,height=2.32
const mix=(a,b,u)=>a+(b-a)*u
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
function mesh(root,g,c,x,y,z){
 const o=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c}))
 root.add(o);o.position.set(x,y,z)
 return o
}
function box(parent,color,x,y,z,w,h,d,r=.014){
 return mesh(parent,new RoundedBoxGeometry(w,h,d,2,r),color,x,y,z)
}
const surface=(x,y)=>v((x/1200-.5)*width,(.5-y/800)*height,.012)
function slide(root,data,i){
 const canvas=document.createElement('canvas')
 canvas.width=1200;canvas.height=800
 const ctx=canvas.getContext('2d')
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 const text=(str,x,y,size,c,max=1080)=>{
  ctx.fillStyle=c;ctx.font='900 '+size+'px "Malgun Gothic",sans-serif';ctx.fillText(str,x,y,max)
 }
 const navy='#102d4e',teal='#087e84',accent=i?'#ff8051':'#f2a327'
 rect(0,0,1200,800,'#f7fafa')
 rect(0,0,1200,146,navy)
 text(data.title,60,101,77,'#ffffff',935)
 text('0'+(i+1),1054,98,67,'#7ee1d7')
 text(data.value,52,475,161,navy,400)
 rect(58,529,346,14,accent)
 for(let j=0;j<4;j++)rect(508,285+j*137,621,4,'#d8e3e8')
 let target
 data.bars.forEach((h,j)=>{
  const x=586+147*j,y=695-442*h
  rect(x-46,y,92,695-y,j===3?accent:teal)
  if(j===3){
   ctx.beginPath();ctx.arc(x,y,30,0,Math.PI*2);ctx.fillStyle=navy;ctx.fill()
   ctx.beginPath();ctx.arc(x,y,16,0,Math.PI*2);ctx.fillStyle='white';ctx.fill()
   target=surface(x,y)
  }
 })
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const plane=mesh(root,new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}),0,0,.005+i*.002)
 return {plane,target}
}
export function presentationKit({pages}){
 const root=new T.Group(),board=new T.Group(),pointer=new T.Group(),remote=new T.Group()
 root.add(board,pointer,remote)
 board.position.set(-2.66,1.77,-1.15)
 box(board,'#142739',0,0,-.07,width+.135,height+.145,.134,.045)
 for(const x of [-1.19,1.19]){
  box(board,'#26394c',x,-1.42,-.1,.085,.66,.086)
  box(board,'#203245',x,-1.736,-.1,.23,.068,.71)
 }
 const panels=pages.map((page,i)=>slide(board,page,i))
 function rod(c,y,length,r){
  return mesh(pointer,new T.CylinderGeometry(r,r,length,12),c,0,y,0)
 }
 rod('#223448',.034,.42,.043)
 rod('#f4ac4b',.242,.056,.044)
 const shaft=rod('#627995',.4,1,.021)
 const tip=mesh(pointer,new T.SphereGeometry(.048,14,10),'#ff492f',0,0,0)
 box(remote,'#172d47',0,.066,0,.116,.442,.112,.036)
 const key=box(remote,'#ffae38',0,.302,0,.083,.045,.078)
 return {root,board,remote,panels,tip,pointer,key,shaft,surface}
}
// Aim from the neck pivot and finish the motion at the pupils. In a row the
// end seats may need a larger head turn than the people directly in front.
export function facePoint(rec,point,tilt=0){
 const {m,actor}=rec
 if(rec.attention||actor.manualTurn)return
 const local=m.head.parent.worldToLocal(point.clone()).sub(m.head.position)
 m.head.rotation.y=clamp(Math.atan2(local.x,local.z),-1.28,1.28)
 m.head.rotation.x=clamp(-Math.atan2(local.y,Math.hypot(local.x,local.z)),-.41,.49)+tilt
 m.head.updateWorldMatrix(true,true)
}
export function present(room,cast,{prop,palm,touched,log,t}){
 const pt=room.presentation,{host,questioner}=pt
 const rec=cast.get(host.who),{m,actor}=rec,p=actor.presentation
 const kit=prop('pt-'+JSON.stringify(pt.pages),'presentationKit',pt)
 const {root,board,panels,pointer,tip,shaft,remote,key}=kit
 root.visible=true;root.scale.setScalar(host.scale)
 root.position.set(host.x,0,host.z);root.rotation.y=room.yaw*Math.PI/180
 // An electronic slide change. Reveal the next page from the left, keeping
 // the board and the graph anchors fixed in screen space.
 const [a,b]=panels
 a.plane.visible=p.slide<1;b.plane.visible=p.slide>0
 if(b.plane.visible){
  b.plane.scale.x=p.slide
  b.plane.position.x=(p.slide-1)*width/2
  b.plane.material.map.repeat.x=p.slide
 }
 root.updateMatrixWorld(true)
 const target=board.localToWorld(a.target.clone().lerp(b.target,p.slide))
 const listener=cast.get(questioner)
 const audience=v(room.x,room.top+.91,room.z)
 if(!actor.manualTurn)m.body.rotation.y=.29-.57*p.look+.17*p.respond
 // Interpolate angular direction, not distance to the much nearer graph.
 // Resolve both faces before measuring eye contact on a reverse angle.
 const pointTo=lookAt=>gazeDirection(m,{weights:[
  {target:audience.clone().lerp(lookAt,p.respond),w:1-p.look},
  {target,w:p.look}
 ]},point=>point,'head').point
 facePoint(rec,pointTo(eyeAnchor(listener.m)),.109*p.nod)
 const phase=listener.actor.work.phase.conference
 if(!phase.ink.read)facePoint(listener,eyeAnchor(m).lerp(target,phase.weights.chart),.127*phase.nod)
 const lookAt=eyeAnchor(listener.m),goal=pointTo(lookAt)
 facePoint(rec,goal,.109*p.nod)
 const [right,left]=m.side
 // Lead with the shoulder and let the elbow follow. The remote remains
 // in the other hand throughout the page change and answer.
 const arc=Math.sin(Math.PI*p.point)
 right.arm.rotation.set(-.34-1.29*p.point,0,-.43-.37*p.point-.105*arc)
 right.elbow.rotation.set(-.59+.26*p.point-.29*arc,0,0)
 left.arm.rotation.set(-.37-.41*p.remote-.23*p.reply,0,.42+.17*p.reply)
 left.elbow.rotation.set(-1.18-.43*p.remote+.13*p.click-.21*p.reply,0,0)
 m.root.updateMatrixWorld(true)
 const paw=palm(m,0),free=palm(m,1)
 remote.position.copy(root.worldToLocal(free.clone()))
 remote.rotation.set(-.28-.25*p.remote+.13*p.click,-.74,.22-.13*p.reply)
 key.position.y=.302-.027*p.click
 pointer.position.copy(root.worldToLocal(paw.clone()))
 const aim=root.worldToLocal(target.clone()).sub(pointer.position)
 const length=mix(.64,aim.length(),p.point)
 const direction=v(-.74,-.62,.14).lerp(aim.normalize(),p.point)
 direction.x-=.24*arc
 pointer.quaternion.setFromUnitVectors(up,direction.normalize())
 tip.position.y=length
 shaft.scale.y=length-.24;shaft.position.y=(length+.24)/2
 root.updateMatrixWorld(true)
 touched.add(host.who)
 const status=actor.manualGaze||rec.attention?null:applyTargetGaze(m,actor,goal,t)
 const row=log.presentation={who:host.who,page:p.page,point:p.point,
  gap:tip.getWorldPosition(v()).distanceTo(target),click:p.click}
 if(window.probePresentation){
  const gaze=status&&measureTargetGaze(m,actor,{target:p.look===1?'chart':questioner,goal,aim:goal,...status})
  window.probePresentation({kit,m,p,row,goal,target,paw,free,gaze,lookAt})
 }
 return {target,who:host.who,eye:eyeAnchor(m)}
}
