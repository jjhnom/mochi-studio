const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {profiles}=require('./emotion.cjs')
const script=(actors,extra={})=>({fps:30,size:[540,960],seed:51,design:'v4',...extra,
 shots:actors.map((a,i)=>({id:'s'+i,start:2*i,dur:2,set:'office_day',
  actors:[{who:'mochi',keys:[[0,{turn:0}],[1,{turn:19}]],...a}]}))})
const get=(p,f,v=[])=>state(p.shots.find(s=>s.end>f),f,v).project.actors[0]
const names=Object.keys(profiles)
assert.equal(names.length,12)
const ep=script(names.map(emotion=>({emotion})))
const p=compile(ep),other=compile(ep)
assert.equal(p.count,12*60)
for(let f=p.count-1;f>=0;f--){
 const a=get(p,f).emotion
 assert.deepEqual(a,get(other,f).emotion)
 assert.ok(Object.values(a).every(v=>typeof v==='boolean'||Number.isFinite(v)))
 assert.ok(a.blink>=0&&a.blink<=1)
}
assert.equal(new Set(p.shots.map(s=>JSON.stringify(s.players[0].expression[32]))).size,12)
const sad=compile(script([{emotion:'슬픔'},{emotion:'안도'},{emotion:'기쁨',resetEmotion:true}]))
assert.equal(get(sad,60).emotion.mood,get(sad,59).emotion.mood)
assert.ok(get(sad,83).emotion.mood>0)
assert.equal(get(sad,120).emotion.mood,0)
const idle=compile(script([{}]))
assert.equal(get(idle,18).emotion,undefined)
assert.throws(()=>compile(script([{emotion:'unknown'}])),/Unknown emotion/)
for(const opt of [{intensity:-1},{intensity:1.2},{wind:2},{physics:1}])assert.throws(()=>compile(script([opt])),/Invalid/)
const fixed=compile(script([{emotion:'기쁨',physics:false}]))
assert.ok(fixed.shots[0].players[0].expression.every(e=>!e.sway&&!e.tip&&!e.swing&&!e.flutter&&!e.soft))
const blink=compile(script([{emotion:'당황',keys:[[0,{closed:1}]]}]))
assert.equal(get(blink,28).rig.blink,0)
const voice=[{who:'mochi',first:0,start:0,levels:Array(60).fill(.314)}]
assert.equal(get(p,25,voice).rig.part,.314)
assert.equal(get(p,25,[{...voice[0],lip:false}]).speaking,false)
assert.equal(get(p,25,[{...voice[0],lip:false}]).rig.part,0)
const turn=p.shots[0].players[0].expression
assert.ok(Math.abs(turn[31].sway)>.001&&Math.abs(turn[59].sway)<.001)
assert.ok(turn.some(e=>Math.abs(e.tip)>.01))
const loco={jump:{who:'mochi',path:[[0,0],[4,0]],keys:[[0,0],[1.8,2]],hops:[{t:.7,air:.4,height:.3}]}}
const walk=o=>compile(script([{locomotion:'jump',keys:[],...o}],{locomotion:loco}))
const a=walk({physics:true}),b=walk({})
for(let i=0;i<60;i++)assert.deepEqual(get(a,i).loco.feet,get(b,i).loco.feet)
assert.ok(a.shots[0].players[0].expression.some(e=>Math.abs(e.soft)>.03))
console.log('PASS 12 emotions, cut memory, seek, voice priority, ear lag, landing and foot targets')
