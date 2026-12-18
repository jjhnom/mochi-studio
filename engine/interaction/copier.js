import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {applyTargetGaze} from '../animation/expression.js'
import {facePoint} from './presentation.js'
import desk from './workstation.cjs'
const v=(...a)=>new T.Vector3(...a)
const navy='#23364b',teal='#15847f',ice='#e7eff2',orange='#e9923e'
const width=.70,length=.496,slot=1.24,tray=.865
function mesh(parent,g,c,x,y,z){
 const o=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c}))
 parent.add(o);o.position.set(x,y,z);return o
}
function box(root,c,x,y,z,w,h,d,r=.018){
 return mesh(root,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
}
function art(w,h,draw){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d')
 draw(g)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}
function documentPage(parent,i){
 const material=art(560,396,g=>{
  const accent=[orange,navy,teal][i]
  g.fillStyle='#fffdf6';g.fillRect(0,0,560,396)
  g.fillStyle=accent;g.fillRect(0,0,560,14)
  g.font='bold 42px "Malgun Gothic"';g.fillText(['세부 내역','비용 분석','주간 보고서'][i],38,82)
  g.font='bold 28px sans-serif';g.fillText('0'+(3-i),477,77)
  for(let j=0;j<4;j++){
   g.fillStyle=j===3?orange:accent
   g.fillRect(42+j*57,310-43*(j+1),39,43*(j+1))
   g.fillStyle='#a5b8bf';g.fillRect(305,135+j*43,207-j%2*58,13)
  }
  g.fillRect(39,334,475,5)
 })
 const geometry=new T.PlaneGeometry(width,length,1,16)
 geometry.rotateX(-Math.PI/2);geometry.rotateY(Math.PI)
 const page=mesh(parent,geometry,material,0,0,0)
 // Lift only the emerging lip as it leaves the rollers. Return to a flat
 // sheet before the next page and before the two side grips close.
 page.bend=amount=>{
  const pos=geometry.attributes.position
  for(let j=0;j<pos.count;j++){
   const u=.5-pos.getZ(j)/length
   pos.setY(j,amount*u*u)
  }
  pos.needsUpdate=true
 }
 return page
}
export function copier(){
 const root=new T.Group(),stack=new T.Group()
 root.add(stack)
 const base=box(root,ice,0,.446,1.84,1.67,.838,1.2,.065)
 box(root,navy,0,.064,1.84,1.56,.128,1.12)
 for(const y of [.253,.635]){
  box(root,'#c1d3dc',0,y,1.241,1.55,.357,.042)
  box(root,ice,0,y,1.222,1.53,.338,.046)
  box(root,navy,0,y+.06,1.194,.44,.069,.036,.026)
  box(root,teal,.614,y+.04,1.195,.118,.038,.022)
 }
 const bed=box(root,navy,0,tray-.034,1.06,.455,.068,.56)
 box(root,'#132836',0,1.063,1.59,1.64,.4,.7)
 const hood=box(root,'#bed1da',0,1.193,1.8,1.68,.48,1.12,.058)
 box(root,navy,0,.931,1.245,1.04,.126,.066)
 box(root,'#091823',0,.89,1.217,.919,.049,.023)
 box(root,teal,0,1.431,1.8,1.69,.054,1.13)
 box(root,ice,0,1.521,1.8,1.69,.153,1.15,.053)
 box(root,'#a6becb',.035,1.63,1.91,1.43,.085,.83)
 box(root,ice,.08,1.68,1.95,1.18,.039,.67)
 const panel=box(root,navy,-.694,1.382,1.077,.328,.326,.41,.048)
 const key=mesh(root,new T.CylinderGeometry(.106,.106,.087,36),'#20c595',-.694,1.382,.827)
 key.rotation.x=-Math.PI/2
 const icon=mesh(key,new T.CircleGeometry(.06,3),'white',0,.044,0)
 icon.rotation.x=-Math.PI/2;icon.rotation.z=Math.PI
 const signs=['복사 준비','인쇄 중   1 / 3','인쇄 중   2 / 3','인쇄 중   3 / 3','출력 완료'].map(text=>{
  const mat=art(520,108,g=>{
   g.fillStyle='#183747';g.fillRect(0,0,520,108)
   g.font='bold 67px "Malgun Gothic"';g.textAlign='center'
   g.fillStyle='#b5f8df';g.fillText(text,260,78)
  })
  const o=mesh(root,new T.PlaneGeometry(.77,.16),mat,0,1.222,1.236)
  o.rotation.y=Math.PI;return o
 })
 const pages=[0,1,2].map(i=>documentPage(stack,i))
 function set(p){
  const status=p.ready?4:p.pages[1]===1?3:p.pages[0]===1?2:p.running?1:0
  signs.forEach((s,i)=>s.visible=i===status)
  key.position.z=.827+.026*p.press
  key.material.color.set(status>0&&status<4?orange:'#20c595')
  const {pull,tap1,tap2}=p
  stack.position.set(.023*(tap1-tap2),tray+.004+.094*p.lift+.036*pull-.032*(tap1+tap2)+.048*p.check,
   slot-length/2-.056-.125*pull)
  stack.rotation.x=-.17*pull-.062*tap2-.105*p.check
  stack.rotation.z=.066*tap1-.043*tap2
  for(const [i,page] of pages.entries()){
   const u=p.pages[i]
   page.visible=u>0
   page.position.set([-.029,.023,0][i]*(1-p.squareX),.006*i+.009*(1-u),
    (1-u)*(length+.058)+[.039,.019,0][i]*(1-p.squareZ))
   page.bend(Math.sin(u*Math.PI)*.043)
  }
 }
 return {root,stack,key,pages,set,base,hood,panel,bed}
}

export function collectCopies(cfg,cast,{prop,grip,palm,touched,log,t}){
 const {who,x,z,yaw,scale}=cfg,rec=cast.get(who)
 const {m,actor}=rec,p=actor.print
 const kit=prop('copier','copier'),{root,key,stack}=kit
 root.visible=true;root.scale.setScalar(scale)
 root.position.set(x,0,z);root.rotation.y=yaw*Math.PI/180
 kit.set(p);root.updateMatrixWorld(true)
 const keyPoint=key.localToWorld(v(0,.044,0))
 const focus=keyPoint.clone().lerp(stack.localToWorld(v(0,.026,.08)),p.look)
 const {arm}=desk.dolls[who]
 // Rotate around the hips. Reach first with the shoulder, then the elbow.
 const pivot=v(0,.995,0)
 m.body.position.add(pivot.clone().applyEuler(m.body.rotation))
 m.body.rotation.x+=p.lean
 m.body.position.sub(pivot.applyEuler(m.body.rotation))
 facePoint(rec,focus,.052*p.check)
 const row=log.copier={who,press:p.press,ready:p.ready,hands:[]}
 for(const [k,side] of m.side.entries()){
  const {s}=side,contact=k===0?p.reach:0
  const extend=p.take-.6*p.pull+contact
  side.arm.position.set(s*(arm-.038*p.take+.04*contact),1.57,.121+.166*extend)
  side.arm.scale.y=1
  m.root.updateMatrixWorld(true)
  // Approach the tray from outside its two narrow rails. Only translate
  // the stack once both paws have held the front corners for six frames.
  const hand=stack.localToWorld(v(s*width/2,.006,-.143))
  const n=v(s,0,0).transformDirection(stack.matrixWorld)
  const weight=contact||p.take
  const normal=contact?v(0,0,-1).transformDirection(root.matrixWorld):n
  // Lead with the upward motion. A pure angle blend sweeps the paw
  // through the panel before the button reaches the end of its travel.
  const at=contact?palm(m,k).lerp(keyPoint,contact):hand
  if(contact){
   const arc=scale*contact*(1-contact)
   at.y+=.25*arc
   at.addScaledVector(normal,-.41*arc)
  }
  const rest=[-.51,-s*.54,.26,-1.43]
  const {centre,error,gap}=grip(m,k,{p:at,n:normal,grip:contact?'support':'pinch',relief:contact?0:undefined,rest},contact?1-(1-contact)**3:weight,false,true)
  row.hands.push({at:contact?'button':'paper',weight,error,gap,centre:centre.toArray(),
   q:[side.arm.rotation.x,side.arm.rotation.y,side.arm.rotation.z,side.elbow.rotation.x]})
 }
 if(!actor.manualGaze&&!rec.attention)applyTargetGaze(m,actor,focus,t)
 touched.add(who)
 if(window.probeCopier)window.probeCopier({kit,m,p,row})
}
