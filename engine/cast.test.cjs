const assert=require('node:assert/strict')
const {compile,state}=require('./timeline.cjs')
const {chromium}=require('playwright-core')
const demo=require('./fixtures/episode.json'),features=require('./fixtures/features.json')
const plan=compile(demo),shot=plan.shots[0]
assert.equal(plan.count,120)
for(const who of ['bear','kongi']){
 const voices=[{who,start:0,first:0,levels:[.77]}]
 const [b,k]=state(shot,0,voices).project.actors
 assert.equal(b.rig.part,who==='bear' ? .77:.03)
 assert.equal(k.rig.part,who==='kongi' ? .77:.02)
}
const duplicate=structuredClone(demo)
duplicate.shots[0].actors[1].who='bear'
assert.throws(()=>compile(duplicate),/duplicate actor/)
const night=compile(features).shots[0]
const at=f=>state(night,f,[]).project
assert.equal(at(27).props[1].n,6.5)
assert.equal(at(55).actors[0].weights.sit_desk,1)
assert.ok(Math.abs(at(45).actors[0].weights.slump-.5)<1e-6)
async function seek(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const src=require('esbuild').buildSync({entryPoints:['episode.js'],bundle:true,write:false,loader:{'.png':'dataurl'}})
  await page.addScriptTag({content:src.outputFiles[0].text})
  const ep=compile({...features,size:[270,480]})
  await page.evaluate(p=>window.setup(p,[]),ep)
  const frame=i=>page.evaluate(n=>window.frame(n),i)
  const direct=await frame(76)
  await frame(74);await frame(75)
  assert.ok(direct===await frame(76),'Sequential whip differs from direct seek')
  await frame(180)
  assert.ok(direct===await frame(76),'Backward seek changes whip')
  console.log('Cast, speech isolation, props, pose blending and whip seek passed')
 }finally{await browser.close()}
}
seek().catch(e=>{console.error(e);process.exitCode=1})

