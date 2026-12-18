const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {sample,scales}=require('./workstation.cjs')
const shot={id:'a',start:0,dur:10,set:'office_day',actors:[{who:'mochi'}]}
const ep={size:[324,576],fps:30,design:'v4',shots:[shot]}
const work={who:'mochi',start:0,x:1,z:2,yaw:25}
const make=(cfg=work,s=shot)=>compile({...ep,shots:[{...s,workstation:cfg}]}).shots[0]
assert.equal(state(compile(ep).shots[0],0,[]).project.workstation,undefined)
assert.throws(()=>make({...work,top:.25}),/height/)
assert.throws(()=>make({...work,who:'fox'}),/stationary/)
assert.throws(()=>make(work,{...shot,actors:[{who:'mochi',keys:[[0,{pose:'walk'}]]}]}),/stationary/)
assert.throws(()=>compile({...ep,shots:[{...shot,workstation:work}],interactions:[{type:'phone',who:'mochi',t0:1,t1:4}]}),/Conflicting workstation/)
const inner=state(make(),30,[{first:0,who:'mochi',levels:Array(60).fill(1),lip:false}]).project
assert.equal(inner.actors[0].rig.part,0)
assert.equal(inner.camera.orbit,work.yaw-52)
const keyed=make(work,{...shot,camera:{keys:[[0,{orbit:16}]]}})
assert.equal(state(keyed,30,[]).project.camera.orbit,16)
const vacant=make({...work,occupied:false},{...shot,actors:[]})
assert.equal(state(vacant,20,[]).project.actors.length,0)
for(const f of [35,42,153,264]){
 const p=sample(f/30,false)
 assert.equal(p.strike+p.click,0)
 assert.equal(p.mail,f>=153)
}
for(const who of Object.keys(scales)){
 const sh=make({...work,who},{...shot,actors:[{who,keys:[[0,{gaze:.37,turn:10}]]}]})
 const a=state(sh,100,[]).project.actors[0]
 const {base,desk,scale}=a.work.fit
 assert.ok(Math.abs(base+desk*scale-1.12)<1e-6)
 assert.ok(a.manualTurn&&a.manualGaze)
 assert.deepEqual([a.x,a.z,a.keys[1][2],a.weights.sit_desk],[1,2,25,1])
}
const parts=compile({...ep,shots:[{...shot,dur:5,workstation:work},{...shot,id:'b',start:5,dur:5,workstation:work}]}).shots
const frames=Array.from({length:300},(_,f)=>state(parts[Number(f>=150)],f,[]).project.actors[0].work.phase)
assert.deepEqual(frames.filter(p=>p.strike===1).map(p=>p.hand),Array(7).fill([-1,1]).flat())
assert.equal(frames.findIndex(p=>p.mail),153)
assert.equal(frames.filter(p=>p.click===1).length,1)
assert.ok(frames.every((p,f)=>!p.click||p.mouse===1&&!p.strike))
for(const f of [180,299,150,149,35,153,0])assert.deepEqual(frames[f],sample(f/30))
console.log('workstation: cast, contacts, conflict, manual cues and shared shot clock OK')

// A visit owns the actor's path. Keep the same absolute clock through camera cuts.
const visit=require('./desk-visit.cjs')
assert.throws(()=>make({...work,visit:true,top:1}),/floor-height/)
assert.throws(()=>make({...work,visit:true,occupied:false}),/floor-height/)
assert.throws(()=>make({...work,visit:1}),/floor-height/)
const {lead,total}=visit
for(const who of Object.keys(scales)){
 const desk={...work,visit:true,who},actor={who,keys:[[0,{turn:7,gaze:.22}]]}
 const segment={...shot,actors:[actor],workstation:desk}
 const [single]=compile({...ep,shots:[{...segment,dur:total/30}]}).shots
 const multi=compile({...ep,shots:[{...segment,dur:5},{...segment,id:'b',start:5,dur:total/30-5}]}).shots
 const at=(f,sh=single)=>state(sh,f,[]).project.actors[0]
 const start=at(0),sit=at(lead),end=at(total-1)
 const {scale,rest,base}=sit.work.fit
 assert.ok(Math.abs(rest*scale+base)<1e-8)
 assert.deepEqual([sit.x,sit.z],[work.x,work.z])
 assert.ok(start.x<sit.x&&end.x>sit.x&&start.z>sit.z&&end.z<sit.z)
 assert.ok(start.manualTurn&&start.manualGaze)
 assert.equal(start.work.path.yaw,90)
 assert.equal(sit.work.path.yaw,0)
 assert.equal(end.work.path.yaw,90)
 assert.ok(start.work.path.height>sit.work.path.height&&end.work.path.height>sit.work.path.height)
 const phases=new Set()
 let last
 for(let f=0;f<total;f++){
  const a=at(f),{phase,path}=a.work
  phases.add(path.stage)
  assert.ok(path.feet.some(p=>p.planted))
  if(phase.click||phase.strike)assert.equal(path.reach,1)
  if(last){
   assert.ok(Math.abs(last.reach-path.reach)<.075)
   assert.ok(Math.abs(last.height-path.height)<.025)
   for(const [k,p] of path.feet.entries()){
    const q=last.feet[k]
    if(p.planted&&q.planted)assert.ok(Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y,p.yaw-q.yaw)<1e-6)
   }
  }
  if(f>=lead&&f<lead+visit.work){
   assert.equal(path.seated,1)
   assert.deepEqual(phase,sample((f-lead)/30))
  }
  last=path
 }
 assert.deepEqual([...phases],['walk','turn','step','sit','work','rise'])
 for(const f of [total-1,lead+153,0,150,149,lead,lead+visit.work,112]){
  const a=at(f),b=at(f,multi[Number(f>=150)])
  assert.deepEqual([a.x,a.z,a.work],[b.x,b.z,b.work])
 }
}
console.log('desk visits: six rigs, world placement, foot plants, support transfer, cuts and manual direction OK')

// An incoming call is explicitly enabled. One episode clock owns ringing,
// the grip, conversation and release even if a cut falls in mid-transfer.
const callDesk={...work,call:true,caller:'인사팀'}
for(const extra of [{call:1},{visit:true},{occupied:false},{caller:' '}])
 assert.throws(()=>make({...callDesk,...extra}),/desk call/)
assert.throws(()=>compile({...ep,shots:[{...shot,workstation:callDesk}],interactions:[{type:'phone',who:'mochi',t0:1,t1:4}]}),/Conflicting workstation/)
const talk={...shot,dur:14,workstation:callDesk}
const one=make(callDesk,talk)
const cuts=compile({...ep,shots:[{...talk,dur:5},{...talk,id:'two',start:5,dur:5},{...talk,id:'end',start:10,dur:4}]}).shots
const playerAt=(sh,f,v=[])=>state(sh,f,v).project.actors[0]
const callFrames=Array.from({length:420},(_,i)=>playerAt(one,i).work.phase)
for(const [i,p] of callFrames.entries()){
 const {call:c}=p
 assert.deepEqual(p,playerAt(cuts[Math.floor(i/150)],i).work.phase)
 if(c.lift>0)assert.equal(c.pick,1)
 if(c.pick>0)assert.equal(p.click+p.strike,0)
 if(c.vibration)assert.equal(c.lift,0)
 if(c.nod)assert.equal(c.lift,1)
}
assert.ok(callFrames.findIndex(p=>p.call.look)>0&&callFrames.findIndex(p=>p.call.look)<callFrames.findIndex(p=>p.call.pick))
assert.equal(callFrames.filter(p=>p.strike===1).length,7)
assert.equal(callFrames.findIndex(p=>p.click===1),389)
assert.equal(callFrames[389].call.pick,0)
assert.equal(callFrames[389].mouse,1)
assert.equal(callFrames.at(-1).call.lift,0)
const line={who:'mochi',first:200,start:200/30,levels:[.64,.77]}
for(const v of [[],[{...line,who:'bear'}],[{...line,lip:false}]])
 assert.equal(playerAt(one,201,v).rig.part,0)
assert.equal(playerAt(one,201,[line]).rig.part,.77)
const manualCall=make(callDesk,{...talk,actors:[{who:'mochi',keys:[[0,{turn:5,gaze:.12,part:.23}]]}]})
const chosen=playerAt(manualCall,201)
assert.ok(chosen.manualTurn&&chosen.manualGaze)
assert.equal(chosen.rig.part,.23)
assert.equal(chosen.work.caller,'인사팀')
assert.deepEqual(playerAt(make({...callDesk,start:1},talk),245).work.phase,callFrames[215])
console.log('desk calls: phone transfer, cut clock, dialogue, manual cues and release OK')

// Two chairs, one tabletop, one continuous clock through the reverse shot.
{
 const meal={who:'mochi',partner:'kongi',start:0,x:.34,z:-.24,yaw:32}
 const scene={...shot,meal,dur:14,set:'chicken_shop',actors:[{who:'mochi'},{who:'kongi'}]}
 const build=(cfg=meal,s=scene)=>compile({...ep,shots:[{...s,meal:cfg}]}).shots[0]
 assert.throws(()=>build({...meal,partner:'mochi'}),/distinct/)
 assert.throws(()=>build({...meal,partner:'otter'}),/stationary/)
 assert.throws(()=>build({...meal,top:.1}),/height/)
 assert.throws(()=>build(meal,{...scene,workstation:work}),/share/)
 assert.throws(()=>compile({...ep,shots:[scene],interactions:[{type:'phone',who:'kongi',t0:1,t1:4}]}),/Conflicting meal/)
 for(const swap of [false,true]){
  const sh=build({...meal,swap})
  const [a,b]=state(sh,100,[]).project.actors
  assert.equal(a.work.yaw-b.work.yaw,swap?-180:180)
  for(const actor of [a,b]){
   const {fit,yaw}=actor.work,r=yaw*Math.PI/180
   const reach=fit.front*fit.scale+sh.meal.half
   assert.ok(Math.abs(actor.x+reach*Math.sin(r)-meal.x)<1e-6)
   assert.ok(Math.abs(actor.z+reach*Math.cos(r)-meal.z)<1e-6)
   assert.ok(Math.abs(fit.base+fit.desk*fit.scale-sh.meal.top)<1e-6)
  }
  assert.equal(b.work.eating,false)
  assert.equal(a.work.phase.meal.loaded,true)
 }
 const full=build()
 const cuts=compile({...ep,shots:[{...scene,dur:4},{...scene,id:'reverse',start:4,dur:10}]}).shots
 const at=(f,voices=[],s=full)=>state(s,f,voices).project.actors[0]
 const p=(f,voices=[],s)=>at(f,voices,s).work.phase.meal
 for(const f of [419,339,250,204,196,146,120,116,101,100,49,48,0]){
  const current=p(f)
  assert.deepEqual(p(f,[],cuts[Number(f>=120)]),current)
  assert.equal(current.loaded,f>=49&&f<101)
 }
 assert.equal(p(100).open,1)
 assert.equal(p(196).swallow,1)
 assert.equal(p(339).sip,1)
 assert.ok(p(116).chew.on>0)
 assert.equal(p(135).chew.on,0)
 const thought={who:'mochi',start:3,first:90,levels:Array(34).fill(.92),lip:false}
 assert.equal(at(100,[thought]).rig.part,0)
 assert.equal(p(100,[thought]).mouthFree,false)
 assert.equal(p(116,[thought]).chew.on,0)
 assert.ok(p(156,[thought]).chew.on>0)
 assert.equal(at(201,[line]).rig.part,.77)
 assert.equal(p(201,[line]).mouthFree,false)
 const keyed=build(meal,{...scene,actors:[{who:'mochi',keys:[[0,{turn:5,gaze:.15,part:.23}]]},{who:'kongi'}]})
 assert.ok(at(100,[],keyed).manualGaze&&at(100,[],keyed).manualTurn)
 assert.equal(at(100,[],keyed).rig.part,.23)
 assert.equal(p(100,[],keyed).mouthFree,false)
 console.log('meal: facing seats, shared table, hand conflicts, scoop, chew, swallow, sip and cut clock OK')
}

// A seat belongs to an actor even if a reverse shot changes the render order.
{
 const ids=['otter','turtle','kongi','mochi','fox','bear']
 const actors=ids.map(who=>({who}))
 const turns=[{at:.5,duration:2.8,who:'fox',to:'bear'},{at:3.6,duration:2.3,who:'kongi',to:'mochi',question:true}]
 const notes=[{who:'mochi',at:1,duration:1.2},{who:'mochi',at:6.4,duration:1}]
 const cfg={seats:ids,turns,notes,start:0,yaw:29,x:.53,z:-.25}
 const scene={...shot,actors,conference:cfg,set:'meeting_rain'}
 const build=conference=>compile({...ep,shots:[{...scene,conference}]}).shots[0]
 const at=(s,f,who,voices=[])=>state(s,f,voices).project.actors.find(a=>a.who===who)
 const phase=(s,f,who)=>at(s,f,who).work.phase.conference
 assert.equal(build(undefined).conference,undefined)
 assert.throws(()=>build({...cfg,seats:['mochi','mochi']}),/distinct/)
 assert.throws(()=>build({...cfg,turns:[{...turns[0],to:'fox'}]}),/turns/)
 assert.throws(()=>build({...cfg,notes:[notes[0],notes[0]]}),/notes/)
 assert.throws(()=>compile({...ep,shots:[{...scene,workstation:work}]}),/share/)
 assert.throws(()=>compile({...ep,shots:[scene],interactions:[{type:'phone',who:'bear',t0:0,t1:4}]}),/Conflicting conference/)
 for(let n=2;n<=6;n++){
  const seats=ids.slice(0,n)
  const tables=[seats,seats.slice().reverse()].map(seats=>build({...cfg,seats,turns:[],notes:[]}))
  for(const sh of tables){
   const {top,half,x,z}=sh.conference
   for(const who of seats){
    const a=at(sh,20,who),{fit,yaw}=a.work
    assert.ok(Math.abs(fit.base+fit.desk*fit.scale-top)<1e-7)
    const inward=(x-a.x)*Math.sin(yaw*Math.PI/180)+(z-a.z)*Math.cos(yaw*Math.PI/180)
    assert.ok(Math.abs(inward-half-fit.front*fit.scale)<1e-7)
   }
  }
  assert.notEqual(at(tables[0],10,ids[0]).x,at(tables[1],10,ids[0]).x)
 }
 const one=build(cfg)
 const cuts=compile({...ep,shots:[{...scene,dur:2},{...scene,id:'back',actors:[...actors].reverse(),start:2,dur:8}]}).shots
 for(const f of [256,194,120,69,60,59,30,12,0])for(const who of ids)
  assert.deepEqual(phase(cuts[Number(f>=60)],f,who),phase(one,f,who))
 const speaking=phase(one,130,'kongi')
 assert.equal(speaking.question,1)
 assert.equal(speaking.weights.mochi,1)
 assert.equal(phase(one,130,'mochi').weights.kongi,1)
 assert.equal(phase(one,45,'mochi').weights.page,1)
 assert.equal(phase(one,256,'mochi').ink.progress,2)
 const nodders=new Set()
 for(let f=0;f<240;f++){
  const nods=state(one,f,[]).project.actors.filter(a=>a.work.phase.conference.nod>0)
  assert.ok(nods.length<=1)
  if(nods.length)nodders.add(nods[0].who)
 }
 assert.ok(nodders.size>=2)
 const auto=build({...cfg,turns:undefined})
 const clips=[{first:0,start:0,who:'bear',levels:Array(50).fill(.6)},{first:0,start:0,who:'mochi',levels:Array(50).fill(.7),lip:false}]
 assert.equal(at(auto,33,'mochi',clips).rig.part,0)
 assert.equal(at(auto,33,'bear',clips).rig.part,.6)
 assert.equal(at(auto,33,'fox',clips).work.phase.conference.weights.bear,1)
 const keyed=compile({...ep,shots:[{...scene,actors:actors.map(a=>a.who==='mochi'?{...a,keys:[[0,{turn:15,gaze:.18,part:.23}]]}:a)}]}).shots[0]
 const manual=at(keyed,42,'mochi')
 assert.ok(manual.manualGaze&&manual.manualTurn)
 assert.equal(manual.rig.part,.23)
 assert.equal(at(keyed,42,'mochi',clips).rig.part,0)
 console.log('conference: 2–6, seating swaps, eye targets, notes across cuts, turns, inner and manual cues OK')
}

// A presentation has a separate standing rig and two seated audience rows.
{
 const seats=['mochi','bear','kongi','otter','turtle']
 const actors=[...seats,'fox'].map(who=>({who}))
 const pt={who:'fox',questioner:'bear',change:5,question:8,answer:10}
 const segment={...shot,dur:13,set:'meeting_rain',actors,conference:{seats,start:0,presentation:pt}}
 const build=(presentation=pt,cast=actors)=>compile({...ep,shots:[{...segment,actors:cast,conference:{...segment.conference,presentation}}]}).shots[0]
 const at=(s,f,id,voices=[])=>state(s,f,voices).project.actors.find(a=>a.who===id)
 const full=build()
 assert.throws(()=>build({...pt,who:'bear'}),/standing/)
 assert.throws(()=>build({...pt,questioner:'fox'}),/question/)
 assert.throws(()=>build({...pt,change:8}),/timing/)
 assert.throws(()=>build({...pt,pages:[]}),/slides/)
 assert.throws(()=>build(pt,actors.map(a=>a.who==='fox'?{...a,keys:[[0,{pose:'walk'}]]}:a)),/standing/)
 assert.throws(()=>compile({...ep,shots:[segment],interactions:[{type:'phone',who:'fox',t0:1,t1:3}]}),/conference/)
 assert.equal(at(full,80,'fox').weights.stand,1)
 for(const who of seats){
  assert.equal(at(full,80,who).weights.sit_desk,1)
  assert.equal(at(full,80,who).work.phase.conference.weights.chart,1)
  assert.equal(at(full,218,who).work.phase.conference.weights.chart,1)
  assert.equal(at(full,287,who).work.phase.conference.weights[who==='bear'?'fox':'bear'],1)
 }
 assert.equal(at(full,271,'bear').work.phase.conference.question,1)
 const cuts=compile({...ep,shots:[{...segment,dur:5.2},{...segment,id:'pt2',start:5.2,dur:7.8,actors:[...actors].reverse()}]}).shots
 for(const f of [380,300,273,241,210,167,156,155,150,122,60,0]){
  const s=cuts[Number(f>=156)],a=at(s,f,'fox')
  assert.deepEqual(a.presentation,at(full,f,'fox').presentation)
  assert.deepEqual(at(s,f,'bear').work,at(full,f,'bear').work)
 }
 const p=f=>at(full,f,'fox').presentation
 assert.equal(p(60).first,1)
 assert.equal(p(150).click,1)
 assert.equal(p(150).point,0)
 assert.ok(p(156).slide>0&&p(156).slide<1)
 assert.equal(p(215).second,1)
 assert.equal(p(278).respond,1)
 assert.equal(p(278).point,0)
 assert.ok(p(315).reply>0)
 const keys=[[0,{turn:13,gaze:.14,part:.37}]]
 const keyed=build(pt,actors.map(a=>a.who==='fox'?{...a,keys}:a))
 const manual=at(keyed,20,'fox')
 assert.ok(manual.manualGaze&&manual.manualTurn)
 assert.equal(manual.rig.part,.37)
 assert.equal(at(keyed,20,'fox',[{who:'fox',first:0,start:0,lip:false,levels:Array(30).fill(1)}]).rig.part,0)
 console.log('presentation: 5 listeners, page turn across cuts, graph, questioner, arm release and manual controls OK')
}

{
 const cfg={...work,coffee:true},segment={...shot,workstation:cfg}
 const at=(sh,f,voices=[])=>state(sh,f,voices).project.actors[0]
 const full=make(cfg),phase=f=>at(full,f).work.phase
 assert.equal(at(make(),158).work.phase.coffee,undefined)
 for(const extra of [{coffee:'yes'},{call:true},{visit:true},{occupied:false}])
  assert.throws(()=>make({...cfg,...extra}),/Desk coffee/)
 assert.throws(()=>compile({...ep,shots:[segment],interactions:[{type:'phone',who:'mochi',t0:2,t1:4}]}),/Conflicting workstation/)
 const cuts=compile({...ep,shots:[{...segment,dur:5},{...segment,id:'sip',start:5,dur:5,camera:{keys:[[0,{orbit:80}]]}}]}).shots
 const delayed=make({...cfg,start:1})
 for(const f of [299,282,274,239,158,150,149,86,80,45,0]){
  assert.deepEqual(at(cuts[Number(f>=150)],f).work.phase,phase(f))
  if(f<270)assert.deepEqual(at(delayed,f+30).work.phase,phase(f))
 }
 for(let f=0;f<300;f++){
  const p=phase(f),c=p.coffee
  assert.equal(p.mouse,1)
  assert.equal(p.strike,0)
  if(c.lift>0)assert.equal(c.pick,1)
  if(c.sip>0)assert.equal(c.lift,1)
  assert.equal(c.done,f>=282)
 }
 assert.deepEqual([0,158,245].map(f=>phase(f).coffee.line),[0,1,2])
 assert.equal(phase(282).click,1)
 assert.equal(phase(239).coffee.lift,0)
 assert.equal(phase(274).coffee.pick,0)
 assert.equal(phase(274).coffee.consumed,1)
 for(const who of Object.keys(scales)){
  const a=at(make({...cfg,who},{...shot,actors:[{who}]}),158)
  assert.equal(a.weights.sit_desk,1)
  assert.equal(a.work.phase.coffee.sip,1)
  assert.equal(a.work.phase.coffee.mouthFree,true)
 }
 const keys=[[0,{turn:13,gaze:.14,part:.37}]]
 const manual=at(make(cfg,{...shot,actors:[{who:'mochi',keys}]}),158)
 assert.ok(manual.manualTurn&&manual.manualGaze&&!manual.work.phase.coffee.mouthFree)
 assert.equal(manual.rig.part,.37)
 for(const lip of [false,true]){
  const a=at(full,158,[{who:'mochi',first:140,start:140/30,levels:Array(45).fill(.83),lip}])
  assert.equal(a.work.phase.coffee.mouthFree,false)
  assert.equal(a.rig.part>0,lip)
 }
 assert.deepEqual(cfg,{...work,coffee:true})
 console.log('desk coffee: cast, hands, sip, release, gaze, lip priority and cue timing across cuts OK')
}

{
 const cfg={who:'mochi',x:1,z:2,yaw:23,start:0}
 const segment={...shot,copier:cfg}
 const build=(copier=cfg,opts={})=>compile({...ep,shots:[{...shot,copier,...opts}]}).shots[0]
 const at=(sh,f,v=[])=>state(sh,f,v).project.actors[0]
 const full=build(),p=f=>at(full,f).print
 assert.throws(()=>build({...cfg,who:'fox'}),/standing/)
 assert.throws(()=>build({...cfg,start:-1}),/copier/)
 assert.throws(()=>build(cfg,{actors:[{who:'mochi',keys:[[0,{pose:'walk'}]]}]}),/standing/)
 assert.throws(()=>build(cfg,{workstation:work}),/Copier/)
 assert.throws(()=>compile({...ep,shots:[segment],interactions:[{type:'phone',who:'mochi',t0:2,t1:5}]}),/Conflicting copier/)
 assert.equal(at(make(),185).print,undefined)
 for(const who of Object.keys(scales)){
  const a=at(build({...cfg,who},{actors:[{who}]}),178)
  assert.deepEqual([a.x,a.z,a.keys[1][2],a.weights.stand,a.print.take],[1,2,23,1,1])
 }
 for(let f=0;f<300;f++){
  const q=p(f)
  if(q.press)assert.equal(q.reach,1)
  if(q.pages[0])assert.ok(q.running)
  if(q.take)assert.ok(q.ready&&q.pages.every(u=>u===1))
  if(q.lift)assert.equal(q.take,1)
  if(q.squareX)assert.equal(q.pull,1)
  if(q.squareZ)assert.equal(q.squareX,1)
 }
 assert.equal(p(39).press,1)
 assert.deepEqual(p(92).pages.slice(0,1),[1])
 assert.equal(p(143).ready,true)
 assert.equal(p(176).take,1)
 assert.equal(p(182).lift,0)
 assert.equal(p(236).squareX,1)
 assert.equal(p(259).squareZ,1)
 const cuts=compile({...ep,shots:[{...segment,dur:4},{...segment,id:'collect',start:4,dur:6,camera:{keys:[[0,{orbit:92}]]}}]}).shots
 const delayed=build({...cfg,start:1})
 for(const f of [299,259,234,182,159,143,121,120,119,65,39,0]){
  assert.deepEqual(at(cuts[Number(f>=120)],f).print,p(f))
  if(f<270)assert.deepEqual(at(delayed,f+30).print,p(f))
 }
 const keys=[[0,{turn:13,gaze:.14,part:.37}]]
 const a=at(build(cfg,{actors:[{who:'mochi',keys}]}),185)
 assert.ok(a.manualTurn&&a.manualGaze)
 assert.equal(a.rig.part,.37)
 for(const lip of [false,true]){
  const voice={first:175,start:175/30,who:'mochi',lip,levels:Array(45).fill(.83)}
  assert.equal(at(full,185,[voice]).rig.part>0,lip)
 }
 console.log('copier: six standing actors, feed before pickup, alignment, cue clock, conflicts, manual direction and lips OK')
}

{
 const seats=['fox','mochi','kongi'],actors=seats.map(who=>({who}))
 const cfg={seats,start:0,yaw:23,x:1,z:-.5,handouts:{order:seats},turns:[{at:.7,duration:2,who:'fox'},{at:6,duration:2,who:'mochi'}]}
 const part={...shot,dur:12,set:'meeting_rain',conference:cfg,actors}
 const create=(conference=cfg,cast=actors)=>compile({...ep,shots:[{...part,actors:cast,conference}]}).shots[0]
 const at=(sh,f,voices=[])=>state(sh,f,voices).project.actors.find(a=>a.who==='mochi')
 const get=(sh,f)=>at(sh,f).work.phase.conference.pass
 const full=create()
 for(const order of [[],['mochi'],['fox','fox'],['fox','kongi','mochi'],['fox','bear']]){
  assert.throws(()=>create({...cfg,handouts:{order}}),/Handouts/)
 }
 assert.throws(()=>create({...cfg,handouts:{order:seats,at:-1}}),/Handouts/)
 assert.throws(()=>create({...cfg,notes:[{who:'mochi',at:3,duration:2}]}),/Handouts/)
 assert.throws(()=>compile({...ep,shots:[part],interactions:[{type:'phone',who:'mochi',t0:3,t1:4}]}),/conference/)
 assert.equal(get(create({...cfg,handouts:undefined}),190),undefined)
 const cuts=compile({...ep,shots:[{...part,dur:3},{...part,id:'pass2',start:3,dur:9,actors:[...actors].reverse()}]}).shots
 const delayed=create({...cfg,handouts:{order:seats,at:1}})
 for(const f of [359,324,256,246,212,162,95,90,89,84,37,0]){
  assert.deepEqual(get(cuts[Number(f>=90)],f),get(full,f))
  if(f<330)assert.deepEqual(get(delayed,f+30),get(full,f))
 }
 const {sample}=require('./handouts.cjs')
 for(const order of [seats,[...seats].reverse(),['fox','mochi']]){
  const {handouts:h}=create({...cfg,handouts:{order}}).conference
  const count=order.length
  for(let f=0;f<360;f++){
   const p=sample(h,f),last=sample(h,f-1)
   assert.equal(p.pages.length,count)
   p.pages.forEach((z,i)=>{
    if(f>=162*i)assert.equal(z,h.centres[i])
    assert.ok(z>=last.pages[i]-1e-9&&z-last.pages[i]<.06)
   })
   for(let i=0;i<count-1;i++){
    const u=f-i*162,sign=h.direction===1?0:1
    const give=p.hands[i][sign],take=p.hands[i+1][1-sign]
    if(u>=84&&u<=96){
     assert.deepEqual(p.shared,order.slice(i,i+2))
     assert.ok(give.hold&&take.hold)
     assert.ok(Math.abs(h.centres[i]+give.x-p.pages[i+1]+.38)<1e-7)
     assert.ok(Math.abs(h.centres[i+1]+take.x-p.pages[i+1]-.38)<1e-7)
    }
    if(u===97)assert.ok(!give.hold&&take.hold)
    if(u>162)assert.ok(!take.hold)
    if(u>=39)assert.ok(p.hands[i][1-sign].pinned)
    if(u>0&&u<=162&&p.pages[i+1]>last.pages[i+1]+1e-8)assert.ok(give.hold||take.hold)
   }
  }
 }
 const all=Object.keys(scales)
 const six=create({...cfg,seats:all,handouts:{order:['bear','mochi','fox']},notes:[{who:'otter',at:1,duration:1}]},all.map(who=>({who})))
 assert.equal(six.conference.seats.length,6)
 const keyed=create(cfg,actors.map(a=>a.who==='mochi'?{...a,keys:[[0,{turn:14,gaze:.21,part:.32}]]}:a))
 const a=at(keyed,87)
 assert.ok(a.manualGaze&&a.manualTurn)
 assert.equal(a.rig.part,.32)
 for(const lip of [false,true])assert.equal(at(full,87,[{first:78,start:2.6,who:'mochi',levels:Array(36).fill(.88),lip}]).rig.part>0,lip)
 console.log('handouts: both directions, both hands before release, copies persist, cuts, mixed seating, speech and manual cues OK')
}
