const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),crypto=require('crypto'),os=require('os'),assert=require('assert/strict')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {direct}=need('./production/direct.cjs'),{compile,state}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs'),{handoffMetrics,eatMetrics}=need('./interaction/review.cjs'),gazeReview=need('./animation/gaze-review.cjs')
const name=process.argv[2]??'v112-check1'
if(!/^v112-[a-z0-9]+$/.test(name))throw Error('Use a fresh v112-<suffix>')
const dir=path.join(engine,'test_out','v112',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
fs.mkdirSync(dir,{recursive:true})
const out=n=>path.join(dir,n),save=(n,x)=>fs.writeFileSync(out(n),JSON.stringify(x,null,2)),read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const sha=x=>crypto.createHash('sha256').update(x).digest('hex')
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error','-nostdin',...args],{cwd:path.join(process.env.WINDIR,'Fonts'),input,maxBuffer:1<<27})
const sources={pair:path.join(engine,'test_out','v110','story'),crowd:path.join(engine,'test_out','skills-20261216-141545','render')}
const fps=30,size=[450,800],range=(a,b)=>Array.from({length:Math.max(0,b-a)},(_,i)=>a+i),fr=t=>Math.round(t*fps)
function prepare(kind){
 const src=sources[kind],script={...read(path.join(src,'script.json')),secondaryMotion:true,weightShift:true},takes=read(path.join(src,'takes.json'))
 const envelopes=takes.map(t=>{
  const v=ff(['-i',path.join(src,t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'])
  return need('./motion.cjs').envelope(new Float32Array(v.buffer,v.byteOffset,v.length/4),1).map((x,j)=>(t.tags??[]).some(q=>j/30<q.end&&(j+1)/30>q.start)?null:x)
 })
 const old=direct({...script,gazeActing:false},takes,envelopes,8),now=direct({...script,gazeActing:true},takes,envelopes,8)
 assert.deepEqual(old.voices,now.voices,'same words, files and timing')
 assert.deepEqual(old.shots.map(s=>s.camera),now.shots.map(s=>s.camera))
 for(const [i,shot] of now.shots.entries())if(!now.studio.lines[i]?.attention?.address?.explicit)assert.deepEqual(shot.director,old.shots[i].director,'unaffected camera '+i)
 const count=compile(old).count,{voices,pcm}=mix(old,src,count)
 assert.equal(compile(now).count,count)
 const gives=need('./interaction/plan.cjs').validate(now.interactions??[],compile(now).shots).filter(t=>t.type==='handoff')
 const eats=need('./interaction/plan.cjs').validate(now.interactions??[],compile(now).shots).filter(t=>t.type==='eat')
 let clip,picks,extra=[],actual=[]
 if(kind==='pair'){
  const g=gives[0],eat=eats[0]
  clip=range(fr(g.times.offer-.30),fr(g.times.release+1.47))
  extra=[...range(fr(g.times.offer-.1),Math.ceil(g.t1*30)),...range(Math.floor(eat.times.lift*30)-3,Math.ceil(eat.chew[1]*30)+4)]
  picks=[fr(g.times.offer-.08),fr(g.times.offer+.62),fr(g.times.contact+.06),fr(g.times.release+.20),fr(g.times.release+1.26)]
 }else{
  const inner=now.voices[4],address=now.voices[5]
  clip=range(fr(inner.start-.27),fr(address.start+1.53))
  picks=[fr(inner.start+.20),fr(address.start-.08),fr(address.start+.25),fr(address.start+.72),fr(address.start+1.26)]
  actual=[fr(inner.start+.36),fr(address.start+.36),fr(address.start+1.05),fr(now.voices[6].start+.20)]
 }
 const samples=voices.flatMap(v=>[v.first+2,v.first+Math.floor(v.levels.length/2),v.first+Math.max(0,v.levels.length-3)].map(f=>({f,who:v.who,lip:v.lip}))).filter(x=>x.f<count)
 return {kind,src,script,takes,old,now,voices,pcm,count,gives,eats,clip,picks,extra,actual,samples,hashes:Object.fromEntries(takes.map(t=>[t.file,sha(fs.readFileSync(path.join(src,t.file)))]))}
}
function groupPlan(ep){
 const q=structuredClone(ep),d=q.shots.find(s=>s.director?.mode==='group')?.director
 if(!d)throw Error('No group framing')
 for(const s of q.shots){s.camera={};s.director=structuredClone(d);s.reaction=null}
 return q
}
async function render(b,code,c,mode,{actual=false}={}){
 const enabled=mode==='new',kind=c.kind,id=kind+'-'+mode+(actual?'-actual':''),ep=enabled?c.now:c.old
 const source=kind==='crowd'&&!actual?groupPlan(ep):ep,p=compile(source);p.size=size
 const wanted=actual?c.actual:[...new Set([...c.clip,...(enabled?c.extra:[]),...c.samples.map(s=>s.f)])].sort((a,b)=>a-b)
 const page=await b.newPage(),errors=[],logs={},faces={},pictures={},seek=[],start=performance.now()
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 try{
  await page.addScriptTag({content:code})
  await page.evaluate(async ([p,v])=>{
   window.inspectGaze=true
   window.inspectInteraction=x=>window.actLog=x
   window.probeActor=(who,m)=>window.faces[who]={mouth:m.mouth.part.value,art:m.mouth.art.value.toArray()}
   await window.setup(p,v)
  },[p,c.voices])
  const draw=f=>page.evaluate(i=>{window.actLog=null;window.faces={};const jpeg=window.frame(i);return {jpeg,log:window.actLog,faces:window.faces}},f)
  const picks=actual?c.actual:c.picks
  for(const [i,f] of wanted.entries()){
   const r=await draw(f)
   if(errors.length)throw Error(id+': '+errors.join(' ').slice(0,600))
   logs[f]=r.log;faces[f]=r.faces
   if(actual||(!actual&&f>=c.clip[0]&&f<=c.clip.at(-1)))pictures[f]=Buffer.from(r.jpeg,'base64')
   if((i+1)%90===0)console.log(id,i+1+'/'+wanted.length)
  }
  for(const f of [...picks].reverse()){
   const r=await draw(f)
   if(!pictures[f]?.equals(Buffer.from(r.jpeg,'base64'))||JSON.stringify(logs[f])!==JSON.stringify(r.log)||JSON.stringify(faces[f])!==JSON.stringify(r.faces))seek.push(f)
  }
  const elapsed=(performance.now()-start)/1000
  save(id+'.json',{source:source.shots.map(s=>({id:s.id,start:s.start,dur:s.dur,camera:s.camera,director:s.director,actors:s.actors.map(a=>a.who)})),frames:wanted,logs,faces,seek,errors,elapsed})
  if(!actual)ff(['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',out(id+'.mp4')],Buffer.concat(c.clip.map(f=>pictures[f])))
  console.log(id,wanted.length+' frames',elapsed.toFixed(1)+'s','seek mismatches',seek)
  return {logs,faces,pictures,seek,elapsed,frames:wanted}
 }finally{await page.close()}
}
const select=(logs,frames)=>Object.fromEntries(frames.map(f=>[f,logs[f]]))
function makeCompare(c,old,now){
 const kind=c.kind,raw=out(kind+'-audio.pcm')
 fs.writeFileSync(raw,c.pcm.subarray(c.clip[0]*12800,(c.clip.at(-1)+1)*12800))
 const label=(i,title)=>'['+i+':v]drawbox=x=0:y=0:w=iw:h=40:color=0x172942@0.92:t=fill,drawtext=fontfile=arialbd.ttf:text='+title+':x=(w-tw)/2:y=8:fontsize=20:fontcolor=white[v'+i+']'
 const title=kind==='pair'?'ENVELOPE':'LUNCH / 6 ACTORS'
 ff(['-i',out(kind+'-old.mp4'),'-i',out(kind+'-new.mp4'),'-f','f32le','-ar','48000','-ac','2','-i',raw,'-filter_complex',label(0,'V11.1 - '+title)+';'+label(1,'V11.2 - '+title)+';[v0][v1]hstack=2[v]','-map','[v]','-map','2:a','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out(kind+'-compare.mp4')])
}
function review(c,old,now){
 const oldGaze=gazeReview.summarize(select(old.logs,c.clip)),newGaze=gazeReview.summarize(select(now.logs,c.clip)),speech=[],inner=[],missing=[]
 for(const s of c.samples){const a=old.faces[s.f]?.[s.who],b=now.faces[s.f]?.[s.who];if(!a||!b){if(!!a!==!!b)missing.push(s);continue}
  if(s.lip)speech.push({f:s.f,who:s.who,same:a.mouth===b.mouth&&JSON.stringify(a.art)===JSON.stringify(b.art)})
  else inner.push({f:s.f,who:s.who,part:b.mouth})
 }
 let actions=null,timing=[],thought=null
 if(c.kind==='pair'){
  const it=c.now.interactions.find(t=>t.type==='look'&&t.who==='mochi'&&t.attention?.some(q=>q.role==='inspect'))
  timing=it.attention.slice(1).map(cue=>gazeReview.onset(now.logs,'mochi',cue))
  const logs=Array(c.count).fill(null);for(const [f,l] of Object.entries(now.logs))logs[f]=l
  const gives=c.gives.map(it=>({id:it.id,...handoffMetrics(logs,it,it.id)})),eats=c.eats.map(it=>({id:it.id,...eatMetrics(logs,it)}))
  actions={gives,eats,oldRecord:path.join(c.src,'review10.json'),pass:gives.every(g=>g.pass&&!g.headContact.shownFrames.length)&&eats.every(g=>g.pass)}
 }else{
  const look=c.now.interactions.find(t=>t.type==='look'&&t.who==='mochi')
  const cue=look.attention.find(q=>q.line===6)
  timing=[gazeReview.onset(now.logs,'mochi',cue)]
  const cues=c.now.interactions.filter(t=>t.type==='look').map(it=>({who:it.who,cue:it.attention.find(q=>q.line===6)}))
  const starts=cues.map(x=>x.cue&&x.cue.at+x.cue.lead.head)
  const line=c.now.voices[4],start=fr(line.start),end=Math.min(fr(c.now.voices[5].start),Math.ceil((line.start+c.takes[4].duration)*30))
  const observed=Object.entries(now.logs).filter(([f])=>+f>=start&&+f<end).flatMap(([f,l])=>Object.entries(l?.look??{}).filter(([w,x])=>w!=='mochi'&&x.gaze?.target==='mochi').map(([w])=>({f:+f,who:w})))
  thought={start,end,observed,distinctHeadStarts:new Set(starts.map(x=>Math.round(x*30))).size,cues,pass:observed.length===0&&new Set(starts.map(x=>Math.round(x*30))).size>=4}
 }
 const status={
  seek:!old.seek.length&&!now.seek.length,
  speech:speech.length>0&&speech.every(x=>x.same)&&!missing.length,
  inner:inner.length>0&&inner.every(x=>x.part<=.001),
  reachable:newGaze.unrestrictedFailures.length===0,
  actorTargets:newGaze.steadyActor.n>0&&newGaze.steadyActor.p95<=15&&newGaze.wrongActorSegments.length===0,
  timing:timing.every(t=>t.measured&&t.leadFrames>=1),
  ...(actions?{actions:actions.pass,propImproved:newGaze.steadyProp.n>0&&newGaze.steadyProp.median<oldGaze.steadyProp.median}:{}),
  ...(thought?{thought:thought.pass}:{})
 }
 return {kind:c.kind,pass:Object.values(status).every(Boolean),status,oldGaze,newGaze,timing,actions,thought,speech,inner,missing}
}
async function main(){
 const cases=['pair','crowd'].map(prepare),code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const results={},all=[]
 try{
  for(const c of cases){
   save(c.kind+'-plan-old.json',c.old);save(c.kind+'-plan-new.json',c.now)
   const old=await render(browser,code,c,'old'),now=await render(browser,code,c,'new')
   results[c.kind]={old,now};makeCompare(c,old,now)
   const r=review(c,old,now);all.push(r)
   save(c.kind+'-review.json',r)
   console.log('CHECK',c.kind,JSON.stringify({status:r.status,old:r.oldGaze.steadyActor,new:r.newGaze.steadyActor,oldProp:r.oldGaze.steadyProp,newProp:r.newGaze.steadyProp,timing:r.timing,failures:r.newGaze.unrestrictedFailures.slice(0,5),wrong:r.newGaze.wrongActorSegments.slice(0,5)}))
  }
  const c=cases[1]
  results.crowd.actualOld=await render(browser,code,c,'old',{actual:true});results.crowd.actualNew=await render(browser,code,c,'new',{actual:true})
 }finally{await browser.close()}
 const pics=cases.flatMap(c=>c.picks.flatMap(f=>[results[c.kind].old.pictures[f],results[c.kind].now.pictures[f]]))
 ff(['-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=270:480,tile=4x5:padding=3','-frames:v','1','-q:v','2',out('sheet.jpg')],Buffer.concat(pics))
 const real=cases[1].actual.flatMap(f=>[results.crowd.actualOld.pictures[f],results.crowd.actualNew.pictures[f]])
 ff(['-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=3','-frames:v','1','-q:v','2',out('actual-camera.jpg')],Buffer.concat(real))
 ff(['-i',out('pair-compare.mp4'),'-i',out('crowd-compare.mp4'),'-filter_complex','[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]','-map','[v]','-map','[a]','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-c:a','aac','-b:a','160k','-movflags','+faststart',out('compare.mp4')])
 save('review.json',{pass:all.every(r=>r.pass)&&!results.crowd.actualOld.seek.length&&!results.crowd.actualNew.seek.length,fps,size,source:cases.map(c=>({kind:c.kind,path:c.src,seed:c.script.seed,voiceHashes:c.hashes,mixedAudioSha256:sha(c.pcm),clip:[c.clip[0],c.clip.at(-1)],camera:c.kind==='crowd'?'fixed group diagnostic':'original production'})),environment:{node:process.version,cpu:os.cpus()[0]?.model,renderer:'Chrome / SwiftShader'},rows:all,actualCamera:{frames:cases[1].actual,seekOld:results.crowd.actualOld.seek,seekNew:results.crowd.actualNew.seek}})
 if(all.some(r=>!r.pass))throw Error('Review has unresolved checks; see review.json')
}
main().catch(e=>{console.error(e);process.exitCode=1})
