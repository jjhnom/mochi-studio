import * as T from 'three'
import {applyTargetGaze,measureTargetGaze} from '../animation/expression.js'
const v=(...a)=>new T.Vector3(...a)
const up=v(0,1,0),arch=t=>4*t*(1-t)
const radius=.137,height=.294,reach=.259
const rimPoint=v(0,height,-radius)
const add=(parent,g,c,x=0,y=0,z=0)=>{
 const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.52}))
 o.position.set(x,y,z);parent.add(o);return o
}
export function buildCoffee(root,fit){
 const cup=new T.Group(),handle=new T.Group()
 root.add(cup);cup.add(handle)
 const base=v(.676,fit.desk+.014,fit.front+.284)
 const coaster=add(root,new T.CylinderGeometry(.173,.176,.014,48),'#995935',base.x,fit.desk+.007,base.z)
 const profile=[[0,0],[.094,0],[.111,.012],[.13,.055],[.14,.28],[.137,height],[.123,height],[.112,.048],[0,.048]]
 const ceramic=add(cup,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),56),'#fff1cd')
 const ring=(color,y,r,t)=>add(cup,new T.TorusGeometry(r,t,8,48),color,0,y).rotation.x=Math.PI/2
 ring('#125953',.276,.14,.006)
 ring('#df8b3c',.058,.131,.007)
 add(cup,new T.CylinderGeometry(.139,.133,.105,56,true),'#24786f',0,.135)
 const loop=add(handle,new T.TorusGeometry(.097,.025,12,32,Math.PI), '#fff1cd',.137,.165)
 loop.rotation.z=-Math.PI/2
 loop.scale.y=(reach-.137)/.097
 // A horizontal coffee surface in a tilted cup. Store each vertex's base
 // height analytically, so the liquid never depends on the previous frame.
 const liquid=add(cup,new T.CircleGeometry(.121,56,0,Math.PI*2),'#66311d')
 liquid.geometry.rotateX(-Math.PI/2)
 const crema=add(cup,new T.RingGeometry(.102,.121,56),'#c88145')
 crema.geometry.rotateX(-Math.PI/2)
 const steam=Array.from({length:3},()=>{
  const g=new T.PlaneGeometry(1,1,1,18)
  const o=new T.Mesh(g,new T.MeshBasicMaterial({color:'#fff7df',transparent:true,depthWrite:false,side:T.DoubleSide}))
  cup.add(o)
  return {o,g}
 })
 function fill(tilt,p,t){
  const level=Math.min(.242-.021*p.consumed,height-.003-.121*Math.tan(tilt))
  for(const o of [liquid,crema]){
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++)pos.setY(i,level-pos.getZ(i)*Math.tan(tilt)+(o===crema?.001:0))
   pos.needsUpdate=true
  }
  for(const [i,{o,g}] of steam.entries()){
   o.position.set((i-1)*.051,level+.018,0)
   o.rotation.set(tilt,.6*i,0)
   o.material.opacity=(.16+.055*Math.cos(t*3+i))*(1-p.lift)
   const pos=g.attributes.position
   for(let j=0;j<pos.count;j++){
    const u=1-Math.floor(j/2)/18
    pos.setXYZ(j,.021*Math.sin(u*8-t*3+i*2)+(j%2-.5)*.025*Math.sin(Math.PI*u),u*(.24+.046*i),0)
   }
   pos.needsUpdate=true
  }
 }
 return {cup,coaster,base,handle,ceramic,fill}
}
export function reportLine(g,w,h,i){
 const teal='#176362',ink='#243c53'
 g.fillStyle='#f1f6f8';g.fillRect(0,0,w,h)
 g.fillStyle=teal;g.fillRect(0,0,w,58)
 g.font='bold 32px "Malgun Gothic"';g.fillStyle='white';g.fillText('주간 보고서',26,41)
 g.font='bold 21px "Malgun Gothic"';g.fillStyle='#c6f6eb';g.fillText(i===3?'검토 완료':'검토 중',387,38)
 const lines=[['매출 증가','12%'],['비용 절감','8%'],['다음 분기 목표','15%']]
 for(const [j,[title,value]] of lines.entries()){
  const y=98+57*j
  g.fillStyle=i===j?'#ffedba':'white';g.fillRect(20,y-26,w-40,51)
  g.fillStyle=i===j?'#f29741':teal;g.fillRect(20,y-26,7,51)
  g.fillStyle=ink;g.font='bold 28px "Malgun Gothic"';g.fillText(title,50,y+10)
  g.fillStyle=teal;g.font='bold 32px "Malgun Gothic"';g.fillText(value,376,y+11)
 }
 g.fillStyle=i===3?teal:'#b4c9cb';g.fillRect(21,h-44,(w-42)*(i+1)/4,11)
}
export function readWithCoffee(item,rec,p,{pose,palm,extent,row,t}){
 const {root,monitor,coffee:{base,cup,handle,fill}}=item
 const {m,actor}=rec,{fit}=actor.work
 const {lift,sip,pick}=p
 const lip=m.head.localToWorld(v(0,-.25,m.mouth.depth))
 const tilt=.095*lift+.398*sip
 cup.rotation.x=-tilt
 // First rise above the keys, then bring the near rim to the lips. Rotate
 // around that rim during the sip instead of orbiting the mug's centre.
 const end=root.worldToLocal(lip.clone()).sub(rimPoint.clone().applyQuaternion(cup.quaternion))
 cup.position.copy(base).lerp(end,lift)
 cup.position.x+=.116*arch(lift)
 cup.position.y+=.113*arch(lift)
 cup.position.z+=.025*arch(lift)
 handle.rotation.y=1.29-.54*lift
 fill(tilt,p,t)
 cup.updateMatrixWorld(true)
 const target=handle.localToWorld(v(reach,.165,0))
 const home=root.localToWorld(v(.277,fit.desk+.239,fit.keys))
 const goal=home.lerp(target,pick)
 goal.y+=.11*fit.scale*arch(pick)
 const side=m.side[1]
 const {q}=pose(m,1,goal,1,[-.87,-1.28,1.08,-1.44])
 const paw=palm(m,1)
 row.hands.push({side:side.s,atMouse:false,pressed:false,gap:paw.distanceTo(target),error:paw.distanceTo(goal),
  clearance:paw.y-extent(m,1,up)-actor.work.top,angles:q})
 const point=monitor.localToWorld(v(p.gaze,p.height,-.04))
 const gaze=!actor.manualGaze&&!rec.attention?applyTargetGaze(m,actor,point,t):null
 if(p.mouthFree){
  m.mouth.part.value=.145*sip
  m.mouth.art.value.set(.75,.61,0,1)
 }
 const rim=cup.localToWorld(rimPoint.clone())
 row.coffee={...p,rim:rim.distanceTo(lip),held:pick===1}
 if(window.probeCoffee){
  const sight=gaze&&measureTargetGaze(m,actor,{target:'monitor',goal:point,aim:point,...gaze})
  window.probeCoffee({m,item,sight,lip,rim,paw,point})
 }
}
