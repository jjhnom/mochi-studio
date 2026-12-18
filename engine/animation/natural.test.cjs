// V11.8 naturalMotion: on by default (2026-12-16), false keeps the old motion, smooth through keys, gestures settle, eyes hold then jump,
// pure in time (seek), and the motion review counts stop-start hitches.
const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {direct}=require('../production/direct.cjs')
const natural=require('./natural.cjs')
const review=require('./motion-review.cjs')
const example=require('../../docs/V10.3-예시대본.json')
const takes=example.lines.map(l=>({...l,duration:2.2}))
const run=s=>compile(direct(s,takes,[],8))
// Everything the stage reads from an actor, per frame.
const dump=(plan,order)=>{
 const frames=order??[...Array(plan.count).keys()]
 return frames.map(f=>{const shot=plan.shots.find(s=>s.end>f);return JSON.stringify(state(shot,f,[]).project.actors.map(a=>({who:a.who,keys:a.keys,beat:a.beat,motion:a.motion,x:a.x,z:a.z})))})
}
const base=run(example),off=run({...example,naturalMotion:false}),on=run({...example,naturalMotion:true})
const onFrames=dump(on)
assert.deepEqual(dump(base),onFrames,'on unless a script says false')
assert.ok(!JSON.stringify(off).includes('naturalMotion'),'false: nothing marked, old motion')
assert.notDeepEqual(dump(off),onFrames,'naturalMotion:false changes the motion back')
// Seek: reverse order gives the same frames.
const rev=[...Array(on.count).keys()].reverse()
assert.deepEqual(dump(on,rev).reverse(),onFrames,'random access')

// Keys: velocity runs through a middle key (no stop), never overshoots, ends at rest.
{
 const shot={id:'k',start:0,dur:3,set:'office_day',actors:[{who:'mochi',keys:[[0,{turn:0}],[1,{turn:20}],[2,{turn:40}],[3,{turn:40}]]}]}
 const mk=n=>compile({fps:30,size:[90,160],design:'v4',naturalMotion:n,shots:[shot]})
 const turnAt=(p,t)=>{const f=Math.round(t*30);return state(p.shots[0],f,[]).project.actors[0].keys[1][3]}
 const speed=(p,t)=>(turnAt(p,t+1/30)-turnAt(p,t-1/30))*15
 const old=mk(false),nat=mk(true)
 assert.ok(Math.abs(speed(old,1))<3,'old: turn stops at the key')
 assert.ok(speed(nat,1)>12,'natural: turn keeps moving through the key')
 for(let f=0;f<=90;f++){const v=turnAt(nat,f/30);assert.ok(v>=-1e-9&&v<=40+1e-9,'no overshoot '+v)}
 assert.ok(Math.abs(speed(nat,2.97))<2,'eases into the last key')
 assert.throws(()=>compile({fps:30,size:[90,160],design:'v4',naturalMotion:'yes',shots:[shot]}),/naturalMotion/)
 assert.throws(()=>direct({...example,naturalMotion:1},takes,[],8),/naturalMotion/)
}
// Slopes keep plateaus flat and leave a single key alone.
assert.deepEqual(natural.slopes([[0,5]]),[[0,5]])
assert.deepEqual(natural.slopes([[0,0],[1,10],[2,10]]).map(k=>k[2]),[0,0,0])

// Gesture envelope: starts and ends at 0, settles with at most 7 % overshoot, no frame-to-frame jump.
{
 const e={start:0,length:1.2,channels:{raise:1}},{attack,release}=natural.timing(e)
 assert.ok(attack>.31&&release>.31,'a big move enters and leaves slower than the old 0.31 s')
 const a=[];for(let f=0;f<=36;f++){const t=f/30;a.push(t<=0||t>=e.length?0:natural.enter(t,attack)*natural.release((e.length-t)/release))}
 assert.equal(a[0],0);assert.equal(a.at(-1),0)
 assert.ok(Math.max(...a)>1.01&&Math.max(...a)<=1.04,'small overshoot '+Math.max(...a))
 // A short planned accent keeps the old curve (no overshoot, no extra jerk).
 assert.equal(natural.enter(.115,.23),.5)
 for(let i=1;i<a.length;i++)assert.ok(Math.abs(a[i]-a[i-1])<.2,'smooth entry at '+i)
 assert.ok(natural.timing({start:0,length:.6,channels:{nod:1}}).attack<attack,'a nod is quicker')
 assert.equal(natural.timing({start:0,length:1,attack:.23,channels:{raise:1}}).attack,.23,'a planned accent keeps its timing')
 // Crossing gestures: union is continuous and never below the larger weight.
 for(let x=0;x<=1;x+=.05){const u=natural.union(x,1-x);assert.ok(u>=Math.max(x,1-x)-1e-12&&u<=1.19*Math.max(x,1-x))}
}
// Eyes: hold most of the time, then move in a few frames; idle signals stay in their old ranges.
{
 let moving=0,prev=natural.saccade(0,4)
 for(let f=1;f<600;f++){const v=natural.saccade(f/30,4);if(Math.abs(v-prev)>.008)moving++;assert.ok(Math.abs(v-prev)<.12);prev=v}
 assert.ok(moving>5&&moving<600*.25,'eyes hold between saccades: '+moving)
 for(let t=0;t<30;t+=.05){assert.ok(Math.abs(natural.breath(t,2))<=1.01);assert.ok(Math.abs(natural.drift(t,2))<=1.01)}
 // About 17-21 breaths a minute: count upward zero crossings over a minute.
 let n=0;for(let t=.01;t<60;t+=.01)if(natural.breath(t-.01,1)<0&&natural.breath(t,1)>=0)n++
 assert.ok(n>=15&&n<=23,'breaths per minute '+n)
}
// Motion review: a stop-start turn counts as a hitch, a smooth one does not; cuts are never differenced.
{
 const q=deg=>{const r=deg*Math.PI/360;return [0,Math.sin(r),0,Math.cos(r)]}
 const rows=(fn,shotAt=999)=>[...Array(60).keys()].map(f=>({f,shot:f<shotAt?0:1,actors:{mochi:{head:q(fn(f)),body:q(0),paws:[[0,0,0],[0,0,0]]}}}))
 const ease=u=>u*u*(3-2*u)
 const stops=review.measure(rows(f=>f<30?20*ease(f/30):20+20*ease((f-30)/30)))
 const flow=review.measure(rows(f=>40*ease(f/60)))
 assert.ok(stops.actors.mochi.head.hitches>=1,'stop at a key is a hitch')
 assert.equal(flow.actors.mochi.head.hitches,0,'smooth turn has none')
 const cut=review.measure(rows(f=>f<30?0:90,30))
 assert.ok(cut.actors.mochi.head.speedP95<.01,'a cut is not motion')
 const v=review.rotationVector(q(0),q(10));assert.ok(Math.abs(v[1]-10)<1e-9)
}
// Layering: an overshooting gesture never gives a busy weight above 1, and arm-owning gestures make the emotion arm
// pose yield only with naturalMotion on (the old rule, V11.7 hand gestures only, stays when off).
{
 const code=require('esbuild').buildSync({entryPoints:[require('path').join(__dirname,'../performance.js')],bundle:true,format:'cjs',write:false}).outputFiles[0].text
 const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports)
 const {handBusy,armBusy}=mod.exports
 assert.equal(handBusy({point:1.03,natural:true}),1)
 assert.equal(handBusy({point:1.03}),1.03,'off: unchanged')
 assert.equal(armBusy({fold:1}),0,'off: folded arms do not hold back the emotion pose (old rule)')
 assert.equal(armBusy({fold:1.03,natural:true}),1)
 assert.equal(armBusy({wave:.4,natural:true}),.4)
 assert.equal(armBusy({beatHand:1,natural:true}),0,'a beat hand stays additive')
}
// Run camera: tracked from the runner's front three-quarter side only when on; an explicit orbit is kept.
{
 const run=require('../../docs/V11.0-예시대본.json'),rt=run.lines.map(l=>({...l,duration:2.2}))
 const tracks=p=>p.shots.filter(s=>s.director?.mode==='track'&&s.players.some(a=>a.loco))
 const off=tracks(compile(direct({...run,naturalMotion:false},rt,[],8))),on=tracks(compile(direct(run,rt,[],8)))
 assert.ok(off.length&&off.every(s=>s.director.orbit==null),'off: square to the path, as before')
 for(const s of on){
  const pl=s.players.find(a=>a.loco),[a,b]=[pl.loco.path[0],pl.loco.path.at(-1)],dx=b[0]-a[0]
  assert.ok(Math.abs(s.director.orbit)<=35&&Math.sign(s.director.orbit||0)===Math.sign(Math.round(dx*100)/100||0),'toward where the runner heads')
 }
}
// Every episode by default (user decision); a script or a line can still say false.
{
 const flagged=p=>p.shots.some(s=>s.players.some(a=>a.naturalMotion))
 assert.ok(flagged(run({...example,episode:3})),'an early episode is on too')
 assert.ok(!flagged(run({...example,naturalMotion:false})),'false turns it off')
 const mixed=structuredClone(example);mixed.lines[0].naturalMotion=false
 const m=run(mixed);assert.ok(!m.shots[0].players.some(a=>a.naturalMotion)&&m.shots.slice(1).some(s=>s.players.some(a=>a.naturalMotion)),'a line can turn it off')
}
console.log('PASS V11.8 naturalMotion: default on, false restores, seek, key flow, gesture settle, saccades, breath rate, motion review')
