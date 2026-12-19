const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright-core')
const {compile}=require('../timeline.cjs')
const {inspect}=require('./check.cjs')
const ids=['mochi','bear','fox','turtle','otter','kongi']
const ep={design:'v4',size:[360,640],fps:30,seed:123,safeCaptions:true,
 shots:ids.map((who,i)=>({id:'actor'+i,start:i*2,dur:2,set:'office_day',
 camera:{keys:[[0,{dist:7.8,height:1.77}]]},actors:[{who,acting:true,keys:[[0,{x:0,z:0,yaw:0,pose:'stand',part:0}]],emotion:'기쁨'}]})),
 interactions:[{id:'cell',type:'phone',who:'fox',t0:4.1,t1:5.9,shots:['actor2']}]}
const plan=compile(ep)
const voices=ids.map((who,i)=>({who,lip:i!==5,first:i*60,levels:Array(60).fill(.55),mouth:Array(60).fill({part:.6,width:1,round:0,teeth:0})}))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const code=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'entry.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>window.setup(p,v),[plan,voices])
  const sample=f=>page.evaluate(frame=>{const image=window.frame(frame);return {bytes:image.length,cast:window.v14Report}},f)
  const frames=[]
  for(let i=0;i<ids.length;i++){
   const shot=await sample(i*60+30)
   assert.ok(shot.bytes>7000);assert.equal(shot.cast.length,1)
   const row=shot.cast[0]
   assert.equal(row.who,ids[i]);assert.equal(row.part,i===5?0:.6)
   if(i===2)assert.ok(row.phone)
   frames.push({f:i,cast:shot.cast})
  }
  assert.deepEqual((await sample(150)).cast,frames[2].cast)
  assert.deepEqual(errors,[])
  const result=inspect({start:0,end:6,frames},voices.map((v,i)=>({...v,first:i,levels:[.55]})),6)
  assert.deepEqual(result.speakingFrames,[1,1,1,1,1,0])
  console.log('V14 six rigs, mouth gating, inner, phone, wrist, seek OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
