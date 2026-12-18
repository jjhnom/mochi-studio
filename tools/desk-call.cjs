// node tools/desk-call.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/desk-call',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const total=420
function scene(name){
 const short=name==='short',who=short?'mochi':name,s=scales[who],top=1.12
 const shot=(id,start,end,orbit,dist,z,h,eye,x=0)=>({
  id,start:start/30,dur:(end-start)/30,set:'office_day',actors:[{who}],workstation:{who,start:0,call:true,caller:'부장님'},
  camera:{keys:[[0,{x:x*s,z:z*s,height:top+h*s,eyeY:top+eye*s,dist:dist*s,orbit}]]}
 })
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,voices:[],
  shots:short?[
   shot('type',0,95,-55,5.75,.28,.65,1.55),
   shot('ring',95,130,-155,2.1,.8,.04,1.95,-.86),
   shot('pick',130,192,-64,5.54,.4,.61,1.5,-.26),
   shot('listen',192,248,-51,5.05,.23,.96,1.19,-.10),
   shot('answer',248,297,-32,4.96,.29,.96,1.22,-.13),
   shot('lower',297,358,-67,5.5,.34,.64,1.58,-.24),
   shot('resume',358,total,-53,5.65,.22,.62,1.81)
  ]:[shot('fixed',0,total,-57,8.41,.37,.35,2.54,-.15)]}
}
function hooks(){
 window.probeActor=(_,m)=>window.rig=m
 window.probeWorkstation=d=>window.desk=d
 window.inspectInteraction=r=>window.meta=r.workstation
 window.capture=f=>{
  const jpeg=window.frame(f),m=window.rig,d=window.desk,{root,top,cushion,rear,handset}=d
  m.root.updateMatrixWorld(true)
  const phone=handset.root,s=root.scale.x,v=root.position.clone(),mat=root.matrixWorld.clone()
  const inv=phone.matrixWorld.clone().invert()
  const {hands,call}=window.meta
  let face=.3,accessory=.3,bottom=1,paw=.3
  function scan(o,skin){
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position,l=m.cheeks?.value??0
   const smooth=(x,a,b)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
   mat.multiplyMatrices(inv,o.matrixWorld)
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i)
    if(skin===true&&m.cheeks){
     const w=smooth(Math.abs(v.x),.23,.52)*(1-smooth(Math.abs(v.y+.185),.055,.405))*smooth(v.z,-.16,.21)
     v.x+=Math.sign(v.x)*w*(.015+.03*l);v.y+=w*.029*l;v.z+=w*(.016+.016*l)
    }
    v.applyMatrix4(mat)
    const x=Math.abs(v.x)-.135,y=Math.abs(v.y)-.2475,z=Math.abs(v.z-.005)-.028
    const g=Math.max(x,y,z)
    const distance=s*(g<=0?g:Math.hypot(Math.max(0,x),Math.max(0,y),Math.max(0,z)))
    if(skin===2)paw=Math.min(paw,distance)
    else if(skin)face=Math.min(face,distance)
    else accessory=Math.min(accessory,distance)
   }
  }
  scan(m.skin,true)
  scan(m.side[0].elbow.children[1],2)
  for(const o of m.head.children)if(['readers','frames','earbud'].includes(o.name))o.traverseVisible(obj=>scan(obj,false))
  phone.traverseVisible(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++)bottom=Math.min(bottom,v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).y-1.12)
  })
  const feet=m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray())
  const fixed=[top,cushion,rear,d.monitor,d.board,d.mouse].flatMap(o=>o.matrixWorld.toArray())
  const palm=m.side[0].elbow.localToWorld(v.set(0,-.318,.006)).toArray()
  const pose=phone.matrixWorld.toArray()
  const anchor=mat.copy(m.head.matrixWorld).invert().multiply(phone.matrixWorld).toArray()
  return {jpeg,row:{f,hands,call,pose,palm,anchor,paw,face,accessory,bottom,feet,fixed,mouth:m.mouth.part.value,head:m.head.rotation.x}}
 }
}
// Read both transfers in desk-to-cheek order. The original grip passed
// contact checks while the paw dropped 20 cm under a still-rising phone.
function transfer(samples){
 const aboveDesk=r=>r.palm[1]-1.12
 const start=samples[0],end=samples.at(-1)
 let reversal=0,flatRise=0,peak=0
 for(const [i,r] of samples.entries()){
  const scale=Math.hypot(...r.pose.slice(8,11))
  if(-r.pose[9]/scale>Math.cos(5*Math.PI/180))flatRise=Math.max(flatRise,r.bottom/scale)
  if(i)peak=Math.max(peak,Math.hypot(...r.palm.map((x,j)=>x-samples[i-1].palm[j])))
  for(let j=0;j<i;j++){
   const prev=samples[j]
   if(r.pose[13]>prev.pose[13])reversal=Math.max(reversal,prev.palm[1]-r.palm[1])
  }
 }
 return {reversal,flatRise,peak,rise:aboveDesk(end)-aboveDesk(start)}
}
function summarize(rows,voice){
 const out={frames:rows.length,slip:0,drift:0,returnError:0,reach:0,minFace:1,maxFace:0,accessory:1,table:1,contact:0,paw:0,tableHand:1,lost:[],joint:0,mouth:0,speaking:0,pressed:0,nod:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 if(rows.length===total){
  const lift=r=>r.call.lift
  out.pickup=transfer(rows.slice(rows.findIndex(lift)-1,rows.findIndex(r=>lift(r)===1)+1))
  out.replace=transfer(rows.slice(rows.findLastIndex(r=>lift(r)===1),rows.findLastIndex(lift)+2).reverse())
 }
 const held=rows.filter(r=>r.call.lift===1)
 out.nod=Math.max(...held.map(r=>r.head))-Math.min(...held.map(r=>r.head))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  if(!r.call.vibration&&!r.call.lift)out.returnError=Math.max(out.returnError,delta(rows[0].pose,r.pose))
  out.minFace=Math.min(out.minFace,r.face)
  if(r.call.lift===1)out.maxFace=Math.max(out.maxFace,r.face)
  out.accessory=Math.min(out.accessory,r.accessory)
  out.table=Math.min(out.table,r.bottom)
  if(r.call.pick===1)out.paw=Math.max(out.paw,Math.abs(r.paw))
  for(const [k,h] of r.hands.entries()){
   out.tableHand=Math.min(out.tableHand,h.clearance)
   out.reach=Math.max(out.reach,h.error)
   if(h.pressed)out.pressed++
   if(h.pressed||h.atMouse||r.call.pick===1){
    out.contact=Math.max(out.contact,Math.abs(h.gap))
    if(Math.abs(h.gap)>.015)out.lost.push(r.f)
   }
   if(r.f===prev.f+1){
    const step=delta(h.angles,prev.hands[k].angles)*180/Math.PI
    if(step>out.joint){out.joint=step;out.peak=r.f}
   }
  }
  if(r.f>=voice.first&&r.f<voice.first+voice.levels.length){
   if(r.mouth>.02)out.speaking++
  }else out.mouth=Math.max(out.mouth,r.mouth)
 }
 return out
}
// Use existing project takes for a short dialogue. Only the portrait movie
// includes sound. The cast comparison shares the reply timing for inspection.
function sound(){
 const source=(ep,file)=>path.resolve(__dirname,'../renders/ep'+ep+'/'+file+'.wav')
 ff(['-i',source('08','voice-08'),'-af','highpass=f=300,lowpass=f=3600','caller.wav'])
 // Two motor pulses and short, damped plastic and desk impacts.
 const events=[[96,.36,151,.09],[116,.36,151,.09],[347,.13,243,.12],[389,.05,1213,.14]]
 for(let i=21;i<=63;i+=7)events.push([i,.049,413+i*3,.125])
 const buf=new Float32Array(total*1600)
 let seed=7139
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648)-1
 for(const [frame,dur,freq,amp] of events)for(let i=0;i<dur*48000;i++){
  const t=i/48000,u=t/dur,a=t*2*Math.PI*freq
  if(dur>.2){
   const phase=a+.64*Math.sin(28*t)
   buf[frame*1600+i]+=amp*Math.sin(u*Math.PI)**.4*(Math.sin(phase)+.47*Math.sin(2*phase)+.34*Math.sin(4*phase)+.32*noise()*Math.max(0,Math.sin(phase))**8)
  }else{
   const strike=Math.exp(-8*u)+.38*Math.exp(-18*Math.abs(u-.34))
   const click=.68*noise()+.27*Math.sin(a*4.12)+.19*Math.sin(a*6.47)
   buf[frame*1600+i]+=amp*(strike*click+.45*Math.sin(a)*Math.exp(-10*u)+.51*Math.sin(.37*a)*Math.exp(-6*u))
  }
 }
 ff(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','desk.wav'],Buffer.from(buf.buffer))
}
async function draw(page,name){
 const ep=scene(name),who=ep.shots[0].actors[0].who
 ep.voices=[{who:'caller',lip:false,start:6.5,file:'caller.wav',gain:.94},
  {who,spoken:'네...?',start:8.83,file:'../../../../renders/ep04/voice-09.wav'}]
 ep.sfx=[{file:'desk.wav',t:0}]
 const plan=compile(ep),{pcm,voices}=mix(ep,dir,total)
 save(name,ep)
 if(name==='short')ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0','short.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  if(!window.plan){window.plan=p;window.voices=v;await window.setup(p,v)}
  else{Object.assign(window.plan,p);window.voices.splice(0,window.voices.length,...v)}
 },[plan,voices])
 const samples=[30,89,102,119,135,149,154,166,189,208,216,243,260,269,285,304,327,347,365,389]
 const frames=preview?samples:Array.from({length:total},(_,i)=>i)
 const rows=[],images=[]
 for(const f of frames){
  const {jpeg,row}=await page.evaluate(f=>window.capture(f),f)
  rows.push(row);images.push(Buffer.from(jpeg,'base64'))
 }
 const report=summarize(rows,voices[1])
 report.seeks=[]
 for(const f of samples.slice().reverse()){
  const img=await page.evaluate(f=>window.frame(f),f)
  if(images[frames.indexOf(f)].equals(Buffer.from(img,'base64')))report.seeks.push(f)
 }
 const brief={...report,seeks:report.seeks.length}
 console.log(name,JSON.stringify(brief,(k,v)=>typeof v==='number'?+v.toFixed(5):v))
 save(name+'-review',{report,rows:rows.map(({fixed,...r})=>r)})
 const input=['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0']
 if(!check&&!preview)ff([...input,...name==='short'?['-i','short.wav','-c:a','aac','-b:a','160k']:[],'-pix_fmt','yuv420p','-c:v','libx264','-crf','15',name+'.mp4'],Buffer.concat(images))
 if(!check)ff([...input,'-vf','scale=162:288,tile=5x4','-frames:v','1','-q:v','2',name+'.jpg'],Buffer.concat(samples.map(f=>images[frames.indexOf(f)])))
 return report
}
;(async()=>{
 console.log(dir);sound()
 const code=buildSync({entryPoints:[path.resolve(__dirname,'../engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const reports=[]
 try{
  await Promise.all([cast.filter(n=>n!=="short").slice(0,3),cast.filter(n=>n!=="short").slice(3),cast.filter(n=>n==="short")].filter(group=>group.length).map(async group=>{
   const page=await b.newPage()
   await page.addScriptTag({content:code});await page.evaluate(hooks)
   for(const who of group)reports.push(await draw(page,who))
   await page.close()
  }))
 }finally{await b.close()}
 if(!preview&&!check&&Object.keys(names).every(n=>cast.includes(n))){
   const labels=Object.values(names).map((name,i)=>'['+i+':v]crop=324:466:0:54,pad=328:506:2:38:color=0x19313b,drawtext=fontfile=\'C\\:/Windows/Fonts/malgunbd.ttf\':text='+name+':fontcolor=white:fontsize=21:x=(w-tw)/2:y=7[v'+i+']')
   const stack=Object.values(names).map((_,i)=>'[v'+i+']').join('')+'xstack=inputs=6:layout=0_0|328_0|656_0|0_506|328_506|656_506'
   ff([...Object.keys(names).flatMap(w=>['-i',w+'.mp4']),'-filter_complex',[...labels,stack].join(';'),'-crf','16','six.mp4'])
 }
 if(!preview)for(const r of reports){
  for(const move of [r.pickup,r.replace]){
   assert.ok(move.reversal<.015&&move.flatRise<.055&&move.peak<.035&&move.rise>.05,JSON.stringify(move))
  }
  assert.ok(r.slip<.001&&r.drift<.001&&r.returnError<.0001&&r.reach<.015&&r.joint<20&&r.pressed===8&&r.lost.length===0&&r.seeks.length===20)
  assert.ok(r.paw<.015&&r.tableHand>=0&&r.table>-.001&&r.minFace>=0&&r.maxFace<.015&&r.accessory>0&&r.mouth===0&&r.speaking>0&&r.nod>.08)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
