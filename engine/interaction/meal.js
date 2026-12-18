import * as T from 'three'
const v=(...a)=>new T.Vector3(...a)
const world=(o,p)=>o.localToWorld(p)
const up=t=>4*t*(1-t)
function place({root},config,y){
 root.visible=true
 root.position.set(config.x,y,config.z)
 root.rotation.y=config.yaw*Math.PI/180
 root.updateMatrixWorld(true)
}
// Work in the diner's seat frame. Pin each prop by its contact point so
// the spoon approaches from outside the muzzle and the cup pivots on its rim.
function utensils(setting,seat,m,p){
 const {root,spoon,bite,portion,cup,water}=setting
 const {front}=seat.fit
 const lip=root.worldToLocal(world(m.head,v(0,-.25,m.mouth.depth)))
 const b=p.bite??0,h=p.pause??0,d=p.drink??0,sip=p.sip??0
 const scoop=(p.scoop??0)*(1-(p.settle??0))
 const dip=p.dip??0
 spoon.rotation.set(0,-.42+.53*b+.07*h,-.045-.015*b-.11*h-.07*dip,'YXZ')
 const rest=v(-.115,.204,front+.216)
 const from=rest.clone().lerp(v(-.046,.26,front+.247),scoop)
 from.y+=.057*up(scoop)*(1-(p.settle??0))-.074*dip
 from.lerp(v(-.147,.345,front+.234),h)
 const target=lip.clone().add(v(0,-.041,.055))
 spoon.position.copy(from).lerp(target,b)
 spoon.position.z+=.04*up(b)
 bite.visible=!!p.loaded
 portion.visible=!p.loaded&&!(p.transfer>0)
 const tilt=.16*d+.32*sip
 cup.rotation.x=-tilt
 const rim=v(0,.29,-.134).applyQuaternion(cup.quaternion)
 cup.position.set(.483,0,front+.299).lerp(lip.clone().sub(rim),d)
 // Lift clear of the rice before crossing inward. Return outside first.
 cup.position.x+=.084*up(d)
 cup.position.y+=.145*up(d)
 cup.position.z+=.046*up(d)
 water.rotation.x=tilt
 water.position.y=.243-.035*sip
 root.updateMatrixWorld(true)
 return {lip,goals:[world(spoon,v(-.376,.006,0)),world(cup,v(.152,.198,-.164))]}
}
export function serveMeal(config,cast,{prop,pose,palm,touched,log}){
 const table=prop('dining-'+config.top,'diningTable',config)
 place(table,config,config.top)
 const places=[]
 log.meal=[]
 for(const seat of config.seats){
  const {who,fit}=seat,rec=cast.get(who),{m,actor}=rec
  const p=actor.work.phase.meal
  const chair=prop('chair-'+who+'-'+seat.top,'seatedDesk',seat)
  const setting=prop('setting-'+who,'placeSetting',seat)
  place(chair,seat,fit.base)
  place(setting,seat,seat.top)
  const {goals,lip}=utensils(setting,seat,m,p)
  const hands=m.side.map(({s},k)=>{
   const w=k?p.take??0:(p.ready??0)*(1-(p.release??0))
   const start=v(s*.746,.192,fit.front-.064)
   const target=world(setting.root,start).lerp(goals[k],w)
   target.y+=.057*up(w)*fit.scale
   const {q}=pose(m,k,target,1,[-.87,-s*1.28,1.08,-1.44])
   const paw=palm(m,k)
   return {q,error:paw.distanceTo(target),held:w===1,gap:paw.distanceTo(goals[k]),paw:paw.toArray()}
  })
  touched.add(who)
  if(!actor.manualGaze&&!rec.attention)rec.eyes=[p.gaze,p.look]
  if(p.mouthFree&&seat.eating){
   m.mouth.part.value=.76*p.open+.17*p.sip
   m.mouth.art.value.set(.9,.25,.15,1)
   if(m.cheeks?.side){
    m.cheeks.side.value=p.chew.side
    m.cheeks.jaw.value=.9*p.open+.75*p.chew.jaw*p.chew.on
    m.cheeks.value+=.12*p.chew.on
   }
  }
  log.meal.push({who,hands,loaded:setting.bite.visible})
  if(window.probeMeal)places.push({m,chair,setting,lip,hands,p})
 }
 window.probeMeal?.({table,places})
}
