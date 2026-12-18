// V11.3: rendered prop masks and camera comparison using the original mixed audio.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {spawn,execFileSync}=require('node:child_process'),{once}=require('node:events')
const engine=path.resolve(__dirname,'../engine')
const need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const {validate}=need('./interaction/plan.cjs')
const {windowFor,summarize}=need('./interaction/prop-camera.cjs')
const {handoffMetrics,eatMetrics}=need('./interaction/review.cjs')
const [name,source='ep10']=process.argv.slice(2)
if(!/^v113-[a-z0-9]+$/.test(name??''))throw Error('Choose a fresh v113-<name>')
const sources={ep10:['renders/ep10','ep10'],bonus:['engine/test_out/v102/new7','ep102']}
if(!sources[source])throw Error('Expected ep10 or bonus')
const root=path.dirname(engine),dir=path.join(engine,'test_out','v113',name)
const [folder,file]=sources[source],input=path.join(root,folder,file+'.json')
const script=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,''))
const modes=['v103','current','v113']
const compiled=compile(script),size=[360,640]
const action=validate(script.interactions,compiled.shots).filter(x=>x.type==='handoff'||x.type==='eat')
const frames=(a,z)=>Array.from({length:Math.max(0,z-a)},(_,i)=>a+i)
const ranges=action.map(it=>it.type==='handoff'?
 [Math.floor((it.times.contact-.65)*30),Math.ceil((it.times.release+.65)*30)]:
 [Math.floor((it.times.lift-.12)*30),Math.ceil((it.times.away+.65)*30)])
const encodeArgs=['-nostdin','-v','error','-f','image2pipe','-framerate','30','-i','pipe:0']
const art=new Map()
const write=(file,data)=>fs.writeFileSync(path.join(dir,file),data)
function ff(args,options){return execFileSync(ffmpeg,['-nostdin','-v','error',...args],{windowsHide:true,...options})}
async function encode(mode,frames,render){
 const out=path.join(dir,mode+'.mp4')
 const proc=spawn(ffmpeg,[...encodeArgs,'-an','-c:v','libx264','-threads','2','-preset','fast','-crf','17','-pix_fmt','yuv420p',out],
  {stdio:['pipe','ignore','inherit'],windowsHide:true})
 const closed=once(proc,'close')
 proc.stdin.on('error',()=>{})
 try{
  for(const f of frames){
   const bytes=await render(f)
   if(!proc.stdin.write(bytes))await once(proc.stdin,'drain')
  }
  proc.stdin.end()
  if((await closed)[0])throw Error('Encoder failed')
 }finally{if(proc.exitCode==null)proc.kill()}
}
async function main(){
 const parent=path.dirname(dir)
 fs.mkdirSync(parent,{recursive:true});fs.mkdirSync(dir)
 const {voices,pcm}=mix(script,path.dirname(input),compiled.count)
 const movieFrames=ranges.flatMap(([a,b])=>frames(a,Math.min(b,compiled.count)))
 const byAction=action.map(it=>{
  const t=it.times
  return {it,frames:frames(Math.max(0,Math.floor((t.offer??t.lift)*30)-3),Math.min(compiled.count,Math.ceil((it.t1??it.chew?.[1])*30)))}
 })
 const wanted=[...new Set([...movieFrames,...byAction.flatMap(x=>x.frames)])].sort((a,b)=>a-b)
 const picks=action.flatMap(it=>it.type==='handoff'?[it.times.contact-.15,(it.times.contact+it.times.release)/2,it.times.release+.18]:
  [it.times.bite-.28,it.times.bite,it.times.away+.16]).map(t=>Math.round(t*30))
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const report={source:folder,shotPlan:file,digest:require('node:crypto').createHash('sha256').update(fs.readFileSync(input)).digest('hex'),
  audioDigest:require('node:crypto').createHash('sha256').update(pcm).digest('hex'),size,fps:30,ranges,comparison:{}}
 try{
  for(const mode of modes){
   const ep={...script,...(mode==='v103'?{naturalMotion:false,secondaryMotion:false,weightShift:false,gazeActing:false}:{}),
    propCamera:mode==='v113'}
   const plan=compile(ep);plan.size=size
   const page=await browser.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   try{
    await page.addScriptTag({content:code})
    await page.evaluate(([p,v])=>{window.inspectProps=x=>window.propsResult=x
     window.inspectInteraction=x=>window.actingResult=x;return window.setup(p,v)},[plan,voices])
    const capture=f=>page.evaluate(i=>{
     window.propsResult=null;window.actingResult=null
     return {jpeg:window.frame(i),visual:window.propsResult,log:window.actingResult}
    },f)
    const log=[],visual=[],fingerprints=new Map(),queue=wanted.values()
    const draw=async f=>{
     const row=await capture(f)
     if(errors.length)throw Error(errors.join(' ').slice(0,1500))
     log[f]=row.log;visual[f]=row.visual
     if(picks.includes(f)){
      art.set(mode+':'+f,Buffer.from(row.jpeg,'base64'))
      fingerprints.set(f,row)
     }
     return Buffer.from(row.jpeg,'base64')
    }
    let next=queue.next()
    await encode(mode,movieFrames,async f=>{
     while(!next.done&&next.value<f){await draw(next.value);next=queue.next()}
     const image=await draw(f)
     if(next.value===f)next=queue.next()
     return image
    })
    for(;!next.done;next=queue.next())await draw(next.value)
    const selected=new Map()
    for(const row of visual)if(row?.insert)selected.set(row.insert.start,row.insert)
    if(mode==='v113'){
     for(const f of [...fingerprints.keys()].reverse())assert.deepEqual(await capture(f),fingerprints.get(f),'seek frame '+f)
    }
    report.comparison[mode]={
     windows:plan.shots.flatMap(s=>{const x=windowFor(s,voices);return x?[{shot:s.id,...x}]:[]}),
     inserts:[...selected.values()],
     actions:byAction.map(({it,frames})=>{
      const from=it.times.contact??it.times.lift,to=it.times.release??it.times.away
      const rows=frames.map(f=>({f,parts:visual[f]?.props[it.id]?.parts}))
      const important=rows.filter(r=>r.f>=Math.ceil(from*30)&&r.f<Math.ceil(to*30))
      const contact=it.type==='handoff'?handoffMetrics(log,it,it.id):eatMetrics(log,it)
      return {id:it.id,prop:it.prop??it.food,type:it.type,important:summarize(important),all:summarize(rows),contact,rows}
     })
    }
    for(const a of report.comparison[mode].actions)console.log(mode,a.prop,JSON.stringify(a.important.parts), 'contact',a.contact.pass)
   }finally{await page.close()}
  }
 }finally{await browser.close()}
 for(const [i,current] of report.comparison.current.actions.entries()){
  const updated=report.comparison.v113.actions[i]
  const physical=({headContact,...rest})=>rest
  assert.deepEqual(physical(updated.contact),physical(current.contact),'Camera altered physical contact '+current.id)
 }
 const sound=Buffer.concat(ranges.map(([a,b])=>pcm.subarray(a*12800,b*12800)))
 write('audio.pcm',sound)
 const font='C\\:/Windows/Fonts/malgun.ttf'
 const labels=['V10.3 설정','현재 기준','V11.3']
 const stack='[0:v][1:v][2:v]hstack=inputs=3,'+labels.map((v,i)=>`drawtext=fontfile='${font}':text='${v}':x=${i*360+12}:y=16:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.65`).join(',')
 ff([...modes.flatMap(m=>['-i',path.join(dir,m+'.mp4')]),'-f','f32le','-ar','48000','-ac','2','-i',path.join(dir,'audio.pcm'),
  '-filter_complex_threads','2','-filter_complex',stack+'[video]','-map','[video]','-map','3:a','-c:v','libx264','-threads','2','-crf','19',
  '-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart',path.join(dir,'compare.mp4')])
 ff(['-i',path.join(dir,'compare.mp4'),'-map','0:v','-c:v','copy','-an',path.join(dir,'silent.mp4')])
 ff(['-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=216:384,tile=3x'+picks.length+':padding=4:color=0x15182a',
  '-frames:v','1','-q:v','2',path.join(dir,'sheet.jpg')],{input:Buffer.concat(picks.flatMap(f=>modes.map(m=>art.get(m+':'+f))))})
 report.seek=true
 write('review.json',JSON.stringify(report,null,2))
 console.log(path.join(dir,'compare.mp4'))
}
main().catch(e=>{console.error(e);process.exitCode=1})
