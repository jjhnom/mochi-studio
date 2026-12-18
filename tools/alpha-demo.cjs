#!/usr/bin/env node
// Mochi Studio V9 Alpha test 「퇴근 10초 전」.
// Builds engine/test_out/alpha/corridor.json with its sound effects, renders corridor.mp4 through engine/render.cjs,
// measures the rig frame by frame in Chrome and writes review.json and corridor_sheet.jpg. Everything it writes stays
// inside engine/test_out/alpha.
//   node tools/alpha-demo.cjs                 full run
//   node tools/alpha-demo.cjs --scene-only    write corridor.json and sfx only
//   node tools/alpha-demo.cjs --preview 0,60  render selected frames to engine/test_out/alpha/preview
//   node tools/alpha-demo.cjs --no-render     reuse corridor.mp4 and redo the review
//   --out engine/test_out/alpha-polish        write everything to another folder under engine/test_out instead
const fs=require('node:fs'),path=require('node:path'),{spawnSync,execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine')
const out=(()=>{
 const i=process.argv.indexOf('--out')
 if(i<0)return path.join(engine,'test_out','alpha')
 const dir=path.resolve(root,process.argv[i+1]||''),base=path.join(engine,'test_out')
 if(!dir.startsWith(base+path.sep))throw Error('--out must be a folder inside engine/test_out')
 return dir
})()
const need=require('node:module').createRequire(path.join(engine,'package.json'))
const locomotion=require(path.join(engine,'animation','locomotion.cjs'))
const {compile}=require(path.join(engine,'timeline.cjs'))
const {mix,ffmpeg}=require(path.join(engine,'mix.cjs'))
const FPS=30,COUNT=300,SR=48000
const r3=x=>Math.round(x*1000)/1000

// ---------------------------------------------------------------- scene
const track={
 who:'mochi',path:[[-1,0],[24,0]],
 keys:[[0,0],[1.72,0],[2.05,.24],[2.45,.98],[2.9,2.0],[3.5,3.44],[4.1,4.88],[4.75,6.42],[5.18,7.4],[5.62,8.42],[5.82,8.84],[6.3,9.92],[7.0,11.55],[7.62,13.0],[7.8,13.42],[7.92,13.6],[8.0,13.66]],
 hops:[{t:5.18,air:.44,height:.42,crouch:.22}],
 brake:{t:7.62,skid:.2,slide:.45,dip:.1,pre:.1},
 face:[[7.62,0],[7.82,-22]],
 crouch:[[1.36,0],[1.58,.1],[1.76,.05],[1.95,0]],
 lean:[[1.45,0],[1.7,.26],[2.05,0],[7.56,0],[7.66,-.3],[7.8,-.3],[7.9,0]],
 grip:[[1.22,0],[1.42,1],[4.66,1],[4.86,0],[6.05,0],[6.3,1],[7.5,1],[7.64,0]],
 twitch:[9.58]
}
const CLOCK={x:1.2,y:2.75,z:-.9,scale:1.25,time:17*3600+59*60+50}
const ELEVATOR={x:13.8,z:-1.6,scale:1.35,wall:.7,embed:true}
const TURTLE={x:14.25,z:-2.45,yaw:-30}
function layout(){
 const plan=locomotion.bake({...track,frames:COUNT},COUNT)
 const takeoff=plan.contacts[0].find(c=>c.kind==='takeoff'),land=plan.contacts[0].find(c=>c.kind==='land')
 return {plan,box:{x:r3((takeoff.pos[0]+land.pos[0])/2),z:0,scale:1.25}}
}
function scene(){
 const {plan,box}=layout()
 const clock={type:'wall_clock',...CLOCK}
 const fileBox={type:'file_box',...box}
 const lift=n=>({type:'elevator',...ELEVATOR,n})
 const mochi=(keys)=>({who:'mochi',locomotion:'dash',carry:'backpack',keys})
 const turtle=keys=>({who:'turtle',keys:[[0,{x:TURTLE.x,z:TURTLE.z,yaw:TURTLE.yaw,pose:'stand',mood:-.25,ears:.1,lookUp:0,gaze:0,shock:0}],...keys]})
 const cam=(keys,follow)=>({keys:keys.map(([t,k])=>[t,{focusZ:.6,aperture:.25,exposure:1.04,...k}]),...(follow?{follow}:{})})
 const shots=[
  {id:'a1_clock',start:0,dur:1.2,props:[clock,fileBox,lift(0)],
   actors:[mochi([[0,{mood:.1,ears:.1,lookUp:0,gaze:0,shock:0,turn:0}],[.3,{lookUp:.55,gaze:.25,turn:8}],[.66,{shock:0}],[.82,{shock:.95,mood:-.1}],[.9,{alert:0}],[1.04,{alert:1}]])],
   camera:cam([[0,{x:CLOCK.x,z:CLOCK.z,orbit:55,dist:2.7,height:CLOCK.y,eyeY:CLOCK.y+.05}],[.4,{x:CLOCK.x,z:CLOCK.z,orbit:55,dist:2.7,height:CLOCK.y,eyeY:CLOCK.y+.05}],[.78,{x:-.8,z:0,orbit:50,dist:5.2,height:2.0,eyeY:2.05}]])},
  {id:'a2_ready',start:1.2,dur:.8,props:[clock,fileBox,lift(0)],
   actors:[mochi([[0,{mood:.15,shock:.55,alert:1,lookUp:.1,gaze:0,turn:0}],[.3,{shock:.25,lookUp:0}]])],
   camera:cam([[0,{x:-.55,z:0,orbit:38,dist:7.2,height:1.45,eyeY:.85}],[.8,{x:-.3,z:0,orbit:36,dist:7.2,height:1.45,eyeY:.85}]])},
  {id:'a3_dash',start:2.0,dur:2.6,props:[clock,fileBox,lift(0)],
   actors:[mochi([[0,{mood:.35,shock:.15,alert:.5}],[.6,{shock:0,alert:0}]])],
   camera:cam([[0,{orbit:0,dist:10.2,height:1.5,eyeY:1.35}]],{track:'dash',lead:.22,smooth:.35})},
  {id:'a4_hop',start:4.6,dur:1.4,props:[fileBox,lift(0)],
   actors:[mochi([[0,{mood:.4,shock:0}],[.5,{shock:.2}],[1.1,{shock:0}]])],
   camera:cam([[0,{orbit:6,dist:11,height:1.6,eyeY:.55}]],{track:'dash',lead:.15,smooth:.6})},
  {id:'a5_lobby',start:6.0,dur:1.6,props:[fileBox,{...lift(0),keys:[[.5,{n:0}],[1.05,{n:100}]]}],
   actors:[mochi([[0,{mood:.35,shock:0}],[1.0,{shock:0,mood:.3}],[1.3,{shock:.75,mood:-.3}]]),turtle([])],
   camera:cam([[0,{x:.5,z:-.4,orbit:-42,dist:9.4,height:1.6,eyeY:1.9}]],{track:'dash',lead:.35,smooth:.5})},
  {id:'a6_brake',start:7.6,dur:1.1,props:[lift(100)],
   actors:[mochi([[0,{mood:-.3,shock:.8}],[.4,{shock:.95,mood:-.45}]]),turtle([])],
   camera:cam([[0,{x:12.8,z:-.3,orbit:4,dist:8.4,height:1.45,eyeY:1.0}]])},
  {id:'a7_freeze',start:8.7,dur:1.3,props:[lift(100)],
   actors:[mochi([[0,{mood:-.5,shock:.85,lookUp:0,gaze:.45,turn:10}]]),turtle([[.22,{lookUp:0,tilt:0}],[1.15,{lookUp:-.55,tilt:9}]])],
   camera:cam([[0,{x:13.4,z:-.9,orbit:6,dist:8.4,height:2.0,eyeY:2.15}],[1.3,{x:13.4,z:-.9,orbit:6,dist:8.1,height:2.0,eyeY:2.15}]])}
 ]
 for(const s of shots)s.set='corridor'
 const sfx=soundCues(plan)
 return {ep:{fps:FPS,size:[1080,1920],seed:9,design:'v4',motion:'spring',cinema:true,safeCaptions:true,
  title:'V9 Alpha 「퇴근 10초 전」',locomotion:{dash:track},shots,sfx},plan,box}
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
function synth(dir){
 seed=7
 // Soft sneaker steps: three takes for each foot. The left shoe is a little lower and duller, the right a little
 // brighter, so a run alternates in colour as well as rhythm. Each take differs in pitch, scuff length and pan.
 for(const [foot,low,bright,pan] of [['L',86,1150,-.18],['R',104,1750,.18]])for(let k=0;k<3;k++){
  const n=Math.round(.1*SR),cut=bright*(.85+.3*rand()),noise=lowpass(Array.from({length:n},()=>rand()*2-1),cut)
  const f=low*(.94+.12*rand()),scuff=.012+.01*rand(),thump=.5+.15*rand()
  const s=noise.map((v,i)=>{const t=i/SR;return thump*Math.sin(2*Math.PI*f*t)*Math.exp(-t/.024)+1.6*v*Math.exp(-t/scuff)})
  wav(path.join(dir,`step${foot}${k+1}.wav`),s.map(v=>v*(1-pan)),s.map(v=>v*(1+pan)))
 }
 // A heavier two-footed landing and the planted brace step.
 {
  const n=Math.round(.16*SR),noise=lowpass(Array.from({length:n},()=>rand()*2-1),900)
  const s=noise.map((v,i)=>{const t=i/SR;return .8*Math.sin(2*Math.PI*72*t)*Math.exp(-t/.05)+1.4*v*Math.exp(-t/.03)})
  wav(path.join(dir,'land.wav'),s)
  const b=noise.map((v,i)=>{const t=i/SR;return .6*Math.sin(2*Math.PI*96*t)*Math.exp(-t/.03)+2.2*v*Math.exp(-t/.05)})
  wav(path.join(dir,'brace.wav'),b)
 }
 // Sneaker squeak on vinyl for the skid.
 {
  const n=Math.round(.34*SR)
  const noise=lowpass(Array.from({length:n},()=>rand()*2-1),3000)
  let phase=0
  const s=noise.map((v,i)=>{
   const t=i/SR,env=Math.min(1,t/.012)*Math.exp(-Math.max(0,t-.17)/.05)
   phase+=2*Math.PI*(2350+420*Math.sin(2*Math.PI*31*t)-900*t)/SR
   return env*(.32*Math.sin(phase)+.12*Math.sin(2*phase+.3)+.35*v)
  })
  wav(path.join(dir,'skid.wav'),s,s.map((v,i)=>s[Math.max(0,i-30)]))
 }
 // Backpack rattle: buckle and zipper clicks.
 {
  const n=Math.round(.2*SR),s=new Array(n).fill(0)
  for(let c=0;c<9;c++){
   const at=Math.round((c*.019+rand()*.012)*SR),f=2600+rand()*2200,a=.45*(1-c/11)
   for(let i=0;i<Math.round(.018*SR)&&at+i<n;i++)s[at+i]+=a*Math.sin(2*Math.PI*f*i/SR)*Math.exp(-i/SR/.004)
  }
  wav(path.join(dir,'rattle.wav'),s)
 }
 // Room tone: ventilation hum that fades into a short silence near the end.
 {
  const n=10*SR,l=lowpass(Array.from({length:n},()=>rand()*2-1),380),r=lowpass(Array.from({length:n},()=>rand()*2-1),380)
  const env=i=>{const t=i/SR;return Math.min(1,t/.2)*(t<8.35?1:Math.max(0,1-(t-8.35)/.35))}
  wav(path.join(dir,'room.wav'),l.map((v,i)=>env(i)*(.5*v+.006*Math.sin(2*Math.PI*60*i/SR))),r.map((v,i)=>env(i)*(.5*v+.006*Math.sin(2*Math.PI*60*i/SR))))
 }
 for(const name of ['tick','ding','thud','whoosh'])fs.copyFileSync(path.join(root,'assets','sfx',name+'.wav'),path.join(dir,name+'.wav'))
}
// Sound cues from the baked motion: every touchdown, the skid, the landing, bag rattles, clock seconds, the ding.
function soundCues(plan){
 const cues=[],at=(file,t,gain)=>{if(t>=0&&t<COUNT/FPS-.01)cues.push({file:'sfx/'+file,t:r3(t),gain})}
 at('room.wav',0,.05)
 const tick=CLOCK.time%1?1-CLOCK.time%1:0
 for(let t=tick;t<2.1;t+=1)at('tick.wav',t,t<1.2?.5:.3)
 const touch=[]
 plan.contacts.forEach((list,k)=>{for(const c of list)if(['gait','takeoff','land','brace'].includes(c.kind))touch.push({...c,foot:k?'R':'L'})})
 touch.sort((a,b)=>a.on-b.on)
 // Step level follows the speed at touchdown (soft first steps, firm full run); take and level jitter are seeded.
 let s=20261216
 const pick=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}
 let last=-1;const prev={}
 for(const c of touch){
  if(c.on-last<.035)continue
  last=c.on
  const speed=plan.frames[Math.min(plan.frames.length-1,Math.round(c.on*FPS))].speed,impact=Math.min(1,speed/2.4)
  let take=1+Math.floor(pick()*3);if(take===prev[c.foot])take=take%3+1;prev[c.foot]=take
  const gain=r3((.24+.2*impact)*(.92+.16*pick()))
  if(c.kind==='gait')at(`step${c.foot}${take}.wav`,c.on,gain)
  if(c.kind==='takeoff')at(`step${c.foot}${take}.wav`,c.on,.48)
  if(c.kind==='land'&&c.foot==='L'){at('land.wav',c.on,.5);at('thud.wav',c.on,.22)}
  if(c.kind==='brace'&&c.foot==='L')at('brace.wav',c.on,.5)
 }
 const hop=plan.hops[0]
 at('whoosh.wav',hop.takeoff-.04,.12)
 at('rattle.wav',hop.takeoff+.02,.35);at('rattle.wav',hop.land+.03,.5)
 at('rattle.wav',2.1,.25)
 at('skid.wav',plan.brake.start,.42)
 at('rattle.wav',plan.brake.rootStop+.04,.55)
 at('ding.wav',6.42,.3)
 return cues.sort((a,b)=>a.t-b.t)
}

// ---------------------------------------------------------------- browser
async function browser(){
 const {chromium}=need('playwright-core'),es=need('esbuild')
 const code=es.buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 return {b,async page(plan,voices){
  const page=await b.newPage()
  let failure=null
  page.on('pageerror',e=>failure=e)
  page.on('console',m=>{if(m.type()==='error')failure=Error(m.text())})
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>{window.rigLog={};window.inspectRig=(who,d)=>window.rigLog[who]=d;return window.setup(p,v)},[plan,voices])
  return {page,async frame(f,jpeg=true){
   const r=await page.evaluate(([i,keep])=>{window.rigLog={};const img=window.frame(i);return {img:keep?img:null,rig:window.rigLog}},[f,jpeg])
   if(failure)throw failure
   return r
  }}
 }}
}
function decodeJpeg(b64){
 return execFileSync(ffmpeg,['-nostdin','-v','error','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{input:Buffer.from(b64,'base64'),maxBuffer:1<<26})
}
function pixelDiff(a,b){
 if(a===b)return 0
 const x=decodeJpeg(a),y=decodeJpeg(b)
 let max=0
 for(let i=0;i<x.length;i++)max=Math.max(max,Math.abs(x[i]-y[i]))
 return max
}

// ---------------------------------------------------------------- review
function measure(log,plan,box){
 const tr=log.map(r=>r.rig.mochi),T=f=>f/FPS
 const groundEps=.01
 // Stance slip: ankle drift inside each planted contact (frames strictly inside the contact).
 const slips={stance:0,brace:0,braceSlide:0,worst:null},alternation=[]
 plan.contacts.forEach((list,k)=>{
  for(const c of list){
   const a=Math.ceil(c.on*FPS+1e-6),b=Math.min(COUNT-1,Math.floor(c.off*FPS-1e-6))
   if(b<a)continue
   const skidEnd=c.slide?Math.ceil(c.slide.t1*FPS):a
   const start=c.kind==='brace'?skidEnd:a
   if(c.kind==='brace'&&b>=a){
    const p0=tr[a].feet[k].ankle,p1=tr[Math.min(b,skidEnd)].feet[k].ankle
    slips.braceSlide=Math.max(slips.braceSlide,Math.hypot(p1[0]-p0[0],p1[2]-p0[2]))
   }
   if(b<start)continue
   const p=tr[start].feet[k].ankle
   let worst=0
   for(let f=start;f<=b;f++){const q=tr[f].feet[k].ankle;worst=Math.max(worst,Math.hypot(q[0]-p[0],q[2]-p[2]))}
   const key=c.kind==='brace'?'brace':'stance'
   if(worst>slips[key]){slips[key]=worst;if(key==='stance')slips.worst={foot:k,kind:c.kind,from:r3(c.on),to:r3(c.off),metres:r3(worst)}}
  }
 })
 const gait=[]
 plan.contacts.forEach((list,k)=>list.forEach(c=>{if(c.kind==='gait')gait.push({k,on:c.on})}))
 gait.sort((a,b)=>a.on-b.on)
 // Alternation restarts after the two-footed hop landing.
 let swaps=0
 for(let i=1;i<gait.length;i++)if(gait[i].k===gait[i-1].k&&!plan.hops.some(h=>gait[i-1].on<h.takeoff&&h.takeoff<gait[i].on))swaps++
 // Flight: both soles above the floor while running (outside the hop).
 const hop=plan.hops[0]
 const flight=[]
 tr.forEach((r,f)=>{
  const t=T(f)
  if(t>2.2&&t<7.6&&!(t>=hop.takeoff&&t<=hop.land)&&r.feet.every(p=>p.sole>groundEps))flight.push(f)
 })
 // Floor and box clearance from the real shoe geometry.
 const boxHalf=[.22*box.scale,.19*box.scale],boxTop=.243*box.scale
 let minSole=Infinity,minSoleFrame=-1,clear=Infinity,clearFrame=-1,overBox=0
 tr.forEach((r,f)=>r.feet.forEach(p=>{
  if(p.sole<minSole){minSole=p.sole;minSoleFrame=f}
  const [x0,z0,x1,z1]=p.box
  if(x1>box.x-boxHalf[0]&&x0<box.x+boxHalf[0]&&z1>box.z-boxHalf[1]&&z0<box.z+boxHalf[1]){
   overBox++
   if(p.sole-boxTop<clear){clear=p.sole-boxTop;clearFrame=f}
  }
 }))
 const afterLanding=tr.slice(Math.ceil(hop.land*FPS)).flatMap(r=>r.feet.map(p=>p.sole))
 // Brake sequence: feet stop, root stop, then the torso, ear tips and bag peak and decay.
 const b=plan.brake,from=Math.floor(b.start*FPS)
 const heading=r=>{const a=r.yaw*Math.PI/180;return [Math.sin(a),Math.cos(a)]}
 const forward=(r,p)=>{const h=heading(r);return (p[0]-r.head[0])*h[0]+(p[2]-r.head[2])*h[1]}
 const series={
  lean:tr.map(r=>r.lean),
  // Ear tip forward of its place on the head (head coordinates), so the torso lean and head nod are not counted.
  earTip:tr.map(r=>Math.max(...r.ears.map(e=>e.local[2]))),
  earTipWorld:tr.map(r=>Math.max(...r.ears.map(e=>forward(r,e.tip)))),
  earPitch:tr.map(r=>Math.max(...r.ears.map(e=>e.pitch))),
  bag:tr.map(r=>r.bag?r.bag.q:0)
 }
 const rest=f=>series
 const peak=(arr,a,z)=>{let best=-Infinity,at=a;for(let f=a;f<=z;f++)if(arr[f]>best){best=arr[f];at=f}return {frame:at,t:r3(T(at)),value:r3(best)}}
 const end=Math.min(COUNT-1,from+45)
 const root=tr.map(r=>r.root)
 let rootStop=from
 for(let f=from;f<COUNT-1;f++){const d=Math.hypot(root[f+1][0]-root[f][0],root[f+1][2]-root[f][2]);if(d<.002){rootStop=f;break}}
 let feetStop=from
 for(let f=from;f<COUNT-1;f++){
  const moving=tr[f].feet.some((p,k)=>Math.hypot(tr[f+1].feet[k].ankle[0]-p.ankle[0],tr[f+1].feet[k].ankle[2]-p.ankle[2])>.002)
  if(!moving){feetStop=f;break}
 }
 const settleFrom=rootStop
 const leanPeak=peak(series.lean,settleFrom-6,end),earPeak=peak(series.earTip,settleFrom,end),bagPeak=peak(series.bag,settleFrom,end)
 const baseline=arr=>arr[COUNT-1]
 // Decay: swing left 0.5 s and 1 s after the peak, relative to the peak's distance from the resting value.
 const decay=(arr,p)=>{const base=arr[Math.min(COUNT-1,p.frame+40)],amp=Math.abs(p.value-base)||1,win=(a,b)=>{let m=0;for(let f=p.frame+a;f<=Math.min(COUNT-1,p.frame+b);f++)m=Math.max(m,Math.abs(arr[f]-base));return r3(m/amp)};return {after05:win(13,17),after10:win(28,32),pass:win(28,32)<.35}}
 // Accelerating start: ears lie back.
 const startEars=peak(series.earPitch.map(v=>-v),Math.round(1.6*FPS),Math.round(2.8*FPS))
 const bagLag=peak(series.bag.map(v=>-v),Math.round(1.6*FPS),Math.round(2.8*FPS))
 // Bag against the head (fur surface) and the shirt (ellipsoids), from probe points on the bag, every frame.
 let headMin=Infinity,headAt=0,torsoMin=Infinity,torsoAt=0
 tr.forEach((r,f)=>{if(!r.bag)return;if(r.bag.clearHead<headMin){headMin=r.bag.clearHead;headAt=f}if(r.bag.clearTorso<torsoMin){torsoMin=r.bag.clearTorso;torsoAt=f}})
 const strapped=tr.filter(r=>r.bag).length
 // Straps: visible strap points against the arms and the throat, ends against the bag, every frame.
 let armMin=Infinity,armAt=0,throatMax=0,throatAt=0,attachMax=-Infinity
 tr.forEach((r,f)=>{const st=r.bag?.straps;if(!st)return;if(st.arm<armMin){armMin=st.arm;armAt=f}if(st.throat>throatMax){throatMax=st.throat;throatAt=f}attachMax=Math.max(attachMax,st.attach)})
 const brakeWin=[Math.round(7.7*FPS),Math.round(8.3*FPS)]
 let brakeArm=Infinity;for(let f=brakeWin[0];f<=brakeWin[1];f++)if(tr[f].bag?.straps)brakeArm=Math.min(brakeArm,tr[f].bag.straps.arm)
 return {
  bag:{frames:strapped,minHeadMetres:r3(headMin),headFrame:headAt,minTorsoMetres:r3(torsoMin),torsoFrame:torsoAt,tolerance:0,
   note:'the shirt is approximated by the two ellipsoids it is drawn from; strap tubes are not checked',pass:strapped===COUNT&&headMin>=0&&torsoMin>=0},
  strap:{minArmClearanceMetres:r3(armMin),armFrame:armAt,brakeWindowFrames:brakeWin,brakeWindowMinArmMetres:r3(brakeArm),throatPointsMax:throatMax,throatFrame:throatAt,endGapMaxMetres:r3(attachMax),
   note:'strap tube (radius 2.4 cm) sampled at 81 points per strap; points inside the shirt ellipsoids or the head are hidden and skipped; arms are capsules (sleeve 16 cm, forearm 13 cm, paw 11 cm); while the near hand grips the strap (grip key) its forearm and paw are not counted',pass:armMin>=0&&throatMax===0&&attachMax<=0},
  alternation:{gaitContacts:gait.length,sameFootRepeats:swaps,pass:gait.length>8&&swaps===0},
  flight:{frames:flight.length,first:flight.slice(0,6),pass:flight.length>=3},
  slip:{stanceMaxMetres:r3(slips.stance),worst:slips.worst,braceAfterSkidMetres:r3(slips.brace),intendedSkidMetres:r3(slips.braceSlide),tolerance:.01,pass:slips.stance<=.01&&slips.brace<=.01},
  floor:{minSole:r3(minSole),frame:minSoleFrame,afterLandingMin:r3(Math.min(...afterLanding)),tolerance:-.005,pass:minSole>=-.005},
  box:{x:box.x,top:r3(boxTop),framesOverBox:overBox,minClearance:r3(clear),frame:clearFrame,pass:overBox>0&&clear>0},
  brake:{start:{frame:from,t:r3(b.start)},feetStop:{frame:feetStop,t:r3(T(feetStop))},rootStop:{frame:rootStop,t:r3(T(rootStop))},
   torsoPeak:leanPeak,earTipPeak:earPeak,bagPeak:bagPeak,
   order:{feetBeforeRoot:feetStop<rootStop,earAfterRoot:earPeak.frame>rootStop,bagAfterRoot:bagPeak.frame>rootStop,earAfterTorso:earPeak.frame>leanPeak.frame,bagAfterTorso:bagPeak.frame>leanPeak.frame,toleranceFrames:0,earMeasure:'ear tip z in head coordinates (m)',bagMeasure:'bag forward angle (rad)'},
   decay:{earTip:decay(series.earTip,earPeak),bag:decay(series.bag,bagPeak),lean:decay(series.lean,leanPeak)},
   pass:feetStop<rootStop&&earPeak.frame>rootStop&&bagPeak.frame>rootStop&&earPeak.frame>leanPeak.frame&&bagPeak.frame>leanPeak.frame&&decay(series.earTip,earPeak).pass&&decay(series.bag,bagPeak).pass},
  start:{earsBack:startEars,bagLag},
  series:{earTip:series.earTip.map(r3),earTipWorld:series.earTipWorld.map(r3),bag:series.bag.map(r3),lean:series.lean.map(r3)}
 }
}

async function review(ep,plan,box,mp4){
 const compiled=compile(ep),{voices}=mix(ep,out,compiled.count)
 const B=await browser()
 try{
  // Sequential pass: every frame, measuring the rig.
  const A=await B.page(compiled,voices)
  const log=[],shots={}
  const hop=plan.hops[0]
  const checks=[0,Math.round((hop.takeoff+hop.land)/2*FPS),Math.round(hop.land*FPS),Math.round(plan.brake.start*FPS)+2,Math.round(plan.brake.rootStop*FPS)+3,Math.round(9.4*FPS),Math.round(3.3*FPS)]
  for(let f=0;f<COUNT;f++){
   const r=await A.frame(f,true)
   log.push({rig:r.rig})
   shots[f]=r.img
   if(f%60===0)console.log('review',f+'/'+COUNT)
  }
  // Random and reverse seeks on a fresh page in the same browser, then reverse on the used page.
  const order=[...checks].sort((a,b)=>((a*7919)%13)-((b*7919)%13))
  const C=await B.page(compiled,voices)
  const seek=[]
  for(const [label,page,list] of [['random',C,order],['reverse',C,[...checks].reverse()],['reverse-after-play',A,[...checks].reverse()]]){
   for(const f of list){
    const r=await page.frame(f,true)
    seek.push({mode:label,frame:f,rigEqual:JSON.stringify(r.rig)===JSON.stringify(log[f].rig),maxPixelDiff:pixelDiff(r.img,shots[f])})
   }
  }
  // Re-render a frame twice in a row (state carried over) as a final determinism check.
  const again=await A.frame(checks[1],true)
  seek.push({mode:'repeat',frame:checks[1],rigEqual:JSON.stringify(again.rig)===JSON.stringify(log[checks[1]].rig),maxPixelDiff:pixelDiff(again.img,shots[checks[1]])})
  const metrics=measure(log,plan,box)
  // Contact sheet: labelled frames covering start, flight, landing, brake and settle.
  const flight=metrics.flight.first[0]??Math.round(3.3*FPS)
  const pick=[
   [9,'시계 17:59:50'],[30,'눈 커짐 · 귀 쫑긋'],[48,'끈 잡고 웅크림'],[58,'출발 · 귀 뒤로'],[78,'가속'],[flight,'양발 공중(비행)'],
   [Math.round(hop.plant*FPS)+1,'점프 준비'],[Math.round((hop.takeoff+hop.land)/2*FPS),'점프 정점'],[Math.round(hop.land*FPS)+1,'착지'],[Math.round(hop.land*FPS)+5,'착지 흡수'],
   [Math.round(6.7*FPS),'문 열림 · 상무'],[Math.round(plan.brake.start*FPS)+1,'브레이크 시작'],[metrics.brake.feetStop.frame,'발 정지'],[metrics.brake.rootStop.frame,'몸통 정지'],
   [metrics.brake.earTipPeak.frame,'귀 끝 쏠림 최대'],[metrics.brake.bagPeak.frame,'가방 쏠림 최대'],[Math.round(8.85*FPS),'복귀 · 정지'],[Math.round(9.55*FPS),'상무 내려봄 · 귀 떨림']
  ].sort((a,b)=>a[0]-b[0])
  const sheet=await B.b.newPage()
  const jpeg=await sheet.evaluate(async items=>{
   const cols=6,w=300,h=533,pad=34,c=document.createElement('canvas')
   c.width=cols*w;c.height=Math.ceil(items.length/cols)*(h+pad)
   const g=c.getContext('2d');g.fillStyle='#14161f';g.fillRect(0,0,c.width,c.height)
   for(const [i,[f,label,src]] of items.entries()){
    const img=new Image();img.src='data:image/jpeg;base64,'+src;await img.decode()
    const x=(i%cols)*w,y=Math.floor(i/cols)*(h+pad)
    g.drawImage(img,x+2,y+pad,w-4,h-2)
    g.fillStyle='#ffffff';g.font='bold 19px "Malgun Gothic",sans-serif'
    g.fillText(`${(f/30).toFixed(2)}s  f${f}`,x+8,y+15);g.font='17px "Malgun Gothic",sans-serif';g.fillStyle='#ffd77a';g.fillText(label,x+8,y+31)
   }
   return c.toDataURL('image/jpeg',.9).split(',')[1]
  },pick.map(([f,label])=>[f,label,shots[f]]))
  fs.writeFileSync(path.join(out,'corridor_sheet.jpg'),Buffer.from(jpeg,'base64'))
  return {metrics,seek,sheet:pick.map(([f,label])=>({frame:f,t:r3(f/FPS),label}))}
 }finally{await B.b.close()}
}

function probe(mp4){
 const run=args=>spawnSync(ffmpeg,args,{encoding:'utf8',maxBuffer:1<<28})
 const info=run(['-nostdin','-i',mp4]).stderr
 const video=/Video: (\w+).*?, (\d+)x(\d+).*?, ([\d.]+) fps/.exec(info),audio=/Audio: (\w+).*?, (\d+) Hz, (\w+)/.exec(info)
 const frames=run(['-nostdin','-v','error','-i',mp4,'-map','0:v:0','-f','framemd5','-']).stdout.split('\n').filter(l=>l&&!l.startsWith('#')).length
 const pcm=spawnSync(ffmpeg,['-nostdin','-v','error','-i',mp4,'-map','0:a:0','-f','s16le','-ac','2','-ar','48000','-'],{maxBuffer:1<<28}).stdout
 let peak=0,tail=0
 for(let i=0;i<pcm.length;i+=2){const v=Math.abs(pcm.readInt16LE(i))/32768;peak=Math.max(peak,v);if(i>=pcm.length-4*48000*.9)tail=Math.max(tail,v)}
 return {codec:video?.[1],width:+video?.[2],height:+video?.[3],fps:+video?.[4],decodedFrames:frames,audio:{codec:audio?.[1],rate:+audio?.[2],layout:audio?.[3],seconds:r3(pcm.length/4/48000),peak:r3(peak),lastSecondsPeak:r3(tail)},
  pass:video?.[1]==='h264'&&+video?.[2]===1080&&+video?.[3]===1920&&+video?.[4]===30&&frames===COUNT&&audio?.[1]==='aac'&&+audio?.[2]===48000&&audio?.[3]==='stereo'}
}

async function main(){
 const args=process.argv.slice(2)
 fs.mkdirSync(path.join(out,'sfx'),{recursive:true})
 synth(path.join(out,'sfx'))
 const {ep,plan,box}=scene()
 const json=path.join(out,'corridor.json'),mp4=path.join(out,'corridor.mp4')
 fs.writeFileSync(json,JSON.stringify(ep,null,1))
 console.log('scene',path.relative(root,json),ep.sfx.length+' sound cues, box at x='+box.x)
 if(args.includes('--scene-only'))return
 const preview=args.indexOf('--preview')
 if(preview>=0){
  const frames=args[preview+1].split(',').map(Number),dir=path.join(out,'preview')
  fs.mkdirSync(dir,{recursive:true})
  const compiled=compile(ep),{voices}=mix(ep,out,compiled.count),B=await browser()
  try{
   const P=await B.page(compiled,voices)
   for(const f of frames){const r=await P.frame(f);fs.writeFileSync(path.join(dir,`f${String(f).padStart(3,'0')}.jpg`),Buffer.from(r.img,'base64'));fs.writeFileSync(path.join(dir,`f${String(f).padStart(3,'0')}.json`),JSON.stringify(r.rig))}
  }finally{await B.b.close()}
  console.log('preview',frames.length,'frames in',path.relative(root,dir))
  return
 }
 if(!args.includes('--no-render')){
  const r=spawnSync(process.execPath,[path.join(engine,'render.cjs'),json,mp4],{stdio:'inherit',cwd:root})
  if(r.status!==0)throw Error('render failed')
 }
 const video=probe(mp4)
 const {metrics,seek,sheet}=await review(ep,plan,box,mp4)
 const passed={video:video.pass,alternation:metrics.alternation.pass,flight:metrics.flight.pass,slip:metrics.slip.pass,floor:metrics.floor.pass,box:metrics.box.pass,bag:metrics.bag.pass,strap:metrics.strap.pass,brake:metrics.brake.pass,seek:seek.every(s=>s.rigEqual&&s.maxPixelDiff===0)}
 const report={generated:new Date().toISOString().slice(0,10),scene:path.relative(root,path.join(out,'corridor.json')).split(path.sep).join('/'),video,
  frames:COUNT,motion:{start:{move:1.72},run:[2.0,4.97],hop:plan.hops[0],brake:plan.brake,flights:plan.flights.length},
  ...metrics,seek,sheet,passed}
 fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(report,null,1))
 console.log(JSON.stringify(passed))
 if(!Object.values(passed).every(Boolean))process.exitCode=1
}
main().catch(e=>{console.error(e);process.exitCode=1})
