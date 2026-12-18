const {foldProgress}=require('../performance.cjs')
// Rig units except elbowWidth (fraction of shoulder half-width). A planted
// paw should be close enough for the pile to read as a contact on screen.
const limits={outerGap:.035,innerGap:.035,heightGap:.23,elbowWidth:1.18,step:.20,stepChange:.09}
const minimum={crossed:1,tie:1,shell:1,inward:.02}
const holdKeys=['outerGap','innerGap','heightGap','elbowWidth','inward']
function targets(plan){
 const byFrame=new Map()
 for(const shot of plan.shots){
  if(shot.design!=='v4'&&shot.design!=='soft')continue
  const p=shot.performance
  for(const {who} of shot.players){
   const events=(p?.enabled?(who===p.speaker?p.events:p.listeners?.[who]):null)??[]
   const folds=events.filter(e=>e.channels.fold>0)
   if(who!=='turtle'&&!folds.length)continue
   for(let f=shot.at;f<shot.end;f++){
    const t=(f-shot.at)/30,keys=[]
    if(who==='turtle')keys.push('shell')
    const active=folds.filter(e=>t-e.start>0&&t-e.start<e.length)
    if(active.length){
     keys.push('crossed')
     if(['fox','bear','turtle'].includes(who))keys.push('tie')
     // Require contact only at full strength. Test the path through entry
     // and release too, without comparing across edits or separate gestures.
     if(active.some(e=>foldProgress(e,t-e.start)*e.channels.fold>=1))keys.push(...holdKeys)
     if(active.some(e=>t-e.start>1/30+1e-8)&&f>shot.at)keys.push('step')
     if(active.some(e=>t-e.start>2/30+1e-8)&&f>shot.at+1)keys.push('stepChange')
    }
    if(!keys.length)continue
    if(!byFrame.has(f))byFrame.set(f,[])
    byFrame.get(f).push({who,keys})
   }
  }
 }
 return byFrame
}
function validPaws(p){
 return Array.isArray(p)&&p.length===2&&p.every(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite))
}
// Motion relative to the body, independent of camera, walking and body scale.
// The second difference detects a sharp reversal even for small steps.
function travel(now,prev,prior){
 if(!validPaws(now)||!validPaws(prev)||(prior!==undefined&&!validPaws(prior)))return null
 return Math.max(...now.map((p,i)=>Math.hypot(...p.map((x,j)=>
  x-prev[i][j]-(prior?prev[i][j]-prior[i][j]:0)))))
}
function summarize(byFrame,rows){
 const stats={},failures=[]
 for(const [frame,actors] of byFrame)for(const {who,keys} of actors){
  const read=f=>rows.get(f)?.arms?.[who]
  for(const key of keys){
   const value=key==='step'?travel(read(frame)?.paws,read(frame-1)?.paws):
    key==='stepChange'?travel(read(frame)?.paws,read(frame-1)?.paws,read(frame-2)?.paws??null):read(frame)?.[key]
   const low=Object.hasOwn(minimum,key),bound=low?minimum[key]:limits[key]
   const collision=['crossed','tie','shell'].includes(key)
   const s=(stats[who]??={})[key]??={expected:0,measured:0,overlap:0,outside:0,missing:0,min:null,max:null,frame:null}
   s.expected++
   const measured=Number.isFinite(value)
   if(measured){
    s.measured++
    if(s.min==null||value<s.min){s.min=value;if(low)s.frame=frame}
    if(s.max==null||value>s.max){s.max=value;if(!low)s.frame=frame}
    if(low?value>=bound:value<=bound)continue
    if(collision)s.overlap++
    else s.outside++
   }else s.missing++
   const reason=!measured?'미측정':collision?'겹침':low?'교차 부족':'허용치 초과'
   failures.push({frame,who,key,reason,value:measured?value:null,bound,...collision?{radius:value??null}:{}})
  }
 }
 return {frames:byFrame.size,threshold:1,minimum,limits,stats,failures,pass:byFrame.size?failures.length===0:null}
}
module.exports={targets,summarize}
