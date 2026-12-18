import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {facePoint} from './presentation.js'
const v=(...a)=>new T.Vector3(...a)
// Include the sculpted pads and thumb in the support height. Their lowest
// point changes as the paw rolls across the sheet.
function padHeight(elbow){
 let low=Infinity
 elbow.traverseVisible(o=>{
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position,e=o.matrixWorld.elements
  for(let i=0;i<pos.count;i++)low=Math.min(low,e[1]*pos.getX(i)+e[5]*pos.getY(i)+e[9]*pos.getZ(i)+e[13])
 })
 return low
}
const colors=['#147c78','#cc6530','#3665a3']
export function handoutTray(count){
 const root=new T.Group()
 const pages=Array.from({length:count},(_,i)=>{
  const page=new T.Group()
  root.add(page)
  const canvas=document.createElement('canvas')
  canvas.width=800;canvas.height=496
  const g=canvas.getContext('2d'),c=colors[i]
  g.fillStyle='#fffdf4';g.fillRect(0,0,800,496)
  g.fillStyle=c;g.fillRect(0,0,800,106)
  g.fillStyle='white';g.font='bold 57px "Malgun Gothic"'
  g.fillText('주간 보고서',43,75)
  g.font='bold 76px Arial';g.fillText('0'+(i+1),663,81)
  g.fillStyle='#243d50';g.font='bold 43px "Malgun Gothic"'
  g.fillText('매출 현황',54,180);g.fillText('다음 분기 목표',425,180)
  for(let j=0;j<4;j++){
   g.fillStyle=j===3?'#ecab38':c
   g.fillRect(65+75*j,366-[64,119,98,163][j],53,[64,119,98,163][j])
   g.fillStyle='#b4c9cd';g.fillRect(428,222+j*45,286-64*(j%2),17)
  }
  g.fillStyle=c;g.fillRect(48,407,704,9)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const top=new T.Mesh(new T.PlaneGeometry(.994,.612),new T.MeshBasicMaterial({map}))
  top.rotation.x=-Math.PI/2;top.rotation.z=Math.PI;top.position.y=.005
  const sheet=new T.Mesh(new RoundedBoxGeometry(1,.009,.62,2,.004),new T.MeshStandardMaterial({color:c}))
  page.add(sheet,top)
  return page
 })
 return {root,pages}
}
export function layoutHandouts(room,cast,prop,log){
 const cfg=room.handouts
 const p=cast.get(cfg.order[0]).actor.work.phase.conference.pass
 const kit=prop('handouts-'+p.pages.length,'handoutTray',p.pages.length)
 const {root,pages}=kit
 root.visible=true
 root.position.set(room.x,room.top,room.z)
 root.rotation.y=room.yaw*Math.PI/180
 pages.forEach((page,i)=>{
  // A sheet drops one thickness once its trailing edge clears the
  // previous copy. The retained sheet never moves again.
  let y=.006
  for(let j=0;j<i;j++){
   const u=Math.max(0,Math.min(1,(p.pages[i]-p.pages[j]-1)/.16))
   y+=.011*(1-u*u*(3-2*u))
  }
  page.position.set(-room.half+.338,y,p.direction*p.pages[i])
  page.rotation.y=Math.PI/2
 })
 root.updateMatrixWorld(true)
 log.handouts={order:cfg.order,shared:p.shared,pages:p.pages}
 return {kit,p,cfg,room}
}
export function passAtSeat(bundle,seat,rec,{pose,palm}){
 const {kit,p,cfg,room}=bundle,{m,actor}=rec
 const i=cfg.order.indexOf(seat.who),scale=seat.fit.scale
 const hands=m.side.map(({s,arm},k)=>{
  const h=p.hands[i][k],along=p.direction*h.x,local=Math.abs(along)/scale
  // The hand stays on the near margin of the moving stack. Offset the
  // shoulder when reaching either across the body or out to a neighbour.
  const far=Math.max(0,(local-.38)/.34)
  arm.position.x+=s*(.092*far-.07*Math.max(0,1-local/.35))
  arm.position.z+=(seat.fit.arm>.45?-.024:.047)+.06*far
  const z=seat.along+along
  const depth=.128*scale
  const target=kit.root.localToWorld(v(-room.half+depth,0,z))
  let height=.003
  for(const page of kit.pages){
   const near=Math.min(1,Math.max(0,(.61-Math.abs(page.position.z-z))/.11))
   height+=(page.position.y+.005-height)*near
  }
  const rest=[-.87,-s*1.28,1.08,-1.44]
  const solve=()=>pose(m,k,target,1,rest)
  target.y+=.17*scale+h.up
  let q,clearance
  for(let j=0;j<9;j++){
   q=solve().q
   clearance=padHeight(m.side[k].elbow)-room.top
   const delta=height+h.up-clearance
   if(Math.abs(delta)<.0004||j===8)break
   target.y+=delta*.79
  }
  const paw=palm(m,k)
  return {q,error:paw.distanceTo(target),paw:paw.toArray(),clearance,hold:h.hold,pinned:!!h.pinned,sheet:h.hold?p.active+1:h.pinned?i:null,gap:clearance-height}
 })
 // Follow the moving edge until it is out of reach, then read the retained copy.
 const lead=cfg.centres[i],moving=p.pages[p.active+1],dist=moving-lead
 const weight=Math.max(0,Math.min(1,(1.85-Math.abs(dist))/.65))
 const goal=kit.root.localToWorld(v(-room.half+.396,.03,p.direction*(lead+dist*weight)))
 facePoint(rec,goal,actor.work.phase.conference.nod*.115)
 return {hands,goal}
}
