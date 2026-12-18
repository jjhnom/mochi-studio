const path=require('node:path'),fs=require('node:fs'),{execFileSync,spawn}=require('node:child_process'),{once}=require('node:events')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile}=need('./timeline.cjs'),{ffmpeg,mix}=need('./mix.cjs')
const out=path.join(engine,'test_out','daily'),file=f=>path.join(out,f)
const preview=process.argv.includes('--preview')
const ep={fps:30,size:[1080,1920],design:'v4',motion:'spring',physics:true,seed:42,cinema:true,safeCaptions:true,shots:[],interactions:[]}
const scenes=[
 ['drink','아침은 아이스 라테로.', 'pantry',90,7,4.97,1.5,1.43],
 ['typing','열심히 쓰고…','office_day',84,-12,5.9,1.37,1.83],
 ['mouse','전송!', 'office_day',48,-21,3.8,1.06,1.85],
 ['phone','잠깐, 첨부 파일은?', 'office_dusk',90,-17,5.72,1.88,1.61],
 ['pat','괜찮아. 다시 보내면 돼.', 'corridor',84,0,10.08,1.58,1.72],
 ['highfive','이번엔 제대로 보냈다!', 'lobby',72,0,10.2,1.56,1.61],
 ['hug','오늘도 고생했어.', 'office_dusk',102,0,9.9,1.71,1.78]
]
let total=0
const pick=[]
for(const [i,[type,text,set,n,orbit,dist,height,eyeY]] of scenes.entries()){
 const start=total/30,dur=n/30,pair=i>=4,sit=i===1||i===2
 const actor=(who,x,z,yaw,keys)=>({who,keys:[[0,{pose:sit?'sit_desk':'stand',x,z,yaw,closed:0,shock:0,mood:.1,ears:0,part:.025}],...keys]})
 const mochi=actor('mochi',type==='hug'?.896:pair? .935:0,0,type==='hug'?-7:pair?-13:0,
  type==='phone'?[[.8,{shock:.2}],[1.16,{shock:.94,mood:-.52,ears:-.14,part:.65}],[2.6,{mood:-.7,shock:.21,ears:.82,part:.16}]]:
  type==='drink'?[[.8,{mood:.27}],[1.1,{closed:1}],[1.72,{closed:.94}],[2.36,{closed:0,mood:.79,part:.42}]]:
  type==='pat'?[[.15,{mood:-.53,ears:1.1,lookUp:-.42}],[1.65,{mood:.16,ears:.45,lookUp:.14}],[2.38,{mood:.53,ears:0,turn:-18,lookUp:.4}]]:
  type==='hug'?[[.89,{mood:.76,ears:.48}],[2.6,{mood:.81,ears:.38}],[3.35,{mood:.66,ears:0}]]:
  [[dur*.4,{mood:sit? .05:.88,part:sit? .02:.49,ears:.15}],[dur*.83,{mood:.55}]])
 const actors=[mochi]
 if(pair)actors.push(actor('bear',type==='hug'?-.895:-.925,type==='hug'?-.24:0,type==='hug'?9:18,[[.6,{mood:.32,lookUp:-.38,turn:10}],[dur*.58,{mood:.85,part:.28}],[dur*.92,{mood:.43}]]))
 const cam=(distance,angle)=>({x:pair?-.07:0,z:0,dist:distance,orbit:angle,height,eyeY,focusZ:.5,aperture:.28,exposure:1.06})
 ep.shots.push({id:type,start,dur,set,actors,camera:{keys:[[0,cam(dist+.25,orbit-3)],[dur,cam(dist,orbit+2)]]},texts:[{style:'caption',text,t0:.12,t1:dur-.08}]})
 ep.interactions.push({id:type,type,who:pair?'bear':'mochi',...(pair?{partner:'mochi'}:{}),...(type==='phone'?{message:'첨부가 없어요'}:{}),shots:[type],t0:start,t1:(total+n)/30})
 if(type==='phone'){
  ep.shots.at(-1).texts[0].t0=1.13
  ep.shots.at(-1).texts.push({style:'notify',text:'곰 부장/모찌 씨, 첨부가 없어요.',icon:'✉',t0:.73,t1:2.32})
  pick.push(total+12)
 }
 pick.push(total+Math.round(n*([.49,.47,.35,.52,.35,.5,.56][i])))
 total+=n
}
function movieSheet(name,source,cols=4){
 const vf='select='+pick.map(i=>'eq(n\\,'+i+')').join('+')+',scale=360:640,tile='+cols+'x'+Math.ceil(pick.length/cols)+':padding=4:color=0x15182a'
 execFileSync(ffmpeg,['-loglevel','error','-i',source,'-vf',vf,'-frames:v','1','-q:v','2','-y',file(name)])
}
async function run(){
 fs.mkdirSync(out,{recursive:true})
 ep.music={file:'daily.wav',gain:1.65}
 fs.writeFileSync(file('daily.wav'),require('./daily-sound.cjs')(ep,total))
 fs.writeFileSync(file('daily.json'),JSON.stringify(ep,null,2))
 const plan=compile(ep),{voices,pcm}=mix(ep,out,total)
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  if(preview)plan.size=[540,960]
  await page.evaluate(([p,v])=>{window.inspectInteraction=x=>window.log=x;return window.setup(p,v)},[plan,voices])
  async function draw(f){
   const result=await page.evaluate(i=>{window.log=null;const img=window.frame(i);return {img,act:window.log?.actions}},f)
   if(errors.length)throw Error(errors.join('\n').slice(0,750))
   return result
  }
  const rows=[],refs=new Map()
  let ff,done
  if(!preview){
   fs.writeFileSync(file('mix.pcm'),pcm)
   ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-f','f32le','-ar','48000','-ac','2','-i',file('mix.pcm'),'-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',file('daily.mp4')],{stdio:['pipe','ignore','inherit'],windowsHide:true})
   done=once(ff,'close')
  }
  const frames=preview?(process.argv[3]?process.argv[3].split(',').map(Number):pick):Array.from({length:total},(_,i)=>i)
  for(const f of frames){
   const {img,act}=await draw(f),buf=Buffer.from(img,'base64')
   if(preview)fs.writeFileSync(file('f'+f+'.jpg'),buf)
   if(!act)throw Error("Missing action at "+f)
   if(!preview&&!ff.stdin.write(buf))await once(ff.stdin,'drain')
   if(pick.includes(f))refs.set(f,img)
   if(!preview&&f%60===0)console.log(f+'/'+total)
   rows.push({f,act})
  }
  if(ff){ff.stdin.end();if((await done)[0])throw Error('Encoder failed')}
  const seek=[]
  for(const [f,img] of [...refs].reverse())seek.push({f,same:(await draw(f)).img===img})
  const report=require('./daily-review.cjs')(rows,seek,ep)
  fs.writeFileSync(file(preview?'preview.json':'review.json'),JSON.stringify({rows,seek,...report},null,1))
  if(!preview&&Object.values(report.checks).some(ok=>!ok))throw Error('Daily contact review failed')
  if(!preview)movieSheet('daily_sheet.jpg',file('daily.mp4'))
  if(seek.some(x=>!x.same))throw Error('seek mismatch')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
