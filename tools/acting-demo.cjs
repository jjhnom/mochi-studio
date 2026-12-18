const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const base=path.resolve(__dirname,'..'),engine=path.join(base,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const file=name=>path.join(engine,'test_out','acting',name)
const {compile,state}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const preview=process.argv.includes('--preview')
const picks=[14,37,109,191,229,321,356,414]
fs.mkdirSync(path.dirname(file('script.json')),{recursive:true})
if(!fs.existsSync(file('script.json')))fs.writeFileSync(file('script.json'),JSON.stringify({
  "episode": 95,
  "seed": 95,
  "lines": [
    {
      "who": "부장",
      "text": "모찌 씨, 잠깐만요.",
      "emotion": "평온"
    },
    {
      "who": "모찌",
      "text": "또… 야근이에요?",
      "emotion": "당황"
    },
    {
      "who": "부장",
      "text": "아니요. 오늘 생일이잖아요.",
      "emotion": "행복"
    },
    {
      "who": "부장",
      "text": "생일 축하해요. 오늘은 일찍 가요.",
      "emotion": "행복"
    },
    {
      "who": "모찌",
      "text": "기억해 주셨어요?",
      "emotion": "감동"
    },
    {
      "who": "모찌",
      "text": "감사합니다, 부장님.",
      "emotion": "행복"
    }
  ]
},null,2))
if(!fs.existsSync(file('takes.json'))||process.argv.includes('--dub')){
 const python=process.env.MOCHI_PYTHON||path.join(base,'.venv','Scripts','python.exe')
 execFileSync(python,[path.join(engine,'production','dub.py'),path.dirname(file('script.json'))],{stdio:'inherit'})
}
const lines=require(file('takes.json'))
const voices=lines.map(({who,file,text,spoken,mouthText,tags},i)=>({file,who:who==='부장'?'bear':'mochi',spoken,mouthText,tags,start:[.8,3.26,5.07,7.12,10.17,12.9][i],caption:text.replace('축하해요. ','축하해요./')}))
function scene(id,start,dur,x,height,dist,orbit,beats,boss){
 const cam=d=>({x,z:0,height,eyeY:height+.06,dist:d,orbit,focusZ:0,aperture:.32,exposure:1.04})
 const actor=(who,x,yaw,beats)=>({who,beats,keys:[[0,{x,z:0,yaw,pose:'stand',mood:0}]]})
 return {id,set:'office_dusk',start,dur,camera:{keys:[[0,cam(dist+.42)],[dur,cam(dist)]]},
 actors:[actor('bear',-1.04,38,boss),actor('mochi',1.04,-35,beats)]}
}
const beat=(at,emotion,blend=.46,intensity=1)=>({at,emotion,blend,intensity})
const ep={version:8,fps:30,size:[1080,1920],physics:true,acting:true,motion:'spring',seed:95,design:'v4',cinema:true,safeCaptions:true,voices,
 shots:[
  scene('call',0,3,-.06,1.64,10.6,0,[beat(0,'기쁨',.34,.74),beat(1,'당황',.25,.8),beat(1.98,'불안',.58)],[beat(0,'설렘',.58,.32)]),
  scene('overtime',3,2,1.04,1.73,5.05,-38,[beat(1.2,'실망',.72,.76)],[]),
  scene('birthday',5,4.5,-.05,1.78,10.24,1,[beat(.87,'당황',.28,.77),beat(1.57,'안도',.76),beat(3.9,'설렘',.53,.7)],[beat(.24,'기쁨',.67,.55),beat(2.1,'행복',.69,.68)]),
  scene('thanks',9.5,3.1,1.04,1.78,4.8,-38,[beat(0,'감동',.52)],[]),
  scene('smile',12.6,2.9,-.04,1.68,10.37,0,[beat(.23,'행복',.98,.97),beat(1.86,null,1.8)],[beat(.05,'안도',.66)])
 ],
 interactions:[{type:'look',who:'bear',keys:[[0,[1,1.75,.93]]]},{type:'look',who:'mochi',keys:[[0,[1,1.3,2]],[1.25,[-1,2.46,.98]],[3.95,[0,.7,1]],[5.65,[-1,2.5,.94]],[10.44,[-.11,1.65,1.37]],[12.53,[-1,2.45,.91]]]}],
 music:{file:'score.wav',gain:.67},sfx:[{file:'../../../assets/sfx/ding.wav',t:.47,pan:-.76,gain:.14}]}
function score(){
 const n=48000*15.5,b=Buffer.alloc(44+2*n)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40)
 for(const [i,chord] of [[48,64,67,74],[45,60,64,71],[41,60,65,69],[43,59,62,69],[48,60,64,67,74]].entries()){
  for(const [j,note] of chord.entries()){
   const at=6.35+1.67*i+j*.235
   for(let k=0;k<2.45*48000;k++){
    const pos=Math.round(at*48000)+k
    if(pos>=n)break
    const t=k/48000,x=2*Math.PI*t*440*2**((note-69)/12)
    const v=(Math.sin(x)+.27*Math.sin(2.003*x)+.12*Math.sin(3*x))*Math.min(1,t*145)*Math.exp(-t*2.55)*(j?2600:3700)
    b.writeInt16LE(Math.round(b.readInt16LE(44+2*pos)+v),44+2*pos)
   }
  }
 }
 fs.writeFileSync(file('score.wav'),b)
}
async function run(){
 score()
 fs.writeFileSync(file('acting.json'),JSON.stringify(ep,null,2))
 const plan=compile(ep),{voices:audio}=mix(ep,path.dirname(file('acting.json')),plan.count)
 if(!preview)execFileSync(process.execPath,[path.join(engine,'render.cjs'),file('acting.json'),file('acting.mp4')],{stdio:'inherit'})
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  if(preview)plan.size=[540,960]
  await page.evaluate(([p,a])=>{window.inspectInteraction=l=>window.info=l;return window.setup(p,a)},[plan,audio])
  const draw=f=>page.evaluate(f=>({jpg:window.frame(f),tears:window.info?.tear}),f)
  const frames=[],images=[]
  for(const f of picks){
   const {jpg,tears}=await draw(f)
   const {actors}=state(plan.shots.find(s=>s.end>f),f,audio).project
   const e=actors.find(a=>a.who==='mochi').emotion
   frames.push({f,feeling:e.feeling,earSide:e.earSide,fidget:e.fidget,wet:e.wet,drop:e.drop,tears})
   images.push(Buffer.from(jpg,'base64'))
  }
  for(const row of [...frames].reverse())row.same=images[picks.indexOf(row.f)].equals(Buffer.from((await draw(row.f)).jpg,'base64'))
  fs.writeFileSync(file(preview?'preview.json':'review.json'),JSON.stringify({frames,total:plan.count},null,2))
  execFileSync(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=4','-frames:v','1','-q:v','2',file(preview?'preview.jpg':'acting_sheet.jpg')],{input:Buffer.concat(images)})
  if(!frames.every(x=>x.same))throw Error('Inconsistent seek')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
