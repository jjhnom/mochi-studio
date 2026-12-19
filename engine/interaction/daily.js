import * as T from 'three'
import plan from './plan.cjs'
import {pawPress} from '../animation/expression.js'
const {daily,HANDS,BODY}=plan
const {sin,cos,PI}=Math
const V=(...v)=>new T.Vector3(...v)
const rad=PI/180
const r=x=>Math.round(x*10000)/10000
const point=(o,...v)=>o.localToWorld(V(...v))
const pos=o=>o.getWorldPosition(V())
const rot=(o,...v)=>V(...v).applyQuaternion(o.getWorldQuaternion(new T.Quaternion()))
const toward=(a,b)=>a.m.root.worldToLocal(pos(b.m.root)).x<0?-1:1
const side=(rec,s)=>rec.m.side.findIndex(x=>x.s===s)
const targetAt=(rec,s)=>pos(rec.m.side[side(rec,s)].arm)
function sweep(rec,degrees){
 for(const {arm,s} of rec.m.side)arm.position.applyAxisAngle(V(0,1,0),-s*rad*degrees)
}
export function prepareDaily(list,cast,t){
 const jobs=[]
 for(const it of list){
  if(!daily.actions.includes(it.type))continue
  const active=t>=it.t0&&t<it.t1
  let carry=1
  if(!active){
   if(it.type!=='phone')continue
   // Ease into and out of the low holding pose around the prop's planned window.
   // Leave room for the next hand action if two actions share this shot.
   const entering=t<it.t0,end=entering?it.t0:it.t1
   const elapsed=Math.abs(t-end),duration=entering?.24:cast.get(it.who).actor.actionTransition?.phoneTail??.24
   if(elapsed>=duration)continue
   let room=duration
   for(const other of list){
    if(other===it||!daily.actions.includes(other.type)||![other.who,other.partner].includes(it.who))continue
    if(entering&&other.t1<=end)room=Math.min(room,(end-other.t1)/2)
    if(!entering&&other.t0>=end)room=Math.min(room,(other.t0-end)/2)
   }
   if(elapsed>=room)continue
   carry=daily.ramp(1-elapsed/room)
  }
  const a=cast.get(it.who),b=cast.get(it.partner),p=daily.phase(it,t)
  const {hold:h,reach:w}=p,m=a.m
  const s=it.hand?HANDS[it.hand]:b?toward(a,b):-1
  const j={a,b,p,it,s,active,carry}
  jobs.push(j)
  if(it.type==='drink'){
   sweep(a,29)
   m.head.rotation.x+=.22*h
  }else if(it.type==='phone'){
   const dialogue=a.actor.gazeActing&&list.some(x=>x.type==='look'&&x.automatic&&x.who===a.who)
   j.phone=daily.phonePhase(p.u,dialogue)
   if(dialogue&&active)a.phoneFocus=j.phone
   const {arm}=m.side[side(a,s)]
   arm.position.applyAxisAngle(V(0,1,0),-s*rad*24*carry)
   if(!a.actor.manualTurn){
    m.head.rotation.x+=.29*j.phone.head
    m.head.rotation.y+=s*.21*j.phone.head
   }
  }else if(it.type==='typing'||it.type==='mouse'){
   sweep(a,21*w)
   m.head.rotation.x+=w*(.17+.026*p.pulse)
   m.head.rotation.y+=w*(.29+.055*sin(6*t))
  }else if(it.type==='stick'){
   // Eyes and head toward the display on the paw's side.
   if(!a.actor.manualTurn){m.head.rotation.y+=s*.2*p.focus;m.head.rotation.x+=.05*p.focus}
  }else if(it.type==='pat'){
   m.head.rotation.x+=.13*w
   b.m.head.rotation.z+=.049*p.pulse*toward(b,a)
   b.m.body.position.y-=.022*p.pulse
  }else if(it.type==='hug'){
   const d=toward(b,a)
   m.head.rotation.z-=s*.16*h;b.m.head.rotation.z-=d*.19*h
   m.head.rotation.x+=.13*h;b.m.head.rotation.x-=.055*h
   for(const rec of [a,b]){
    rec.m.body.position.y+=.019*h*sin(7*t)
    for(const {uniforms} of rec.m.eyes)uniforms.opening.value*=1-.97*h
   }
  }
 }
 return jobs
}
export function playDaily(jobs,api){
 const {t,prop,pose,palm,extent,grip,log,touched,headGap,mouth}=api
 for(const {it,a,b,p,s,phone,active,carry} of jobs){
  const {u,hold:h,pulse,hit,reach:w}=p,m=a.m,key=it.id??(it.type+'-'+it.who+'-'+it.t0)
  const local=(x,y,z)=>point(m.root,x/a.scale,y/a.scale,z/a.scale)
  const sh=BODY[a.who].shoulder[1]
  let reachError
  if(phone){
   const {lift}=phone,{shoulder,reach}=BODY[a.who]
   // Keep the paw outside the face centreline. The wider torso needs more lateral and forward reach.
   const goal=local(s*(shoulder[0]+reach*(.28+.10*lift)),
    sh+reach*(-.70+.62*lift)-.72*Math.max(0,.475-reach)*lift,reach*(.76+.29*lift))
   const k=side(a,s)
   pose(m,k,goal,carry,[-.40,-s*.24,.27,-1.4])
   reachError=palm(m,k).distanceTo(goal)
   touched.add(a.who)
   if(!active){
    // The hand continues through the entry/exit ease while the phone is hidden.
    const rotation=m.root.getWorldQuaternion(new T.Quaternion())
     .multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),s*(.16+.29*lift)))
     .multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),.67-.26*lift))
    const normal=V(s,0,0).applyQuaternion(rotation)
    const edge=palm(m,k).clone().addScaledVector(normal,-plan.palmOffset('grasp',extent(m,k,normal)))
    a.phoneTransition={side:s,rotation,normal,edge,carry}
    continue
   }
  }
  const record={type:it.type,u:r(u),contacts:[]}
  ;(log.actions??={})[key]=record
  for(const rec of [a,b].filter(Boolean)){rec.m.root.updateMatrixWorld(true);touched.add(rec.who)}
  // shown: whether the hand making the contact is drawn (a costume can hide the normal arm and pose its own).
  // A contact measured on a hidden hand says nothing about the picture, so it is reported as such.
  function shown(rec,k){
   for(let o=rec.m.side[k].arm;o;o=o.parent)if(!o.visible)return false
   return true
  }
  function mark(name,error,active=true,rec=null,k=-1){
   record.contacts.push({name,active,error:r(error),...(rec?{who:rec.who,shown:shown(rec,k)}:{})})
  }
  function surface(rec,sign,x,n,weight,active,label){
   const k=side(rec,sign)
   const result=grip(rec.m,k,{p:x,n,grip:'support'},weight,false,it.type==='stick')
   if(rec.actor.emotion?.physics)pawPress(rec.m,k,active?weight:0)
   mark(label,result.error,active,rec,k)
   return result
  }
  if(it.type==='drink'||it.type==='phone'){
   const item=prop(key,it.type,it.message),o=item.root
   o.visible=true;o.quaternion.copy(m.root.getWorldQuaternion(new T.Quaternion()))
   if(it.type==='drink'){
    const lift=daily.ramp(u/.35)*daily.ramp((1-u)/.29)
    const air=.013*sin(t*5)
    o.rotateX(-.07*lift)
    const lip=point(m.head,...mouth.toArray())
    const rest=local(0,sh-.26+air,.518)
    o.position.copy(rest.lerp(lip.clone().sub(item.tip.clone().applyQuaternion(o.quaternion)),lift))
    o.updateMatrixWorld(true)
    for(const d of [-1,1])surface(a,d,point(o,.126*d,0,-.038),rot(o,d,0,-.22).normalize(),1,true,'cup '+d)
    const err=point(o,...item.tip.toArray()).distanceTo(lip)
    mark('straw',err,lift===1)
    a.eyes=[0,-.21*lift]
    if(lift>.86&&!a.actor.speaking){
     m.mouth.part.value=.14;m.mouth.art.value.set(.33,.85,0,1)
     if(m.cheeks)m.cheeks.value-=.29*lift*(.7+.3*cos(17*t))
    }
   }else{
    const {lift,eyes}=phone,k=side(a,s)
    o.rotateY(s*(.16+.29*lift))
    o.rotateX(.67-.26*lift)
    const c=palm(m,k),normal=rot(o,s,0,0)
    const gripDepth=plan.palmOffset('grasp',extent(m,k,normal))
    const edge=V(s*.135,-.14,-.014)
    o.position.copy(c).sub(edge.clone().applyQuaternion(o.quaternion)).addScaledVector(normal,-gripDepth)
    o.updateMatrixWorld(true)
    const screen=daily.ramp((u-.11)/.14)*daily.ramp((1-u)/.16)
    item.set(screen)
    a.phoneGaze={point:point(o,0,.07,-.024),weight:eyes}
    a.contactPhone={side:s,edge:point(o,...edge.toArray()),normal,rotation:o.quaternion.clone()}
    mark('phone',point(o,...edge.toArray()).addScaledVector(normal,gripDepth).distanceTo(c),true,a,k)
    record.screen=r(screen)
    record.reachError=r(reachError)
    record.phase={eyes:r(eyes),lift:r(lift),head:r(phone.head)}
    if(a.phoneFocus)record.phase.torso=r(phone.torso)
   }
   record.prop=o.position.toArray().map(r)
  }else if(it.type==='typing'||it.type==='mouse'){
   const item=prop(key,it.type),o=item.root,mouse=it.type==='mouse'
   o.visible=true
   const [x,z,yaw]=it.desk??[m.root.position.x,m.root.position.z,m.root.rotation.y/rad]
   for(const d of [-1,1])o.getObjectByName('mouse'+d).visible=d===s
   o.rotation.set(0,yaw*rad,0)
   o.position.set(x,sh-.206,z).add(rot(o,0,0,.454))
   const active=hit>=0&&hit<p.count,hand=mouse?s:hit%2===0?-1:1
   const getKey=(d,i=hit)=>mouse?o.getObjectByName('mouse'+d):item.keys[(6+d*(3+Math.abs(i+1)%2))*3+1+(Math.abs(i)%3===1?1:0)]
   item.set(active?getKey(hand):null,pulse)
   o.updateMatrixWorld(true)
   for(const d of mouse?[s]:[-1,1]){
    const cap=getKey(d),touch=active&&d===hand
    const top=point(cap,0,mouse ? .038:.0115,0)
    if(!mouse){
     const beat=(u-.19)/.64*p.count
     const first=d<0?0:1
     const next=first+2*Math.ceil((beat-first-.5)/2)
     const keyAt=i=>point(getKey(d,Math.max(first,Math.min(i,first+2*Math.floor((p.count-1-first)/2)))),0,0,0)
     const path=keyAt(next-2).lerp(keyAt(next),daily.ramp((beat-next+1.15)/1.3))
     top.x=path.x;top.z=path.z
    }
    const lift=.052*(1-(touch?pulse:0))
    top.y+=lift
    const contact=surface(a,d,top,V(0,1,0),w,touch&&pulse>.75,mouse?'mouse':'key '+hit)
    if(touch)record.strikeGap=r(contact.gap+lift)
   }
   record.press=r(pulse);a.eyes=[.24*w,-.16*w]
  }else if(it.type==='stick'){
   // V12.1: the paw carries the paper to the clock and presses it on; until contact the paper rides on the paw's
   // front (between paw and display), after it the clock prop draws it in the same place (clock.js).
   const P=V(...it.slot.p),n=V(...it.slot.n),k=side(a,s)
   const gap=BODY[a.who].reach*.19
   const goal=P.clone().addScaledVector(n,.001+gap*(1-p.press))
   surface(a,s,goal,n,w,p.contact,'clock')
   const item=prop(key,'note',{text:it.text,k:it.layer??0}),o=item.root
   o.visible=p.held
   if(p.held){
    const c=palm(m,k)
    o.position.copy(c).addScaledVector(n,-(extent(m,k,n)-plan.PRESS)-.001)
    // Seat the sheet against the display within the final pad compression.
    o.position.lerp(P,p.align)
    o.rotation.set(0,it.slot.yaw*rad,0);o.rotateZ(it.slot.rot+s*.15*(1-p.focus))
    o.updateMatrixWorld(true)
    record.paper=o.position.toArray().map(r)
   }
   record.slot=P.toArray().map(r);record.press=r(p.press);record.held=p.held
   if(!a.actor.manualGaze)a.eyes=[s*.28*p.focus,-.06*p.focus]
  }else if(it.type==='pat'){
   const d=toward(b,a),shoulder=targetAt(b,d)
   const n=it.fitPair?rot(b.m.root,d,.38,.19).normalize():rot(b.m.root,d*.74,.65,.22).normalize()
   const site=shoulder.addScaledVector(n,(it.fitPair?.158:.131)*b.scale)
   if(it.fitPair)site.y-=Math.min(.22*b.scale,Math.max(0,BODY[b.who].shoulder[1]-b.scale*.04-BODY[a.who].shoulder[1]))
   const raised=site.clone().addScaledVector(n,.104*(1-pulse))
   const contact=surface(a,s,raised,n,w,pulse>.84,'shoulder')
   record.strikeGap=r(contact.gap+.104*(1-pulse))
   record.press=r(pulse)
  }else if(it.type==='highfive'){
   const d=toward(b,a),x=targetAt(a,s),y=targetAt(b,d)
   const n=y.clone().sub(x).setY(0).normalize()
   const mid=x.lerp(y,BODY[a.who].reach/(BODY[a.who].reach+BODY[b.who].reach))
   const room=Math.min(BODY[a.who].reach,BODY[b.who].reach)
   mid.y+=(it.fitPair?.10*room:.105)*h
   const forward=it.fitPair?.53*room+.35*Math.max(0,BODY[a.who].shoulder[0]+BODY[b.who].shoulder[0]-.94):.31
   mid.addScaledVector(rot(m.root,0,0,1).add(rot(b.m.root,0,0,1)).normalize(),forward*h)
   const up=daily.ramp((u-.11)/.31)*daily.ramp((.92-u)/.34)
   const ends=[]
   for(const [rec,sign,v] of [[a,s,-1],[b,d,1]]){
    const k=side(rec,sign)
    surface(rec,sign,mid.clone().addScaledVector(n,v*(.006+.12*(1-up))),n.clone().multiplyScalar(v),w,false,'raise '+sign)
    const c=palm(rec.m,k)
    ends.push(c.clone().addScaledVector(n,-v*extent(rec.m,k,n)))
   }
   mark('highfive',ends[0].distanceTo(ends[1]),up===1)
  }else if(it.type==='hug'){
   const d=toward(b,a)
   for(const [giver,receiver,sign,other,back] of [[a,b,s,d,-1],[b,a,d,s,1]]){
    const sh=targetAt(receiver,other)
    const n=it.fitPair?rot(receiver.m.root,other,0,.24*back).normalize():rot(receiver.m.root,other*(back>0?3:1.5),0,back).normalize()
    const site=sh.addScaledVector(n,(it.fitPair?.16:back>0?.133:.15)*receiver.scale)
    if(it.fitPair){
     // In a side hug the lower paw rests on the sleeve and the upper paw on the shoulder.
     const shorter=BODY[giver.who].shoulder[1]<BODY[receiver.who].shoulder[1]
     site.y-=(shorter?.22:.015)*receiver.scale
     site.add(rot(receiver.m.root,0,0,.09*receiver.scale))
    }else{
     if(back===1)site.add(rot(receiver.m.root,0,0,.116*receiver.scale))
     site.y-=back===1 ? .26*receiver.scale:.015
    }
    site.addScaledVector(n,.12*(1-h))
    surface(giver,sign,site,n,w,h===1,'embrace '+giver.who)
    const far=side(giver,-sign),outer=giver.m.side[far]
    outer.arm.rotation.x-=.21*w;outer.elbow.rotation.x-=.29*w
   }
  }
  if(b){
   const gap=headGap(m,b.m)
   if(gap)record.headGap=r(gap.d)
  }
 }
}
