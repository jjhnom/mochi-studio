import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {tree as xmasTree,spilled} from './manitto'
import {elevator} from './latte'
import {slideScreen} from './report'
import {wallClock,fileBox} from './corridor'
import {officeClock} from './clock'
const {sin,cos,PI}=Math
function add(p,g,c,x,y,z){
 const m=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c}))
 p.add(m);m.position.set(x,y,z);return m
}
const box=(p,c,x,y,z,w,h,d,r=0)=>add(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
function sphere(p,c,x,y,z,w,h,d){
 const m=add(p,new T.SphereGeometry(1,22,14),c,x,y,z)
 m.scale.set(w,h,d);return m
}
function bundle(root,i){
 const f=new T.Group();root.add(f)
 const tab=['#e5666b','#faca43','#63b5d1','#a6c558'][i%4]
 box(f,'#f6c57e',0,.048,0,.75,.096,.51,.014)
 box(f,'#fff1d8',.013,.048,.015,.74,.074,.51,.007)
 for(let j=0;j<3;j++)box(f,'#c29471',0,.027+.02*j,.271,.722,.002,.002)
 box(f,tab,.192-.106*(i%3),.074,.278,.116,.056,.01,.004)
 box(f,'#ffefd9',0,.098,0,.65,.005,.405)
 box(f,'#978269',-.193,.102,.123,.198,.003,.024)
 f.rotation.y=.077*sin(i*15)
 return f
}
export function fileStack(parent){
 const root=new T.Group();parent.add(root)
 const list=[]
 function set(n){
  while(list.length<Math.ceil(n))list.push(bundle(root,list.length))
  list.forEach((m,i)=>{
   const a=Math.min(1,Math.max(0,n-i))
   m.visible=a>0
   m.position.y=i*.102+2.7*(1-a*a)
   m.rotation.z=(1-a)*.17*cos(i*4)
   m.position.x=.018*sin(i*9)
  })
 }
 return {root,set}
}
function desk(p){
 box(p,'#9f5030',0,.8,0,2.22,.102,.86,.036)
 for(let x of [-.92,.92])box(p,'#344155',x,.38,0,.105,.8,.72,.018)
 box(p,'#263347',-.05,.873,-.21,.685,.035,.228,.01)
 for(let i=0;i<13;i++)for(let j=0;j<4;j++)box(p,'#bdd1df',-.344+i*.049,.898,-.28+.046*j,.043,.02,.04)
 const monitor=new T.Group()
 p.add(monitor);monitor.name="monitor";monitor.position.set(-.863,0,.113);monitor.rotation.y=-Math.PI/4
 box(monitor,'#354455',0,.88,0,.458,.048,.24,.02)
 box(monitor,'#303c4e',0,1.058,0,.12,.38,.082)
 box(monitor,'#223148',0,1.31,0,1.04,.642,.066,.033)
 box(monitor,new T.MeshBasicMaterial({color:'#83ceff'}),0,1.31,-.039,.973,.57,.015)
 box(monitor,'#637887',0,1.31,.04,.095,.095,.011,.005).rotation.z=PI/4
}
// Standing side table (V12.0 desk handoff): 0.62 m square top, one metre high before scaling (y scale = top height).
// 0.74 m square top (interaction/plan.cjs DESK.half): the 0.5 x 0.6 m approval board lies on it with a margin.
function sideTable(p){
 box(p,'#a85a35',0,.98,0,.74,.04,.74,.012)
 box(p,'#8c4a2c',0,.94,0,.68,.04,.68,.01)
 for(const x of [-.31,.31])for(const z of [-.31,.31])box(p,'#344155',x,.47,z,.05,.94,.05,.01)
 box(p,'#3d4a60',0,.18,0,.66,.025,.66,.008)
}
function chicken(parent,x,y,z,angle){
 const p=new T.Group();parent.add(p);p.position.set(x,y,z);p.rotation.z=angle
 sphere(p,'#fff1d1',0,.227,0,.049,.217,.048)
 for(let s of [-1,1])sphere(p,'#ffeac2',s*.042,.424,0,.067,.071,.057)
 sphere(p,'#ca581d',0,0,0,.21,.287,.193)
 for(let i=0;i<76;i++){
  const a=i*2.4,h=(i+.5)/38-1,r=Math.sqrt(1-h*h)
  sphere(p,i%3?'#df731f':'#e5852e',.193*cos(a)*r,h*.262,.181*sin(a)*r,.039,.043,.036)
 }
 return p
}
function glints(parent){
 const path=new T.Shape()
 path.moveTo(0,1)
 for(let i=1;i<=8;i++){
  const r=i%2?.23:1
  path.lineTo(r*sin(i*PI/4),r*cos(i*PI/4))
 }
 const stars=[[-.43,.94],[.33,1.31],[-.17,1.45],[.46,.65]].map(([x,y])=>
  add(parent,new T.ShapeGeometry(path),new T.MeshBasicMaterial({color:'#fff5a8',side:T.DoubleSide}),x,y,.26))
 return t=>stars.forEach((m,i)=>{
  const size=.123*Math.max(0,sin(8*t+i*1.79))**2
  m.scale.set(.74*size,size,1);m.rotation.z=.3*sin(4*t+i)
 })
}
function bucket(p){
 add(p,new T.CylinderGeometry(.415,.316,.643,40),'#fff2d1',0,.322,0)
 for(let j=0;j<10;j++)add(p,new T.CylinderGeometry(.419,.32,.633,6,1,true,j*.628,.295),'#ce3533',0,.321,0)
 add(p,new T.TorusGeometry(.416,.023,10,48),'#ffe9d0',0,.645,0).rotation.x=PI/2
 chicken(p,.202,.74,-.03,-.46);chicken(p,-.19,.72,-.05,.53);chicken(p,.012,.681,.153,-.03)
}
function walker(p){
 const body=chicken(p,0,.524,0,-.4)
 const legs=[-1,1].map(s=>{
  const g=new T.Group();g.position.set(.086*s,.349,0);p.add(g)
  box(g,'#7a351b',0,-.147,0,.044,.3,.045)
  sphere(g,'#ab3721',.053,-.28,.018,.128,.069,.082);return g
 })
 for(const x of [-.063,.063]){
  sphere(body,'#fff6df',x,.031,.19,.047,.062,.018)
  sphere(body,'#261421',x+.012,.036,.206,.022,.033,.008)
 }
 return t=>{body.position.y=.524+.038*Math.abs(sin(13*t))
 legs.forEach((g,i)=>{g.rotation.z=(i?-1:1)*.7*sin(13*t)})}
}
export function propPool(scene){
 const all=[]
 const pool=(items,t)=>{
  all.forEach(p=>p.root.visible=false)
  for(const q of items){
   let obj=all.find(p=>p.type===q.type&&!p.root.visible)
   if(!obj){
    const root=new T.Group();scene.add(root)
    obj={root,type:q.type};all.push(obj)
    if(q.type==='laptop'){
     box(root,'#c38a5a',0,.69,0,4.5,.16,1.36,.065)
     box(root,'#475373',0,.797,0,1.12,.05,.67,.02)
     const lid=new T.Group();root.add(lid);lid.position.set(0,.816,.32);lid.rotation.x=.23
     box(lid,'#647693',0,.326,0,1.14,.68,.061,.049)
     sphere(lid,'#fff5ce',0,.327,.032,.079,.079,.018)
     for(let x of [-.04,.04])sphere(lid,'#fff5ce',x,.4,.032,.026,.072,.014).rotation.z=-x*4
     for(let x of [-1.8,1.8])box(root,'#955f41',x,.34,0,.13,.68,.54)
    }
    if(q.type==='desk')desk(root)
    if(q.type==='side_table')sideTable(root)
    if(q.type==='dinner_table'){
     box(root,'#9b4225',0,.77,0,7,.26,1.55,.08)
     for(let i=-3;i<=3;i++)box(root,'#db8853',0,.906,.22*i,7,.04,.211,.012)
     sphere(root,'#fff4de',0,.955,0,.88,.09,.53)
     for(let j=-2;j<=2;j++)chicken(root,-.17+.23*j,1.2-.058*Math.abs(j),.08*Math.cos(j*2),-.76*j).scale.setScalar(.84)
     for(const x of [-1.47,1.47]){
      add(root,new T.CylinderGeometry(.17,.13,.45,28),'#c62025',x,1.16,0)
      add(root,new T.CylinderGeometry(.18,.18,.038,28),'#fff4df',x,1.4,0)
      box(root,'#fff4df',x,1.58,0,.032,.38,.032).rotation.z=.22*x
      sphere(root,'#fff4df',x,1.16,.15,.087,.087,.02)
     }
    }
    if(q.type==='papers')obj.stack=fileStack(root)
    if(q.type==='chicken_bucket'){bucket(root);obj.glint=glints(root)}
    if(q.type==='drumstick_walker')obj.walk=walker(root)
    if(q.type==='xmas_tree')obj.glint=xmasTree(root)
    if(q.type==='elevator')obj.door=elevator(root)
    if(q.type==='slide_screen')slideScreen(root)
    if(q.type==='wall_clock')obj.clock=wallClock(root)
    if(q.type==='office_clock')obj.office=officeClock(root)
    if(q.type==='file_box')fileBox(root)
    if(q.type==='xmas_spill'){desk(root);root.getObjectByName('monitor').visible=false;spilled(root)}
   }
   const {root,stack,walk}=obj
   if(walk)root.traverse(m=>{
    if(m.isMesh){m.material.emissive.copy(m.material.color);m.material.emissiveIntensity=.21}
   })
   if(q.type==="desk")root.getObjectByName("monitor").visible=q.monitor
   root.visible=true;root.position.set(q.x,q.y,q.z);root.scale.setScalar(q.scale)
   // A standing table is built one metre high: its height is the table's own (V12.0 desk handoff).
   if(q.type==='side_table')root.scale.y=q.top??1
   root.rotation.y=q.yaw*PI/180;stack?.set(q.n);obj.door?.set(q.n,q.wall,!!q.embed);obj.clock?.set(q.time);obj.office?.set(q.clock,t);walk?.(t);obj.glint?.(t)
  }
 }
 // V12.1 review: the office clocks drawn in this frame.
 pool.clocks=()=>all.filter(p=>p.office&&p.root.visible).map(p=>p.office)
 return pool
}

export function dinnerPose(m,who,id,t){
 const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>.5-.5*cos(PI*clamp(x))
 if(m.phone)m.phone.visible=false
 if(m.legSnack)m.legSnack.visible=false
 if(who==='mochi'&&(id==='order'||id==='feast')){
  if(!m.phone){
   const p=m.phone=new T.Group();m.body.add(p)
   box(p,'#4b3148',0,0,0,.278,.495,.058,.028)
   box(p,'#f48976',0,0,.022,.268,.48,.033,.025)
   for(const x of [.045,.098])sphere(p,'#25203e',x,.17,.046,.024,.024,.012)
   sphere(p,'#fff4d8',0,0,.045,.047,.047,.012)
  }
  m.phone.visible=true;m.phone.position.set(-.18,id==="feast"?1.66:1.54,.76);m.phone.rotation.set(-.27,.12,.12)
  const {arm,elbow}=m.side.find(r=>r.s<0)
  arm.rotation.set(-1.18,0,.17);elbow.rotation.set(-.76,0,.16)
 }
 if(who!=='bear')return
 if(id==='pat'){
  const {arm,elbow}=m.side.find(r=>r.s>0)
  const tap=ease((t-.34)/.5)*(1-ease((t-2.23)/.56))
  arm.rotation.set(-.48,0,.4+tap*(.94-.15*cos((t-1.26)*10.83)))
  elbow.rotation.set(-.38,0,-.35)
 }
 if(id==='pressure'||id==='feast'){
  const {arm,elbow}=m.side.find(r=>r.s<0)
  if(id==='pressure'){
   const a=ease(t/.56)*(1-ease((t-.88)/.55))
   arm.rotation.set(-.6-1.14*a,0,-.4-.65*a);elbow.rotation.set(-1.23*a,0,.98*a)
  }else{
   const bite=.5-.5*cos(t*2.25)
   arm.rotation.set(-1.06-.48*bite,0,.14);elbow.rotation.set(-.83-.23*bite,0,.27)
   if(!m.legSnack)m.legSnack=chicken(m.body,0,0,0,0)
   m.legSnack.visible=true;m.legSnack.position.set(-.36+.2*bite,1.69+.24*bite,.87)
   m.legSnack.rotation.z=2.52;m.legSnack.scale.setScalar(.77-.11*ease(t-1.4))
  }
 }
}
