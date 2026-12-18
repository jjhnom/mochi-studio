const fs=require('fs'),path=require('path'),review=require('../engine/animation/gaze-review.cjs')
const suffix=process.argv[2]
if(!/^v112-[a-z0-9]+$/.test(suffix??''))throw Error('Use v112-<existing suffix>')
const dir=path.resolve(__dirname,'../engine/test_out/v112',suffix)
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')),save=(n,x)=>fs.writeFileSync(path.join(dir,n),JSON.stringify(x,null,2))
const final=read('review.json')
const rechecked=[]
for(const original of final.rows){
 const kind=original.kind,source=final.source.find(s=>s.kind===kind),old=read(kind+'-old.json'),now=read(kind+'-new.json'),plan=read(kind+'-plan-new.json')
 const clip=logs=>Object.fromEntries(Object.entries(logs).filter(([f])=>+f>=source.clip[0]&&+f<=source.clip[1]))
 const r={...original,oldGaze:review.summarize(clip(old.logs)),newGaze:review.summarize(clip(now.logs))}
 const look=plan.interactions.find(t=>t.type==='look'&&t.who==='mochi'&&(kind==='crowd'||t.attention?.some(c=>c.role==='inspect')))
 const cues=kind==='pair'?look.attention.slice(1):look.attention.filter(c=>c.line===6)
 r.timing=cues.map(c=>review.onset(now.logs,'mochi',c));r.status={...r.status}
 r.status.timing=r.timing.every(x=>x.measured&&x.leadFrames>=1)
 r.status.reachable=r.newGaze.unrestrictedFailures.length===0
 r.status.actorTargets=r.newGaze.steadyActor.n>0&&r.newGaze.steadyActor.p95<=15&&!r.newGaze.wrongActorSegments.length
 if(r.actions)r.status.propImproved=r.newGaze.steadyProp.n>0&&r.newGaze.steadyProp.median<r.oldGaze.steadyProp.median
 if(r.thought){
  const takes=JSON.parse(fs.readFileSync(path.join(source.path,'takes.json'),'utf8')),v=plan.voices[4]
  r.thought.end=Math.min(Math.round(plan.voices[5].start*30),Math.ceil((v.start+takes[4].duration)*30))
  r.thought.observed=Object.entries(now.logs).filter(([f])=>+f>=r.thought.start&&+f<r.thought.end).flatMap(([f,l])=>Object.entries(l?.look??{}).filter(([w,x])=>w!=='mochi'&&x.gaze?.target==='mochi').map(([w])=>({f:+f,who:w})))
  r.thought.pass=!r.thought.observed.length&&r.thought.distinctHeadStarts>=4;r.status.thought=r.thought.pass
 }
 r.pass=Object.values(r.status).every(Boolean)
 save(kind+'-review.json',r);rechecked.push(r)
 console.log(kind,JSON.stringify({pass:r.pass,status:r.status,oldActor:r.oldGaze.steadyActor,newActor:r.newGaze.steadyActor,oldProp:r.oldGaze.steadyProp,newProp:r.newGaze.steadyProp,restricted:r.newGaze.restrictedOutside12.length,wrong:r.newGaze.wrongActorSegments,timing:r.timing,thought:r.thought?.observed}))
}
final.rows=rechecked
final.pass=final.rows.every(r=>r.pass)&&!final.actualCamera.seekOld.length&&!final.actualCamera.seekNew.length
final.recheck='Actual gaze rays and target-specific motion onset recalculated from saved frame logs; thought window uses the recorded voice duration.'
save('review.json',final)
if(!final.pass)process.exitCode=1
