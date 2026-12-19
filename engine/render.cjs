const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {chromium}=require('playwright-core')
const {compile}=require('./timeline.cjs'),{mix,ffmpeg}=require('./mix.cjs')
async function render(args,entry){
 let crf='20',range
 const variant=args.indexOf('--v14'),v14=variant>=0
 if(v14)args.splice(variant,1)
 const source=args.indexOf('--master')
 let master
 if(source>=0){
  if(!v14||!args[source+1])throw Error('--master requires --v14 and an approved audio or video file')
  master=path.resolve(args[source+1]);args.splice(source,2)
 }
 const i=args.findIndex(a=>a==='--crf'||a.startsWith('--crf='))
 if(i>=0)crf=args[i]==='--crf'?args.splice(i,2)[1]:args.splice(i,1)[0].slice(6)
 const j=args.indexOf('--range')
 if(j>=0){
  const spec=args.splice(j,2)[1]
  if(!/^\d+:\d+$/.test(spec??''))throw Error('--range는 시작:끝 프레임으로 지정하세요. 끝 프레임은 포함하지 않습니다.')
  range=spec.split(':').map(Number)
 }
 if(!/^\d+$/.test(crf)||+crf>51||args.length!==2)throw Error('node render.cjs episode.json out.mp4 [--crf 0..51] [--range START:END]')
 const [input,outputArg]=args
 let output=outputArg
 if(!input||!output||!output.toLowerCase().endsWith('.mp4'))throw Error('node render.cjs episode.json out.mp4')
 output=path.resolve(output)
 if(['MochiDemo.mp4','Mochi-Compare.mp4'].some(n=>output.toLowerCase()===path.join(__dirname,n).toLowerCase()))throw Error('Choose a new destination for the episode')
 const ep=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,''))
 if(v14)require('./v14/dialogue.cjs').prepare(ep)
 const plan=compile(ep)
 const [start,end]=range??[0,plan.count]
 if(start>=end||end>plan.count)throw Error('렌더 구간이 영상 프레임 범위를 벗어났습니다.')
 const {voices,pcm}=mix(master?{voices:ep.voices,shots:ep.shots}:ep,path.dirname(path.resolve(input)),plan.count)
 const code=require('esbuild').buildSync({entryPoints:[entry??path.join(__dirname,v14?'v14/entry.js':'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const audit=[]
 if(master&&master.toLowerCase()===output.toLowerCase())throw Error('Choose a different file for output')
 fs.mkdirSync(path.dirname(output),{recursive:true})
 const tmp=fs.mkdtempSync(path.join(path.dirname(output),'.mochi-'))
 const audio=path.join(tmp,'audio.pcm'),movie=path.join(tmp,'render.mp4')
 let browser,ff,done
 try{
  // Slice the finished mix, keeping absolute animation, cue and lip-sync time.
  const bytesPerFrame=48000/30*2*Float32Array.BYTES_PER_ELEMENT
  if(master){
   const sound=require('node:child_process').execFileSync(ffmpeg,['-v','error','-i',master,'-vn','-t',String(plan.count/30),'-ar','48000','-ac','2','-f','f32le','pipe:1'],{maxBuffer:plan.count*bytesPerFrame+65536})
   if(sound.length<end*bytesPerFrame)throw Error('Master is shorter than the render')
   fs.writeFileSync(audio,sound.subarray(start*bytesPerFrame,end*bytesPerFrame))
  }else fs.writeFileSync(audio,pcm.subarray(start*bytesPerFrame,end*bytesPerFrame))
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  let failure
  page.on('pageerror',e=>failure=e)
  page.on('console',m=>{if(m.type()==='error')failure=Error(m.text())})
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>window.setup(p,v),[plan,voices])
  ff=spawn(ffmpeg,['-nostdin','-loglevel','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-f','f32le','-ar','48000','-ac','2','-i',audio,'-c:v','libx264','-preset','medium','-crf',crf,'-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  ff.stdin.on('error',e=>failure=e)
  ff.on('error',e=>failure=e)
  done=new Promise(resolve=>ff.once('close',resolve))
  for(let f=start;f<end;f++){
   const {jpeg,report}=await page.evaluate(i=>({jpeg:window.frame(i),report:window.v14Report}),f)
   if(v14)audit.push({f,cast:report})
   if(failure)throw failure
   if(!ff.stdin.write(Buffer.from(jpeg,'base64')))await once(ff.stdin,'drain')
   if((f-start)%30===0)console.log((f-start)+'/'+(end-start),plan.shots.find(s=>s.end>f).id)
  }
  ff.stdin.end()
  if(await done!==0||failure)throw failure||Error('Encode failed')
  fs.renameSync(movie,output)
  if(v14)fs.writeFileSync(output.slice(0,-4)+'.v14.json',JSON.stringify({start,end,frames:audit}))
  console.log(output,(end-start)+' frames')
 }finally{
  if(ff&&ff.exitCode==null){ff.kill();await done}
  await browser?.close()
  fs.rmSync(tmp,{recursive:true,force:true})
 }
}
module.exports=render
if(require.main===module)render(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})

