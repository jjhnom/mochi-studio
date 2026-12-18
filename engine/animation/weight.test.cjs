const assert=require('node:assert/strict')
const loco=require('./locomotion.cjs')
const measure=require('./weight-review.cjs')
const {direct}=require('../production/direct.cjs')
const {runTrack}=require('../production/studio10.cjs')
const sample=require('../../docs/V10.2-예시대본.json')
const run=s=>direct(s,s.lines.map(l=>({...l,duration:l.action==='eat'?3.4:2.2})),[],8)
const off=run(sample),enabled={...sample,weightShift:true}
assert.deepEqual(run({...sample,weightShift:false}).locomotion,off.locomotion)
assert.deepEqual(run({...enabled,lines:sample.lines.map(l=>({...l,weightShift:false}))}).locomotion,off.locomotion)
assert.equal(Object.values(run(enabled).locomotion)[0].weight.version,11)
assert.throws(()=>run({...sample,weightShift:'false'}),/weightShift/)
assert.deepEqual(runTrack('fox',[1,0,0],0,'weight'),runTrack('fox',[1,0,0],0))
const cadence=[],brake=[]
for(const who of ['bear','mochi','kongi']){
 const pair=[]
 for(const sign of [-1,1]){
  const t=runTrack(who,[sign,.2,0],1,'weight')
  loco.validateTrack('entry',t)
  const plan=loco.bake(t,100),f=plan.frames
  pair.push(f)
  assert.equal(plan.brake.rootStop,3)
  assert.ok(plan.brake.feetStop<3)
  assert.ok(f.every((p,i)=>p.speed>=-1e-8&&(!i||p.s>=f[i-1].s)))
  assert.ok(Math.abs(f[90].x-sign)<1e-6&&Math.abs(f[90].yaw)<1e-6)
  assert.ok(Math.abs(f[98].lean)<.06)
  assert.ok(f.every(p=>p.dip>-.36*plan.leg*plan.scale))
  const sparse={...t,frames:100}
  for(const i of [99,81,30,0,70,89,54])assert.deepEqual(loco.sample(sparse,i),f[i])
  const log=f.slice(30).map(p=>({root:[p.x,0,p.z],pelvis:[p.x,p.dip,p.z],lean:p.lean,
    feet:p.feet.map(a=>({ankle:[a.x,a.y,a.z],sole:0}))}))
  assert.ok(measure(plan,log,t,30).pass)
  log.at(-2).feet[0].ankle[0]+=.01
  assert.equal(measure(plan,log,t,30).pass,false)
  assert.equal(measure(plan,[],t,30).pass,false)
 }
 assert.ok(pair[0].every((r,i)=>Math.abs(r.x+pair[1][i].x)<1e-7))
 cadence.push(pair[0][65].phase)
 brake.push(pair[0].findIndex(r=>r.feet[0].skid))
}
for(const seq of [cadence,brake])assert.ok(seq[0]<seq[1]&&seq[1]<seq[2])
console.log('V11 weight, mirrored stop, short recovery, seek, ankle failure detection PASS')
