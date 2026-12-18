const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {runTrack}=require('../production/studio10.cjs')
const {oscillator}=require('./secondary.cjs')
const {settling,boundary}=require('./secondary-review.cjs')
const who='mochi',track=runTrack(who,[-.1,0,90],0,'weight'),dur=5.5
const camera={keys:[[0,{dist:8,orbit:20}]]}
const actor=(extra={})=>({who,locomotion:'run',carry:'backpack',keys:[[0,{turn:0}],[3.1,{turn:0}],[3.45,{turn:48}]],...extra})
const shot=(id,start,dur,extra={})=>({id,start,dur,set:'corridor',camera,actors:[actor()],...extra})
// Both modes must retain the original contact, continuity and settling guarantees.
for(const secondaryMotion of [true,'follow']){
const ep={fps:30,size:[360,640],seed:11,design:'v4',motion:'spring',fabric:true,secondaryMotion,locomotion:{run:track},shots:[shot('a',0,dur)]}
const frames=p=>Array.from({length:p.count},(_,f)=>state(p.shots.find(q=>q.end>f),f,[]).project.actors[0])
const p=compile(ep),A=frames(p),B=frames(compile({...ep,secondaryMotion:false}))
assert.ok(A.every(a=>a.secondary&&a.fabric))
assert.ok(B.every(a=>!a.secondary))
assert.deepEqual(A.map(({secondary,fabric,...q})=>q),B.map(({fabric,...q})=>q),'primary pose, feet, voice, and head remain unchanged')
const S=A.map(a=>a.secondary)
if(secondaryMotion===true)assert.ok(S.every(s=>!('cheekSide' in s)&&!('roll' in s.bag)))
assert.ok(S.slice(45,72).some(s=>s.ears[0].pitch>.08),'braking ear pitch')
assert.ok(S.slice(92,115).some(s=>Math.abs(s.ears[0].roll)>.02),'head turn drives the ear')
assert.ok(S.slice(50,75).some(s=>Math.abs(s.bag.q)>.06),'bag lag')
for(const s of S){
 assert.ok(s.ears.every(e=>Math.abs(e.pitch)<=.27&&Math.abs(e.roll)<=.17&&Math.abs(e.tip)<=.28))
 assert.ok(Math.abs(s.bag.q)<=.33&&Math.abs(s.bag.y)<=.045&&Math.abs(s.badge)<=.48)
 assert.ok(Object.values(s.flow).every(Number.isFinite))
}
assert.ok(Math.abs(S.at(-1).ears[0].roll)<.002&&Math.abs(S.at(-1).bag.q)<.002)
const again=compile(ep)
for(const f of [110,12,162,58,0,95])assert.deepEqual(state(again.shots[0],f,[]).project.actors[0],A[f])
// A real camera cut crossing a braking pulse. The same track carries the state.
// Keep the two head turns identical by putting the cut inside its constant hold.
const split=structuredClone(ep);split.shots=[shot('a',0,1.8,{actors:[actor({keys:[[0,{turn:0}]]})]}),shot('b',1.8,dur-1.8,{actors:[actor({keys:[[0,{turn:0}],[1.3,{turn:0}],[1.65,{turn:48}]]})]})]
const C=frames(compile(split))
for(let f=0;f<90;f++)assert.deepEqual(C[f].secondary,A[f].secondary,'cut '+f)
const stationary={...ep,locomotion:{},shots:[shot('a',0,2,{actors:[{who,keys:[[0,{x:0,z:0}]]}]}),shot('b',2,2,{actors:[{who,keys:[[0,{x:6,z:4,yaw:180}]]}]})]}
assert.ok(frames(compile(stationary)).every(a=>a.secondary.ears.every(e=>e.pitch===0&&e.roll===0&&e.tip===0)),'camera restage must not create an impulse')
const off=structuredClone(ep);off.shots[0].actors[0].secondaryMotion=false
assert.ok(frames(compile(off)).every(a=>!a.secondary))
const noCloth=frames(compile({...ep,fabric:false}))
assert.ok(noCloth.every(a=>a.secondary&&!a.fabric),'fabric:false keeps fabric disabled')
const held=structuredClone(ep);held.locomotion.run.grip=[[0,1],[dur,1]]
assert.ok(frames(compile(held)).every(a=>a.secondary.bag.q===0&&a.secondary.bag.y===0),'grip owns the pack while active')
// Reflected head motion changes the sign of the roll but does not affect the forward spring.
const turn=(sign,who='mochi')=>({...ep,locomotion:{},shots:[shot('a',0,3,{actors:[{who,keys:[[0,{x:0,z:0,turn:0}],[.5,{turn:0}],[.85,{turn:48*sign}]]}]} )]})
const L=frames(compile(turn(1))),R=frames(compile(turn(-1)))
for(let f=0;f<L.length;f++)assert.ok(Math.abs(L[f].secondary.ears[0].roll+R[f].secondary.ears[0].roll)<1e-9)
const short=frames(compile(turn(1,'kongi')))
assert.ok(Math.max(...short.map(a=>Math.abs(a.secondary.ears[0].roll)))<Math.max(...L.map(a=>Math.abs(a.secondary.ears[0].roll)))*.6)
if(secondaryMotion==='follow'){
// A turn moves the cheek first, then the ear stem and tip. No yaw of the
// shoulders means no pull on the backpack, even when the head reverses.
const peak=(list,value)=>list.reduce((best,s,i)=>Math.abs(value(s))>Math.abs(value(list[best]))?i:best,0)
const start=L.slice(0,26).map(a=>a.secondary)
const cheek=peak(start,q=>q.cheekSide),stem=peak(start,q=>q.ears[0].roll),tip=peak(start,q=>q.ears[0].side)
assert.ok(cheek<stem&&stem<tip)
assert.ok(start[cheek].cheekSide<-.2&&start[tip].ears[0].side<-.025)
for(const [i,{secondary:q}] of L.entries()){
 const mirror=R[i].secondary
 assert.ok(Math.abs(q.ears[0].side+mirror.ears[0].side)<1e-9)
 assert.ok(Math.abs(q.cheekSide+mirror.cheekSide)<1e-9)
 assert.equal(q.bag.roll,0)
}
const spin=sign=>{
 const data=turn(sign)
 data.shots[0].actors[0].keys=[[0,{yaw:0}],[.5,{yaw:0}],[.98,{yaw:sign*96}]]
 return frames(compile(data)).map(a=>a.secondary)
}
const clockwise=spin(1),counter=spin(-1)
assert.ok(clockwise.some(q=>q.bag.roll>.06))
assert.ok(clockwise.every((q,i)=>Math.abs(q.bag.roll+counter[i].bag.roll)<1e-9))
assert.ok(settling(clockwise,32).pass)
assert.ok([...clockwise,...S].every(q=>Math.abs(q.bag.roll)<=.19&&Math.abs(q.cheekSide)<=.85&&q.ears.every(e=>Math.abs(e.side)<=.135)))
assert.ok(frames(compile(held)).every(a=>a.secondary.bag.roll===0))
const nod=turn(1)
nod.shots[0].actors[0].keys=[[0,{lean:0}],[.5,{lean:0}],[.85,{lean:.24}]]
const N=frames(compile(nod)).map(a=>a.secondary)
assert.ok(N.some(q=>Math.abs(q.cheek)>.025&&Math.abs(q.ears[0].pitch)>.005))
assert.ok(N.every(q=>!q.bag.roll&&!q.cheekSide))
assert.ok(settling(N,30).pass)
}
assert.throws(()=>compile({...ep,secondaryMotion:'yes'}),/secondaryMotion/)
assert.throws(()=>compile({...ep,design:'round',locomotion:{},shots:[shot('a',0,2,{actors:[{who,keys:[]}]})]}),/compact/)
assert.throws(()=>compile({...ep,shots:[{...ep.shots[0],windKeys:[[0,5]]}]}),/windKeys/)
assert.ok(boundary(S,C.map(a=>a.secondary),54).pass)
const reset=structuredClone(C.map(a=>a.secondary));reset[54].ears[0].pitch=0;reset[54].bag.q=0
assert.equal(boundary(S,reset,54).pass,false,'artificial cut reset must be detected')
assert.ok(settling(S,105).pass)
const growing=structuredClone(S)
for(let f=122;f<growing.length;f++)growing[f].ears[0].pitch=(f-122)/160
assert.equal(settling(growing,105).pass,false,'growing amplitude must be detected')
const control={};for(let i=0;i<110;i++)oscillator(control,'x',i<8?1:0,2,.5,.2)
assert.ok(Math.abs(control.x.x)<.0001)
}
console.log('PASS legacy and follow: per-part bounds, grip, head turn, no cut reset, legacy pose, random access, variant and settling')
