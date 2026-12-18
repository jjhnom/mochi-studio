// Render the acting reel with the regular episode pipeline. --preview only draws the contact sheet.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const engine=path.resolve(__dirname,'../engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs')
const out=path.join(engine,'test_out','emotions'),file=x=>path.join(out,x)
const dur=2.4,frames=Math.round(dur*30)
const scenes=[
 ['기쁨','드디어 금요일이다!', 'office_day',-7,5.6,'#ffdf82',.66],
 ['설렘','오늘은 치킨 시켜 먹어야지.', 'pantry',16,5.2,'#ffb9d1',1.14],
 ['당황','어? 부장님이 왜 여기…', 'corridor',-9,5.32,'#8de5f1',.87],
 ['불안','설마 또 야근인가?', 'corridor',7,5.1,'#cfbeff',1.06],
 ['분노','퇴근 1분 전이라고요!', 'office_dusk',-4,5.12,'#ff957d',1.16],
 ['억울함','저 어제도 밤샜는데요…', 'office_dusk',12,5.73,'#f7b4c8',.96],
 ['실망','내 치킨…', 'meeting_rain',-13,6.72,'#94deff',1.33],
 ['체념','네… 파일 열게요.', 'meeting_rain',9,6.02,'#b5c8e5',1.77],
 ['슬픔','오늘은 진짜 일찍 가고 싶었는데.', 'office_night',-7,6.1,'#98c8ff',1.36],
 ['감동','어… 저 주려고 사 오셨어요?', 'corridor',18,4.82,'#ffc5a1',1.49],
 ['안도','아, 야근 아니었구나.', 'corridor',-13,5.26,'#a1efd4',1.15],
 ['행복','역시 치킨은 따뜻할 때지!', 'home_office',4,5.79,'#ffdc83',1.15]
]
const ep={fps:30,size:[1080,1920],design:'v4',motion:'spring',seed:91,cinema:true,physics:true,music:{file:'friday.wav',gain:3.04},interactions:[],shots:[]}
for(const [i,[emotion,line,set,yaw,d,accent]] of scenes.entries()){
 const id='m'+(i+1),start=i*frames/30,dir=Math.sign(yaw),sad=['슬픔','감동'].includes(emotion)
 const cam=(dist,orbit)=>({x:0,z:0,dist,orbit,height:1.55,eyeY:1.72,aperture:.24,focusZ:.58,exposure:set==='office_night'?1.38:1.06})
 ep.shots.push({id,set,start,dur,wind:i===6?-.27:.09,
  camera:{keys:[[0,cam(d+(i===2?.96:.23),dir*1.7)],[i===2?.3:dur,cam(d,-dir*2.4)]]},
  actors:[{who:'mochi',emotion,keys:[[0,{x:0,z:0,yaw:yaw-dir*12,pose:'stand'}],[.55,{yaw}],[dur,{yaw:yaw-dir*5}]]}],
  texts:[{style:'emotion',text:emotion,line,index:i+1,total:scenes.length,accent,t0:0,t1:dur}]})
 if(sad)ep.interactions.push({type:'tear',who:'mochi',shots:[id],t0:start+.46,t1:start+dur})
}
// A small original music-box score. The opening motif returns in the last bar.
function score(){
 const rate=48000,a=new Float32Array(Math.round(rate*dur*scenes.length))
 function note(at,n,v,bass=false){
  const f=440*2**((n-69)/12),offset=Math.round(at*rate)
  for(let i=0;i<rate*2&&offset+i<a.length;i++){
   const t=i/rate,p=2*Math.PI*t*f,s=Math.sin
   a[offset+i]+=v*(1-Math.exp(-110*t))*Math.exp(-(bass?2.85:4.7)*t)*(s(p)+.25*s(p*2.002)+.15*s(3.02*p)*Math.exp(-6*t)+.08*s(5.41*p)*Math.exp(-11*t))
  }
 }
 const chords=[[48,64,67,72],[53,65,69,76],[47,62,65,71],[45,60,64,71],[41,60,65,68],[43,59,62,67],[45,60,64,69],[41,57,60,64],[38,57,62,65],[43,59,65,74],[41,60,65,69],[48,64,67,72]]
 chords.forEach(([b,x,y,z],i)=>{
  const t=i*dur
  note(t,b,.155,true);note(t+.04,x,.098);note(t+.31,y,.089);note(t+.62,z,.184)
  if(i<6||i>=9){note(t+1.21,y,.134);note(t+1.52,x,.1);note(t+1.83,i===11?z:y,.121)}
  else note(t+1.42,x,.13)
 })
 const wav=Buffer.alloc(44+a.length*2)
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28)
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(a.length*2,40)
 a.forEach((x,i)=>wav.writeInt16LE(Math.round(x*32767),44+i*2));fs.writeFileSync(file('friday.wav'),wav)
}
const picks=scenes.map((s,i)=>i*frames+Math.round(30*s[6]))
async function preview(){
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',x=>{if(x.type()==='error')errors.push(x.text())})
  const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}})
  await p.addScriptTag({content:code.outputFiles[0].text})
  await p.evaluate(plan=>window.setup(plan,[]),compile({...ep,size:[540,960]}))
  const grab=f=>p.evaluate(f=>window.frame(f),f)
  const images=[]
  for(const f of picks){images.push(await grab(f));if(errors.length)throw Error(errors.join('\n').slice(0,1800))}
  for(let i=picks.length-1;i>=0;i--)if(await grab(picks[i])!==images[i])throw Error('Seek mismatch '+picks[i])
  if(errors.length)throw Error(errors.join('\n').slice(0,1800))
  const sheet=await p.evaluate(async imgs=>{
   const c=document.createElement('canvas');c.width=4*270;c.height=3*480
   for(const [i,src] of imgs.entries()){
    const im=new Image();im.src='data:image/jpeg;base64,'+src;await im.decode()
    c.getContext('2d').drawImage(im,i%4*270,Math.floor(i/4)*480,270,480)
   }
   return c.toDataURL('image/jpeg',.94).split(',')[1]
  },images)
  fs.writeFileSync(file('preview.jpg'),Buffer.from(sheet,'base64'))
  console.log('Reverse seek identical:',picks.length)
 }finally{await browser.close()}
}
async function main(){
 fs.mkdirSync(out,{recursive:true})
 const json=file('emotions.json'),movie=file('emotions.mp4')
 fs.writeFileSync(json,JSON.stringify(ep,null,2));score()
 await preview()
 if(process.argv.includes('--preview'))return
 execFileSync(process.execPath,[path.join(engine,'render.cjs'),json,movie],{stdio:'inherit',cwd:engine})
 const vf='select='+picks.map(i=>'eq(n\\,'+i+')').join('+')+',scale=360:640,tile=4x3:padding=4:color=0x17172a'
 execFileSync(ffmpeg,['-loglevel','error','-i',movie,'-vf',vf,'-frames:v','1','-q:v','2','-y',file('emotions_sheet.jpg')])
 const scan=execFileSync(ffmpeg,['-v','error','-i',movie,'-map','0:v','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(x=>/^0,/.test(x)).length
 if(scan!==compile(ep).count)throw Error('Frame count '+scan)
 fs.writeFileSync(file('review.json'),JSON.stringify({frames:scan,seconds:scan/30,reverseSeek540p:picks,stills:scenes.map(([emotion],i)=>({emotion,frame:picks[i]}))},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
