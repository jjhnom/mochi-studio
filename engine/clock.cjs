// V12.1 office clock: a digital clock on a slim wall partition beside an actor, and the time papers stuck over its
// display (EP.11: 07:00 -> '10:00' paper -> '18:00' paper on top). Pure numbers and geometry, shared by the planner
// (production/studio10.cjs), the prop (clock.js), the paper held in the paw (interaction/daily.js) and the review.
//
// Why a low office partition (1.42 m, a cubicle wall) and not a high wall clock: the cast has big heads and short arms (mochi: shoulder
// 1.10 m, arm 0.475 m, head sphere 0.72 m around 1.82 m). A clock above the head is out of reach, and one in front of
// the face is inside the head. The paw reaches out sideways, so the clock stands at the actor's outer side.
const plan=require('./interaction/plan.cjs')
const {BODY,HANDS}=plan
const rad=Math.PI/180
const r3=x=>Math.round(x*1000)/1000
// Partition (local frame: x along the panel, z out of its face, y up from the floor). The clock sits near the panel
// edge on the actor's side; the panel runs on outward, away from the actor.
const PANEL={w:.86,t:.05,top:1.42,edge:.29}
const FACE={w:.5,h:.22,d:.06}
const FRONT=PANEL.t/2+FACE.d
const PAPER={w:.42,h:.2}
// The k-th paper: a small offset and tilt, so stacked sheets read as separate sheets, each a little crooked.
const LAYOUT=[{x:0,y:0,rot:-.035},{x:.014,y:-.007,rot:.05},{x:-.011,y:.009,rot:-.06},{x:.008,y:-.004,rot:.04}]
function paperPose(k){const L=LAYOUT[k%LAYOUT.length];return {x:L.x,y:L.y,z:r3(FRONT+.003+.004*k),rot:L.rot}}
// Two tape strips on the top corners; the right one of every other sheet sits crooked.
const TAPE=k=>[{x:-.17,y:.088,rot:.62,len:.11},{x:.168,y:.09,rot:k%2?-.08:-.5,len:.12}]
const TIME=/^([01]?\d|2[0-3]):([0-5]\d)$/
function parseTime(s){
 const m=TIME.exec(String(s??'').trim())
 if(!m)throw Error('시계 시각은 "07:00"처럼 HH:MM으로 씁니다: '+JSON.stringify(s))
 return m[1].padStart(2,'0')+':'+m[2]
}
// Comfortable face height for a paster: just above its shoulder (the paw reaches out, a little up).
const heightFor=who=>r3(BODY[who].shoulder[1]+.03)
// World point of a clock-local point; clock pose {x,z,yaw (degrees)}.
function world(c,[x,y,z]){const a=c.yaw*rad,co=Math.cos(a),s=Math.sin(a);return [c.x+co*x+s*z,y,c.z-s*x+co*z]}
// Paper k on the clock: centre and outward normal (world), and the in-plane tilt.
function slot(c,k){
 const p=paperPose(k),a=c.yaw*rad
 return {p:world(c,[p.x,c.y+p.y,p.z]).map(r3),n:[Math.sin(a),0,Math.cos(a)].map(r3),rot:p.rot,yaw:c.yaw}
}
// Points of the clock and panel that could touch an actor beside it (world): the clock box corners and the panel's
// near edge from the floor to the top.
function solidPoints(c,side){
 const pts=[]
 for(const sx of [-1,1])for(const sy of [-1,1])for(const z of [PANEL.t/2,FRONT+.01])pts.push(world(c,[sx*FACE.w/2,c.y+sy*FACE.h/2,z]))
 const near=-side*PANEL.edge
 for(let y=.1;y<=PANEL.top;y+=.15)for(const z of [-PANEL.t/2,PANEL.t/2])pts.push(world(c,[near,y,z]))
 return pts
}
const inEllipsoid=([x,y,z],[[cx,cy,cz],[rx,ry,rz]],m)=>((x-cx)/(rx+m))**2+((y-cy)/(ry+m))**2+((z-cz)/(rz+m))**2<1
// Where a clock goes beside an actor standing at place {x,z,yaw}, on its world side (+1 right of frame, -1 left):
// the face turned 45 degrees from the lens toward the actor, the paper centre where the outer paw reaches it at a
// comfortable stretch, every clock and panel point clear of the actor's torso (5 cm) and head (4 cm). Returns null
// when no such place exists.
function beside(who,place,side,y){
 const b=BODY[who]
 if(!b)return null
 // The outer paw: the hand whose shoulder is on the world side.
 const a=place.yaw*rad,localSide=Math.sign(Math.cos(a))*side||side
 const hand=localSide>0?'left':'right'
 const sh=plan.shoulder(who,hand)
 // Turn the near edge of the panel away from shorter actors before extending their reach.
 for(const angle of [45,58,68,76,84])for(const stretch of [.6,.68,.76,.84,.9])for(const fwd of [.1,.18,.02,.26]){
  const yaw=-side*angle
  const target=plan.toWorld(place,[localSide*(Math.abs(sh[0])+stretch*b.reach),y,fwd])
  const p0=paperPose(0),ca=yaw*rad
  // Clock origin from the first paper's centre (the slot the paw presses).
  const c={x:r3(target[0]-(Math.cos(ca)*p0.x+Math.sin(ca)*p0.z)),z:r3(target[2]-(-Math.sin(ca)*p0.x+Math.cos(ca)*p0.z)),yaw,y}
  const s=slot(c,0),local=plan.toLocal(place,s.p),d=Math.hypot(local[0]-sh[0],local[1]-sh[1],local[2]-sh[2])
  if(d>.92*b.reach)continue
  const body=solidPoints(c,side).map(p=>plan.toLocal(place,p))
  if(body.some(p=>b.torso.some(e=>inEllipsoid(p,e,.05))))continue
  if(body.some(p=>Math.hypot(p[0]-b.head[0],p[1]-b.head[1],p[2]-b.head[2])<b.headR+.04))continue
  return {...c,hand,stretch,reach:r3(d/b.reach),side}
 }
 return null
}
module.exports={PANEL,FACE,FRONT,PAPER,LAYOUT,TAPE,paperPose,parseTime,heightFor,world,slot,solidPoints,beside,HANDS}
