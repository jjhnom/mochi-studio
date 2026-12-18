// Tests for engine/animation/locomotion.cjs and its timeline fields. No browser and no output files.
const assert=require('node:assert/strict')
const L=require('./locomotion.cjs')
const {compile,state}=require('../timeline.cjs')
const FRAMES=210
const track=()=>({
 who:'mochi',path:[[0,0],[20,0]],
 keys:[[0,0],[.5,0],[.9,.35],[1.4,1.4],[2.0,2.85],[2.6,4.3],[3.03,5.3],[3.47,6.3],[3.67,6.7],[4.2,7.95],[5.0,9.8],[5.18,10.2],[5.3,10.32],[5.38,10.36]],
 hops:[{t:3.03,air:.44,height:.42}],
 brake:{t:5.0,skid:.2,slide:.45,dip:.1,pre:.1},
 face:[[5.0,0],[5.2,-20]],
 grip:[[.2,0],[.4,1],[2.5,1],[2.7,0]],
 twitch:[6.2]
})
const plan=L.bake(track(),FRAMES)
const T=f=>f/30

// Validation.
for(const [bad,msg] of [
 [{...track(),who:'cat'},/unknown actor/],
 [{...track(),path:[[0,0]]},/path/],
 [{...track(),keys:[[0,0],[1,2],[2,1]]},/must not decrease/],
 [{...track(),brake:{t:2}},/after the last hop/],
 [{...track(),gait:{speed:2}},/unknown gait/],
 [{...track(),hops:[{t:1,air:.01,height:.4}]},/hop needs/]
])assert.throws(()=>L.validateTrack('t',bad),msg)
L.validateTrack('t',track())

// Fixed-step bake: identical twice, and sampling any frame in any order matches the bake.
assert.deepEqual(L.bake(track(),FRAMES),plan)
const shared={...track(),frames:FRAMES},order=[...Array(FRAMES).keys()].sort((a,b)=>((a*7919)%31)-((b*7919)%31))
for(const f of order)assert.deepEqual(L.sample(shared,f),plan.frames[f])
for(const f of [...order].reverse())assert.deepEqual(L.sample(shared,f),plan.frames[f])

// Run: left and right gait contacts alternate, and there are flight phases with both feet off the floor.
const gait=[]
plan.contacts.forEach((list,k)=>list.forEach(c=>{if(c.kind==='gait')gait.push({k,on:c.on})}))
gait.sort((a,b)=>a.on-b.on)
assert.ok(gait.length>=10,'expected a run of steps')
// Both feet land together after a hop, so alternation restarts there.
const hops=plan.hops.map(h=>h.takeoff)
for(let i=1;i<gait.length;i++)if(!hops.some(t=>gait[i-1].on<t&&t<gait[i].on))assert.notEqual(gait[i].k,gait[i-1].k,'feet alternate at '+gait[i].on)
const fast=plan.frames.filter(f=>f.speed>2&&!plan.hops.some(h=>f.t>=h.gather&&f.t<=h.recover+.1))
assert.ok(fast.some(f=>f.feet.every(p=>!p.planted)),'running has a flight phase')
// Cadence and stride grow with speed.
const steps=gait.filter(g=>g.on>1&&g.on<2.9).map(g=>g.on)
const slow=gait.filter(g=>g.on<1).length
assert.ok(steps.length>4&&slow<=2)

// Planted feet do not slide (by construction), except the intended brake skid.
plan.contacts.forEach((list,k)=>{
 for(const c of list){
  const a=Math.ceil(c.on*30),b=Math.floor(c.off*30)
  for(let f=a;f<=b&&f<FRAMES;f++){
   const p=plan.frames[f].feet[k]
   if(c.slide&&T(f)<c.slide.t1)continue
   const at=c.slide?c.slide.to:c.pos
   assert.ok(Math.hypot(p.x-at[0],p.z-at[1])<1e-9,`foot ${k} slid in ${c.kind} at frame ${f}`)
   assert.equal(p.y,plan.ground)
  }
 }
})
// Every planted foot is within the leg's reach of its hip.
for(const fr of plan.frames){
 const a=fr.yaw*Math.PI/180,hip=fr.lift+(plan.leg+.13)*plan.scale+fr.dip
 for(const p of fr.feet)if(p.planted){
  const d=(p.x-fr.x)*Math.sin(a)+(p.z-fr.z)*Math.cos(a)
  assert.ok(Math.hypot(d,hip-p.y)<=plan.leg*plan.scale+1e-9,'reach at '+fr.t)
 }
}

// Hop: both feet plant to take off, rise clear of a 0.3 m box placed between takeoff and landing, and land.
const hop=plan.hops[0],takeoff=plan.contacts[0].find(c=>c.kind==='takeoff'),land=plan.contacts[0].find(c=>c.kind==='land')
assert.ok(takeoff&&land&&land.on>=hop.land-1/120)
const boxX=(takeoff.pos[0]+land.pos[0])/2
let over=0
for(const fr of plan.frames)for(const p of fr.feet)if(Math.abs(p.x-boxX)<.26+.28){
 if(fr.t<hop.takeoff||fr.t>hop.land)continue
 over++
 assert.ok(p.y-plan.ground>.3,'foot clears the box at '+fr.t+': '+(p.y-plan.ground))
}
assert.ok(over>0)
assert.ok(plan.frames.some(f=>f.lift>.4*plan.scale-.01),'hop reaches its height')
// No bounce back to standing height right after the landing: the hips stay low while the landing absorbs.
const landF=Math.ceil(hop.land*30)
assert.ok(plan.frames[landF+2].dip<-.06)

// Brake: feet stop before the root; torso, ear tips and the bag peak after the root stops, then decay.
const b=plan.brake
assert.ok(b.feetStop<b.rootStop)
const peak=(fn,a)=>{let best=-Infinity,at=0;for(const f of plan.frames)if(f.t>=a&&f.t<=a+1){const v=fn(f);if(v>best){best=v;at=f.t}}return {at,best}}
const ear=peak(f=>Math.max(f.ears[0].tip,f.ears[1].tip),b.rootStop-.2),bag=peak(f=>f.bag.q,b.rootStop-.2)
assert.ok(ear.at>b.rootStop&&bag.at>b.rootStop,`ear ${ear.at} and bag ${bag.at} peak after root stop ${b.rootStop}`)
assert.ok(ear.best>.2&&bag.best>.2)
const tail=plan.frames.filter(f=>f.t>b.rootStop+1.1&&f.t<6.1)
assert.ok(tail.every(f=>Math.abs(f.bag.q)<.35*bag.best&&Math.max(...f.ears.map(e=>Math.abs(e.tip)))<.45*ear.best),'inertia decays')
// The two ears differ slightly, and all inertia stays clamped.
assert.ok(plan.frames.some(f=>Math.abs(f.ears[0].tip-f.ears[1].tip)>.01))
for(const f of plan.frames){
 for(const e of f.ears)assert.ok(Math.abs(e.pitch)<=.7&&Math.abs(e.tip)<=.45)
 assert.ok(Math.abs(f.bag.q)<=.6&&Math.abs(f.badge)<=.6)
}
// Starting: ears lie back while accelerating.
assert.ok(plan.frames.filter(f=>f.t>.6&&f.t<1.4).some(f=>f.ears[0].pitch<-.15))

// Studio exits and explicit walks plant a shoe in both position and orientation.
// Exercise mirrored turns, a pause, a restart, a corner and the final closing step.
for(const who of ['mochi','bear'])for(const dir of [-1,1]){
 const walk={who,walk:true,path:[[0,0],[0,1.2],[dir*2,1.2]],
  keys:[[0,0],[.8,0],[1.4,.35],[2.4,1.6],[3,1.95],[3.7,1.95],[4.9,2.8]],
  face:[[0,dir*140],[.8,dir*140],[1.4,0]]}
 const b=L.bake(walk,180),F=b.frames
 assert.equal(b.flights.length,0)
 assert.ok(F.some(f=>f.speed===0&&Math.hypot(f.x,f.z)>.01&&f.t<.8&&f.feet.every(p=>p.planted)),'preload')
 assert.ok(F.some(f=>Math.abs(f.turnLead)>.1),'head leads turn')
 for(const [i,f] of F.entries()){
  assert.ok(f.feet.some(p=>p.planted))
  if(i)for(const [k,p] of f.feet.entries()){
   const prev=F[i-1].feet[k]
   if(p.planted&&prev.planted)assert.deepEqual([p.x,p.z,p.yaw,p.pitch],[prev.x,prev.z,prev.yaw,0])
  }
 }
 for(const i of [90,147,179])assert.ok(F[i].feet.every(p=>p.planted&&p.y===b.ground)&&F[i].speed===0)
 assert.ok(Math.abs(F.at(-1).x-dir*1.6)<1e-8&&Math.abs(F.at(-1).z-1.2)<1e-8)
 assert.ok(Math.abs(F[146].speed)<.15,'ease into the last mark')
 const saved={...walk,walk:undefined,name:'v10_exit_1',frames:180}
 assert.deepEqual(L.sample(saved,75),F[75])
 assert.deepEqual(L.sample(saved,33),F[33])
 assert.equal(L.isWalk({...saved,walk:false}),false)
}
assert.throws(()=>L.validateTrack('mixed',{...track(),walk:true}),/cannot include/)

// Timeline: the new fields compile, place the actor from the track, and the camera follows with a net lead.
const ep=shots=>({fps:30,size:[1080,1920],design:'v4',motion:'spring',locomotion:{run:track()},shots})
const shot=(extra={})=>({id:'s'+Math.random(),start:0,dur:FRAMES/30,set:'corridor',actors:[{who:'mochi',locomotion:'run',carry:'backpack',keys:[[0,{mood:.2}]]}],...extra})
const c=compile(ep([shot({camera:{keys:[[0,{orbit:10,dist:9}]],follow:{track:'run',lead:.25,smooth:.4}}})]))
const s=state(c.shots[0],60,[])
assert.equal(s.project.actors[0].x,plan.frames[60].x)
assert.equal(s.project.actors[0].carry,'backpack')
assert.equal(s.project.camera.orbit,10)
const run=state(c.shots[0],60,[]).project.camera.x-plan.frames[60].x,v=plan.frames[60].speed
assert.ok(Math.abs(run-v*.25)<.12,'net lead '+run+' vs '+v*.25)
assert.throws(()=>compile(ep([shot({actors:[{who:'mochi',locomotion:'run',keys:[[0,{x:1}]]}]})])),/already places/)
assert.throws(()=>compile(ep([shot({actors:[{who:'mochi',locomotion:'walk'}]})])),/Unknown locomotion/)
assert.throws(()=>compile({...ep([shot()]),design:undefined}),/compact design/)
assert.throws(()=>compile(ep([shot({actors:[{who:'kongi',carry:'backpack'}]})])),/backpack/)
// Episodes without the new fields keep their old state: no track, no orbit or follow.
const old=compile({fps:30,size:[1080,1920],shots:[{id:'o',start:0,dur:1,set:'office_dusk',actors:[{who:'mochi',keys:[[0,{x:.2}]]}],camera:{keys:[[0,{dist:7}]]}}]})
const o=state(old.shots[0],10,[])
assert.equal(o.project.actors[0].loco,null)
assert.equal(o.project.camera.orbit,undefined)
assert.equal(old.shots[0].follow,null)
console.log('locomotion tests passed:',gait.length,'steps,',plan.flights.length,'flights')
