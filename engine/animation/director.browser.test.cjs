// End-to-end camera checks: an intentionally hidden subject, a bad manual crop,
// a valid automatic push, then a manual shot rendered before and after lens shifts.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {compile}=require('../timeline.cjs')
const actor=(who,x,z)=>({who,keys:[[0,{x,z,pose:'stand'}]]})
const fixed=(x,director)=>({keys:[[0,{x,z:0,height:1.9,eyeY:1.9,dist:5.6}]],director})
const cast=[actor('mochi',0,0)]
const shots=[
 [cast,fixed(0,false)],
 [[actor('mochi',0,-.9),actor('bear',0,1.2)],fixed(0,{mode:'frame',subject:'mochi'})],
 [cast,fixed(4,{mode:'frame',subject:'mochi'})],
 [cast,undefined],
 [[actor('mochi',.9,0),actor('bear',-1.2,0)],{director:{mode:'shoulder',subject:'mochi',partner:'bear',rack:{from:'bear',to:'mochi',start:0,end:.8}}}],
 [cast,{director:{mode:'push',margin:.37,dist:3}}]
].map(([actors,camera],i)=>({id:'case'+i,set:'office_day',start:i,dur:1,actors,camera}))
async function run(){
 const plan=compile({fps:30,size:[360,640],director:true,design:'v4',shots})
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[require.resolve('../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(p=>window.setup(p,[]),plan)
  const get=f=>page.evaluate(i=>{let log=null;window.inspectCamera=x=>log=x;const image=window.frame(i);return {image,log}},f)
  const before=await get(0)
  assert.equal(before.log,null)
  const blocked=(await get(30)).log.samples[0]
  assert.ok(blocked.inside&&blocked.blocked)
  const outside=(await get(60)).log.samples[0]
  assert.ok(!outside.inside&&outside.blocked===null)
  const a=await get(90),z=await get(119)
  assert.ok(a.log.depth>z.log.depth)
  const first=await get(120),last=await get(148)
  assert.equal(first.log.depth,first.log.distances[0]);assert.equal(last.log.depth,last.log.distances[1])
  assert.ok(Math.abs(first.log.depth-last.log.depth)>.2)
  assert.equal((await get(90)).image===a.image,true)
  await get(150)
  assert.equal((await get(0)).image===before.image,true)
  assert.deepEqual(errors,[])
  console.log('PASS V9.3 browser occlusion, margin, focus depth, seek and legacy frame')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
