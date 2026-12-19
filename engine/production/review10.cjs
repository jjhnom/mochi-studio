// V10 review: measures what the V10 planner chose in the rendered scene (camera subject, focus, occlusion, hand
// contact, seek) and records the plan's reasons next to it. Unmeasured items are listed as such, never as passed.
const fs=require('fs'),path=require('path')
const {execFileSync}=require('child_process')
const {chromium}=require('playwright-core')
const {compile}=require('../timeline.cjs')
const {mix,ffmpeg}=require('../mix.cjs')
const dailyReview=require('../../tools/daily-review.cjs')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^﻿/,''))
const r3=x=>Math.round(x*1000)/1000
const {frames:actionFramesOf}=require('../interaction/daily.cjs')
const {handoffMetrics,eatMetrics}=require('../interaction/review.cjs')
const propCamera=require('../interaction/prop-camera.cjs')
const locomotion=require('../animation/locomotion.cjs')
const attention=require('../animation/attention.cjs'),gazeReview=require('../animation/gaze-review.cjs')
// Planted feet (outside a skid) may not slide more than this per frame; a run must end on its staged place.
const FOOT_SLIP=.005,ARRIVE=.03,BACKSWING=.01,CAM_STEP=.05,JOINT_STEP=20
// V10.3: actors of a 3+ shot stay CROWD_GAP apart (the near-head distance), the lens CAMERA_GAP from every mesh;
// measured every CROWD_STRIDE-th frame of those shots plus their line and shot frames.
const CROWD_GAP=.02,CAMERA_GAP=.25,CROWD_STRIDE=3
// Focus tolerance in diopters (1/m): 0.03 is about 27 cm at 3 m, well inside the depth of field of the V9.8 lens.
const FOCUS_DIOPTERS=.03
// Loudness the mixer aims at (meter.cjs): integrated -16 LUFS within 0.6, sample peak at most -1 dBFS.
const LOUDNESS={lufs:-16,tolerance:.6,peakDbfs:-1}
// Is a face point on the picture (whole 9:16 frame; a small edge margin so a nose touching the border counts as cut)?
const onFrame=p=>p.front&&p.x>=.01&&p.x<=.99&&p.y>=.01&&p.y<=.99
async function review10(dir,name,{size=[540,960],v14=false,capture=null}={}){
 const base=path.resolve(dir,name),ep=read(base+'.json'),takes=read(path.resolve(dir,'takes.json'))
 if(v14)require('../v14/dialogue.cjs').prepare(ep)
 const plan=compile(ep),{voices}=mix(ep,dir,plan.count)
 const propsEnabled=plan.shots.some(s=>s.propCamera)
 plan.size=size
 const daily=(ep.interactions??[]).filter(it=>['drink','phone','typing','mouse','pat','hug','highfive','stick'].includes(it.type))
 // V12.1: clock inserts (script framing "clock") and walks out of the frame (action exit), from the plan.
 const clockShots=new Set(plan.shots.filter((s,i)=>ep.studio?.lines?.[i]?.camera?.mode==='clock').map(s=>s.id))
 const exits=(ep.studio?.lines??[]).flatMap(r=>(r?.actions??[]).filter(a=>a.type==='exit'))
 const exitFrames=exits.flatMap(x=>{const f=Math.ceil(x.t1*30);return [f,f+5].filter(g=>g<plan.count)})
 // One frame per line: 56% into the voice, moved out of a reaction cut (that frame shows the listener on purpose).
 const lines=ep.voices.map((v,i)=>{
  const shot=plan.shots[i],cut=shot.reaction
  let f=Math.round((v.start+.56*takes[i].duration)*30)
  if(cut&&f>=Math.round(cut.start*30)&&f<Math.round(cut.end*30))f=Math.max(shot.at,Math.round(cut.start*30)-3)
  return {line:i+1,f:Math.min(shot.end-1,Math.max(shot.at,f)),shot:shot.id,who:v.who,inner:!!v.inner}
 })
 // Every frame of every action, by the renderer's own test (t0 <= f/30 < t1); each global frame drawn once.
 const actionFrames=[...new Set(daily.flatMap(it=>actionFramesOf(it)))].sort((a,b)=>a-b)
 const actionPicks=daily.map(it=>{const f=actionFramesOf(it);return f[Math.floor(f.length/2)]})
 // Face framing: start, middle and end of every shot, besides each line's frame.
 const shotFrames=plan.shots.flatMap(shot=>[shot.at+2,Math.round((shot.at+shot.end)/2),shot.end-3].map(f=>({shot:shot.id,f:Math.min(shot.end-1,Math.max(shot.at,f))})))
 // Handoffs from the offer to the end of the scene (the receiver keeps holding), meals from the lift to the chewing.
 const valid=(ep.interactions??[]).length?require('../interaction/plan.cjs').validate(ep.interactions,plan.shots):[]
 const gives=valid.filter(it=>it.type==='handoff'),meals=valid.filter(it=>it.type==='eat')
 const span=(a,b)=>{const out=[];for(let f=Math.max(0,a);f<=Math.min(plan.count-1,b);f++)out.push(f);return out}
 const giveFrames=gives.flatMap(it=>span(Math.floor(it.times.offer*30)-3,Math.ceil((it.t1??it.times.settle+1)*30)-1))
 const mealFrames=meals.flatMap(it=>span(Math.floor(it.times.lift*30)-3,Math.ceil(it.chew[1]*30)+3))
 // V10.3: shots with three or more actors, every CROWD_STRIDE-th frame plus the line and shot frames in them: mesh
 // clearance between every two actors and from the camera.
 const crowded=plan.shots.filter(s=>(s.players?.length??0)>2)
 const crowdFrames=new Set(crowded.flatMap(s=>{const out=[];for(let f=s.at;f<s.end;f+=CROWD_STRIDE)out.push(f);return out}))
 for(const x of [...lines,...shotFrames])if(crowded.some(s=>s.id===x.shot))crowdFrames.add(x.f)
 const windowOf=tr=>span(Math.round(tr.keys[0][0]*30),Math.round(tr.keys.at(-1)[0]*30)+8)
 const motionFrames=new Set(Object.values(ep.locomotion??{}).filter(t=>t.weight).flatMap(windowOf))
 const gazeShots=plan.shots.filter(s=>s.players.some(p=>p.gazeActing)&&s.interactions?.some(it=>it.type==='look'&&s.players.find(p=>p.who===it.who)?.gazeActing))
 const gazeFrames=new Set(),gazeEvents=[],gazeLogs={}
 for(const it of valid.filter(it=>it.type==='look')){
  const own=gazeShots.filter(s=>s.interactions?.some(x=>x.type==='look'&&x.who===it.who&&x.id===it.id)&&s.players.find(p=>p.who===it.who)?.gazeActing)
  if(!own.length)continue
  const events=attention.events(it)
  for(let j=1;j<events.length;j++){const e=events[j];if(JSON.stringify(e.target)===JSON.stringify(events[j-1].target))continue
   const start=Math.floor(e.at*30)-2,end=Math.ceil((e.at+Math.max(...attention.layers.map(k=>(e.lead?.[k]??attention.DEFAULT.lead[k])+(e.span?.[k]??attention.DEFAULT.span[k])))+.25)*30)
   if(own.some(s=>start<s.end&&end>=s.at)){gazeEvents.push({who:it.who,cue:e});for(const f of span(start,end))if(own.some(s=>f>=s.at&&f<s.end))gazeFrames.add(f)}
  }
 }
 const locationFrames=new Set()
 for(const s of plan.shots.filter(s=>s.storySet)){
  const moving=s.players.some(a=>a.loco||a.tracks.x?.length>1||a.tracks.z?.length>1)
  for(let f=s.at;f<s.end;f++)if(moving||s.storySet.motion&&f<s.at+60||(f-s.at)%CROWD_STRIDE===0)locationFrames.add(f)
 }
 const armReview=require('./arm-review.cjs'),armFrames=armReview.targets(plan)
 const wanted=[...new Set([...armFrames.keys(),...locationFrames,...motionFrames,...lines.map(x=>x.f),...actionFrames,...shotFrames.map(x=>x.f),...giveFrames,...mealFrames,...crowdFrames,...gazeFrames,...exitFrames])].sort((a,b)=>a-b)
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const rows=new Map(),images=new Map(),errors=[]
 try{
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,v14?'../v14/entry.js':'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(([p,v])=>{window.inspectInteraction=x=>window.act=x;window.inspectCamera=x=>window.cam=x;window.inspectLens=x=>window.lens=x;window.inspectClock=x=>window.clock=x;window.inspectArms=(who,data)=>{window.arms[who]=data};if(p.shots.some(s=>s.propCamera))window.inspectProps=x=>window.props=x;if(p.shots.some(s=>s.storySet))window.inspectLocation=x=>window.story=x;return window.setup(p,v)},[plan,voices])
  const draw=(f,crowd=false)=>page.evaluate(([i,c,measure])=>{window.arms={};window.rig={};window.inspectRig=measure?(who,r)=>window.rig[who]=r:undefined;window.act=null;window.cam=null;window.lens=null;window.props=null;window.story=null;window.crowd=null;window.clock=null;window.inspectCrowd=c?x=>window.crowd=x:undefined
   const img=window.frame(i);return {img,cast:window.v14Report,arms:window.arms,rig:window.rig,act:window.act?.actions??null,log:window.act,cam:window.cam,lens:window.lens,props:window.props,story:window.story,crowd:window.crowd,clock:window.clock}},[f,crowd,motionFrames.has(f)])
  // An optional preview sink consumes the actual full-rate render. Keep the
  // same diagnostic frames and the independent reverse-order seek below.
  const measured=new Set(wanted)
  for(const f of capture?Array.from({length:plan.count},(_,i)=>i):wanted){
   const r=await draw(f,crowdFrames.has(f))
   if(errors.length)throw Error(errors.join(' ').slice(0,800))
   if(capture)await capture.frame(f,r.img,r.cast)
   if(!measured.has(f))continue
   rows.set(f,r)
   if(lines.some(x=>x.f===f)||actionPicks.includes(f))images.set(f,r.img)
   if(gazeShots.length&&r.log?.look&&Object.values(r.log.look).some(x=>x.gaze))gazeLogs[f]={look:r.log.look}
   if(!giveFrames.includes(f)&&!mealFrames.includes(f))delete r.log
  }
  // Seek: draw the picked frames again in reverse order, after everything else.
  var seek=[]
  for(const f of [...images.keys()].reverse())seek.push({f,same:(await draw(f)).img===images.get(f)})
 }finally{await browser.close()}
 if(capture)await capture.finish()
 // Camera rows: what was intended (plan reason, director sample) apart from what the picture shows (lens survey).
 const runs=Object.entries(ep.locomotion??{}).map(([name,tr])=>{
  const b=locomotion.plan({...tr,name,frames:plan.count}),fr=b.frames
  let slip=0,at=null
  for(let f=1;f<fr.length;f++)for(const k of [0,1]){
   const a=fr[f-1].feet[k],c=fr[f].feet[k]
   if(a.planted&&c.planted&&!a.skid&&!c.skid&&a.kind===c.kind){const d=Math.hypot(c.x-a.x,c.z-a.z);if(d>slip){slip=d;at=f}}
  }
  // Where the keys say the actor stops: the path point at the last key's distance (a step uses part of its path).
  const along=d=>{let left=d;for(let k=1;k<tr.path.length;k++){const [a,c]=[tr.path[k-1],tr.path[k]],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(left<=l||k===tr.path.length-1){const u=l?Math.min(1,left/l):0;return [a[0]+u*(c[0]-a[0]),a[1]+u*(c[1]-a[1])]}left-=l}return tr.path[0]}
  // A walk that outlasts the video (V12.1 exit, already off the picture) is compared at the last frame with where its
  // keys put it then; a track that ends inside the video is compared with its stop as before.
  const arrive=tr.keys.at(-1)[0],lastT=(fr.length-1)/30
  const end=along(arrive>lastT?locomotion.curve(tr.keys,locomotion.isWalk({...tr,name}))(lastT)[0]:tr.keys.at(-1)[1]),last=fr.at(-1),miss=Math.hypot(last.x-end[0],last.z-end[1])
  const measured=tr.weight?require('../animation/weight-review.cjs')(b,windowOf(tr).map(f=>rows.get(f)?.rig?.[tr.who]),tr,windowOf(tr)[0]):null
  return {...(measured?{measured}:{}),name,who:tr.who,kind:tr.brake?'run':name.startsWith('v10_exit_')?'exit':'step',...name.startsWith('v10_exit_')?{start:tr.keys[1][0]}:{},arrive:r3(arrive),footSlip:Math.round(slip*10000)/10000,slipFrame:at,endMiss:Math.round(miss*10000)/10000,
   pass:slip<=FOOT_SLIP&&miss<=ARRIVE&&(!measured||measured.pass)}
 })
 const shotOf=f=>plan.shots.find(s=>f>=s.at&&f<s.end)?.id
 const entering=(f,who)=>runs.some(r=>r.who===who&&r.kind==='run'&&f/30<r.arrive)
 // V12.1: once an exit walk has started, the walker leaving the frame is the action (like a run coming in).
 const leaving=(f,who)=>runs.some(r=>r.who===who&&r.kind==='exit'&&f/30>=r.start)
 const face=(lens,who,f)=>{
  if(lens?.director?.mode==='insert'||f!=null&&clockShots.has(shotOf(f)))return {who,state:'insert'}
  if(f!=null&&entering(f,who)&&!lens?.actors.find(x=>x.id===who&&onFrame(x.eye)))return {who,state:'entering'}
  if(f!=null&&leaving(f,who)){const a=lens?.actors.find(x=>x.id===who);if(!a||a.back||!onFrame(a.eye))return {who,state:'leaving'}}
  const a=lens?.actors.find(x=>x.id===who)
  if(!a)return {who,state:'off'}
  if(a.back)return {who,state:'back'}
  const parts={eye:onFrame(a.eye),nose:onFrame(a.nose),mouth:onFrame(a.mouth),cheeks:a.cheeks.every(onFrame)}
  return {who,state:Object.values(parts).every(Boolean)?'whole':'cut',parts}
 }
 const camera=lines.map(x=>{
  const {cam,lens}=rows.get(x.f),i=x.line-1,intent=ep.studio?.lines?.[i]?.camera??null
  const insert=x.inner&&lens?.director?.mode==='insert'||clockShots.has(x.shot)
  const kind=lens?.camera??null,d=lens?.director??null
  // The target the frame is meant to be focused on, by mode.
  let target=null,mode=null
  if(d){
   if(d.cut){mode='reaction';target=d.focus}
   else if(d.rack){mode='rack';target=d.rack.pull<.5?d.rack.from:d.rack.to}
   else if(d.focus){mode='manualFocus';target=d.focus}
   else if(lens.weights){mode='auto';target=Object.entries(lens.weights).sort((a,b)=>b[1]-a[1])[0][0]}
   else{mode='subject';target=d.subject}
  }else mode=kind==='keyed'?'keyed':'fixed'
  const eye=target&&lens?.actors.find(a=>a.id===target)?.eye
  const used=lens?.lens?.focus??null
  const error=eye&&used?Math.round(Math.abs(1/used-1/eye.depth)*10000)/10000:null
  const nearest=used&&lens?[...lens.actors].sort((a,b)=>Math.abs(1/used-1/a.eye.depth)-Math.abs(1/used-1/b.eye.depth))[0].id:null
  const s=lens?.actors.find(a=>a.id===x.who)
  // What the plan meant to focus on, and whether the picture agrees.
  const wanted=intent?.focus?.target??null
  const focus=insert?{state:'notApplicable',why:'속마음 중 소품 삽입 컷'}:!wanted?{state:'notApplicable',why:intent?.focus?.why??'초점 대상 없음'}:
   used==null?{state:'notMeasured',why:'렌즈 처리(cinema)가 없어 초점 거리 없음'}:
   {state:target===wanted&&error!=null&&error<=FOCUS_DIOPTERS?'pass':'fail',why:intent.focus.why}
  return {...x,insert,camera:kind,mode:d?.mode??null,focusMode:mode,plan:intent,subject:d?.subject??null,dolly:d?.dolly??0,
   focus:{wanted,target,nearest,lensDistance:used,targetDepth:eye?.depth??null,errorDiopters:error,...focus},
   depths:lens?Object.fromEntries(lens.actors.map(a=>[a.id,a.eye.depth])):null,
   speaker:s?{x:s.eye.x,y:s.eye.y,onFrame:onFrame(s.eye),blocked:s.eye.blocked,back:s.back}:null,face:face(lens,x.who,x.f)}
 })
 // Face crops at the start, middle and end of each shot for the subject (or, without a director, the speaker).
 const faces=shotFrames.map(({shot,f})=>{
  const {lens}=rows.get(f),k=plan.shots.findIndex(s=>s.id===shot)
  const who=lens?.director?.subject??ep.voices[k]?.who
  return {shot,f,...face(lens,who,f)}
 })
 const logs=[];for(const [f,r] of rows)if(r.log)logs[f]=r.log
 // Camera steadiness inside a shot: over frames captured back to back (handoff and meal spans), a planned camera that
 // is not following a mover (track) may not move more than CAM_STEP per frame (acting must not swing it).
 let camStep={metres:0,frame:null,frames:0}
 for(const [f,r] of rows){
  const q=rows.get(f-1)
  // A listener reaction cut inside a shot (lens.director.cut) is a cut too: its first and last frame jump on purpose,
  // even when the shot's own mode is also 'reaction'. Inside the cut the camera is measured as usual.
  const cut=x=>x.lens?.director?.cut===true
  if(!q||!r.cam?.position||!q.cam?.position||shotOf(f)!==shotOf(f-1)||r.cam.mode==='track'||r.cam.mode!==q.cam.mode||cut(r)!==cut(q))continue
  camStep.frames++
  const d=Math.hypot(...r.cam.position.map((v,i)=>v-q.cam.position[i]))
  if(d>camStep.metres)camStep={...camStep,metres:Math.round(d*10000)/10000,frame:f}
 }
 // Offer: from the offer to the contact the giving paw only comes closer to where it meets the receiver; a paw that
 // swings back by more than BACKSWING (acting on the carrying arm) fails.
 const offer=it=>{
  const c=Math.round((it.times.place??it.times.contact)*30),hand=f=>logs[f]?.handoff?.[it.id]?.hands.find(h=>h.role==='giver')?.centre
  const end=hand(c);if(!end)return null
  let best=Infinity,back=0,at=null
  for(let f=Math.ceil(it.times.offer*30);f<=c;f++){const p=hand(f);if(!p)continue;const d=Math.hypot(p[0]-end[0],p[1]-end[1],p[2]-end[2]);best=Math.min(best,d);if(d-best>back){back=d-best;at=f}}
  return {maxBackMetres:Math.round(back*10000)/10000,frame:at,pass:back<=BACKSWING}
 }
 // Wrist flips: the receiving arms' joints (IK solution) may not jump more than JOINT_STEP degrees between frames;
 // the hand can sit on the prop in several arm poses, and switching between them flips the wrist.
 const flips=it=>{
  let worst={degrees:0,frame:null,hand:null},n=0
  for(let f=1;f<logs.length;f++){
   const a=logs[f-1]?.handoff?.[it.id]?.hands,b=logs[f]?.handoff?.[it.id]?.hands
   if(!a||!b)continue
   for(const h of b.filter(h=>h.role==='receiver'&&h.joints&&h.weight>0)){
    const g=a.find(x=>x.role==='receiver'&&x.hand===h.hand&&x.joints);if(!g)continue
    n++
    const d=Math.max(...h.joints.map((v,i)=>Math.abs(v-g.joints[i])))
    if(d>worst.degrees)worst={degrees:Math.round(d*10)/10,frame:f,hand:h.hand}
   }
  }
  return {...worst,frames:n,pass:n>0&&worst.degrees<=JOINT_STEP}
 }
 // Crowd (V10.3): in shots of three or more, no two actors closer than CROWD_GAP (pairs in a planned touch or
 // handoff in that shot are left to their own checks), and the lens at least CAMERA_GAP from every actor's mesh.
 const touching=new Set((ep.interactions??[]).filter(it=>it.type!=='look').flatMap(it=>(it.shots??[]).map(id=>id+':'+[it.who,it.partner,it.giver,it.receiver].filter(Boolean).sort().join('+'))))
 let crowd=null
 if(crowdFrames.size){
  const pairs={};let lens={metres:Infinity,frame:null,who:null},n=0
  for(const f of crowdFrames){
   const c=rows.get(f)?.crowd;if(!c)continue
   n++
   const shot=shotOf(f)
   for(const g of c.gaps){
    const key=[...g.pair].sort().join('+');if(touching.has(shot+':'+key))continue
    const p=pairs[key]??={pair:g.pair,metres:Infinity,frame:null,atLeast:false}
    if(g.d<p.metres||g.d===p.metres&&!g.atLeast)Object.assign(p,{metres:g.d,frame:f,at:g.at,atLeast:!!g.atLeast})
   }
   if(c.camera&&c.camera.d<lens.metres)lens={metres:c.camera.d,frame:f,who:c.camera.who}
  }
  const list=Object.values(pairs).sort((a,b)=>a.metres-b.metres)
  crowd={frames:n,stride:CROWD_STRIDE,minGap:CROWD_GAP,cameraGap:CAMERA_GAP,closest:list[0]??null,pairs:list,
   camera:Number.isFinite(lens.metres)?lens:null,
   pass:n>0&&list.every(p=>p.metres>=CROWD_GAP),cameraPass:n>0&&Number.isFinite(lens.metres)&&lens.metres>=CAMERA_GAP}
 }
 const handoffs=gives.map(it=>{const m=handoffMetrics(logs,it,it.id),o=offer(it),w=flips(it);return {id:it.id,...m,offer:o,wrist:w,headShown:m.headContact.shownFrames.length,pass:m.pass&&!m.headContact.shownFrames.length&&!!o?.pass&&w.pass}})
 const bites=meals.map(it=>({id:it.id,...eatMetrics(logs,it)}))
 // V12.1 clock inserts: in every sampled frame of the shot, the display centre and corners are on the picture and the
 // centre is not hidden behind anything.
 const clockInserts=[...clockShots].map(id=>{
  const fs=[...rows.keys()].filter(f=>shotOf(f)===id),bad=[]
  for(const f of fs){const c=rows.get(f).clock?.[0];if(!c||!c.every(onFrame)||c[0].blocked)bad.push(f)}
  return {shot:id,frames:fs.length,failed:bad,pass:fs.length>0&&!bad.length}
 })
 // V12.1 sticks: the paper moves from the paw to the clock without a jump (last frame in the paw vs its slot).
 const sticks=valid.filter(it=>it.type==='stick').map(it=>{
  const held=actionFrames.filter(f=>rows.get(f)?.act?.[it.id]?.held).at(-1),rec=held!=null?rows.get(held).act[it.id]:null
  const jump=rec?.paper?Math.round(Math.hypot(...rec.paper.map((v,k)=>v-rec.slot[k]))*10000)/10000:null
  return {id:it.id,who:it.who,text:it.text,layer:it.layer,lastHeldFrame:held??null,handoverMetres:jump,pass:jump!=null&&jump<=.01}
 })
 // V12.1 exits: the walker is off the picture from the planned frame on (and 5 frames later).
 const exitRows=exits.map(x=>{
  const at=exitFrames.filter(f=>f>=Math.ceil(x.t1*30)).map(f=>{const a=rows.get(f)?.lens?.actors.find(q=>q.id===x.who);return {f,seen:!!a&&(onFrame(a.eye)||onFrame(a.nose))}})
  return {who:x.who,start:x.t0,out:x.t1,frames:at,pass:at.length>0&&at.every(q=>!q.seen)}
 })
 const contact=dailyReview(actionFrames.map(f=>({f,act:rows.get(f).act})).filter(x=>x.act),seek,{interactions:daily})
 const audio=read(path.resolve(dir,'review.json')).audio??null
 const loud=audio&&Number.isFinite(audio.lufs)?{...LOUDNESS,ok:Math.abs(audio.lufs-LOUDNESS.lufs)<=LOUDNESS.tolerance&&audio.peakDbfs<=LOUDNESS.peakDbfs}:null
 // The gesture limits check.cjs enforces for the winter episode, applied to every V10 episode.
 const g=require('./gestures.cjs').verify(ep)
 const gestures={...Object.fromEntries(['familyRepeats','familyWindow','variantReuse','missingAccents','timingErrors','maxAccents'].map(k=>[k,g[k]]))}
 const directed=camera.filter(x=>x.plan?.subject&&!x.insert)
 const focused=camera.filter(x=>['pass','fail'].includes(x.focus.state))
 // true: measured and passed. false: measured and failed. null: nothing to measure (reason in the rows).
 const checks={
  subject:directed.length?directed.every(x=>x.subject===x.plan.subject):null,
  focus:focused.length?focused.every(x=>x.focus.state==='pass'):null,
  focusMeasured:camera.every(x=>x.focus.state!=='notMeasured'),
  speakerVisible:camera.every(x=>x.insert||x.speaker?.onFrame&&x.speaker.blocked===false&&!x.speaker.back),
  faces:[...camera.map(x=>x.face),...faces].every(x=>['whole','back','insert','entering','leaving'].includes(x.state)),
  contacts:daily.length?contact.checks.contacts&&contact.checks.complete&&contact.checks.visibleHands:null,
  heads:daily.some(it=>it.partner)?contact.checks.heads:null,
  handoff:handoffs.length?handoffs.every(x=>x.pass):null,
  bite:bites.length?bites.every(x=>x.pass):null,
  locomotion:runs.length?runs.every(x=>x.pass):null,
  clockInsert:clockInserts.length?clockInserts.every(x=>x.pass):null,
  stick:sticks.length?sticks.every(x=>x.pass):null,
  exit:exitRows.length?exitRows.every(x=>x.pass):null,
  cameraSteady:camStep.frames?camStep.metres<=CAM_STEP:null,
  crowd:crowd?crowd.pass:null,
  cameraClear:crowd?crowd.cameraPass:null,
  seek:seek.length>0&&seek.every(x=>x.same),
  gestures:['familyRepeats','familyWindow','variantReuse','missingAccents','timingErrors'].every(k=>g[k]===0)&&g.maxAccents<=2,
  loudness:loud?loud.ok:null,
  pageErrors:errors.length===0
 }
 const gaze=gazeShots.length?{...gazeReview.summarize(gazeLogs),frames:Object.keys(gazeLogs).length,transitionFramesRequested:gazeFrames.size,timing:gazeEvents.map(({who,cue})=>gazeReview.onset(gazeLogs,who,cue))}:null
 if(gaze){checks.gaze=gaze.unrestrictedFailures.length||gaze.wrongActorSegments.length?false:gaze.within12>0?true:null}
 const propVisibility=propsEnabled?{
  windows:plan.shots.filter(s=>s.propCamera).map(s=>({shot:s.id,window:propCamera.windowFor(s,voices)})),
  selections:[...new Map([...rows.values()].filter(r=>r.props?.insert).map(r=>[r.props.insert.start,r.props.insert])).values()],
  actions:[...gives,...meals].map(it=>{
   const data=[...rows].map(([f,r])=>({f,parts:r.props?.props[it.id??it.type]?.parts})).filter(r=>r.parts)
   const {times:t}=it,first=Math.ceil((t.contact??t.lift)*30),end=Math.ceil((t.release??t.away)*30)
   return {id:it.id,type:it.prop??it.food,all:propCamera.summarize(data),
    main:propCamera.summarize(data.filter(r=>r.f>=first&&r.f<end)),rows:data}
  })
 }:null
 const storySet=locationFrames.size?{
  stride:CROWD_STRIDE,measured:locationFrames.size,
  missing:[...locationFrames].filter(f=>!rows.get(f)?.story),
  rows:[...rows].flatMap(([frame,r])=>r.story?[{frame,...r.story}]:[])
 }:null
 if(storySet){
  storySet.minLensClearance=Math.min(...storySet.rows.map(r=>r.camera.clearance))
  storySet.unsafe=storySet.rows.filter(r=>!r.camera.inside||r.camera.clearance<CAMERA_GAP||
   r.actors.some(a=>!a.inside||a.gap<0||a.blocked.length)).map(r=>r.frame)
  storySet.captionOverlap=storySet.rows.filter(r=>r.captionOverlap.some(x=>x.count)).map(r=>r.frame)
  checks.storySet=storySet.missing.length===0&&storySet.unsafe.length===0
 }
 const armClearance=armReview.summarize(armFrames,rows)
 checks.armClearance=armClearance.pass
 const notApplicable=Object.entries(checks).filter(([,v])=>v===null).map(([k])=>k)
 const report={version:10,frames:plan.count,seconds:r3(plan.count/30),target:read(path.resolve(dir,'script.json')).seconds,
  armClearance,plan:ep.studio,camera,cameraSteady:camStep,crowd,faces,handoffs,bites,runs,...clockInserts.length?{clockInserts}:{},...sticks.length?{sticks}:{},...exitRows.length?{exits:exitRows}:{},gestures,...(gaze?{gaze}:{}),...(propVisibility?{propVisibility}:{}),...(storySet?{storySet}:{}),actions:daily.length?contact.summary:null,seek,audio,loudness:loud,checks,notApplicable,
  notMeasured:['털·옷과 몸의 정밀 충돌','배경 행인·차량이 화면을 가리는 정도(화자 눈 지점만 광선으로 검사)','표정이 대사 뜻과 맞는지(규칙과 근거만 기록)','음악과 장면 분위기의 체감',
   ...crowd?['여럿 장면의 충돌은 '+CROWD_STRIDE+'프레임 간격과 각 대사·컷 프레임에서만 측정(사이 프레임은 미측정)',...(!gaze?['여럿 장면에서 듣는 배우의 시선이 화자를 향하는지(계획만 기록)']:[])]:[],
   ...gaze?['V11.2 시선은 전환·대사·컷·기존 검사의 표본 프레임에서 가상 광학 방향을 측정하며, 화면 밖 계획값·감김·회피·물리 제한은 별도 상태로 기록한다.']:[]]}
 fs.writeFileSync(path.resolve(dir,'review10.json'),JSON.stringify(report,null,1))
 const merged=read(path.resolve(dir,'review.json'));merged.studio10={checks,file:'review10.json'}
 fs.writeFileSync(path.resolve(dir,'review.json'),JSON.stringify(merged,null,2))
 // Plan sheet: each line's frame and the action frames, labelled with the chosen camera and feeling.
 const picks=[...images.keys()].sort((a,b)=>a-b)
 execFileSync(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile='+Math.min(4,picks.length)+'x'+Math.ceil(picks.length/4)+':padding=4:color=0x15182a','-frames:v','1','-q:v','2',path.resolve(dir,'v10_sheet.jpg')],{input:Buffer.concat(picks.map(f=>Buffer.from(images.get(f),'base64')))})
 console.log('V10 review',JSON.stringify(checks))
 const failed=Object.entries(checks).filter(([,v])=>v===false).map(([k])=>k)
 if(failed.length)throw Error('V10 review failed: '+failed.join(', '))
 return report
}
module.exports=review10
if(require.main===module)review10(path.resolve(process.argv[2]),process.argv[3]).catch(e=>{console.error(e);process.exitCode=1})
