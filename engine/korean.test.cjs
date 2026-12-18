const {decode,articulate}=require('./korean.cjs')
const assert=require('node:assert/strict')
const ep=require('../episodes/ep01.json')
const {mix}=require('./mix.cjs')
const {voices}=mix(ep,__dirname+"/../episodes",require("./timeline.cjs").compile(ep).count)
for(const ch of '마바빠파')assert.ok(decode(ch).seal)
for(const ch of '김밥앞')assert.ok(decode(ch).endSeal)
assert.ok(decode('아').shape[0]>decode('이').shape[0])
assert.ok(decode('우').shape[1]<decode('이').shape[1])
assert.ok(decode('오').shape[2]>.8)
const test=Array(30).fill(.72)
const span={spoken:'아무',syllables:[[0,.5,'아'],[.5,1,'무']]}
assert.equal(articulate(span,test,0)[15].part,0)
assert.equal(articulate({...span,lip:false},test,0),null)
assert.equal(articulate({inner:true,spoken:'아'},test,0),null)
assert.equal(articulate({},test,0),null)
test.fill(null,10,20)
const auto=articulate({spoken:'오이'},test,.02)
assert.ok(auto[6].round>.8&&auto[24].width>1.2)
assert.ok(auto.slice(10,20).every(f=>!f.part))
for(let i=0;i<6;i++){
 const v=voices[i],mouth=v.mouth
 assert.equal(mouth.length,v.levels.length)
 assert.ok(mouth.every(m=>Number.isFinite(m.part)&&m.part<=1&&m.part>=0))
 for(const [a,b,c] of ep.voices[i].syllables){
  const controls=mouth.filter((m,f)=>{
   const t=(v.first+f+.5)/30-v.start
   return a<=t&&t<b&&m.ch===c
  })
  assert.ok(controls.some(m=>m.part>.08),'Opening '+c)
  if(decode(c).seal)assert.equal(controls[0].part,0)
  if(decode(c).endSeal)assert.equal(controls.at(-1).part,0)
 }
}
assert.ok(voices.slice(6).every(v=>v.mouth===null))
console.log('Korean vowels, bilabials, pauses, inner voice and timed syllables passed')
