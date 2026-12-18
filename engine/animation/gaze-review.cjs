 // V11.2 review: recompute angles from the recorded shader-controlled rays
 // and actual target points. Angles are degrees. Restricted and missing
 // measurements are distinct from successful samples.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>x*s),norm=a=>Math.hypot(...a)
const unit=a=>scale(a,1/(norm(a)||1))
function angle(a,b){
 if(!a||!b||norm(a)<1e-9||norm(b)<1e-9)return null
 return Math.acos(Math.max(-1,Math.min(1,unit(a).reduce((n,x,i)=>n+x*unit(b)[i],0))))*180/Math.PI
}
const rnd=x=>x==null?null:Math.round(x*1000)/1000
function score(row){
 if(!row?.goal||!row.eyes?.length)return {measured:false}
 const eyes=row.eyes.filter(x=>x.centreVisible),use=eyes.length?eyes:row.eyes
 if(use.some(x=>!x.origin.every(Number.isFinite)||!x.direction.every(Number.isFinite)))return {measured:false}
 const origin=scale(use.reduce((p,e)=>add(p,e.origin),[0,0,0]),1/use.length)
 const direction=unit(use.reduce((p,e)=>add(p,e.direction),[0,0,0]))
 const error=angle(direction,sub(row.goal,origin)),aimError=row.aim?angle(direction,sub(row.aim,origin)):null
 if(error==null)return {measured:false}
 const candidates=(row.candidates??[]).map(x=>({who:x.who,error:angle(direction,sub(x.point,origin))})).filter(x=>x.error!=null).sort((a,b)=>a.error-b.error)
 const nearest=candidates[0]
 const actorTarget=candidates.some(x=>x.who===row.target)
 const wrongActor=actorTarget&&nearest?.who!==row.target&&nearest?.error<17&&error-nearest.error>7?nearest.who:null
 const eligible=row.state==='steady'
 return {measured:true,error,aimError,wrongActor,actorTarget,eligible,limited:!!row.limited,clipped:!!row.pupilClipped,origin,direction,
  pass:eligible&&!row.pupilClipped&&error<=12&&!wrongActor}
}
function stats(list){
 if(!list.length)return {n:0,mean:null,median:null,p95:null,max:null}
 const sorted=list.map(x=>x.error).sort((a,b)=>a-b)
 return {n:list.length,mean:rnd(sorted.reduce((a,b)=>a+b,0)/list.length),median:rnd(sorted[Math.floor((sorted.length-1)/2)]),p95:rnd(sorted[Math.ceil(sorted.length*.95)-1]),max:rnd(sorted.at(-1))}
}
function segments(rows){
 const groups=new Map()
 for(const x of rows){const k=JSON.stringify([x.who,x.target,x.wrongActor]);const a=groups.get(k)??[];const last=a.at(-1)
  if(last&&last.end===x.f-1)last.end=x.f;else a.push({who:x.who,target:x.target,actual:x.wrongActor,start:x.f,end:x.f});groups.set(k,a)}
 return [...groups.values()].flat().map(x=>({...x,frames:x.end-x.start+1}))
}
function summarize(frames){
 const samples=[]
 for(const [f,log] of Object.entries(frames))for(const [who,l] of Object.entries(log?.look??{})){
  const r=l.gaze;if(r)samples.push({f:+f,who,target:r.target,state:r.state,...score(r),limitReasons:r.limitReasons,reported:r.error})
 }
 const states={}
 for(const s of samples)states[s.state]=(states[s.state]??0)+1
 const steady=samples.filter(s=>s.eligible&&s.measured)
 const actors=steady.filter(s=>s.actorTarget),props=steady.filter(s=>!s.actorTarget)
 const restricted=steady.filter(s=>!s.pass&&s.limited),unrestricted=steady.filter(s=>!s.limited)
 const wrong=steady.filter(s=>s.wrongActor),bad=unrestricted.filter(s=>!s.pass)
 const worst=xs=>xs.length?xs.reduce((a,b)=>a.error>=b.error?a:b):null
 return {samples:samples.length,states,steadyEligible:steady.length,unrestricted:unrestricted.length,steadyActor:stats(actors),steadyProp:stats(props),within12:steady.filter(s=>s.pass).length,restrictedOutside12:restricted.map(s=>({f:s.f,who:s.who,target:s.target,error:rnd(s.error),reasons:s.limitReasons})),
  unrestrictedFailures:bad.map(s=>({f:s.f,who:s.who,target:s.target,error:rnd(s.error),wrong:s.wrongActor,clipped:s.clipped})),
  wrongActorSegments:segments(wrong),transitionWrong:segments(samples.filter(s=>s.state==='transition'&&s.wrongActor)),unavailable:samples.filter(s=>!s.measured).length,
  worstActor:worst(actors),worstProp:worst(props),transitionAim:stats(samples.filter(s=>s.state==='transition'&&s.measured&&s.aimError!=null).map(s=>({...s,error:s.aimError}))),
  discrepancyMax:rnd(Math.max(0,...samples.filter(s=>s.measured&&Number.isFinite(s.reported)).map(s=>Math.abs(s.error-s.reported))))}
}
function onset(logs,who,cue){
 const f0=Math.floor(cue.at*30)-1,limit=Math.ceil((cue.at+cue.lead.head+cue.span.head+.75)*30)
 const row=f=>logs[f]?.look?.[who],base=row(f0)??row(f0-1)
 if(!base?.gaze)return {measured:false,who,cue,why:'missing pre-transition frame'}
 const eye=base.gaze.binocular.direction,head=base.gaze.headDirection
 const change=(start,fn,threshold,layer)=>{
  const target=r=>!layer||JSON.stringify(r?.gaze?.layers?.[layer]?.target)===JSON.stringify(cue.target)
  for(let f=start;f<=limit-1;f++){const a=row(f),b=row(f+1);if(a?.gaze&&b?.gaze&&target(a)&&target(b)&&fn(a)>threshold&&fn(b)>threshold)return f}
  return null
 }
 const eyeFirst=change(f0+1,r=>angle(eye,r.gaze.binocular.direction),3,'eyes')
 const headFirst=change(f0+1,r=>angle(head,r.gaze.headDirection),3)
 const applied=change(f0+1,r=>Math.hypot(r.head[0]-base.head[0],r.head[1]-base.head[1]),3,'head')
 let reached=null
 for(let f=Math.ceil(cue.at*30);f<=limit-2;f++){
  const q=[row(f),row(f+1),row(f+2)].map(r=>r?.gaze)
  if(q.every(r=>r&&r.target===cue.target&&r.error<=12&&r.state!=='closed'&&r.state!=='intentional')){reached=f;break}
 }
 return {measured:eyeFirst!=null&&applied!=null,who,target:cue.target,at:cue.at,headPlan:cue.at+cue.lead.head,eyeFirst,headFirst,headApplied:applied,
  leadFrames:eyeFirst!=null&&applied!=null?applied-eyeFirst:null,reachedFrame:reached,reachSeconds:reached==null?null:rnd(reached/30-cue.at)}
}
module.exports={angle,score,summarize,onset}
