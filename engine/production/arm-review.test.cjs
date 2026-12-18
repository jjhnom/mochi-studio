const assert=require('node:assert/strict'),path=require('node:path')
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild')
const {compile}=require('../timeline.cjs')
const {targets,summarize}=require('./arm-review.cjs')
const {planGestures}=require('./gestures.cjs')

function folds(first,second,newScene=false,version=8){
 const lines=[{gesture:first},{gesture:second,newScene}].map(l=>({...l,text:'잠깐.',duration:1.5}))
 const ep={version,shots:lines.map((l,i)=>({id:'s'+i,set:'office_day',emotion:'짜증',start:2*i,dur:2})),
  voices:lines.map((l,i)=>({who:'fox',start:2*i+.2}))}
 planGestures(ep,{lines},lines)
 return ep.shots.map(s=>s.performance.events.some(e=>e.channels.fold>0))
}
assert.deepEqual(folds('auto','팔짱'),[false,true])
assert.deepEqual(folds('auto','cross'),[false,true])
assert.deepEqual(folds('팔짱','팔짱'),[true,true])
assert.deepEqual(folds('auto','팔짱',true),[false,true])
for(const version of [6,7.1,8]){
 assert.deepEqual(folds(undefined,undefined,false,version),[false,false])
 assert.deepEqual(folds(true,'auto',true,version),[false,false])
 assert.deepEqual(folds(['cross'],'팔짱',false,version),[true,true])
}
assert.equal(summarize(new Map(),new Map()).pass,null)

const cast=['mochi','kongi','otter','bear','fox','turtle']
const events=[{channels:{fold:1},name:'팔짱',start:.033,length:1.9}]
const plan=compile({design:'v4',fps:30,size:[180,320],shots:[{
 id:'a',set:'office_day',start:0,dur:2,
 actors:cast.map((who,i)=>({who,keys:[[0,{x:i*3,pose:'stand'}]]})),
 camera:{keys:[[0,{dist:6,height:1.8}]]},
 performance:{enabled:true,speaker:'fox',seed:6,events,listeners:Object.fromEntries(cast.map(who=>[who,events]))}
}]})
const code=buildSync({entryPoints:[path.join(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
async function scan(design){
 plan.shots[0].design=design
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:code})
  await page.evaluate(p=>window.setup(p,[]),plan)
  const rows=new Map(await page.evaluate(()=>{
   let arms,wrists
   window.probeActor=(who,m)=>{
    wrists[who]=m.side.map(({wrist,armSolids})=>({
     angle:wrist.rotation.x,offset:wrist.position.length(),stretch:wrist.scale.y,
     pawOnly:armSolids[0].parent!==wrist&&armSolids.slice(1).every(o=>o.parent===wrist)
    }))
   }
   window.inspectArms=(who,obj)=>arms[who]=obj
   return Array.from({length:60},(_,i)=>{
    const f=(i*17)%60
    arms={};wrists={}
    window.frame(f)
    return [f,{arms,wrists}]
   })
  }))
  const budget=targets(plan),report=summarize(budget,rows)
  assert.equal(report.pass,true,JSON.stringify(report.failures.slice(0,4)))
  for(const who of cast)assert.equal(report.stats[who].crossed.measured,57)
  for(const who of ['turtle','fox','bear'])assert.equal(report.stats[who].tie.measured,57)
  assert.equal(report.stats.turtle.shell.measured,60)
  for(const who of cast){
   const stats=report.stats[who]
   assert(rows.get(30).wrists[who].every(w=>w.pawOnly&&w.angle<-.10))
   for(const f of [0,59])assert(rows.get(f).wrists[who].every(w=>
    w.angle===0&&w.offset===0&&w.stretch===1),'wrist did not reset after seeking')
   assert(stats.inward.min>.10&&stats.elbowWidth.max<1,'fold no longer tucked')

   for(const key of ['outerGap','innerGap','inward','elbowWidth','heightGap','step','stepChange'])
    assert(stats[key].measured>0,who+' '+key)
  }
  // A small air gap fails even without penetration. Pulling the paws apart
  // vertically and sideways or breaking the wrist path must also fail.
  const altered=structuredClone(rows)
  const pose=altered.get(30).arms.fox
  Object.assign(pose,{outerGap:.06,innerGap:.05,heightGap:.35,inward:-.01,elbowWidth:1.4})
  pose.paws[0][0]+=.35
  const gaps=summarize(budget,altered)
  assert.equal(gaps.pass,false)
  assert.deepEqual(gaps.failures.filter(x=>x.frame===30).map(x=>x.key).sort(),
   ['elbowWidth','heightGap','innerGap','inward','outerGap','step','stepChange'])
  rows.get(2).arms.fox.crossed=.99
  rows.get(3).arms.bear.tie=.5
  rows.get(4).arms.turtle.shell=.95
  delete rows.get(5).arms.otter
  const bad=summarize(budget,rows)
  assert.equal(bad.pass,false)
  assert.deepEqual(bad.failures.map(x=>[x.frame,x.key]),[
   [2,'crossed'],[3,'tie'],[4,'shell'],[5,'crossed'],[5,'step'],[5,'stepChange'],
   [6,'step'],[6,'stepChange'],[7,'stepChange']])
  assert.equal(bad.stats.otter.crossed.missing,1)
  console.log(design,'arm review passed: six rigs, manual folds, scene boundaries, overlap, proximity, path and missing data')
 }finally{await browser.close()}
}
scan('v4').then(()=>scan('soft')).catch(e=>{console.error(e);process.exitCode=1})
