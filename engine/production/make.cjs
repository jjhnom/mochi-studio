const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const {validate,direct}=require('./direct.cjs')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const save=(f,x)=>fs.writeFileSync(f,JSON.stringify(x,null,2))
const run=(exe,args)=>execFileSync(exe,args,{stdio:'inherit'})
async function main(input,...args){
 if(!input)throw Error('node engine/production/make.cjs episodes/ep02.json [--plan | --preview] [--out 폴더]')
 const s=input.endsWith('.json')?read(input):await require('./script.cjs')(input,args)
 validate(s)
 const name='ep'+String(s.episode).padStart(2,'0')
 const root=path.join(__dirname,args.includes('--preview')?'../../cache/preview':'../../renders')
 const variant=args.includes('--retake'),v14=args.includes('--v14')
 const stem=name+(variant?'-retake':'')+(v14?'-v14':'')
 let dir=path.join(root,stem)
 // --out: a separate test folder (V10 demos). Never inside the episode folders, never over another script's result.
 const outAt=args.indexOf('--out')
 if(outAt>=0){
  // Real paths, case-insensitive on Windows, checked before anything is written (production/outdir.cjs).
  dir=require('./outdir.cjs').outDir(args[outAt+1],path.resolve(__dirname,'../..'),s,read)
 }
 else for(let i=2;fs.existsSync(path.join(dir,'script.json'))&&(v14||JSON.stringify(read(path.join(dir,'script.json')))!==JSON.stringify(s));i++)dir=path.join(root,v14?stem+'-r'+i:name+'-r'+i+(variant?'-retake':''))
 fs.mkdirSync(dir,{recursive:true})
 const out=n=>path.join(dir,n)
 save(out('script.json'),s)
 const python=path.resolve(__dirname,'../../.venv/Scripts/python.exe')
 const sighs=ep=>ep.shots.flatMap((shot,i)=>shot.performance.events.some(e=>e.name==='한숨')?[i]:[])
 function plan(indices){
 run(process.env.MOCHI_PYTHON||(fs.existsSync(python)?python:'python'),[path.join(__dirname,'dub.py'),dir,JSON.stringify(indices)])
 const takes=read(out('takes.json'))
 const envelopes=takes.map(t=>{
  const {execFileSync}=require('child_process')
  const pcm=execFileSync(require('../mix.cjs').ffmpeg,['-v','error','-i',out(t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:36e6})
  return require('../motion.cjs').envelope(new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4),1).map((v,j)=>t.tags.some(q=>j/30<q.end&&(j+1)/30>q.start)?null:v)
 })
 return {takes,ep:direct(s,takes,envelopes,8)}
 }
 const initial=sighs(direct(s,s.lines.map(l=>({...l,duration:2.5}))))
 let {ep,takes}=plan(initial)
 if(String(initial)!==String(sighs(ep)))({ep,takes}=plan(sighs(ep)))
 if(v14)require('../v14/dialogue.cjs').prepare(ep)
 save(out('takes.json'),takes)
 if(args.includes('--preview'))ep.size=[360,640]
 for(const f of new Set(ep.sfx.map(a=>a.file))){
  if(f==='sweat.wav')require('./music.cjs').sweat(out(f))
  else fs.copyFileSync(path.join(__dirname,'../../assets/sfx',f),out(f))
 }
 require('./music.cjs')(ep,out(ep.music.file))
 save(out(name+'.json'),ep)
 if(ep.studio)save(out('plan10.json'),ep.studio)
 run(process.env.MOCHI_PYTHON||(fs.existsSync(python)?python:'python'),[path.join(__dirname,'room8.py'),dir,name])
 const dur=ep.shots.at(-1).start+ep.shots.at(-1).dur
 console.log(name,dur,'seconds',dir)
 if(Math.abs(dur-s.seconds)>.03)console.warn('대사 길이와 여백에 맞춰 재생 시간을 조정했습니다.')
 if(args.includes('--plan'))return
 run(process.execPath,[path.join(__dirname,'../render.cjs'),out(name+'.json'),out(name+'.mp4'),...(v14?['--v14']:[])])
 if(v14)require('../v14/check.cjs').check(out(name+'.json'),out(name))
 await require('./review.cjs')(dir,name)
 if(ep.studio)await require('./review10.cjs')(dir,name,{v14})
}
main(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
