// V11.7 hand gestures: opt-in vocabulary (point, open palms, head scratch, clasp, cheeks) on top of the old choices.
const assert=require('node:assert/strict')
const {direct}=require('./direct.cjs')
const {perform}=require('../performance.cjs')
const actions=require('./actions.json')
const example=require('../../docs/V10.3-예시대본.json')
const HANDS=['point','scratch','clasp','cheek','open']
const takes=example.lines.map(l=>({...l,duration:2.2}))
const plan=s=>direct(structuredClone(s),takes,[],8)
const events=ep=>ep.shots.map(s=>s.performance.events)
const extra=new Set(Object.values(actions).flatMap(a=>(a.variants??[]).filter(v=>v.extra).map(v=>v.name)))
const base=plan(example),off=plan({...example,handGestures:false}),on=plan({...example,handGestures:true})
// Off (or missing) is the old plan, event for event.
assert.deepEqual(events(off),events(base),'handGestures:false is the old behaviour')
assert.ok(events(base).flat().every(e=>!extra.has(e.variant)&&!HANDS.some(k=>e.channels[k])),'no hand gestures unless asked')
// On: the new gestures appear and the old gesture limits (repeat, cooldown, family window) still hold.
const used=events(on).flat().filter(e=>HANDS.some(k=>e.channels[k]))
assert.ok(used.length>0,'hand gestures chosen when on: '+JSON.stringify(events(on).flat().map(e=>e.label)))
// (No voice envelopes here, so accents are not placed; the other limits are checked as in verify.)
const st=require('./gestures.cjs').summarize(on)
for(const k of ['familyRepeats','familyWindow','variantReuse','timingErrors','consecutiveRepeats','cooldownViolations','overLimit'])assert.equal(st[k],0,k)
assert.ok(st.mostUsed.ratio<=.4)
assert.deepEqual(on.voices,base.voices);assert.deepEqual(on.shots.map(s=>s.camera),base.shots.map(s=>s.camera))
// A line can opt out; quiet lines (a prop in hand) stay quiet.
const mixed=structuredClone({...example,handGestures:true});for(const l of mixed.lines)l.handGestures=false
assert.deepEqual(events(plan(mixed)),events(base),'every line opting out is the old plan')
assert.throws(()=>plan({...example,handGestures:'yes'}),/handGestures/)
// Named in the script, each new gesture plays on its own.
for(const [alias,channel] of [['point','point'],['open','open'],['scratch','scratch'],['clasp','clasp'],['cheek','cheek'],['머리 긁기','scratch']]){
 const t=structuredClone(takes);t[1].gesture=alias
 const e=direct(structuredClone(example),t,[],8).shots[1].performance.events
 assert.ok(e.some(x=>x.channels[channel]>0),alias+' plays')
}
// Runtime: channels default to zero and ramp in and out with the event.
const shot={performance:{speaker:'mochi',enabled:true,revision:71,auto:false,level:'normal',seed:3,events:[{name:'가리키기',channels:{point:1},start:.2,length:1.2}]}}
const at=t=>{const a=[{who:'mochi',keys:[],rig:{},beat:null}];perform(shot,a,{},[],t,Math.round(t*30));return a[0].beat}
assert.equal(at(0).point,0);assert.ok(at(.8).point>.95);assert.equal(at(1.5).point,0)
assert.ok(HANDS.every(k=>at(0)[k]===0),'all hand channels exist at zero')
console.log('PASS V11.7 hand gestures: opt-in parity, line opt-out, limits, explicit names, runtime ramp ('+used.length+' auto)')
