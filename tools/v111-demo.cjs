const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {runTrack}=need('./production/studio10.cjs'),{compile,state}=need('./timeline.cjs'),loco=need('./animation/locomotion.cjs')
const {ffmpeg}=need('./mix.cjs'),weightReview=need('./animation/weight-review.cjs'),{settling}=need('./animation/secondary-review.cjs')
const name=process.argv[2]??'v111-check1'
if(!/^v111-[a-z0-9]+$/.test(name))throw Error('Use v111-<new suffix>')
const dir=path.join(engine,'test_out','v111',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory: '+dir)
fs.mkdirSync(dir,{recursive:true})
const out=n=>path.join(dir,n),save=(n,x)=>fs.writeFileSync(out(n),JSON.stringify(x,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error','-nostdin',...args],{cwd:path.join(process.env.WINDIR,'Fonts'),input,maxBuffer:1<<27})
const WIDTH=450,HEIGHT=800, modes=['old','new']
function make(kind,enabled){
 const ep={fps:30,size:[WIDTH,HEIGHT],seed:111,design:'v4',motion:'spring',cinema:true,physics:true,fabric:true,secondaryMotion:enabled,shots:[]}
 const actor=keys=>({who:'mochi',carry:'backpack',keys})
 const shot=(id,start,dur,orbit,keys,run=false)=>({id,start,dur,set:'corridor',
  actors:[{...actor(keys),...(run?{locomotion:'run'}:{})}],
  camera:{...(run?{follow:{track:'run',lead:.02,smooth:.16}}:{}),keys:[[0,{x:0,z:0,orbit,height:1.60,eyeY:1.62,dist:8.6}]]}})
 if(kind==='brake'){
  const tr=runTrack('mochi',[-.1,0,90],0,'weight')
  tr.grip=[[0,0],[.35,1],[1.1,1],[1.48,0]]
  ep.locomotion={run:tr}
  ep.shots=[shot('run',0,1.8,6,[[0,{turn:0,mood:.15}]],true),
   shot('stop',1.8,1.7,30,[[0,{turn:0,mood:.15}]],true)]
 }else if(kind==='pivot'){
  // Turning the torso while standing drives the cloth and hanging card.
  ep.shots=[shot('pivot',0,3.5,18,[[0,{x:0,z:0,yaw:0,turn:0,mood:.15}],[.65,{yaw:0}],[1.07,{yaw:55}],[1.86,{yaw:55}],[2.28,{yaw:0}]])]
 }else{
  // Independent stationary variant: turning the head the opposite way, ending
  // with an explicit droop. The bag stays still instead of following head yaw.
  ep.shots=[shot('turn',0,3.5,-25,[[0,{x:0,z:0,yaw:0,turn:0,ears:0,mood:.15}],[.65,{turn:0}],[1.04,{turn:-52}],[1.72,{turn:-52}],[2.17,{turn:0}],[2.66,{ears:0}],[2.88,{ears:.65,mood:-.25}]])]
 }
 return ep
}
const rowAt=(p,f)=>state(p.shots.find(s=>s.end>f),f,[]).project.actors[0]
async function render(browser,code,kind,mode){
 const ep=make(kind,mode==='new'),p=compile(ep),id=kind+'-'+mode,page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const start=performance.now()
 try{
  await page.addScriptTag({content:code})
  await page.evaluate(async p=>{
   window.inspectRig=(_,r)=>window.rig=r
   window.probeActor=(_,m)=>{
    const near=m.side.find(s=>s.s<0),hand=near.elbow.localToWorld(near.elbow.position.clone().set(0,-.33,0))
    window.probe={badge:{pitch:m.badge.rotation.x,roll:m.badge.rotation.z},headYaw:m.head.rotation.y,headRoll:m.head.rotation.z,cheek:m.cheeks?.value??null,
     fabric:m.fabric??null,hand:hand.toArray(),ears:m.eyes.map(({e,flex})=>({pitch:e.rotation.x,roll:e.rotation.z,tip:flex?.value??0})),
     mouth:m.mouth.part.value}
   }
   await window.setup(p,[])
  },p)
  const draw=f=>page.evaluate(i=>{window.rig=null;window.probe=null;const jpeg=window.frame(i);return {jpeg,rig:window.rig,probe:window.probe}},f)
  const frames=[],pictures=[]
  for(let f=0;f<p.count;f++){
   const r=await draw(f)
   if(!r.rig||!r.probe||errors.length)throw Error(id+' frame '+f+': '+errors.join(','))
   frames.push({f,...r.rig,probe:r.probe,computed:rowAt(p,f).secondary??null})
   pictures.push(Buffer.from(r.jpeg,'base64'))
  }
  const seek=[p.count-2,52,0,35,54,16,78].filter(f=>f<p.count),mismatch=[]
  for(const f of seek){
   const r=await draw(f),{f:_,probe,computed,...rig}=frames[f]
   if(!pictures[f].equals(Buffer.from(r.jpeg,'base64'))||JSON.stringify(r.rig)!==JSON.stringify(rig)||JSON.stringify(r.probe)!==JSON.stringify(probe))mismatch.push(f)
  }
  const elapsed=(performance.now()-start)/1000
  save(id+'.json',{ep,frames,seek,mismatch,errors,elapsed})
  ff(['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',out(id+'.mp4')],Buffer.concat(pictures))
  console.log(id,p.count+' frames',elapsed.toFixed(1)+'s','seek mismatch',mismatch)
  return {ep,frames,seek,mismatch,errors,elapsed}
 }finally{await page.close()}
}
const abs=Math.abs,max=Math.max,min=Math.min
const peak=(items,value,from=0,to=items.length-1)=>{
 let f=from;for(let i=from;i<=to;i++)if(abs(value(items[i]))>abs(value(items[f])))f=i
 return {frame:f,time:f/30,value:value(items[f])}
}
const range=(items,value)=>max(...items.map(value))-min(...items.map(value))
function review(kind,old,now){
 const N=now.frames.length,A=old.frames,B=now.frames,P=B.map(r=>r.computed),frameDiff=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 const before=kind==='brake'?43:15,after=kind==='brake'?70:46
 const stop=kind==='brake'?60:kind==='pivot'?69:66
 const recovery=settling(P,stop)
 const actual=(rows)=>({
  body:peak(rows,r=>r.lean,before,after),
  earTip:peak(rows,r=>r.ears[0].local[2],before,after),
  earPitch:peak(rows,r=>r.ears[0].pitch,before,after),
  bagAngle:peak(rows,r=>r.bag.q,before,after),
  bagRange:range(rows,r=>r.bag.q),
  head:peak(rows,r=>r.probe.headYaw,before,after),
  badgeRange:range(rows,r=>r.probe.badge.pitch),
  badgeRollRange:range(rows,r=>r.probe.badge.roll),
  hemRange:range(rows,r=>r.probe.fabric?.hem??0),
  cuffRange:range(rows,r=>r.probe.fabric?.cuff??0),
  shirtDragRange:range(rows,r=>r.probe.fabric?.drag??0)
 })
 const pack=rows=>({
  head:min(...rows.map(r=>r.bag.clearHead)),torso:min(...rows.map(r=>r.bag.clearTorso)),
  arm:min(...rows.map(r=>r.bag.straps.arm)),throat:max(...rows.map(r=>r.bag.straps.throat)),attach:max(...rows.map(r=>r.bag.straps.attach))
 })
 const oldActual=actual(A),newActual=actual(B),packOld=pack(A),packNew=pack(B)
 const armParity=max(...B.map((r,i)=>frameDiff(r.probe.hand,A[i].probe.hand)))
 const mouthParity=max(...B.map((r,i)=>abs(r.probe.mouth-A[i].probe.mouth)))
 const measured={old:oldActual,new:newActual,packOld,packNew,armParity,mouthParity,settleFrame:recovery.frame,settleSeconds:recovery.seconds,finalResidual:recovery.finalResidual,recovery,
  headPoseDiff:max(...B.map((r,i)=>Math.hypot(r.probe.headYaw-A[i].probe.headYaw,r.probe.headRoll-A[i].probe.headRoll))),
  secondaryPitch:peak(P,q=>q.ears[0].pitch,before,after),secondaryTip:peak(P,q=>q.ears[0].tip,before,after),
  secondaryRoll:peak(P,q=>q.ears[0].roll,before,after),
  headDrive:peak(P,q=>q.drive.head,before,after),
  gripFrames:P.filter(q=>q.grip===1).length,gripAngle:max(0,...B.filter(r=>r.computed.grip===1).map(r=>abs(r.bag.q))),
  bodyDiff:max(...B.map((r,i)=>abs(r.lean-A[i].lean))),
  footDiff:max(...B.flatMap((r,i)=>r.feet.map((foot,k)=>frameDiff(foot.ankle,A[i].feet[k].ankle)))),
  seek:old.mismatch.concat(now.mismatch),frames:N}
 const checks={
  seek:!measured.seek.length,primary:armParity<.0001&&mouthParity<.0001&&measured.bodyDiff<.000001&&measured.footDiff<.000001&&measured.headPoseDiff<.000001,
  packClear:packNew.head>=.02-1e-4&&packNew.torso>=.02-1e-4&&packNew.arm>=0&&packNew.throat===0&&packNew.attach<=0,
  settled:recovery.pass,
  grip:measured.gripAngle<.000001,
  active:kind==='brake'?abs(measured.secondaryPitch.value)>.08&&measured.secondaryTip.frame>measured.secondaryPitch.frame:kind==='pivot'?newActual.hemRange>.15&&newActual.cuffRange>.08&&newActual.badgeRollRange>.06:abs(measured.secondaryRoll.value)>.03&&measured.secondaryRoll.frame>measured.headDrive.frame
 }
 if(kind==='brake'){
  const tr=now.ep.locomotion.run,baked=loco.bake(tr,N)
  measured.feet=weightReview(baked,B,tr)
  checks.feet=measured.feet.pass
 }
 return {kind,checks,measured,pass:Object.values(checks).every(Boolean)}
}
function graph(results){
 const W=1000,H=935,colors=['#3163d0','#e78034','#12856d','#9b59b6'],legend=['Body or head','Ear tip / roll','Pack','Badge']
 function panel(kind,mode,rows,x,y){
  const get=kind==='pivot'?[r=>r.probe.fabric.hem,r=>r.probe.fabric.cuff,r=>r.probe.fabric.lift,r=>r.probe.badge.roll]:kind==='brake'?[r=>r.lean,r=>r.ears[0].local[2],r=>r.bag.q,r=>r.probe.badge.pitch]:
    [r=>r.probe.headYaw,r=>r.probe.ears[0].roll,r=>r.bag.q,r=>r.probe.badge.roll]
  const width=440,height=220,base=y+height/2
  const lines=get.map((fn,j)=>{
   const d=rows.map((r,i)=>(i?'L':'M')+(x+i/(rows.length-1)*width).toFixed(1)+' '+(base-fn(r)*105).toFixed(1)).join(' ')
   return '<path d="'+d+'" stroke="'+colors[j]+'" fill="none" stroke-width="2"/>'
  }).join('')
  const vertical=kind==='brake'?x+60/(rows.length-1)*width:x+31/(rows.length-1)*width
  return '<g><text x="'+x+'" y="'+(y-13)+'" font-size="17" font-weight="bold">'+kind+' / '+mode+'</text><rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="#fff" stroke="#b8c5cf"/><path d="M'+x+' '+base+' h'+width+' M'+vertical+' '+y+' v'+height+'" stroke="#c3ced5" stroke-dasharray="4 4"/>'+lines+'<text x="'+x+'" y="'+(y+height+18)+'" font-size="12">0s</text><text x="'+(x+width-29)+'" y="'+(y+height+18)+'" font-size="12">'+(rows.length/30).toFixed(1)+'s</text></g>'
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="#f1f5f7"/><g font-family="Arial" fill="#172c41"><text x="33" y="32" font-size="23" font-weight="bold">V11.1 • Rendered secondary motion</text><text x="33" y="54" font-size="14">Body / head (rad), ear tip in head space (m) or ear roll (rad), bag and badge (rad)</text>'+
 legend.map((s,i)=>'<text x="'+(38+i*230)+'" y="90" fill="'+colors[i]+'" font-size="14">'+s+'</text>').join('')+
 panel('brake','V11.0',results.brake.old.frames,35,125)+panel('brake','V11.1',results.brake.new.frames,520,125)+
 panel('turn','V11.0',results.turn.old.frames,35,400)+panel('turn','V11.1',results.turn.new.frames,520,400)+panel('pivot','V11.0 (hem, cuff, lift, badge)',results.pivot.old.frames,35,675)+panel('pivot','V11.1 (hem, cuff, lift, badge)',results.pivot.new.frames,520,675)+'</g></svg>'
}
function finish(results){
 const rows=Object.entries(results).map(([kind,o])=>review(kind,o.old,o.new))
 save('review.json',{pass:rows.every(r=>r.pass),fps:30,muted:true,size:[WIDTH,HEIGHT],environment:{node:process.version,platform:process.platform,cpu:require('node:os').cpus()[0]?.model,renderer:'Chrome / SwiftShader',seed:111},elapsed:Object.fromEntries(Object.entries(results).map(([k,v])=>[k,{old:v.old.elapsed,new:v.new.elapsed}])),rows})
 fs.writeFileSync(out('motion.svg'),graph(results))
 const clips=[]
 for(const kind of ['brake','turn','pivot']){
  const label=(i,t)=>'['+i+':v]drawbox=x=0:y=0:w=iw:h=46:color=0x142845@0.9:t=fill,drawtext=fontfile=arialbd.ttf:text='+t+':fontsize=22:fontcolor=white:x=(w-tw)/2:y=10[v'+i+']'
  const filters=label(0,'V11.0  '+kind.toUpperCase())+';'+label(1,'V11.1  '+kind.toUpperCase())+';[v0][v1]hstack=2,split[a][b];[b]trim=start='+(kind==='brake'?1.35:.45)+':end='+(kind==='brake'?2.9:2.55)+',setpts=2*(PTS-STARTPTS),fps=30[slow];[a][slow]concat=n=2:v=1:a=0[v]'
  const file=out(kind+'-compare.mp4');clips.push(file)
  ff(['-i',out(kind+'-old.mp4'),'-i',out(kind+'-new.mp4'),'-filter_complex',filters,'-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',file])
 }
 ff(['-i',clips[0],'-i',clips[1],'-i',clips[2],'-filter_complex','[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]','-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',out('compare.mp4')])
 const frames=['1.55','1.85','2.25','2.55'].map((t,i)=>{const f=out('brake-'+i+'.jpg');ff(['-ss',t,'-i',clips[0],'-frames:v','1','-q:v','2',f]);return f})
 for(const [i,t] of ['.78','1.16','1.48','2.95'].entries()){
  const f=out('turn-'+i+'.jpg');ff(['-ss',String(Number(t)),'-i',clips[1],'-frames:v','1','-q:v','2',f]);frames.push(f)
 }
 for(const [i,t] of ['.82','1.22','1.7','2.5'].entries()){const f=out('pivot-'+i+'.jpg');ff(['-ss',String(Number(t)),'-i',clips[2],'-frames:v','1','-q:v','2',f]);frames.push(f)}
 ff(['-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=540:480,tile=2x6:padding=4','-frames:v','1','-q:v','2',out('sheet.jpg')],Buffer.concat(frames.map(f=>fs.readFileSync(f))))
 console.log(JSON.stringify(rows.map(r=>({kind:r.kind,checks:r.checks,measured:r.measured}))))
 if(rows.some(r=>!r.pass))throw Error('See review.json for failed checks')
}
async function main(){
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const results={}
 try{
  for(const kind of ['brake','turn','pivot']){
   results[kind]={}
   for(const mode of modes)results[kind][mode]=await render(browser,code,kind,mode)
  }
 }finally{await browser.close()}
 finish(results)
}
main().catch(e=>{console.error(e);process.exitCode=1})

