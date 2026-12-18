const assert=require('node:assert/strict')
const daily=require('./daily.cjs')
const {compile}=require('../timeline.cjs')
const test=interactions=>compile({fps:30,size:[540,960],shots:[{id:'room',start:0,dur:4,set:'office_day',actors:['mochi','bear'].map(who=>({who,keys:[[0,{x:0}]]}))}],interactions})
const stick={type:'stick',t0:1,t1:2.9,times:{contact:1.8,release:2.3}}
const press=t=>daily.stickPhase(stick,t)
assert.ok(press(1.2).focus>press(1.2).reach)
assert.equal(press(1.7).held,true)
for(const t of [1.8,2.1,2.299,2.3]){
 assert.equal(press(t).held,false)
 assert.equal(press(t).press,1)
 assert.equal(press(t).reach,1)
}
assert.ok(press(2.38).press<1&&press(2.38).reach===1)
assert.equal(press(2.9).reach,0)
const job={type:'drink',who:'mochi',t0:0,t1:2}
for(const type of daily.types){
 const x={...job,type,...(daily.paired.includes(type)?{partner:'bear'}:{})}
 assert.equal(test([x]).shots[0].interactions[0].type,type)
 assert.equal(daily.phase(x,0).reach,0)
 assert.equal(daily.phase(x,2).reach,0)
 const p=daily.phase(x,1)
 assert.equal(p.hold,1)
 for(let i=p.count-1;i>=0;i--){
  const t=2*(.19+.64*(i+.5)/p.count)
  const beat=daily.phase(x,t)
  assert.equal(beat.hit,i)
  assert.ok(beat.pulse>.9999)
  assert.equal(beat.reach,1)
 }
 assert.deepEqual(p,daily.phase(x,1))
}
for(const bad of [{t1:.3},{hand:'both'},{count:0},{desk:[0,0]},{type:'pat'},{type:'hug',partner:'mochi'},{type:'phone',message:4}])assert.throws(()=>test([{...job,...bad}]))
assert.throws(()=>test([job,{...job,type:'mouse'}]),/Overlapping/)
assert.throws(()=>test([job,{...job,type:'pat',who:'bear',partner:'mochi'}]),/Overlapping/)
test([job,{...job,type:'phone',t0:2,t1:4}])
const atRest={eyes:0,lift:0,head:0}
assert.deepEqual(daily.phonePhase(0),atRest)
assert.deepEqual(daily.phonePhase(1),atRest)
assert.ok(daily.phonePhase(.06).eyes>0)
assert.equal(daily.phonePhase(.06).lift,0)
assert.ok(daily.phonePhase(.15).lift>0)
assert.equal(daily.phonePhase(.15).head,0)
assert.deepEqual(daily.phonePhase(.5),{eyes:1,lift:1,head:1})
assert.ok(daily.phonePhase(.95).lift>0)
assert.equal(daily.phonePhase(.99).eyes,0)
// Returning to a partner must not wait for the next cut.
const focus=u=>daily.phonePhase(u,true)
assert.deepEqual(focus(0),{...atRest,torso:0})
assert.deepEqual(focus(1),{...atRest,torso:0})
assert.deepEqual(focus(.5),{eyes:1,lift:1,head:1,torso:1})
assert.ok(focus(.68).eyes<1&&focus(.68).head===1)
assert.ok(focus(.75).head<1&&focus(.75).torso===1)
assert.ok(focus(.84).torso<1&&focus(.84).head>0&&focus(.84).eyes===0)
for(let i=0;i<=100;i++)assert.equal(focus(i/100).lift,daily.phonePhase(i/100).lift)
console.log('V9.4 daily interactions PASS')
