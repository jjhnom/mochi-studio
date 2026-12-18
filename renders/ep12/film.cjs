// Run from the project root. Sample sheets are written under engine/test_out.
const fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process'),{once}=require('events')
const {chromium}=require('../../engine/node_modules/playwright-core')
const {buildSync}=require('../../engine/node_modules/esbuild')
const {compile}=require('../../engine/timeline.cjs'),{mix,ffmpeg}=require('../../engine/mix.cjs')
const base=__dirname,ep=require('./ep12.json'),plan=compile(ep),sample=process.argv[2]!=='final'
const dir=sample?path.resolve('engine/test_out/ep12',process.argv[2]||'first'):base
if(sample)plan.size=[360,640]
fs.mkdirSync(dir,{recursive:true})
const {pcm,voices}=mix(ep,base,plan.count)
const bundle=buildSync({entryPoints:[path.resolve('engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
async function run(){
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 let ff
 try{
 const p=await b.newPage();let error
 p.on('pageerror',e=>error=e)
 await p.addScriptTag({content:bundle})
 await p.evaluate(([s,v])=>window.setup(s,v),[plan,voices])
 await p.evaluate(require('./screens.cjs'),{...plan.shots.map(x=>({at:x.at})),width:plan.size[0],height:plan.size[1]})
 const render=async f=>{const jpg=await p.evaluate(f=>window.frame(f),f);if(error)throw error;return Buffer.from(jpg,'base64')}
 if(sample){
  const frames=plan.shots.flatMap((s,i)=>[...(i===0||i===4?[s.at+31]:[]),Math.round((voices[i].start+.53*require('./takes.json')[i].duration)*30),...([8,9,18].includes(i)?[s.end-8]:[])])
  const out=[];for(const f of frames)out.push(await render(f))
  execFileSync(ffmpeg,['-v','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=216:384,tile=6x4:padding=3','-frames:v','1','-q:v','2',path.join(dir,'sheet.jpg')],{input:Buffer.concat(out)})
  console.log(frames);return
 }
 const sound=path.join(dir,'mix.f32le'),movie=path.join(dir,'ep12.mp4')
 fs.writeFileSync(sound,pcm)
 ff=spawn(ffmpeg,['-nostdin','-loglevel','error','-n','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-f','f32le','-ar','48000','-ac','2','-i',sound,'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const done=once(ff,'close');ff.stdin.on('error',e=>error=e)
 for(let f=0;f<plan.count;f++){
  if(!ff.stdin.write(await render(f)))await once(ff.stdin,'drain')
  if(f%300===0)console.log(f,plan.count)
 }
 ff.stdin.end();if((await done)[0]!==0||error)throw error||Error('encode')
 fs.unlinkSync(sound)
 console.log(movie,plan.count)
 }finally{if(ff&&ff.exitCode==null)ff.kill();await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
