// Same dialogue, framing, actor positions and voice mix in each column.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto'),{execFileSync,spawn}=require('node:child_process'),{once}=require('node:events')
const engine=path.resolve(__dirname,'../engine'),root=path.dirname(engine)
const need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs'),{chromium}=need('playwright-core')
const [name]=process.argv.slice(2)
if(!/^v114-[a-z0-9]+$/.test(name??''))throw Error('Use a fresh v114-<name>')
const dir=path.join(engine,'test_out','v114',name)
const input=path.join(engine,'test_out','v112','v112-check1','crowd-plan-new.json')
const src=path.join(engine,'test_out','skills-20261216-141545','render')
const base=JSON.parse(fs.readFileSync(input,'utf8'))
const hash=x=>createHash('sha256').update(x).digest('hex')
const variants=[
 {id:'office',set:'office_day',storySet:false,setMotion:false,label:'사무실'},
 {id:'pantry-static',set:'pantry',storySet:true,setMotion:false,label:'탕비실 소품'},
 {id:'pantry-motion',set:'pantry',storySet:true,setMotion:true,label:'탕비실 소품과 김'}
]
const size=[288,512],spans=[[21,64],[472,512]]
const frames=spans.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>a+i))
const picks=[38,493]
function ff(args,opts={}){return execFileSync(ffmpeg,['-nostdin','-v','error',...args],{windowsHide:true,...opts})}
function file(name){return path.join(dir,name)}
function shotPlan(cfg){
 const ep={...base,storySet:cfg.storySet,setMotion:cfg.setMotion,shots:base.shots.map(s=>({...s,set:cfg.set}))}
 const plan=compile(ep);plan.size=size
 return plan
}
function stats(rows){
 const s=rows.filter(r=>r.audit)
 const captions=s.filter(r=>r.audit.caption)
 const blocked=s.filter(r=>r.audit.actors.some(a=>a.blocked.length))
 const moving=s.filter(r=>r.audit.motion.length).map(r=>r.f)
 return {frames:rows.length,placeSamples:s.length,captionSamples:captions.length,captionOverlapFrames:captions.filter(r=>r.audit.captionOverlap.some(x=>x.count)).map(r=>r.f),
  cueVisibleFrames:s.filter(r=>r.audit.marks.some(m=>m.points.filter(p=>p.visible).length>=3)).length,
  blocked:blocked.map(r=>({f:r.f,actors:r.audit.actors.filter(a=>a.blocked.length)})),
  minLensGap:s.length?Math.min(...s.map(r=>r.audit.camera.clearance)):null,
  minActorPropGap:s.length?Math.min(...s.flatMap(r=>r.audit.actors.map(a=>a.gap))):null,
  cameraOutside:s.filter(r=>!r.audit.camera.inside).map(r=>r.f),
  actorOutside:s.filter(r=>r.audit.actors.some(a=>!a.inside)).map(r=>r.f),
  crowdStride:3,crowdSamples:rows.filter(r=>r.crowd).length,
  minActorGap:Math.min(...rows.flatMap(r=>r.crowd?.gaps.map(p=>p.d)??[])),
  minLensActorGap:Math.min(...rows.flatMap(r=>r.crowd?.camera?[r.crowd.camera.d]:[])),
  soleSamples:rows.filter(r=>Object.keys(r.rig??{}).length).length,
  soleRange:[Math.min(...rows.flatMap(r=>Object.values(r.rig??{}).flatMap(a=>a.feet.map(f=>f.sole)))),
   Math.max(...rows.flatMap(r=>Object.values(r.rig??{}).flatMap(a=>a.feet.map(f=>f.sole))))],motionFrames:moving}
}
async function main(){
 fs.mkdirSync(path.dirname(dir),{recursive:true});fs.mkdirSync(dir)
 const compiled=compile(base),{voices,pcm}=mix(base,src,compiled.count)
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const report={source:path.relative(root,input),sourceHash:hash(fs.readFileSync(input)),seed:base.seed,
  audio:hash(pcm),voiceHashes:Object.fromEntries(base.voices.map(v=>[v.file,hash(fs.readFileSync(path.join(src,v.file)))])),
  engine:'V11.4',size,fps:30,device:browser.version(),spans,variants:{},lookSamples:{}}
 const start=Date.now(),stills={},bare=voices.map(({caption,...v})=>v)
 try{
  for(const v of variants){
   const page=await browser.newPage(),failure=[]
   page.on('pageerror',e=>failure.push(e.message))
   page.on('console',m=>{if(m.type()==='error')failure.push(m.text())})
   await page.addScriptTag({content:code})
   await page.evaluate(([p,v])=>{window.inspectLocation=x=>window.place=x;return window.setup(p,v)},[shotPlan(v),voices])
   const enc=spawn(ffmpeg,['-nostdin','-v','error','-f','image2pipe','-framerate','30','-i','pipe:0',
    '-c:v','libx264','-preset','fast','-threads','2','-crf','18','-pix_fmt','yuv420p',file(v.id+'.mp4')],{stdio:['pipe','ignore','inherit'],windowsHide:true})
   const done=once(enc,'close'),rows=[],saved={}
   enc.stdin.on('error',()=>{})
   const read=(f,measure)=>page.evaluate(([f,measure])=>{
    window.place=null;window.crowd=null;window.rig={}
    window.inspectCrowd=measure?x=>window.crowd=x:undefined
    window.inspectRig=measure?(who,r)=>window.rig[who]=r:undefined
    const jpeg=window.frame(f)
    return {jpeg,audit:window.place,crowd:window.crowd,rig:window.rig}
   },[f,measure])
   try{
    for(const [i,f] of frames.entries()){
     const {jpeg,...row}=await read(f,i%3===0)
     rows.push({f,...row})
     if(picks.includes(f))saved[f]={jpeg,audit:row.audit}
     if(failure.length)throw Error(failure.join(' ').slice(0,900))
     if(!enc.stdin.write(Buffer.from(jpeg,'base64')))await once(enc.stdin,'drain')
    }
    enc.stdin.end()
    if((await done)[0]!==0)throw Error(v.id+' encode failed')
   }finally{if(enc.exitCode==null)enc.kill()}
   for(const f of [...picks].reverse()){
    const {jpeg,audit}=await read(f,false)
    assert.deepEqual({jpeg,audit},saved[f],v.id+' random access '+f)
   }
   const p=shotPlan(v)
   for(const s of p.shots)s.texts=[]
   await page.evaluate(([p,v])=>window.setup(p,v),[p,bare])
   stills[v.id]=[]
   for(const f of picks){
    const {jpeg}=await read(f,false)
    stills[v.id].push(Buffer.from(jpeg,'base64'))
   }
   await page.close()
   report.variants[v.id]={...stats(rows),rows}
   console.log(v.id,JSON.stringify(stats(rows)))
  }
  // The legacy pantry and the other supported location cues are reviewed at the same fixed establishing frame.
  for(const set of ['pantry','office_day','meeting_rain','atrium_day']){
   const page=await browser.newPage()
   await page.addScriptTag({content:code})
   const p=shotPlan({set,storySet:set!=='pantry'})
   for(const s of p.shots)s.texts=[]
   await page.evaluate(([p,v])=>{window.inspectLocation=x=>window.place=x;return window.setup(p,v)},[p,bare])
   const {jpeg,audit}=await page.evaluate(()=>({jpeg:window.frame(38),audit:window.place}))
   fs.writeFileSync(file(set+'.jpg'),Buffer.from(jpeg,'base64'))
   report.lookSamples[set]=audit
   await page.close()
  }
 }finally{await browser.close()}
 // Geometry, stance and existing actors' depth never change between the two pantry passes.
 const a=report.variants['pantry-static'].rows,b=report.variants['pantry-motion'].rows
 for(const [i,x] of a.entries()){
  const y=b[i]
  assert.deepEqual(x.rig,y.rig)
  assert.deepEqual(x.crowd,y.crowd)
  assert.deepEqual(x.audit.actors,y.audit.actors)
  assert.deepEqual(x.audit.camera,y.audit.camera)
  assert.equal(x.audit.motion.length,0)
  assert.deepEqual(x.audit.marks,y.audit.marks)
  assert.deepEqual(x.audit.captionOverlap,y.audit.captionOverlap)
 }
 const authored=report.variants['pantry-motion']
 assert.ok(authored.motionFrames.length)
 assert.ok(authored.rows.every(r=>r.f<compiled.shots[0].end||r.audit.motion.length===0))
 assert.equal(authored.blocked.length,0)
 assert.equal(authored.cameraOutside.length,0)
 assert.equal(authored.captionOverlapFrames.length,0)
 assert.ok(authored.minLensGap>.25&&authored.minActorPropGap>=0)
 const sounds=Buffer.concat(spans.map(([a,b])=>pcm.subarray(a*12800,b*12800)))
 fs.writeFileSync(file('audio.pcm'),sounds)
 const font='C\\:/Windows/Fonts/malgun.ttf'
 const stack='[0:v][1:v][2:v]hstack=inputs=3,'+variants.map((v,i)=>`drawtext=fontfile='${font}':text='${v.label}':x=${i*size[0]+9}:y=10:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.7`).join(',')
 ff([...variants.flatMap(v=>['-i',file(v.id+'.mp4')]),'-f','f32le','-ar','48000','-ac','2','-i',file('audio.pcm'),
  '-filter_complex_threads','2','-filter_complex',stack+'[v]','-map','[v]','-map','3:a','-c:v','libx264','-threads','2','-crf','19',
  '-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart',file('compare.mp4')])
 ff(['-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','tile=3x2:padding=3:color=0x15182a','-frames:v','1','-q:v','2',file('no-captions.jpg')],
  {input:Buffer.concat(picks.flatMap((_,i)=>variants.map(v=>stills[v.id][i])))})
 report.milliseconds=Date.now()-start
 fs.writeFileSync(file('review.json'),JSON.stringify(report,null,2))
 console.log(file('compare.mp4'))
}
main().catch(e=>{console.error(e);process.exitCode=1})
