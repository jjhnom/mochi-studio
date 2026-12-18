// V11 gait comparison. Render the actual compact rig and measure world transforms.
const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const engine=path.resolve(__dirname,'../engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {runTrack}=need('./production/studio10.cjs'),{compile}=need('./timeline.cjs')
const {ffmpeg}=need('./mix.cjs'),loco=need('./animation/locomotion.cjs')
const dir=path.join(engine,'test_out',process.argv[2]||'v110')
if(!/^v110(?:-[a-z0-9]+)?$/.test(process.argv[2]||'v110'))throw Error('Use v110 or v110-<suffix>')
const out=f=>path.join(dir,f),save=(f,v)=>fs.writeFileSync(out(f),JSON.stringify(v,null,2))
const count=90, actors=['mochi','bear','kongi'],modes=['base','stride','weight']
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error','-nostdin',...args],{input,maxBuffer:1<<26})
function scene(who,orbit,mode){
 const track=runTrack(who,[-.1,0,90],0,mode==='base'?undefined:mode)
 const ep={fps:30,size:[450,800],seed:11,design:'v4',motion:'spring',cinema:true,locomotion:{run:track},
 shots:[{id:'stop',set:'corridor',start:0,dur:count/30,actors:[{who,locomotion:'run',keys:[[0,{mood:.15}]]}],
 camera:{keys:[[0,{x:-.68,z:0,orbit,height:1.36,eyeY:1.3,dist:9.5}]]}}]}
 return {ep,track}
}
async function render(b,code,who,angle,mode){
 const id=[who,angle,mode].join('-'),{ep,track}=scene(who,angle,mode),compiled=compile(ep)
 const plan=loco.bake(track,count),page=await b.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.addScriptTag({content:code})
 await page.evaluate(async p=>{window.inspectRig=(_,r)=>window.measured=r;await window.setup(p,[])},compiled)
 const frame=f=>page.evaluate(i=>{window.measured=null;return [window.frame(i),window.measured]},f)
 const log=[],images=[]
 for(let i=0;i<count;i++){
  const [jpg,r]=await frame(i)
  if(!r||errors.length)throw Error('rig '+id+' '+i+' '+errors)
  images.push(Buffer.from(jpg,'base64'));log.push(r)
 }
 const seek=[62,0,49,89,35,58,50,13,72]
 const mismatch=[]
 for(const i of seek){
  const [jpg,r]=await frame(i)
  if(!images[i].equals(Buffer.from(jpg,'base64'))||JSON.stringify(r)!==JSON.stringify(log[i]))mismatch.push(i)
 }
 const row=measure(plan,log,track)
 Object.assign(row,{id,seek, mismatch,errors})
 save(id+'.json',{row,ep,log})
 ff(['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-crf','16',out(id+'.mp4')],Buffer.concat(images))
 console.log(id,JSON.stringify(row))
 return row
 }finally{await page.close()}
}
const measure=need('./animation/weight-review.cjs')
function finish(){
 const rows=[]
 for(const angle of [0,45]){
  const inputs=[],filters=[]
  for(const mode of modes)for(const who of actors){
   const id=[who,angle,mode].join('-')
   const {row,ep,log}=JSON.parse(fs.readFileSync(out(id+'.json')))
   const tr=ep.locomotion.run, plan=loco.bake(tr,count)
   const stats=measure(plan,log,tr)
   const same=JSON.stringify(scene(who,angle,mode).ep)===JSON.stringify(ep)
   rows.push({...row,...stats,same,pass:same&&stats.pass&&!row.errors.length&&!row.mismatch.length&&row.seek.length>0})
   if(mode==='stride')continue
   const i=inputs.length/2
   inputs.push('-i',out(id+'.mp4'))
   const label=(mode==='base'?'V10.3':'V11.0')+'    '+who.toUpperCase()+'    '+angle+' DEG'
   filters.push('['+i+':v]crop=450:680:0:30,drawbox=x=0:y=0:w=iw:h=44:c=0x101b30@0.93:t=fill,drawtext=fontfile=\'C\\\\:/Windows/Fonts/arialbd.ttf\':text='+label+':fontsize=22:fontcolor='+(mode==='base'?'white':'0x8affe0')+':x=(w-tw)/2:y=10[v'+i+']')
  }
  filters.push('[v0][v1][v2]hstack=3[top]','[v3][v4][v5]hstack=3[bottom]','[top][bottom]vstack,split=2[a][b]','[b]trim=start=1.2:end=2.8,setpts=2*(PTS-STARTPTS),fps=30[slow]','[a][slow]concat=n=2:v=1:a=0,fps=30[v]')
  ff([...inputs,'-filter_complex',filters.join(';'),'-map','[v]','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',out('angle-'+angle+'.mp4')])
 }
 ff(['-i',out('angle-0.mp4'),'-i',out('angle-45.mp4'),'-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',out('compare.mp4')])
 ff(['-ss','1.7','-i',out('compare.mp4'),'-frames:v','1','-q:v','2',out('sheet.jpg')])
 const pass=rows.every(r=>r.pass)
 save('review.json',{pass,units:'metres, radians, frames at 30 fps',rows})
 if(!pass)throw Error('V11 measurement failure. See review.json')
}
async function main(){
 fs.mkdirSync(dir,{recursive:true})
 if(process.argv[3]==='finish')return finish()
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
 for(const mode of modes){
  if(process.argv[3]&&process.argv[3]!==mode)continue
  for(const angle of [0,45])for(const who of actors){
   if(fs.existsSync(out([who,angle,mode].join('-')+'.mp4')))throw Error('Choose a fresh output directory')
   await render(b,code,who,angle,mode)
  }
 }
 }finally{await b.close()}
 if(!process.argv[3])finish()
}
main().catch(e=>{console.error(e);process.exitCode=1})
