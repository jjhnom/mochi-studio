#!/usr/bin/env node
// V9.0 Beta demo 「치킨 한 봉지」: 곰 부장이 숨을 고르며 치킨 봉지를 건네고, 모찌가 두 손으로 받아 안은 뒤 자취방에서 한입 먹는다.
// Builds the scene from engine/interaction, synthesises the sound effects, renders, then reviews the result from the
// real transforms: palm-to-attach error, two-hand support time, prop motion across each change of owner, paw clearance,
// look order, bite contact, chewing, tears, and sequential / reverse / random seeks. A second scene hands papers from
// 곰 부장 to 박 과장 with the same module (configuration only).
//
//   node tools/beta-demo.cjs                 # everything into engine/test_out/beta (works from an empty folder)
//   node tools/beta-demo.cjs --scene-only    # write the scene JSON files and sound effects only
//   node tools/beta-demo.cjs --preview 0,120,150   # still frames into engine/test_out/beta/preview
//   node tools/beta-demo.cjs --out engine/test_out/beta2
const fs=require('node:fs'),path=require('node:path'),{spawnSync,execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine')
const cinematic=process.argv.includes('--cinematic')
const out=(()=>{
 const i=process.argv.indexOf('--out')
 const dir=path.resolve(root,i>=0?process.argv[i+1]:cinematic?'engine/test_out/cinema':'engine/test_out/beta')
 if(!path.relative(path.join(engine,'test_out'),dir)||path.relative(path.join(engine,'test_out'),dir).startsWith('..'))throw Error('--out must be inside engine/test_out')
 if(cinematic&&path.relative(path.join(engine,'test_out','beta'),dir)==='')throw Error('Keep the original Beta output')
 return dir
})()
const need=require('node:module').createRequire(path.join(engine,'package.json'))
const plan=require(path.join(engine,'interaction','plan.cjs'))
const locomotion=require(path.join(engine,'animation','locomotion.cjs'))
const {compile}=require(path.join(engine,'timeline.cjs'))
const {mix,ffmpeg}=require(path.join(engine,'mix.cjs'))
const FPS=30,COUNT=360,SR=48000
const r3=x=>Math.round(x*1000)/1000

// ---------------------------------------------------------------- scene
const ELEVATOR={x:13.8,z:-1.6,scale:1.35,wall:.7,embed:true}
// 모찌 waits facing the elevator, then turns left to 곰 부장 (standing turn on the Alpha locomotion: feet re-plant).
// Once the bag is hers, mochi takes half a step back (STEP, facing him) so the two big heads part for the hug.
// The path runs backwards from mochi's facing; face turns the body round to face along it.
const START={x:13.35,z:.2},FACE0=195,TURN=80,STEP=.22
const MOCHI={x:START.x,z:START.z,yaw:FACE0+TURN}
const BACK=MOCHI.yaw+180
const turn={who:'mochi',path:[[START.x,START.z],[START.x+Math.sin(BACK*Math.PI/180),START.z+Math.cos(BACK*Math.PI/180)]],
 keys:[[0,0],[5.25,0],[5.95,STEP],[12,STEP]],face:[[.62,FACE0-BACK],[1.38,MOCHI.yaw-BACK]]}
// 곰 부장 gives with his left hand so he can stand facing down the corridor, toward the camera side.
const BAG={id:'bag',shoulderSweep:19,holdOffset:-.105,type:'handoff',prop:'chicken_bag',giver:'bear',receiver:'mochi',
 grips:{giver:[{hand:'left',at:'handle'}],receiver:[{hand:'right',at:'bottomCorner'},{hand:'left',at:'lowerSide'}]},
 times:{offer:2.68,present:3.46,reach:3.5,contact:4.4,release:5.0,settle:6.15,retract:5.75},drop:.035}
function layout(){
 // Sweep shoulders toward the parcel before leaning. Reserve clearance in the head sphere
 // estimate, then inspect the actual fur meshes in the review.
 const g=plan.placeGiver({...BAG,retract:5.75,drop:.035},MOCHI,{bearing:0,comfort:.8,gap:.03})
 const yaw=((g.place.yaw%360)+540)%360-180
 return {bear:{...g.place,yaw:r3(yaw)},reach:g.reach,apart:g.apart}
}
// Pause a step short to exchange looks before turning the carrying shoulder toward the receiver.
// Placed by the planner (layout): the last step ends on the giving place.
function arrival(bear){
 const from={x:bear.x-2.55,z:bear.z+.3},D=Math.hypot(bear.x-from.x,bear.z-from.z),dir=Math.atan2(bear.x-from.x,bear.z-from.z)*180/Math.PI
 const end=[bear.x+.5*Math.sin(dir*Math.PI/180),bear.z+.5*Math.cos(dir*Math.PI/180)]
 let f2=bear.yaw-dir;f2=((f2%360)+540)%360-180
 return {who:'bear',path:[[r3(from.x),r3(from.z)],end.map(r3)],keys:[[0,0],[.12,.08],[.85,r3(D-.7)],[1.12,r3(D-.6)],[2.04,r3(D-.6)],[2.76,r3(D)]],
  face:[[0,0],[1.9,0],[2.5,r3(f2)]]}
}
function scene(){
 const {bear}=layout()
 const mid={x:(MOCHI.x+bear.x)/2,z:(MOCHI.z+bear.z)/2}
 const ahead=d=>({x:MOCHI.x+d*Math.sin(MOCHI.yaw*Math.PI/180),z:MOCHI.z+d*Math.cos(MOCHI.yaw*Math.PI/180)})
 const bagAt=ahead(.45)
 const lift={type:'elevator',...ELEVATOR,n:0}
 const mochi=keys=>({who:'mochi',locomotion:'turn',carry:'backpack',keys})
 const base={pose:'stand',mood:.1,shock:0,ears:0,gaze:0,lookUp:0}
 const bearActor=keys=>({who:'bear',locomotion:'arrive',keys:keys[0]?.[0]===0?[[0,{...base,...keys[0][1]}],...keys.slice(1)]:[[0,base],...keys]})
 const cam=keys=>({keys:keys.map(([t,k])=>[t,{focusZ:.6,aperture:.22,exposure:1.04,...k}])})
 const shots=[
  // Follow the arrival over his shoulder.
  {id:'b1_turn',start:0,dur:1.5,props:[lift],
   actors:[mochi([[0,{mood:0,shock:0,ears:.05,lookUp:0,gaze:0,turn:0}],[.3,{shock:.35,ears:.25}],[.9,{shock:.15}]]),bearActor([])],
   camera:cam([[0,{x:MOCHI.x-.45,z:MOCHI.z,orbit:-66,dist:6.4,height:1.45,eyeY:1.65}],[1.5,{x:MOCHI.x-.5,z:MOCHI.z,orbit:-68,dist:6.1,height:1.45,eyeY:1.65}]])},
  {id:'b2_offer',start:1.5,dur:1.0,props:[lift],
   actors:[mochi([[0,{mood:.05,shock:.15,ears:.2}],[.92,{mood:.2,shock:.25,ears:.1}]]),bearActor([[0,{mood:.15}],[.88,{mood:.35}]])],
   camera:cam([[0,{x:mid.x-.3,z:mid.z,orbit:5,dist:8.6,height:1.87,eyeY:1.93}],[1.0,{x:mid.x-.17,z:mid.z,orbit:3,dist:7.7,height:1.72,eyeY:1.84}]])},
  {id:'b3_handoff',start:2.5,dur:3.5,props:[lift],
   actors:[mochi([[0,{mood:.2,shock:.1,ears:.1}],[2.0,{mood:.3,shock:.2}],[2.9,{mood:.35,shock:.1}]]),bearActor([[0,{mood:.35}],[2.6,{mood:.5}]])],
   // Cut to the carrying paw for the last step, follow the lift, then track the receiver.
   camera:cam([[0,{x:mid.x+.08,z:bagAt.z,orbit:-14,dist:2.18,height:.78,eyeY:.93}],
    [.36,{x:mid.x+.1,z:bagAt.z,orbit:-20,dist:2.23,height:.78,eyeY:.92}],
    [.85,{x:bagAt.x-.12,z:bagAt.z,orbit:-30,dist:2.45,height:1.14,eyeY:1.2}],
    [2.75,{x:bagAt.x-.04,z:bagAt.z,orbit:-34,dist:2.24,height:1.12,eyeY:1.08}],
    [3.45,{x:ahead(.45-STEP).x-.04,z:ahead(.45-STEP).z,orbit:-34,dist:2.22,height:1.12,eyeY:1.12}]])},
  {id:'b4_hug',start:6.0,dur:1.4,props:[lift],
   actors:[mochi([[0,{mood:.35,shock:0,ears:0}],[.4,{mood:.55,lookUp:.1}],[1.4,{mood:.65}]]),bearActor([[0,{mood:.32}]])],
   camera:cam([[0,{x:MOCHI.x-.14,z:MOCHI.z,orbit:-32,dist:4.55,height:1.73,eyeY:1.85}],[1.4,{x:MOCHI.x-.21,z:MOCHI.z,orbit:-20,dist:4.42,height:1.92,eyeY:1.96}]])},
  {id:'b5_smile',start:7.4,dur:.8,props:[lift],
   actors:[mochi([[0,{mood:.7,lookUp:.1,ears:-.05}]]),bearActor([[0,{mood:.32}],[.62,{mood:.95}]])],
   camera:cam([[0,{x:bear.x+.64,z:bear.z,orbit:9,dist:6.8,height:2.23,eyeY:2.18}],[.8,{x:bear.x+.64,z:bear.z,orbit:12,dist:6.5,height:2.23,eyeY:2.18}]])},
  {id:'b6_home',start:8.2,dur:3.8,set:'home_office',
   actors:[{who:'mochi',keys:[[0,{x:.15,z:-1.15,yaw:8,pose:'stand',mood:.55,ears:0,shock:0,gaze:0,lookUp:0}],[1.25,{mood:.75}],[2.4,{mood:.85}]]}],
   camera:cam([[0,{x:.12,z:-1.15,orbit:-6,dist:4.4,height:1.4,eyeY:1.6}],[3.8,{x:.12,z:-1.15,orbit:-4,dist:4.0,height:1.42,eyeY:1.6}]])}
 ]
 for(const s of shots)s.set??='corridor'
 const interactions=[
  BAG,
  {type:'pant',who:'bear',t0:.85,t1:2.1},
  {type:'look',who:'mochi',shots:['b1_turn','b2_offer','b3_handoff','b4_hug','b5_smile'],keys:[[0,[ELEVATOR.x,3.3,ELEVATOR.z]],[.25,'bear'],[2.72,'bag'],[6.1,'bear']]},
  {type:'look',who:'bear',keys:[[0,'mochi'],[2.58,'bag'],[5.25,'mochi']]},
  {type:'tear',who:'mochi',t0:6.4,t1:8.25,shots:['b4_hug','b5_smile']},
  {id:'meal',type:'eat',who:'mochi',food:'drumstick',hand:'right',times:{lift:8.75,bite:9.55,away:10.15},chew:[9.72,11.75],shots:['b6_home']},
  {type:'twitch',who:'mochi',times:[10.45,10.95],shots:['b6_home']}
 ]
 const ep={fps:FPS,size:[1080,1920],seed:11,design:'v4',motion:'spring',cinema:true,safeCaptions:true,
  title:'V9 Beta 「치킨 한 봉지」',locomotion:{turn,arrive:arrival(bear)},interactions,shots}
 ep.sfx=soundCues(ep)
 return ep
}
// Papers: 곰 부장 hands a report to 박 과장 with the same module; only the configuration differs.
// Camera orbit square to the line between two places, on the open side of the corridor (+z, away from the wall).
function across(a,b){
 const axis=Math.atan2(b.x-a.x,b.z-a.z)*180/Math.PI
 const o1=axis+90,o2=axis-90
 return Math.cos(o1*Math.PI/180)>=Math.cos(o2*Math.PI/180)?o1:o2
}
function papersScene(){
 const FOX={x:0,z:0,yaw:-20}
 const it={id:'report',type:'handoff',prop:'papers',giver:'bear',receiver:'fox',
  grips:{giver:[{hand:'right',at:'far'}],receiver:[{hand:'right',at:'right'},{hand:'left',at:'left'}]},
  times:{offer:.4,present:1.3,reach:1.45,contact:2.25,release:2.75,settle:3.6,retract:3.4},drop:.03}
 const g=plan.placeGiver({...it,retract:3.4,drop:.03},FOX,{bearing:12,comfort:.8,gap:0})
 const mid={x:(FOX.x+g.place.x)/2,z:(FOX.z+g.place.z)/2}
 const ep={fps:FPS,size:[1080,1920],seed:5,design:'v4',motion:'spring',cinema:true,
  title:'V9 Beta 서류 건네기',interactions:[it,{type:'look',who:'fox',keys:[[0,'bear'],[1.2,'report'],[3.2,'bear']]},{type:'look',who:'bear',keys:[[0,'fox'],[.8,'report'],[2.9,'fox']]}],
  shots:[{id:'p1',start:0,dur:4.4,set:'corridor',
   actors:[{who:'fox',keys:[[0,{x:FOX.x,z:FOX.z,yaw:FOX.yaw,pose:'stand',mood:.1}],[3,{mood:.4}]]},{who:'bear',keys:[[0,{x:g.place.x,z:g.place.z,yaw:g.place.yaw,pose:'stand',mood:.3}]]}],
   // Square to the line between them (both profiles), a little below the heads.
   camera:{keys:[[0,{x:mid.x,z:mid.z,orbit:across(FOX,g.place),dist:5.2,height:1.25,eyeY:1.3,focusZ:.6,aperture:.22,exposure:1.04}]]}}]}
 ep.sfx=[{file:'sfx/room_corridor.wav',t:0,gain:.05},{file:'sfx/paper.wav',t:it.times.offer,gain:.35},{file:'sfx/paper.wav',t:it.times.contact,gain:.5},{file:'sfx/release.wav',t:it.times.release,gain:.45},{file:'sfx/paper.wav',t:it.times.settle-.3,gain:.3}]
 return {ep,place:g}
}

// ---------------------------------------------------------------- sound
let seed=1
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function wav(file,left,right=left){
 const n=left.length,buf=Buffer.alloc(44+n*4)
 buf.write('RIFF',0);buf.writeUInt32LE(36+n*4,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22)
 buf.writeUInt32LE(SR,24);buf.writeUInt32LE(SR*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n*4,40)
 for(let i=0;i<n;i++){
  buf.writeInt16LE(Math.round(32767*Math.max(-1,Math.min(1,left[i]))),44+i*4)
  buf.writeInt16LE(Math.round(32767*Math.max(-1,Math.min(1,right[i]))),46+i*4)
 }
 fs.writeFileSync(file,buf)
}
function lowpass(x,hz){const a=1-Math.exp(-2*Math.PI*hz/SR);let y=0;return x.map(v=>y+=a*(v-y))}
const highpass=(x,hz)=>{const l=lowpass(x,hz);return x.map((v,i)=>v-l[i])}
// Grains: short noise bursts with their own colour; the basis of paper, crunch and chew sounds.
function grains(n,list){
 const s=new Array(n).fill(0)
 for(const {at,len,amp,hi,lo} of list){
  const m=Math.round(len*SR),start=Math.round(at*SR),g=highpass(lowpass(Array.from({length:m},()=>rand()*2-1),hi),lo)
  for(let i=0;i<m&&start+i<n;i++)s[start+i]+=amp*g[i]*Math.sin(Math.PI*i/m)**.6
 }
 return s
}
function synth(dir){
 seed=11
 // Paper rustle: dozens of crinkles over half a second.
 {
  const n=Math.round(.6*SR),list=[]
  for(let i=0;i<46;i++)list.push({at:.55*rand()**1.3,len:.006+.03*rand(),amp:.5+.6*rand(),hi:3500+5000*rand(),lo:700+900*rand()})
  const s=grains(n,list),e=s.map((v,i)=>v*Math.min(1,i/SR/.02)*Math.exp(-Math.max(0,i/SR-.35)/.12))
  wav(path.join(dir,'paper.wav'),e,e.map((v,i)=>e[Math.max(0,i-40)]))
 }
 // Handle release: a light snap of the twisted paper handle and a little settle.
 {
  const n=Math.round(.32*SR),list=[{at:0,len:.012,amp:1.4,hi:6000,lo:1200},{at:.016,len:.02,amp:.6,hi:3000,lo:500}]
  for(let i=0;i<10;i++)list.push({at:.05+.2*rand(),len:.006+.012*rand(),amp:.25*rand(),hi:4000,lo:900})
  const s=grains(n,list)
  for(let i=0;i<Math.round(.08*SR);i++)s[i]+=.35*Math.sin(2*Math.PI*190*i/SR)*Math.exp(-i/SR/.02)
  wav(path.join(dir,'release.wav'),s)
 }
 // Crunchy bite: a dense burst of bright crackles over a soft thump.
 {
  const n=Math.round(.42*SR),list=[]
  for(let i=0;i<60;i++){const at=.22*rand()**1.6;list.push({at,len:.003+.012*rand(),amp:(1-at/.3)*(.6+.8*rand()),hi:6500+4000*rand(),lo:1500+1500*rand()})}
  const s=grains(n,list)
  for(let i=0;i<Math.round(.12*SR);i++)s[i]+=.45*Math.sin(2*Math.PI*110*i/SR)*Math.exp(-i/SR/.03)
  wav(path.join(dir,'bite.wav'),s)
 }
 // Chewing: three soft muffled crunches (takes), lower and duller than the bite.
 for(let k=0;k<3;k++){
  const n=Math.round(.2*SR),list=[]
  for(let i=0;i<14;i++)list.push({at:.09*rand(),len:.005+.015*rand(),amp:.4+.4*rand(),hi:1800+900*k,lo:300})
  const s=grains(n,list)
  for(let i=0;i<Math.round(.07*SR);i++)s[i]+=.25*Math.sin(2*Math.PI*(85+10*k)*i/SR)*Math.exp(-i/SR/.025)
  wav(path.join(dir,`chew${k+1}.wav`),s)
 }
 // Breath puffs for the panting (not a voice: filtered air).
 {
  const n=Math.round(.3*SR),noise=lowpass(highpass(Array.from({length:n},()=>rand()*2-1),300),1600)
  const s=noise.map((v,i)=>{const t=i/SR;return 1.4*v*Math.min(1,t/.04)*Math.exp(-Math.max(0,t-.08)/.07)})
  wav(path.join(dir,'puff.wav'),s)
 }
 // Room tones: corridor ventilation, and a quieter room with a fridge hum.
 for(const [name,hz,hum,len] of [['room_corridor',380,60,8.4],['room_home',260,50,4]]){
  const n=Math.round(len*SR),l=lowpass(Array.from({length:n},()=>rand()*2-1),hz),r=lowpass(Array.from({length:n},()=>rand()*2-1),hz)
  const env=i=>{const t=i/SR;return Math.min(1,t/.15)*Math.min(1,(len-t)/.15)}
  wav(path.join(dir,name+'.wav'),l.map((v,i)=>env(i)*(.5*v+.007*Math.sin(2*Math.PI*hum*i/SR))),r.map((v,i)=>env(i)*(.5*v+.007*Math.sin(2*Math.PI*hum*i/SR))))
 }
 fs.copyFileSync(path.join(root,'assets','sfx','whoosh.wav'),path.join(dir,'whoosh.wav'))
}
function soundCues(ep){
 const cues=[],at=(file,t,gain)=>{if(t>=0&&t<COUNT/FPS-.01)cues.push({file:'sfx/'+file,t:r3(t),gain})}
 at('room_corridor.wav',0,.05);at('room_home.wav',8.2,.045)
 const pant=ep.interactions.find(i=>i.type==='pant')
 // A puff on each out-breath of the panting (the beat crosses zero going down).
 for(let t=pant.t0+.05;t<pant.t1-.5;t+=1/2.3)at('puff.wav',t,.16*(1-.5*(t-pant.t0)/(pant.t1-pant.t0)))
 const T=BAG.times
 at('paper.wav',T.offer+.05,.3);at('paper.wav',T.contact-.04,.5);at('release.wav',T.release,.5);at('paper.wav',T.release+.12,.35);at('paper.wav',T.settle-.45,.4)
 const meal=ep.interactions.find(i=>i.type==='eat')
 at('paper.wav',meal.times.lift-.1,.12)
 at('bite.wav',meal.times.bite-.01,.62)
 // One chew sound per jaw close (the jaw curve's minimum), quieter as the mouthful goes.
 const full=plan.validate([{...meal,shots:undefined}],[{id:'x',players:[{who:'mochi'}]}])[0]
 // The jaw closes at every whole cycle of the chew rate (plan.chew); level follows the chew envelope.
 let k=0
 for(let t=full.chew[0]+1/full.rate;t<full.chew[1];t+=1/full.rate){
  const on=plan.chew(full,t-.5/full.rate).on
  if(on>.3)at(`chew${k++%3+1}.wav`,t,r3(.3*on*(1-.35*(t-full.chew[0])/(full.chew[1]-full.chew[0]))))
 }
 return cues.sort((a,b)=>a.t-b.t)
}

// ---------------------------------------------------------------- browser
async function browser(){
 const {chromium}=need('playwright-core'),es=need('esbuild')
 const code=es.buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 return {b,async page(compiled,voices){
  const page=await b.newPage()
  let failure=null
  page.on('pageerror',e=>failure=e)
  page.on('console',m=>{if(m.type()==='error')failure=Error(m.text())})
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>{window.interLog=null;window.inspectCamera=d=>window.lens=d;window.inspectInteraction=d=>window.interLog=d;window.rigLog={};window.inspectRig=(who,d)=>window.rigLog[who]=d;return window.setup(p,v)},[compiled,voices])
  return {page,async frame(f,jpeg=true){
   const r=await page.evaluate(([i,keep])=>{window.interLog=null;window.lens=null;window.rigLog={};const img=window.frame(i);if(window.lens&&window.interLog)window.interLog.camera=window.lens;return {img:keep?img:null,log:window.interLog,rig:window.rigLog}},[f,jpeg])
   if(failure)throw failure
   return r
  }}
 }}
}
function decodeJpeg(b64){return execFileSync(ffmpeg,['-nostdin','-v','error','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{input:Buffer.from(b64,'base64'),maxBuffer:1<<26})}
function pixelDiff(a,b){
 if(a===b)return 0
 const x=decodeJpeg(a),y=decodeJpeg(b)
 let max=0
 for(let i=0;i<x.length;i++)max=Math.max(max,Math.abs(x[i]-y[i]))
 return max
}
function probe(mp4,count){
 const run=args=>spawnSync(ffmpeg,args,{encoding:'utf8',maxBuffer:1<<28})
 const info=run(['-nostdin','-i',mp4]).stderr
 const video=/Video: (\w+).*?, (\d+)x(\d+).*?, ([\d.]+) fps/.exec(info),audio=/Audio: (\w+).*?, (\d+) Hz, (\w+)/.exec(info)
 const frames=run(['-nostdin','-v','error','-i',mp4,'-map','0:v:0','-f','framemd5','-']).stdout.split('\n').filter(l=>l&&!l.startsWith('#')).length
 const pcm=spawnSync(ffmpeg,['-nostdin','-v','error','-i',mp4,'-map','0:a:0','-f','s16le','-ac','2','-ar','48000','-'],{maxBuffer:1<<28}).stdout
 let peak=0;for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i))/32768)
 return {codec:video?.[1],width:+video?.[2],height:+video?.[3],fps:+video?.[4],decodedFrames:frames,audio:{codec:audio?.[1],rate:+audio?.[2],layout:audio?.[3],seconds:r3(pcm.length/4/48000),peak:r3(peak)},
  pass:video?.[1]==='h264'&&+video?.[2]===1080&&+video?.[3]===1920&&+video?.[4]===30&&frames===count&&audio?.[1]==='aac'&&+audio?.[2]===48000&&audio?.[3]==='stereo'}
}
function render(json,mp4){
 const r=spawnSync(process.execPath,[path.join(engine,'render.cjs'),json,mp4],{stdio:'inherit',cwd:root})
 if(r.status!==0)throw Error('render failed: '+json)
}

// ---------------------------------------------------------------- review
const {handoffMetrics,eatMetrics,SWITCH_MM,HEAD_MIN}=require(path.join(engine,'interaction','review.cjs'))
function lookMetrics(logs,who,key,next){
 // Onset: first frame after the key where each layer moved 2 degrees from its value at the key.
 const f0=Math.round(key*FPS),f1=Math.round(next*FPS)
 const base=logs[f0]?.look?.[who],rootBase=logs[f0]?.roots?.[who]
 const onset={}
 for(const [name,get] of [['eyes',l=>l.eyes[0]],['head',l=>l.head[0]],['torso',l=>l.torso]]){
  for(let f=f0;f<f1;f++){const l=logs[f]?.look?.[who];if(l&&Math.abs(get(l)-get(base))>=2){onset[name]={frame:f,t:r3(f/FPS)};break}}
 }
 for(let f=f0;f<f1;f++){const y=logs[f]?.roots?.[who];if(y!=null&&Math.abs(y-rootBase)>=2){onset.body={frame:f,t:r3(f/FPS)};break}}
 const order=['eyes','head','torso','body'].filter(k=>onset[k]).map(k=>onset[k].frame)
 return {key,onset,pass:order.length===4&&order.every((v,i)=>!i||v>=order[i-1])&&onset.eyes.frame<onset.head.frame}
}
async function review(ep,label){
 const compiled=compile(ep),{voices}=mix(ep,out,compiled.count)
 const B=await browser()
 try{
  const A=await B.page(compiled,voices)
  const logs=[],shots={}
  for(let f=0;f<compiled.count;f++){
   const r=await A.frame(f,true)
   logs.push(r.log)
   shots[f]=r.img
   if(f%60===0)console.log(label,'review',f+'/'+compiled.count)
  }
  return {compiled,voices,logs,shots,B,A}
 }catch(e){await B.b.close();throw e}
}
async function seekChecks(R,frames){
 const {B,A,compiled,voices,logs,shots}=R
 const C=await B.page(compiled,voices),D=await B.page(compiled,voices)
 const order=[...frames].sort((a,b)=>((a*7919)%13)-((b*7919)%13))
 const seek=[]
 for(const [mode,page,list] of [['random',C,order],['reverse',D,[...frames].reverse()],['reverse-after-play',A,[...frames].reverse()]]){
  for(const f of list){
   const r=await page.frame(f,true)
   seek.push({mode,frame:f,logEqual:JSON.stringify(r.log)===JSON.stringify(logs[f]),maxPixelDiff:pixelDiff(r.img,shots[f])})
  }
 }
 const again=await A.frame(frames[0],true)
 seek.push({mode:'repeat',frame:frames[0],logEqual:JSON.stringify(again.log)===JSON.stringify(logs[frames[0]]),maxPixelDiff:pixelDiff(again.img,shots[frames[0]])})
 return seek
}
// Front and side views of a moment: the same episode with that shot's camera replaced.
async function views(B,ep,frame,shotId,cams){
 const outv=[]
 for(const [label,camera] of cams){
  const v=JSON.parse(JSON.stringify(ep))
  v.shots.find(s=>s.id===shotId).camera={keys:[[0,{focusZ:.6,aperture:.1,exposure:1.04,...camera}]]}
  const compiled=compile(v),{voices}=mix(v,out,compiled.count)
  const P=await B.page(compiled,voices)
  const r=await P.frame(frame,true)
  await P.page.close()
  outv.push({label,img:r.img,log:r.log})
 }
 return outv
}
async function sheet(B,items,file,cols=6){
 const page=await B.b.newPage()
 const jpeg=await page.evaluate(async([items,cols])=>{
  const w=300,h=533,pad=34,c=document.createElement('canvas')
  c.width=cols*w;c.height=Math.ceil(items.length/cols)*(h+pad)
  const g=c.getContext('2d');g.fillStyle='#14161f';g.fillRect(0,0,c.width,c.height)
  for(const [i,[f,label,src]] of items.entries()){
   const img=new Image();img.src='data:image/jpeg;base64,'+src;await img.decode()
   const x=(i%cols)*w,y=Math.floor(i/cols)*(h+pad)
   g.drawImage(img,x+2,y+pad,w-4,h-2)
   g.fillStyle='#ffffff';g.font='bold 19px "Malgun Gothic",sans-serif'
   g.fillText(f==null?'':`${(f/30).toFixed(2)}s  f${f}`,x+8,y+15);g.font='17px "Malgun Gothic",sans-serif';g.fillStyle='#ffd77a';g.fillText(label,x+8,y+31)
  }
  return c.toDataURL('image/jpeg',.9).split(',')[1]
 },[items,cols])
 await page.close()
 fs.writeFileSync(file,Buffer.from(jpeg,'base64'))
}

// ---------------------------------------------------------------- main
async function main(){
 const args=process.argv.slice(2)
 fs.mkdirSync(path.join(out,'sfx'),{recursive:true})
 synth(path.join(out,'sfx'))
 const ep=scene(),{ep:pep,place}=papersScene()
 if(cinematic)require('./cinema-scene.cjs').direct(ep)
 const json=path.join(out,'handoff.json'),mp4=path.join(out,'handoff.mp4'),pjson=path.join(out,'papers.json'),pmp4=path.join(out,'papers.mp4')
 fs.writeFileSync(json,JSON.stringify(ep,null,1));fs.writeFileSync(pjson,JSON.stringify(pep,null,1))
 const L=layout()
 console.log('scene',path.relative(root,json),ep.sfx.length+' sound cues; bear at',JSON.stringify(L.bear),'reach',r3(L.reach))
 if(args.includes('--scene-only'))return
 const preview=args.indexOf('--preview')
 if(preview>=0){
  const which=JSON.parse(JSON.stringify(args.includes('--papers')?pep:ep))
  // --camera '{"x":..,"z":..,"orbit":..,"dist":..,"height":..,"eyeY":..}': look at the frames from another camera.
  const cam=args.indexOf('--camera')
  if(cam>=0)for(const s of which.shots)s.camera={keys:[[0,{focusZ:.6,aperture:.1,exposure:1.04,...JSON.parse(args[cam+1])}]]}
  const frames=args[preview+1].split(',').map(Number),dir=path.join(out,'preview')
  fs.mkdirSync(dir,{recursive:true})
  const compiled=compile(which),{voices}=mix(which,out,compiled.count),B=await browser()
  try{
   const P=await B.page(compiled,voices)
   for(const f of frames){const r=await P.frame(f);const name=(args.includes('--papers')?'p':'f')+String(f).padStart(3,'0');fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(r.img,'base64'));fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(r.log,null,1))}
  }finally{await B.b.close()}
  console.log('preview',frames.length,'frames in',path.relative(root,dir))
  return
 }
 if(!args.includes('--no-render')){render(json,mp4);render(pjson,pmp4)}
 const video=probe(mp4,COUNT),pvideo=probe(pmp4,compile(pep).count)
 // Handoff review.
 const R=await review(ep,'handoff')
 try{
  const {logs,shots,B}=R
  const bag=handoffMetrics(logs,plan.validate(ep.interactions,compile(ep).shots).find(i=>i.id==='bag'),'bag')
  const meal=plan.validate(ep.interactions,compile(ep).shots).find(i=>i.id==='meal')
  const eat=eatMetrics(logs,meal)
  const look=[lookMetrics(logs,'mochi',.25,2.0)]
  const T=BAG.times
  const checkFrames={beforeGrab:Math.round(T.contact*FPS)-6,sharedHold:Math.round((T.contact+T.release)/2*FPS),afterRelease:Math.round(T.release*FPS)+3,eyeChange:Math.round(2.05*FPS)+4,mouthContact:Math.round(meal.times.bite*FPS),afterBite:Math.round(meal.times.bite*FPS)+18}
  const seek=await seekChecks(R,Object.values(checkFrames))
  // Contact views: the shared hold and the bite, from the front and the side.
  const m=checkFrames.sharedHold,bf=checkFrames.mouthContact
  const bagPos=logs[m].handoff.bag.prop.p
  // Front: square to the line between the two actors (both of them in profile). Side: 40° round toward the giver,
  // close and under the heads, in the gap in front of the giver's belly, so no body is between camera and hands.
  const L=layout(),face=across(MOCHI,L.bear)
  const toGiver=Math.atan2(L.bear.x-bagPos[0],L.bear.z-bagPos[2])*180/Math.PI,turn=((toGiver-face)%360+540)%360-180
  const handViews=await views(B,ep,m,'b3_handoff',[['front',{x:bagPos[0],z:bagPos[2],orbit:face,dist:2.6,height:bagPos[1],eyeY:bagPos[1]-.05}],['side',{x:bagPos[0],z:bagPos[2],orbit:face+Math.sign(turn)*40,dist:1.25,height:bagPos[1],eyeY:bagPos[1]-.12}]])
  const mouth=logs[bf].eat.meal.mouth
  const biteViews=await views(B,ep,bf,'b6_home',[['front',{x:mouth[0],z:mouth[2],orbit:8,dist:1.9,height:mouth[1],eyeY:mouth[1]+.05}],['side',{x:mouth[0],z:mouth[2],orbit:8-90,dist:1.9,height:mouth[1],eyeY:mouth[1]+.05}]])
  // Where the heads come closest, from the side (square to the two of them) and from above.
  const hb=bag.minHeadGap,hShot=ep.shots.find(s=>hb.frame/FPS>=s.start&&hb.frame/FPS<s.start+s.dur).id
  const headViews=await views(B,ep,hb.frame,hShot,[['head side',{x:hb.at[0],z:hb.at[2],orbit:face,dist:1.6,height:hb.at[1],eyeY:hb.at[1]}],['head above',{x:hb.at[0],z:hb.at[2],orbit:face,dist:.9,height:hb.at[1]+1.1,eyeY:hb.at[1]-.1}]])
  const contactViews=[...handViews.map(v=>({moment:'shared hold',frame:m,...v})),...biteViews.map(v=>({moment:'bite',frame:bf,...v})),...headViews.map(v=>({moment:'head '+r3(hb.metres*100)+'cm',frame:hb.frame,...v}))]
  // Papers.
  const P=await review(pep,'papers')
  let papers
  try{
   const pit=plan.validate(pep.interactions,compile(pep).shots).find(i=>i.id==='report')
   papers={video:pvideo,giverPlace:place.place,...handoffMetrics(P.logs,pit,'report')}
   const pm=Math.round((pit.times.contact+pit.times.release)/2*FPS)
   papers.sheet=[[Math.round(.2*FPS),'시작'],[Math.round(1.3*FPS),'내밂'],[pm,'함께 잡음'],[Math.round(pit.times.release*FPS)+4,'놓음'],[Math.round(3.9*FPS),'받아 듦']]
   // Where the heads come closest: close from the side (square to the two of them) and from above.
   const hg=papers.minHeadGap,ax=pep.shots[0].camera.keys[0][1].orbit
   const headViews=await views(B,pep,hg.frame,'p1',[['side',{x:hg.at[0],z:hg.at[2],orbit:ax,dist:1.6,height:hg.at[1],eyeY:hg.at[1]}],['above',{x:hg.at[0],z:hg.at[2],orbit:ax,dist:.9,height:hg.at[1]+1.1,eyeY:hg.at[1]-.1}]])
   papers.headViews=headViews.map(v=>({view:v.label,frame:hg.frame,headGap:v.log?.handoff?.report?.headGap?.metres}))
   await sheet(B,[...papers.sheet.map(([f,l])=>[f,l,P.shots[f]]),...headViews.map(v=>[hg.frame,'머리 최근접 '+r3(hg.metres*100)+'cm · '+(v.label==='side'?'옆':'위'),v.img])],path.join(out,'papers_sheet.jpg'),7)
  }finally{await P.B.b.close()}
  const pick=[[6,cinematic?'부장 따라가기':'엘리베이터 앞'],[14,'눈 먼저'],[22,'고개'],[34,'어깨·몸'],[54,'마주 보기'],[70,'눈 맞추며 한 걸음'],[96,'¾ 손 다가감'],[Math.round(T.contact*FPS),'바닥·옆 잡음'],[m,'함께 잡음'],[Math.round(T.release*FPS)+4,'놓음 · 팔 처짐'],[Math.round(T.release*FPS)+14,'회복'],[190,cinematic?'어깨 너머 · 봉투 초점':'안고 고개 들기'],[208,cinematic?'모찌 눈으로 초점 이동':'눈물 반짝'],[222,cinematic?'반대편 리액션':'다시 눈 맞춤'],[239,'부장 눈웃음'],[262,'자취방 · 닭다리'],[bf-6,'입 벌림'],[bf,'한입 (접촉)'],[bf+18,'자국 · 씹기'],[322,cinematic?'천천히 다가가기':'볼 교대 · 귀']]
   .sort((a,b)=>a[0]-b[0])
  const items=[...pick.map(([f,l])=>[f,l,shots[f]]),...contactViews.map(v=>[v.frame,v.moment+' · '+({front:'정면',side:'측면','head side':'옆','head above':'위'}[v.label]),v.img])]
  await sheet(B,items,path.join(out,'handoff_sheet.jpg'))
  const tears=logs.map((l,f)=>l?.tear?.mochi?f:null).filter(f=>f!=null)
  const twitch=logs.map(l=>l?.twitch?.mochi??0)
  let peaks=0;for(let f=1;f<twitch.length-1;f++)if(twitch[f]>.4&&twitch[f]>=twitch[f-1]&&twitch[f]>twitch[f+1])peaks++
  const passed={video:video.pass,papersVideo:pvideo.pass,handoff:bag.pass,papers:papers.pass,
   // Heads closer than HEAD_MIN must not be in frame (headContact.shownFrames); see minHeadGap for the real gap.
   headsBag:!bag.headContact.shownFrames.length,headsPapers:!papers.headContact.shownFrames.length,look:look.every(l=>l.pass),bite:eat.pass,seek:seek.every(s=>s.logEqual&&s.maxPixelDiff===0)}
  const report={generated:new Date().toISOString().slice(0,10),scene:'handoff.json',video,frames:COUNT,layout:{mochi:MOCHI,bear:L.bear,plannedReach:r3(L.reach)},
   handoff:bag,look,eat,tear:{frames:tears.length,first:tears[0]??null,last:tears.at(-1)??null},earTwitchPeaks:peaks,
   contactViews:contactViews.map(v=>({moment:v.moment,frame:v.frame,view:v.label,hands:v.log?.handoff?.bag?.hands?.map(h=>({who:h.who,hand:h.hand,at:h.at,error:h.error})),eat:v.log?.eat?.meal?{contact:v.log.eat.meal.contact,bitten:v.log.eat.meal.bitten}:undefined})),
   seek:{frames:checkFrames,results:seek},papers,
   notMeasured:['소품과 몸통·머리의 겹침(손과 받는 점만 잼)','손가락 모양(봉제 손이라 손가락 없음)','눈물 반짝임의 밝기(존재 프레임만 셈)','효과음과 화면의 체감 맞음(시각만 맞춤)'],
   passed}
  if(cinematic)report.camera=require('./cinema-scene.cjs').audit(logs)
  fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(report,null,1))
  console.log(JSON.stringify(passed))
  if(!Object.values(passed).every(Boolean))process.exitCode=1
 }finally{await R.B.b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
