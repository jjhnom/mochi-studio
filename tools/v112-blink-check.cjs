const fs=require('fs'),path=require('path'),assert=require('assert/strict')
const engine=path.resolve(__dirname,'../engine'),need=require('module').createRequire(path.join(engine,'package.json')),{compile,state}=need('./timeline.cjs'),{mix}=need('./mix.cjs')
const name=process.argv[2];if(!/^v112-[a-z0-9]+$/.test(name??''))throw Error('Use existing v112-<suffix>')
const dir=path.join(engine,'test_out','v112',name),read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),save=(f,x)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(x,null,2))
const report=read('review.json'),diagnostics=[]
function groupPlan(ep){
 const q=structuredClone(ep),d=q.shots.find(s=>s.director?.mode==='group')?.director
 for(const s of q.shots){s.camera={};s.director=structuredClone(d);s.reaction=null}return q
}
function sameVisible(a,b){
 // Geometry, pupil uniforms, aiming direction and all contact logs must be
 // identical; this change is only the classification of a nearly closed lid.
 const clean=x=>{const q=structuredClone(x);for(const l of Object.values(q?.look??{}))if(l.gaze){delete l.gaze.blink;delete l.gaze.state;delete l.gaze.pupilClipped}return q}
 return JSON.stringify(clean(a))===JSON.stringify(clean(b))
}
;(async()=>{
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  for(const c of report.source){
   const old=read(c.kind+'-plan-old.json'),count=compile(old).count,{voices}=mix(old,c.path,count)
   for(const mode of ['old','new'])for(const actual of (c.kind==='crowd'?[false,true]:[false])){
    const id=c.kind+'-'+mode+(actual?'-actual':''),file=id+'.json',saved=read(file),raw=read(c.kind+'-plan-'+mode+'.json'),ep=c.kind==='crowd'&&!actual?groupPlan(raw):raw,plan=compile(ep);plan.size=report.size
    const affected=[]
    for(const [f,log] of Object.entries(saved.logs)){
     const actors=state(plan.shots.find(s=>s.end>+f),+f,voices).project.actors
     for(const [who,l] of Object.entries(log?.look??{})){
      const g=l.gaze,a=actors.find(x=>x.who===who)
      if(g&&a&&g.state!=='closed'&&g.state!=='blink-transition'&&a.rig.blink<.45&&a.rig.blink>=.12&&g.eyes.every(e=>e.opening<=.1801)&&g.eyes.some(e=>e.opening>=.1199))affected.push(+f)
     }
    }
    const frames=[...new Set(affected)]
    if(!frames.length)continue
    const page=await b.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    try{
     await page.addScriptTag({content:code})
     await page.evaluate(async ([p,v])=>{window.inspectGaze=true;window.inspectInteraction=x=>window.actLog=x;await window.setup(p,v)},[plan,voices])
     for(const f of frames){
      const fresh=await page.evaluate(i=>{window.frame(i);return window.actLog},f),previous=saved.logs[f]
      assert.ok(!errors.length&&sameVisible(previous,fresh),id+' frame '+f+' changed beyond diagnostic blink status')
      diagnostics.push({id,f,previous:Object.fromEntries(Object.entries(previous.look).map(([w,x])=>[w,x.gaze?.state])),now:Object.fromEntries(Object.entries(fresh.look).map(([w,x])=>[w,{state:x.gaze?.state,blink:x.gaze?.blink,pupilClipped:x.gaze?.pupilClipped}]))})
      saved.logs[f]=fresh
     }
     save(file,saved)
    }finally{await page.close()}
   }
  }
  assert.ok(diagnostics.some(x=>x.id==='crowd-new'&&x.f===363&&x.now.turtle.state==='blink-transition'),'blink reopening regression not measured')
  save('blink-recheck.json',{pass:true,classificationOnly:true,frames:diagnostics})
  console.log('Re-rendered and verified',diagnostics.length,'near-blink frames; gaze and contact geometry unchanged')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
