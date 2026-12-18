const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {distance,presets}=require('./film.cjs')
const actors=['bear','mochi'].map((who,i)=>({who,emotion:i?'슬픔':'행복',keys:[[0,{x:i?1:-1,z:i?1:-1}]]}))
const voices=[{who:'bear',start:.15},{who:'mochi',start:.45,inner:true},{who:'mochi',start:.53,lip:false},{who:'mochi',start:1}]
const shot={id:'test',start:0,dur:3,set:'atrium_day',actors,camera:{keys:[[0,{dist:9,height:1.6}]]}}
const script={fps:30,size:[360,640],design:'v4',shots:[shot],voices}
const plan=(film,overrides={})=>compile({...script,film,shots:[{...shot,...overrides}]})
const camera=(p,f)=>state(p.shots[0],f,[]).project.camera
const sample=(p,f)=>camera(p,f).film
const a=plan({pullTime:.6})
assert.deepEqual(sample(a,30).weights,{bear:1})
assert.deepEqual(sample(a,48).weights,{mochi:1})
assert.equal(sample(a,25).preset,'daylight')
assert.ok(sample(a,24).tint>sample(a,74).tint)
assert.ok(Math.abs(sample(a,39).weights.mochi-.5)<1e-8)
for(let f=30;f<48;f++)assert.ok((sample(a,f).weights.mochi??0)<=(sample(a,f+1).weights.mochi??0))
assert.equal(distance(4,12,.5),6)
assert.equal(distance(4,12,0),4)
assert.equal(distance(4,12,1),12)
const again=plan({pullTime:.6})
for(let f=89;f>=0;f--)assert.deepEqual(camera(a,f),camera(again,f))
assert.equal(sample(plan({autoFocus:false}),51).weights,null)
assert.equal(sample(plan(true,{camera:{keys:[[0,{focusZ:.5}]]}}),51).weights,null)
const rack={from:'bear',to:'mochi',start:.6,end:1.6}
for(const director of [{focus:'bear'},{rack}]){
 const manual=plan(true,{camera:{...shot.camera,director}})
 assert.equal(sample(manual,39).weights,null)
 assert.deepEqual(camera(manual,39).director.focus,director.focus)
}
assert.equal(sample(plan(true,{film:false}),10),undefined)
assert.deepEqual(plan(false),compile(script))
for(const preset of Object.keys(presets))assert.equal(sample(plan({preset,mood:false}),5).tint,presets[preset][0])
for(const v of [1,'sun',{preset:'other'},{tint:1.1},{side:0},{windowLight:NaN},{bloom:-.1},{pullTime:0},{mood:'yes'}])assert.throws(()=>plan(v),/film/)
console.log('PASS V9.8 lens interpolation, actor priority, emotion, presets, legacy defaults, seek and manual overrides')