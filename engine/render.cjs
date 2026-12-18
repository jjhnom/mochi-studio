const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {chromium}=require('playwright-core')
const {compile}=require('./timeline.cjs'),{mix,ffmpeg}=require('./mix.cjs')
async function main(...args){
 let crf='20',range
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
 const ep=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,'')),plan=compile(ep)
 const [start,end]=range??[0,plan.count]
 if(start>=end||end>plan.count)throw Error('렌더 구간이 영상 프레임 범위를 벗어났습니다.')
 const {voices,pcm}=mix(ep,path.dirname(path.resolve(input)),plan.count)
 const code=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 fs.mkdirSync(path.dirname(output),{recursive:true})
 const tmp=fs.mkdtempSync(path.join(path.dirname(output),'.mochi-'))
 const audio=path.join(tmp,'audio.pcm'),movie=path.join(tmp,'render.mp4')
 let browser,ff,done
 try{
  // Slice the finished mix, keeping absolute animation, cue and lip-sync time.
  const bytesPerFrame=48000/30*2*Float32Array.BYTES_PER_ELEMENT
  fs.writeFileSync(audio,pcm.subarray(start*bytesPerFrame,end*bytesPerFrame))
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
   const jpeg=await page.evaluate(i=>window.frame(i),f)
   if(failure)throw failure
   if(!ff.stdin.write(Buffer.from(jpeg,'base64')))await once(ff.stdin,'drain')
   if((f-start)%30===0)console.log((f-start)+'/'+(end-start),plan.shots.find(s=>s.end>f).id)
  }
  ff.stdin.end()
  if(await done!==0||failure)throw failure||Error('Encode failed')
  fs.renameSync(movie,output)
  console.log(output,(end-start)+' frames')
 }finally{
  if(ff&&ff.exitCode==null){ff.kill();await done}
  await browser?.close()
  fs.rmSync(tmp,{recursive:true,force:true})
 }
}
main(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})

