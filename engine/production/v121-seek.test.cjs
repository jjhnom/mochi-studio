// V12.1 seek regressions found in EP.11 (review10 seek: a frame drawn again after other frames must be identical).
// 1. 팔짱 (folded arms) added to the arm's z every draw and nothing set z back, so each draw pushed the paws further
//    forward (stage.js now sets z every frame). 2. The head gap read the cloth surface's stale vertices past its draw
//    range (interaction/drawn.test.cjs covers the rule). Here: the real renderer, a folded-arms frame of a speaking
//    bear next to mochi (head gap and cloth active), drawn fresh, again, after a later frame and after an earlier one.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {direct}=require('./direct.cjs'),{compile}=require('../timeline.cjs')
const s={title:'팔짱',episode:219,seconds:8,studioVersion:10,seed:1111,set:'office_day',
 lines:[{who:'모찌',text:'안녕하세요!',emotion:'억지 미소'},{who:'부장',text:'컷. 너무 신났어요./출근이잖아요.',emotion:'짜증',gesture:'팔짱'}]}
const ep=direct(s,s.lines.map(l=>({...l,duration:2.2})),[],8)
const shot=ep.shots[1],fold=shot.performance.events.find(e=>e.name==='팔짱')
assert.ok(fold,'the bear line folds its arms')
const plan=compile({...ep,size:[270,480]})
const f=Math.round((shot.start+fold.start+1.2)*30)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[require('path').join(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(p=>window.setup(p,[]),plan)
  const frame=i=>page.evaluate(n=>window.frame(n),i)
  const first=await frame(f)
  assert.ok(first===await frame(f),'the same folded-arms frame drawn twice differs')
  for(const g of [f+20,f+1,f-1])await frame(g)
  assert.ok(first===await frame(f),'a folded-arms frame depends on the frames drawn before it')
  await frame(10)
  assert.ok(first===await frame(f),'a frame of the first line changes the folded-arms frame')
  // Return from a walking turn to a stationary pose. A stale hip roll can
  // affect the trousers even when the final foot transforms compare equal.
  const actor={who:'mochi',carry:'backpack',keys:[[0,{x:0,z:0,pose:'stand',turn:0}],[.4,{turn:0}],[.8,{turn:45}]]}
  const walking=compile({fps:30,size:[270,480],design:'v4',motion:'spring',secondaryMotion:'follow',
   locomotion:{walk:{who:'mochi',walk:true,path:[[-.58,.6],[.58,-1.5]],keys:[[0,0],[2.65,0],[3.3,.35],[4.75,2.05],[5.4,Math.hypot(1.16,2.1)]],face:[[0,-118],[2.65,-118],[3.35,0]]}},
   shots:[{id:'stand',start:0,dur:2,set:'office_day',actors:[actor]},
    {id:'turn',start:2,dur:4,set:'office_day',actors:[{who:'mochi',locomotion:'walk',carry:'backpack',
     acting:true,emotion:'설렘',intensity:.8,keys:[[0,{pose:'stand'}]]}]}]})
  const voice={who:'mochi',first:20,start:20/30,lip:true,levels:[.4,.5,.4]}
  await page.evaluate(([p,v])=>window.setup(p,[v]),[walking,voice])
  await page.evaluate(()=>{window.probeActor=(_,m)=>{window.sway=m.cheeks.sway.value;window.actor=m}})
  const still=await frame(18)
  assert.ok(Math.abs(await page.evaluate(()=>window.sway))>.1,'turn should move soft cheeks')
  await frame(21)
  assert.equal(await page.evaluate(()=>window.sway),0,'spoken mouth takes priority')
  const turning=await frame(82)
  assert.ok(still===await frame(18),'standing frame changed after walk')
  assert.ok(turning===await frame(82),'walk changed after seek')
  // The excited arm curl must leave room for straps before, during and after travel.
  for(const i of [77,82,92,106,115,126,138,152,166]){
   await frame(i)
   const gap=await page.evaluate(()=>window.actor.pack.straps().arm)
   assert.ok(gap>0,`backpack strap intersects arm at frame ${i}: ${gap}`)
  }
 }finally{await browser.close()}
 console.log('PASS seek: folded arms, head gap, turn to stand and cheek speech priority')
})().catch(e=>{console.error(e);process.exit(1)})
