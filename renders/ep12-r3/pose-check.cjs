// Run on the locked EP.12 edit. Check both the scheduled channels and the
// resulting paw positions in torso space. Nothing here changes the movie.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {compile,state}=require('../../engine/timeline.cjs'),{mix}=require('../../engine/mix.cjs')
const {chromium}=require('../../engine/node_modules/playwright-core'),{buildSync}=require('../../engine/node_modules/esbuild')
const ep=require('./ep12.json'),plan=compile(ep),{voices}=mix(ep,__dirname,plan.count)
const before=require('../ep12-r2/ep12.json')
assert.equal(ep.shots.length,19)
assert.equal(plan.count,1713)
for(const key of ['voices','music','ambience','sfx','locomotion','interactions'])assert.deepEqual(ep[key],before[key])
const focus=[5,12],wanted=[],out={frames:plan.count,actors:0,folds:0,lines:[]}
for(const [i,shot] of plan.shots.entries()){
 const p=shot.performance
 if(!focus.includes(i))assert.deepEqual(ep.shots[i],before.shots[i])
 const stats={line:i+1,actor:p.speaker,events:p.names,frames:shot.end-shot.at,maxTilt:0,firstTilt:null,measured:0}
 for(let f=shot.at;f<shot.end;f++){
  const actors=state(shot,f,voices).project.actors
  for(const a of actors){
   out.actors++
   if(a.beat?.fold>0||a.beat?.foldProgress>0)out.folds++
  }
  if(!focus.includes(i))continue
  const g=actors.find(a=>a.who===p.speaker).beat
  if(g.tilt>.1)stats.firstTilt??=f
  stats.maxTilt=Math.max(stats.maxTilt,g.tilt)
  wanted.push({f,who:p.speaker,line:i+1})
 }
 if(focus.includes(i)){
  assert(stats.maxTilt>.75&&stats.firstTilt>shot.at+stats.frames*.45)
  out.lines.push(stats)
 }
}
assert.equal(out.folds,0)
assert.equal(out.lines[0].maxTilt,out.lines[1].maxTilt)
plan.size=[180,320]
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const code=buildSync({entryPoints:[path.resolve(__dirname,'../../engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>window.setup(p,v),[plan,voices])
  const samples=await page.evaluate(frames=>frames.map(({f,who,line})=>{
   let measure
   window.probeActor=(id,m)=>{
    if(id!==who)return
    const local=o=>m.body.worldToLocal(o.getWorldPosition(m.body.position.clone()))
    const paws=m.side.map(({s,arm,armSolids})=>{
     const hand=local(armSolids[1])
     return {side:s*hand.x,drop:local(arm).y-hand.y}
    })
    measure={f,line,paws}
   }
   window.frame(f)
   return measure
  }),wanted)
  for(const row of out.lines){
   const take=samples.filter(x=>x.line===row.line),paws=take.flatMap(x=>x.paws)
   row.measured=take.length
   row.minOutward=Math.min(...paws.map(x=>x.side))
   row.minDrop=Math.min(...paws.map(x=>x.drop))
   assert.equal(row.measured,row.frames)
   assert(row.minOutward>.20&&row.minDrop>.25)
  }
  out.pass=true
  console.log(out)
  fs.writeFileSync(path.join(__dirname,'pose-check.json'),JSON.stringify(out,null,2))
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
