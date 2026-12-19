import {readWithCoffee} from './desk-coffee.js'
import {answerPhone} from './desk-call.js'
import {solveLeg} from '../animation/rig.js'
import * as T from 'three'
import desk from './workstation.cjs'
const V=(...a)=>new T.Vector3(...a)
const world=(o,...a)=>o.localToWorld(V(...a))
const UP=V(0,1,0)

export function seatActor(m,actor){
 const {fit,phase,manual,path}=actor.work
 const {arm,base,leg}=fit,call=phase.call
 const hip=path?path.height:fit.hip,weight=path?.seated??1
 m.root.position.set(actor.x,path?0:base,actor.z)
 m.chair.visible=false
 // Rotate about the pelvis, not the floor. Plant the thigh and keep the sole flat.
 m.root.rotation.y=(actor.work.yaw+(path?.yaw??0))*Math.PI/180
 const lean=(.035+.093*phase.read+.043*phase.droop)*weight+(path?path.lean*(1-weight)+.082*path.bend:0)
 m.body.rotation.set(lean,0,path?.rock??0)
 m.body.scale.setScalar(1)
 m.body.position.set(0,hip,0).sub(V(0,.995,0).applyEuler(m.body.rotation))
 if(!actor.manualTurn){
  m.head.rotation.y=(.136+.125*phase.glance-.041*phase.read)*weight+(path?.look??0)
  m.head.rotation.x+=(.135+.075*phase.read+.085*phase.droop)*weight+(path?.bend??0)*.125-.55*(path?.lean??0)*(1-weight)
 }
 if(phase.meal||phase.conference||phase.coffee){
  const p=phase.meal??phase.conference??phase.coffee
  if(!actor.manualTurn){
   m.head.rotation.y=p.turn
   m.head.rotation.x+=p.pitch-.135
  }
  if(!manual.includes('tilt'))m.head.rotation.z+=p.tilt
 }
 if(call){
  if(!actor.manualTurn){
   m.head.rotation.y+=-.53*call.lower-.11*call.listen
   m.head.rotation.x+=.24*call.lower-.125*call.listen+.116*call.nod-.08*call.surprise
  }
  if(!manual.includes('tilt'))m.head.rotation.z+=.136*call.listen
 }
 if(!manual.includes('tilt'))m.head.rotation.z+=.089*phase.read-.058*phase.droop
 for(const [k,side] of m.side.entries()){
  const {s,knee,foot}=side
  side.hip.position.y=hip
  side.hip.rotation.set(-Math.PI/2,0,0)
  knee.rotation.x=Math.PI/2
  foot.rotation.x=0
  // Broad shoulders need less forward rotation to keep the forearm up.
  const sweep=(.43-2.2*Math.max(0,arm-.47))*(path?.reach??1)
  side.arm.position.set(s*arm*Math.cos(sweep),1.57+.055*(path?.reach??1),arm*Math.sin(sweep))
  if(phase.coffee&&s===1){
   const {pick,lift}=phase.coffee
   side.arm.position.z+=.067+(arm>.45?.078:0)+.054*lift
   side.arm.position.x+=.039*(pick-lift)
  }
  if(phase.conference)side.arm.position.z+=.084+(arm>.45?.088:0)
  if(phase.meal){
   const {drink=0,bite=0}=phase.meal
   side.arm.position.z+=.066+(arm>.45?.085:0)+(s<0?.055*bite:.051*drink)
  }
  if(call&&s===-1){
   const extend=call.pick*(1-call.lift)
   side.arm.position.x-=(arm>.45?.015:.058)*extend+(arm>.45?0:.034)*call.lift
   side.arm.position.z+=arm>.45?.018*extend-.079*call.lift:.055*extend
  }
  if(path){
   const p=path.feet[k],a=path.yaw*Math.PI/180,dx=p.x-path.x,dz=p.z-path.z
   const target=V(dx*Math.cos(a)-dz*Math.sin(a),.135+p.y,dz*Math.cos(a)+dx*Math.sin(a))
   solveLeg(side,target,leg*.48,leg*.52,p.pitch,s*.136,p.yaw-path.yaw)
   const beat=path.arms?.[k],lift=path.brace
   side.arm.scale.y*=.76+.24*path.reach
   side.arm.rotation.set((beat?.swing??-.09)-.19*lift,0,s*(.28+(beat?.out??0)+.12*lift))
   side.elbow.rotation.set((beat?.bend??-.35)-1.98*lift,0,0)
  }
 }
}

export function workAtDesk(config,cast,{prop,grip,pose,palm,extent,touched,log,t}){
 const {who,fit,x,z,yaw,start,occupied,message}=config
 const item=prop(JSON.stringify(['seatedDesk',who,config.top,message,!!fit.floorSeat,config.caller,!!config.coffee]),'seatedDesk',config)
 const {root,keys,button}=item
 root.visible=true
 root.position.set(x,fit.base,z)
 root.rotation.y=yaw*Math.PI/180
 const rec=occupied&&cast.get(who)
 const p=rec?rec.actor.work.phase:desk.sample(t-start,false)
 item.set(p)
 root.updateMatrixWorld(true)
 if(window.probeWorkstation)window.probeWorkstation(item)
 if(!rec)return
 const {m,actor}=rec
 const path=actor.work.path
 const row=log.workstation={who,mail:p.mail,click:p.click,strike:p.strike,mouse:p.mouse,hands:[]}
 touched.add(who)
 if(path)row.path=path
 const phone=p.call&&answerPhone(m,item,p.call,fit)
 if(phone)row.call=p.call
 for(const [k,{s,arm,elbow}] of m.side.entries()){
  if(path&&!path.reach)continue
  if(s===1&&p.coffee){
   readWithCoffee(item,rec,p.coffee,{pose,palm,extent,row,t})
   continue
  }
  const right=s===-1,travel=right?p.mouse:0,hit=s===p.hand?p.strike:0
  const offset=s===p.hand?p.offset:0
  const cap=keys[(6+(4+Math.sign(offset))*s)*3+1]
  const target=world(cap,s*.067*(offset-Math.sign(offset)),.012,0)
  target.y+=fit.scale*(.046-.043*p.idle)*(1-hit)
  target.lerp(world(button,0,.013,0),travel)
  target.y+=fit.scale*.092*4*travel*(1-travel)
  if(path)target.y+=fit.scale*.15*Math.sin(Math.PI*path.reach)
  const n=UP.clone(),pick=right&&phone?p.call.pick:0
  if(pick){
   target.lerp(phone.point,pick)
   target.y+=fit.scale*.113*4*pick*(1-pick)
   n.lerp(phone.n,pick).normalize()
  }
  // Ease pressure on the rounded edge while the phone pivots in the paw.
  const relief=pick ? .004*Math.sin(Math.PI*p.call.lift) : undefined
  const {gap,error,centre,ext}=grip(m,k,{p:target,n,relief,grip:'support',rest:[-.87,-s*1.28,1.08,-1.44]},path?.reach??1,false,true)
  if(!pick)(rec.contactDesk??=[])[k]={target:target.clone(),hit,travel}
  row.hands.push({side:s,atMouse:travel===1&&!pick,pressed:hit===1||travel===1&&p.click===1,
   gap,error,clearance:centre.y-(pick?extent(m,k,UP):ext)-config.top,angles:[arm.rotation.x,arm.rotation.y,arm.rotation.z,elbow.rotation.x]})
 }
 if(!p.coffee&&!rec.attention&&!rec.eyes&&!actor.manualGaze)rec.eyes=p.call?
  [.055-.41*p.call.look+.05*p.call.listen,-.083-.24*p.call.look+.15*p.call.listen]:path&&path.seated<1?[path.look,-.18*path.brace]:[.055+.18*p.glance,-.083-.059*p.droop]
 if(m.species==='rabbit'&&!actor.work.manual.includes('ears'))for(const {e,flex,s} of m.eyes){
  const droop=p.droop*(path?.seated??1),lag=path?.ears?.[s<0?0:1]
  e.rotation.z-=s*.73*droop
  e.rotation.x+=.56*droop+(lag?.pitch??0)+.14*(path?.bend??0)
  if(flex?.curl)flex.curl.value=droop
  if(lag&&flex)flex.value+=lag.tip
 }
}
