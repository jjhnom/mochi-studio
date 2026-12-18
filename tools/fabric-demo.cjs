const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile,state}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const file=n=>path.join(engine,'test_out','fabric',n)
const preview=process.argv.includes('--preview')
const reviewOnly=process.argv.includes('--review')
const picks=[20,45,66,138,157,221,305,339]
const camera=(dist,height,orbit=0)=>({dist,height,orbit,eyeY:height+.11,exposure:1.06,focusZ:.25,aperture:.22})
const still=(who,keys)=>({who,keys:[[0,{x:0,z:0,pose:'stand',mood:.11}],...keys]})
const windKeys=[[0,0],[.48,0],[.79,.96],[1.47,.87],[1.85,-.62],[2.27,0]]
const ep={fps:30,size:[1080,1920],seed:96,physics:true,fabric:true,design:'v4',motion:'spring',cinema:true,
 locomotion:{run:{who:'mochi',path:[[-1.9,-1.35],[4,2.7]],keys:[[0,0],[.32,0],[.8,.59],[1.8,2.67],[2.15,3.37],[2.35,3.58],[3.2,3.58]],hops:[{t:1.26,air:.42,height:.34}],brake:{t:2.15,skid:.2}}},
 shots:[
 {id:'run',start:0,dur:3.2,set:'corridor',camera:{follow:{track:'run',lead:.05,smooth:.19},keys:[[0,camera(6.54,1.43,23)],[3.2,camera(6.42,1.49,15)]]},actors:[{who:'mochi',locomotion:'run',keys:[[0,{mood:.47}],[1.14,{mood:.71}],[2.1,{mood:.3,turn:-29}],[2.55,{turn:-48,shock:.28}]]}]},
 {id:'coat',start:3.2,dur:3,set:'snowstop',windKeys,gesture:'shiver',camera:{keys:[[0,camera(6.86,1.55,-6)],[3,camera(6.31,1.55,4)]]},actors:[still('mochi',[[.46,{turn:-18}],[.93,{shock:.49,turn:11,ears:.42,mood:-.46}],[2.65,{shock:0,ears:0,turn:-5,mood:.41}]])]},
 {id:'fur',start:6.2,dur:3,set:'snowstop',windKeys,camera:{keys:[[0,camera(3.96,1.82,-13)],[3,camera(3.85,1.83,2)]]},actors:[still('mochi',[[.55,{turn:-7}],[.88,{closed:1,ears:.49,mood:-.05}],[1.29,{closed:.79}],[1.68,{closed:0,turn:12}],[2.6,{mood:.79,turn:0,ears:0}]])]},
 {id:'tie',start:9.2,dur:3,set:'office_day',windKeys,camera:{keys:[[0,camera(7.53,1.82,7)],[3,camera(7.1,1.82,-7)]]},actors:[still('bear',[[.7,{turn:-19}],[1.2,{turn:11,shock:.32}],[2.36,{turn:0,mood:.85,shock:0}]])]}
 ],music:{file:'breeze.wav',gain:.93}}
function music(){
 const n=ep.shots.at(-1),count=Math.round((n.start+n.dur)*48000)
 const b=require('./daily-sound.cjs')({...ep,interactions:[]},count/1600)
 let seed=96,low=0
 for(let i=0;i<count;i++){
  const t=i/48000
  low+=.038*((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1-low)
  const air=[4.24,5.1,7.32,8.12,10.16].reduce((v,k)=>v+Math.exp(-(((t-k)/.37)**2)),0)
  const v=b.readInt16LE(44+2*i)*.81+air*low*8000
  b.writeInt16LE(Math.round(Math.max(-32767,Math.min(32767,v*Math.min(1,(count-i)/19000)))),44+2*i)
 }
 fs.writeFileSync(file('breeze.wav'),b)
}
async function run(){
 fs.mkdirSync(path.dirname(file('fabric.json')),{recursive:true})
 music()
 const before={...ep,fabric:false}
 for(const [name,script] of [['fabric',ep],['previous',before]])fs.writeFileSync(file(name+'.json'),JSON.stringify(script,null,2))
 const plan=compile(ep),{voices}=mix(ep,path.dirname(file('fabric.json')),plan.count)
 if(preview)plan.size=[540,960]
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(([p,a])=>{window.probeActor=(who,m)=>{window.info={who,flow:m.coatLength.flow.value.toArray(),badgeAngle:m.badge.rotation.z,tieAngle:m.tie?.rotation.z}};return window.setup(p,a)},[plan,voices])
  const draw=f=>page.evaluate(f=>({jpg:window.frame(f),info:window.info}),f)
  const images=[],frames=[]
  for(const f of picks){
   const {jpg,info}=await draw(f)
   if(errors.length)throw Error(errors.join(' ').slice(0,600))
   const shot=plan.shots.find(s=>s.end>f)
   frames.push({f,shot:shot.id,...info,...state(shot,f,[]).project.actors[0].fabric})
   images.push(Buffer.from(jpg,'base64'))
  }
  for(const row of [...frames].reverse())row.same=images[picks.indexOf(row.f)].equals(Buffer.from((await draw(row.f)).jpg,'base64'))
  fs.writeFileSync(file(preview?'preview.json':'review.json'),JSON.stringify({frames,total:plan.count},null,2))
  execFileSync(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=4','-frames:v','1','-q:v','2',file(preview?'preview.jpg':'fabric_sheet.jpg')],{input:Buffer.concat(images)})
  if(!frames.every(x=>Math.abs(x.flow[0]-.85*x.fur)<1e-6&&Math.abs(x.flow[2]-.69*x.drag)<1e-6))throw Error('Fur uniform did not follow baked motion')
  if(!frames.every(x=>x.same))throw Error('Inconsistent seek')
 }finally{await b.close()}
 if(preview||reviewOnly)return
 for(const name of ['fabric','previous'])execFileSync(process.execPath,[path.join(engine,'render.cjs'),file(name+'.json'),file(name+'.mp4')],{stdio:'inherit'})
 const label=(i,text)=>'['+i+':v]scale=720:1280,drawtext=fontfile=arial.ttf:text='+text+':x=30:y=35:fontsize=40:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=14[v'+i+']'
 const vf=label(0,'V9.5')+';'+label(1,'V9.6')+';[v0][v1]hstack=inputs=2[v]'
 execFileSync(ffmpeg,['-loglevel','error','-y','-i',file('previous.mp4'),'-i',file('fabric.mp4'),'-filter_complex',vf,'-map','[v]','-map','1:a','-c:a','copy','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',file('compare.mp4')],{cwd:path.join(process.env.WINDIR,'Fonts')})
}
run().catch(e=>{console.error(e);process.exitCode=1})