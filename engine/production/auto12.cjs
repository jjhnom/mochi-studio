// V12.0 automatic direction for a new script, with a record of every choice and a bounded retry.
// Order: script and cast check → voice lengths fixed (plan) → actions, gaze and camera candidates (plan10) → blocking
// problems (requested action left out, action camera under a manual one) → low-resolution render and review → re-plan
// only the failing lines → final render and full review. Only a passing final review counts as success.
// Retries add a camera framing to a failing automatic shot (direction first, then distance) or the V11.0 body-type
// braking to a failing run. They never delete a line, lengthen time, remove a manual setting or relax a check; they stop
// when the same failure comes back, when a scene has been changed twice, or when no adjustment applies.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const {freeWindows}=require('./studio10.cjs')
const {isReveal}=require('./moments.cjs')
const MAKE=path.join(__dirname,'make.cjs')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^﻿/,''))
const save=(f,x)=>fs.writeFileSync(f,JSON.stringify(x,null,1))
const r3=x=>Math.round(x*1000)/1000
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,16)
const CAST={'모찌':'mochi','콩이':'kongi','부장':'bear','상무':'turtle','단비':'otter','박 과장':'fox'}
const NAME=Object.fromEntries(Object.entries(CAST).map(([k,v])=>[v,k]))
const MAX_SCENE_CHANGES=2

// Actions the script asked for, one row per action with its line (1-based).
function requested(s){
 return s.lines.flatMap((l,i)=>l.action==null||l.action===false?[]:[].concat(l.action).map(a=>{
  const o=typeof a==='string'?{type:a}:a
  return {line:i+1,type:o.type,who:o.who??l.who,...(o.to??o.partner?{to:o.to??o.partner}:{}),...(o.prop?{prop:o.prop}:{})}
 }))
}
// What to try instead, by the reason the planner gave. Suggestions only: the director never rewrites lines.
function alternatives(type,why,{runners=[],hands=[]}={}){
 const out=[]
 const add=(re,...x)=>{if(re.test(why))out.push(...x)}
 add(/장면 첫 줄/,'달리기를 그 장면의 첫 줄로 옮긴다','이 줄에 "newScene": true를 넣어 새 장면의 첫 줄로 만든다')
 add(/컷이 짧아/,'이 줄 대사를 늘려 컷을 2.3초 이상으로 만든다(엔진은 시간을 임의로 늘리지 않음)','달리기를 대사가 더 긴 줄로 옮긴다')
 add(/한 장면에 달려/,'두 번째 달리기는 "newScene": true로 나눈 다음 장면의 첫 줄에 둔다')
 add(/달리기 자료/,'달리기 자료가 있는 배우: '+runners.map(w=>NAME[w]).join('·'))
 add(/받는 배우/,'to를 이 장면에 나오는 배우로 바꾸거나, 받는 배우의 줄을 같은 장면에 넣는다')
 add(/손 도달/,'손 동작 자료가 있는 배우: '+hands.map(w=>NAME[w]).join('·'))
 add(/두 배우|두 명|단둘/,'주고받는 두 배우만 나오도록 "newScene": true로 장면을 나눈다')
 add(/전달은 하나만/,'두 번째 전달은 "newScene": true로 나눈 장면에서 한다')
 add(/시간이 없음/,'전달 줄 뒤에 같은 장면의 줄을 하나 더 두어 전달(약 3.2초)을 마칠 시간을 만든다','전달을 장면의 앞쪽 줄로 옮긴다')
 add(/패딩|외투/,'"environment": {"puffer": false}로 손이 보이는 옷을 입힌다(사용자 의상 지정이 없을 때)')
 add(/책상 전달 자리도 없음|책상 전달은 서류/,'책상 전달(V12.0)은 서류(papers)만, 모찌·박 과장·부장 사이에서 된다')
 add(/설 자리/,'주는 배우와 받는 배우를 바꾼다. 2026-12-17 측정으로 두 배우 장면에서 자동 배치가 자리를 찾은 조합은 부장→모찌(서류·치킨 봉투)와, 받는 배우가 장면에서 먼저 말해 왼쪽에 선 부장→박 과장(EP.10)뿐이다','모찌·박 과장이 주는 방향은 전달 배치 개선(엔진 작업)이 필요하다')
 add(/겹침/,'같은 배우의 다른 손 동작과 다른 줄로 옮긴다')
 add(/빈 구간/,'먹는/움직이는 배우의 대사 사이에 속마음 줄이나 다른 배우의 줄을 넣어 '+(type==='eat'?'2.9':'1.4')+'초 이상 빈 구간을 만든다','동작을 속마음 줄에 붙인다(속마음은 입이 움직이지 않음)')
 add(/짝 동작/,'짝 동작은 부장이 모찌에게 거는 방향만 실측됐다')
 add(/책상|장면 JSON/,'전용 장면 JSON(interactions·desk)으로 만든다')
 add(/언급만/,'필요하면 이 줄에 "action": "'+type+'"을 넣는다')
 if(!out.length)out.push('docs/사용법.md V10.2 한계 절을 확인한다')
 return out
}
// Requested actions the plan left out, with the planner's reason and alternatives.
function missing(s,plan,data={}){
 return requested(s).filter(r=>!(plan.lines[r.line-1]?.actions??[]).some(a=>a.type===r.type)).map(r=>{
  const skip=plan.skipped.find(x=>x.line===r.line&&x.what===r.type)
  const why=skip?.why??'계획에 없음(건너뛴 이유가 기록되지 않음)'
  return {...r,why,alternatives:alternatives(r.type,why,data)}
 })
}
// An action camera (run: follow, handoff: over the shoulder) under a camera or framing the script set on that line.
function conflicts(s,plan){
 const effect={track:'달리는 배우를 따라가지 않아 화면 밖에서 들어오는 모습이 잘릴 수 있음',
  shoulder:'전달 중 두 머리가 맞닿는 지점을 가리지 못함(review10 handoffs 머리 노출 실패 위험)',
  pair:'손과 소품이 함께 보이는 구도를 쓰지 못함',push:'손과 입이 함께 보이는 구도를 쓰지 못함'}
 // Only a script setting (framing, camera) that won over an action camera is a conflict; an action camera that gave way
 // to another action's camera (V12.1 fixed frame) is the planner's own choice.
 return plan.lines.flatMap((row,i)=>(row?.camera?.candidates??[]).some(c=>c.used&&c.by!=='action')?(row.camera.candidates).filter(c=>c.by==='action'&&!c.used).map(c=>{
  const l=s.lines[i],field=l.camera!==undefined?'camera':l.framing!=null?'framing':s.camera!==undefined?'camera(대본 최상위)':'framing(대본 최상위)'
  return {line:i+1,field,value:l.camera??l.framing??s.camera??s.framing,wanted:c.mode,why:c.why,effect:effect[c.mode]??'동작용 구도를 쓰지 못함',
   alternatives:['이 줄의 '+field+' 지정을 빼서 동작용 구도('+c.name+')를 쓴다','동작을 수동 구도가 없는 줄로 옮긴다']}
 }):[])
}
// Line by line: purpose, time, contact and gaze targets, the camera chosen and the rules it beat.
function direction(s,plan,ep){
 const scenes=plan.scenes,timing=plan.timing.lines
 const voices=ep.voices.map((v,i)=>({...v,duration:timing[i]?.duration??0}))
 return s.lines.map((l,i)=>{
  const row=plan.lines[i]??{},shot=ep.shots[i],v=ep.voices[i],scene=scenes.find(x=>x.id===shot.scene)
  const first=ep.shots.findIndex(x=>x.scene===shot.scene)===i,acts=row.actions??[]
  const purpose=[first&&'장소 소개',...acts.map(a=>'동작 '+a.type),l.inner&&'속마음',!l.inner&&isReveal(l)&&'반전',row.camera?.reactionCut&&'반응 컷',!l.inner&&!acts.length&&!first&&'대사'].filter(Boolean)
  const cast=scene?.cast??[]
  const addressee=row.addressee??row.attention?.address?.who??(cast.length===2&&!l.inner?cast.find(w=>w!==v.who):null)
  const end=shot.start+shot.dur
  return {line:i+1,who:l.who,text:l.text,scene:shot.scene,set:shot.set,purpose,
   time:{shot:[r3(shot.start),r3(end)],voice:[r3(v.start),r3(v.start+(timing[i]?.duration??0))],
    free:Object.fromEntries(cast.map(w=>[NAME[w],freeWindows(voices,w,shot.start,end).map(([a,b])=>[r3(a),r3(b)])]))},
   emotion:row.emotion?{script:row.emotion.script,feeling:row.emotion.feeling,why:row.emotion.why}:null,
   gaze:l.inner?{inner:true,speaker:null,listeners:null,why:'속마음: 다른 배우가 시선을 옮기지 않음'}:{speaker:addressee?NAME[addressee]??addressee:null,listeners:cast.length>1?NAME[v.who]:null},
   contacts:acts.map(a=>({type:a.type,who:NAME[a.who??a.giver]??a.who??a.giver,to:NAME[a.receiver??a.partner]??null,prop:a.prop??a.food??null,t:[r3(a.t0),r3(a.t1)],why:a.why})),
   camera:row.camera?{chosen:row.camera.name,mode:row.camera.mode,subject:NAME[row.camera.subject]??row.camera.subject??null,why:row.camera.why,
    candidates:(row.camera.candidates??[]).map(c=>({mode:c.mode,name:c.name,by:c.by,used:c.used,why:c.why,...(c.not?{not:c.not}:{})})),
    aim:row.aim?.why??null,reactionCut:row.camera.reactionCut}:null}
 })
}
// Failing review10 checks, located on lines (1-based) where the report says where.
function failures(review,ep){
 const lineOf=f=>{const t=f/30,k=ep.shots.findIndex(x=>t>=x.start&&t<x.start+x.dur);return k<0?null:k+1}
 const lineOfShot=id=>{const k=ep.shots.findIndex(x=>x.id===id);return k<0?null:k+1}
 const out=[],c=review.checks
 const bad=x=>!['whole','back','insert','entering'].includes(x?.state)
 for(const row of review.camera??[]){
  const at={line:row.line,frame:row.f}
  if(c.faces===false&&bad(row.face))out.push({check:'faces',...at,detail:row.face.who+' '+row.face.state})
  if(c.speakerVisible===false&&!row.insert&&!(row.speaker?.onFrame&&row.speaker.blocked===false&&!row.speaker.back))
   out.push({check:'speakerVisible',...at,detail:row.speaker?.blocked?'화자가 가려짐':row.speaker?.back?'화자 뒷모습':'화자가 화면 밖'})
  if(c.subject===false&&row.plan?.subject&&!row.insert&&row.subject!==row.plan.subject)out.push({check:'subject',...at,detail:row.subject+'≠'+row.plan.subject})
  if(c.focus===false&&row.focus?.state==='fail')out.push({check:'focus',...at,detail:row.focus.errorDiopters+' D'})
 }
 for(const x of review.faces??[])if(c.faces===false&&bad(x))out.push({check:'faces',line:lineOfShot(x.shot),frame:x.f,detail:x.who+' '+x.state})
 const planned=new Map((review.plan?.lines??[]).flatMap((r,i)=>(r?.actions??[]).map(a=>[a.id??(a.type==='run'?null:a.type),i+1])))
 for(const r of review.runs??[])if(!r.pass){
  const line=(review.plan?.lines??[]).findIndex(x=>(x?.actions??[]).some(a=>a.type==='run'&&a.who===r.who))+1||null
  out.push({check:'locomotion',line,frame:r.slipFrame,detail:r.who+' '+(r.kind??'run')+' 미끄러짐 '+r.footSlip+' · 도착 오차 '+r.endMiss})
 }
 for(const h of review.handoffs??[])if(!h.pass)out.push({check:'handoff',line:planned.get(h.id)??null,detail:h.id+(h.headShown?' 머리 노출 '+h.headShown+'프레임':'')})
 for(const b of review.bites??[])if(!b.pass)out.push({check:'bite',line:planned.get(b.id)??null,detail:b.id})
 if(c.crowd===false)for(const p of review.crowd.pairs.filter(p=>p.metres<review.crowd.minGap))out.push({check:'crowd',line:lineOf(p.frame),frame:p.frame,detail:p.pair.join('+')+' '+p.metres+'m'})
 if(c.cameraClear===false&&review.crowd?.camera)out.push({check:'cameraClear',line:lineOf(review.crowd.camera.frame),frame:review.crowd.camera.frame,detail:review.crowd.camera.who+' '+review.crowd.camera.metres+'m'})
 if(c.cameraSteady===false&&review.cameraSteady?.frame!=null){
  // Inside a listener reaction cut (the shot's reaction window): the cut's fast push-in, not the shot's framing.
  const f=review.cameraSteady.frame,k=lineOf(f),r=k&&ep.shots[k-1].reaction
  const cut=!!r&&f>=Math.round(r.start*30)&&f<Math.round(r.end*30)
  out.push({check:'cameraSteady',line:k,frame:f,...cut?{reactionCut:true}:{},detail:review.cameraSteady.metres+'m/프레임'+(cut?' (반응 컷 '+r.who+')':'')})
 }
 if(c.armClearance===false)for(const x of review.armClearance.failures){
  out.push({check:'armClearance',line:lineOf(x.frame),frame:x.frame,detail:x.who+' '+x.key+' '+(x.reason??(x.radius==null?'미측정':'겹침'))})
 }
 // Anything else failing without a place: reported for the whole script.
 const placed=new Set(out.map(x=>x.check))
 for(const [k,v] of Object.entries(c))if(v===false&&!placed.has(k))out.push({check:k,line:null,detail:'위치 정보 없음'})
 return out
}
// Camera ladder for a failing automatic shot (faces, framing, focus, lens clearance, camera shake): change the direction
// first, then step back. A lone actor has no other direction, so its ladder only steps back.
const LADDER={shoulder:['pair','knee'],pair:['shoulder','knee'],group:[],push:['knee','wide'],reaction:['bust','knee'],track:[],frame:[],null:[]}
const CAMERA_CHECKS=new Set(['faces','speakerVisible','subject','focus','cameraClear','cameraSteady'])
// Framings that only step the camera back (the rest change its direction).
const DISTANCE=new Set(['knee','wide'])
// One adjustment per failing line: {script, changes} or {stop} with the reason. history: earlier attempts' changes.
function adjust(s,plan,fails,history=[]){
 const next=structuredClone(s),changes=[],stops=[]
 const list=require('./studio10.cjs').scenes(s,s.lines,CAST),sceneOf=line=>list.findIndex(x=>x.lines.includes(line-1))
 const perScene=new Map()
 for(const h of history.flat())perScene.set(h.scene,(perScene.get(h.scene)??0)+1)
 const seen=new Set()
 for(const f of fails){
  if(f.line==null){stops.push({...f,why:'실패 위치를 줄로 특정할 수 없어 자동 조정하지 않음'});continue}
  const key=f.line+':'+(CAMERA_CHECKS.has(f.check)?'camera':f.check)
  if(seen.has(key))continue
  seen.add(key)
  const i=f.line-1,l=s.lines[i],scene=sceneOf(f.line)
  if((perScene.get(scene)??0)>=MAX_SCENE_CHANGES){stops.push({...f,why:'이 장면은 이미 '+MAX_SCENE_CHANGES+'번 수정함'});continue}
  if(f.check==='cameraSteady'&&f.reactionCut){
   // The old reaction cut pushes in over 0.24 s (up to several cm per frame); V11.6 moments eases it over 0.8 s.
   const set=s.lines[i].moments??s.moments
   if(set!==undefined){stops.push({...f,why:'대본이 moments를 지정함(수동 설정은 풀지 않음)'});continue}
   next.lines[i].moments=true
   changes.push({line:f.line,scene,field:'moments',from:null,to:true,check:f.check,why:'반응 컷 흔들림: V11.6 moments로 0.8초 느린 밀기 · '+f.detail})
   perScene.set(scene,(perScene.get(scene)??0)+1)
   continue
  }
  if(CAMERA_CHECKS.has(f.check)){
   const cam=plan.lines[i]?.camera
   if(l.camera!==undefined||s.camera!==undefined){stops.push({...f,why:'대본이 카메라를 직접 지정한 줄(수동 설정은 풀지 않음)'});continue}
   if(cam?.candidates?.[0]?.by==='action'){stops.push({...f,why:'동작용 구도('+cam.name+')를 쓰는 줄이라 구도를 바꾸지 않음'});continue}
   const user=s.lines[i].framing??s.framing
   const tried=history.flat().filter(h=>h.line===f.line&&h.field==='framing').map(h=>h.to)
   if(user!=null&&!tried.includes(user)){stops.push({...f,why:'대본이 framing '+user+'을 지정한 줄(수동 설정은 풀지 않음)'});continue}
   const from=tried.length?history.flat().find(h=>h.line===f.line&&h.field==='framing').fromMode:cam?.mode
   const steps=LADDER[from]??[]
   const to=steps.find(x=>!tried.includes(x))
   if(!to){stops.push({...f,why:steps.length?'방향·거리 조정을 모두 시도함':'이 구도('+(cam?.name??from)+')에는 자동 조정 방법이 없음'});continue}
   next.lines[i].framing=to
   changes.push({line:f.line,scene,field:'framing',from:user??null,fromMode:from,to,check:f.check,why:(DISTANCE.has(to)?'거리':'방향')+' 조정: '+f.detail})
   perScene.set(scene,(perScene.get(scene)??0)+1)
   continue
  }
  if(f.check==='locomotion'){
   const set=s.lines[i].weightShift??s.weightShift
   if(set!==undefined){stops.push({...f,why:'대본이 weightShift를 지정함(수동 설정은 풀지 않음)'});continue}
   next.lines[i].weightShift=true
   changes.push({line:f.line,scene,field:'weightShift',from:null,to:true,check:f.check,why:'접지: V11.0 체형별 보폭·감속으로 다시 계획'})
   perScene.set(scene,(perScene.get(scene)??0)+1)
   continue
  }
  stops.push({...f,why:f.check+' 실패에는 자동 조정 규칙이 없음(검사 기준은 완화하지 않음)'})
 }
 return {script:next,changes,stops}
}
// Run make.cjs into a new folder and time it. Returns {ok, seconds, error}.
function make(script,dir,mode){
 fs.mkdirSync(path.dirname(dir),{recursive:true})
 const file=dir+'.input.json';save(file,script)
 const t=Date.now()
 try{
  execFileSync(process.execPath,[MAKE,file,...(mode?['--'+mode]:[]),'--out',dir],{stdio:['ignore','pipe','pipe'],maxBuffer:256e6})
  return {ok:true,seconds:r3((Date.now()-t)/1000)}
 }catch(e){
  // The error line itself (make.cjs prints warnings and the review log before it).
  const lines=String(e.stderr||e.message).trim().split('\n'),err=lines.filter(x=>/Error|오류|failed/.test(x))
  return {ok:false,seconds:r3((Date.now()-t)/1000),error:(err.length?err.slice(-2):lines.slice(-3)).join(' | ').slice(0,600)}
 }
 finally{fs.rmSync(file,{force:true})}
}
async function auto(input,out,{maxAttempts=3}={}){
 const original=read(input),started=Date.now(),name='ep'+String(original.episode).padStart(2,'0')
 fs.mkdirSync(out,{recursive:true})
 const log={version:'12.0',input:path.resolve(input),inputHash:hash(original),startedAt:new Date().toISOString(),steps:[],attempts:[],status:null}
 const step=(what,x={})=>{const r={what,...x};log.steps.push(r);console.log('[V12]',what,x.ok===false?'실패':'',x.seconds??'',x.note??'');return r}
 const finish=(status,extra={})=>{
  Object.assign(log,{status,...extra,seconds:r3((Date.now()-started)/1000),firstTry:log.attempts.length===1&&status==='success',
   revisions:Math.max(0,log.attempts.length-1),missingRequests:log.missing?.length??0})
  save(path.join(out,'auto12.json'),log);fs.writeFileSync(path.join(out,'auto12.md'),markdown(log))
  console.log('[V12]',status,log.seconds+'초');return log
 }
 // 1. Script and cast.
 try{require('./direct.cjs').validate(original)}catch(e){step('대본·배역 검사',{ok:false,note:e.message});return finish('invalid',{error:e.message})}
 step('대본·배역 검사',{ok:true})
 let script=original
 const history=[],tried=new Set()
 for(let n=0;n<maxAttempts;n++){
  const dir=path.join(out,'attempt-'+n),attempt={n,scriptHash:hash(script),changes:history[n-1]??[],folders:{}}
  log.attempts.push(attempt)
  if(tried.has(attempt.scriptHash))return finish('stopped',{why:'같은 입력을 다시 시도하게 됨'})
  tried.add(attempt.scriptHash)
  // 2-4. Voice lengths, actions, gaze and camera (plan only: no render).
  const p=step('계획 '+n,make(script,path.join(dir,'plan'),'plan'));attempt.folders.plan=path.join(dir,'plan')
  if(!p.ok){attempt.error=p.error;return finish('invalid',{error:p.error})}
  const plan=read(path.join(dir,'plan','plan10.json')),ep=read(path.join(dir,'plan',name+'.json'))
  const data={runners:Object.keys(require('../animation/locomotion.cjs').BUILD),hands:Object.keys(require('../interaction/plan.cjs').BODY)}
  if(n===0){
   log.requested=requested(original)
   log.missing=missing(original,plan,data)
   log.conflicts=conflicts(original,plan)
   log.timing={target:plan.timing.target,seconds:plan.timing.seconds,extended:plan.timing.extended}
   log.mentioned=plan.skipped.filter(x=>/언급만/.test(x.why))
  }
  attempt.direction=direction(script,plan,ep)
  save(path.join(dir,'direction12.json'),attempt.direction)
  if(log.missing.length||log.conflicts.length){
   step('요청 동작·수동 지시 확인',{ok:false,note:'누락 '+log.missing.length+' · 충돌 '+log.conflicts.length})
   return finish('needsScriptChange',{why:'요청한 동작이 빠지거나 수동 지시가 동작과 충돌해 렌더하지 않음'})
  }
  // 5. Low resolution render and review.
  const pre=step('저해상도 검사 '+n,make(script,path.join(dir,'preview'),'preview'));attempt.folders.preview=path.join(dir,'preview')
  const review=f=>fs.existsSync(f)?read(f):null
  let r=review(path.join(dir,'preview','review10.json'))
  if(!r){attempt.error=pre.error;return finish('stopped',{why:'저해상도 렌더가 검수 전에 실패함: '+pre.error})}
  attempt.preview={checks:r.checks,failures:failures(r,ep)}
  let fails=attempt.preview.failures
  // 7. Final render and full review only after a clean draft.
  if(!fails.length){
   const fin=step('최종 렌더 '+n,make(script,path.join(dir,'final')));attempt.folders.final=path.join(dir,'final')
   r=review(path.join(dir,'final','review10.json'))
   if(!r){attempt.error=fin.error;return finish('stopped',{why:'최종 렌더가 검수 전에 실패함: '+fin.error,draftOnly:true})}
   attempt.final={checks:r.checks,failures:failures(r,ep),mp4:path.join(dir,'final',name+'.mp4')}
   fails=attempt.final.failures
   if(!fails.length)return finish('success',{final:attempt.final.mp4,review:path.join(dir,'final','review10.json')})
  }
  // 6. Re-plan only the failing lines.
  const a=adjust(script,plan,fails,history)
  attempt.stops=a.stops
  const same=history.length&&JSON.stringify(fails.map(f=>[f.check,f.line]))===JSON.stringify(log.attempts.at(-2)?.lastFailures)
  attempt.lastFailures=fails.map(f=>[f.check,f.line])
  if(same)return finish('stopped',{why:'조정 뒤에도 같은 실패가 반복됨',draftOnly:!!attempt.final})
  if(!a.changes.length)return finish('stopped',{why:'자동으로 조정할 수 있는 실패가 없음',draftOnly:!!attempt.final})
  step('재계획 '+(n+1),{note:a.changes.map(c=>c.line+'번 줄 '+c.field+'='+c.to).join(', ')})
  history.push(a.changes);script=a.script
 }
 return finish('stopped',{why:'최대 시도 횟수 '+maxAttempts+'회'})
}
function markdown(log){
 const t=x=>String(x??'').replace(/\|/g,'\\|').replace(/\n/g,' ')
 const out=['# V12.0 자동 연출 기록','',
  '| 항목 | 값 |','|---|---|',
  '| 결과 | '+log.status+(log.why?' · '+t(log.why):'')+' |',
  '| 첫 시도 성공 | '+(log.firstTry?'예':'아니요')+' |','| 수정 횟수 | '+log.revisions+' |','| 전체 시간 | '+log.seconds+'초 |',
  '| 요청 동작 | '+(log.requested?.length??0)+'개, 누락 '+(log.missing?.length??0)+'개 |','| 수동 지시 충돌 | '+(log.conflicts?.length??0)+'개 |',
  '| 길이 | '+(log.timing?log.timing.target+'초 목표 → '+log.timing.seconds+'초'+(log.timing.extended?' (늘림: '+t(JSON.stringify(log.timing.extended))+')':''):'')+' |',
  ...(log.final?['| 최종 영상 | '+log.final+' |']:[]),'']
 if(log.error)out.push('**오류** '+t(log.error),'')
 if(log.missing?.length){out.push('## 빠진 요청 동작','','| 줄 | 동작 | 배우 | 이유 | 대안 |','|---|---|---|---|---|')
  for(const m of log.missing)out.push('| '+m.line+' | '+m.type+' | '+m.who+(m.to?'→'+m.to:'')+' | '+t(m.why)+' | '+t(m.alternatives.join(' / '))+' |');out.push('')}
 if(log.conflicts?.length){out.push('## 충돌하는 수동 지시','','| 줄 | 지정 | 동작이 원한 구도 | 영향 | 대안 |','|---|---|---|---|---|')
  for(const c of log.conflicts)out.push('| '+c.line+' | '+c.field+' '+t(JSON.stringify(c.value))+' | '+c.wanted+' ('+t(c.why)+') | '+t(c.effect)+' | '+t(c.alternatives.join(' / '))+' |');out.push('')}
 if(log.mentioned?.length)out.push('대사에 동작 단어만 있고 action이 없는 줄(요청으로 세지 않음): '+log.mentioned.map(x=>x.line+'번 '+x.what).join(', '),'')
 const last=log.attempts.at(-1)
 if(last?.direction){out.push('## 줄별 연출 (마지막 시도)','','| 줄 | 화자 | 목적 | 컷 / 음성(초) | 시선 | 접촉·동작 | 카메라 | 다른 후보 |','|---|---|---|---|---|---|---|---|')
  for(const d of last.direction)out.push('| '+d.line+' | '+d.who+' | '+d.purpose.join(', ')+' | '+d.time.shot.join('–')+' / '+d.time.voice.join('–')+' | '+
   (d.gaze.inner?'속마음: 시선 그대로':[d.gaze.speaker&&'화자→'+d.gaze.speaker,d.gaze.listeners&&'듣는 배우→'+d.gaze.listeners].filter(Boolean).join(' · ')||'혼자')+' | '+
   t(d.contacts.map(c=>c.type+' '+c.who+(c.to?'→'+c.to:'')+(c.prop?' '+c.prop:'')+' '+c.t.join('–')).join('; '))+' | '+
   t((d.camera?.chosen??'')+' · '+(d.camera?.why??'')+(d.camera?.aim?' · 각도 '+d.camera.aim:''))+' | '+t([...new Map((d.camera?.candidates??[]).filter(c=>!c.used&&c.mode!==d.camera.mode).map(c=>[c.mode,c.name+'('+c.not+')'])).values()].join('; '))+' |')
  out.push('')}
 out.push('## 시도','')
 for(const a of log.attempts){
  out.push('### 시도 '+a.n+(a.changes.length?' · '+a.changes.map(c=>c.line+'번 줄 '+c.field+' '+(c.from??'자동')+'→'+c.to+' ('+t(c.why)+')').join(', '):' · 원안'))
  for(const k of ['preview','final'])if(a[k])out.push('- '+(k==='preview'?'저해상도':'최종')+': '+(a[k].failures.length?a[k].failures.map(f=>f.check+(f.line?' '+f.line+'번 줄':'')+(f.frame!=null?' f'+f.frame:'')+' '+t(f.detail)).join('; '):'통과'))
  for(const s of a.stops??[])out.push('- 중단 사유: '+s.check+(s.line?' '+s.line+'번 줄':'')+' — '+t(s.why))
  if(a.error)out.push('- 오류: '+t(a.error))
  out.push('')
 }
 out.push('## 단계','','| 단계 | 결과 | 초 |','|---|---|---|',...log.steps.map(s=>'| '+s.what+' | '+(s.ok===false?'실패':s.ok?'통과':'')+(s.note?' '+t(s.note):'')+' | '+(s.seconds??'')+' |'))
 return out.join('\n')+'\n'
}
module.exports={requested,missing,alternatives,conflicts,direction,failures,adjust,auto,markdown,LADDER}
if(require.main===module){
 const [input,...args]=process.argv.slice(2),at=args.indexOf('--out')
 if(!input||at<0)throw Error('node engine/production/auto12.cjs 대본.json --out engine/test_out/v120/<새 실행명>')
 auto(input,args[at+1]).then(l=>{if(l.status!=='success')process.exitCode=2}).catch(e=>{console.error(e);process.exitCode=1})
}
