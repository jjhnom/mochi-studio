const actions=require('./actions.json')
const accent=e=>e.name==='강세'
const family=(name,variant)=>name==='강세'?'강세:'+variant.split(' ')[0]:name
const key=(n,v)=>n+'|'+v
const conflict=(a,b)=>a.perk&&(b.droopEar||b.foldEar)||b.perk&&(a.droopEar||a.foldEar)
const peak=e=>e.start+(e.attack??Math.min(.31,e.length/2))
function ordered(a,b){
 if(b.start<a.start+.35-1e-6||b.start<peak(a)-1e-6)return false
 if(conflict(a.channels,b.channels)&&b.start<a.start+a.length-1e-6)return false
 return !(accent(a)||accent(b))||peak(b)-peak(a)>=.4-1e-6
}
function arrange(events,shot,manual){
 for(const e of events){
  if(e.channels.droopEar){e.attack=.25;e.release=.35;e.length=1.32}
  if(e.channels.still){e.attack=.25;e.release=.25;e.length=1.3}
  if(e.channels.farewell)e.start=Math.min(1.52,shot.dur-e.length)
 }
 const placed=[]
 for(const e of [...events].sort((a,b)=>Number(accent(b))-Number(accent(a))||a.start-b.start)){
  if(!accent(e)){
   const target=e.start
   const candidates=[target,...Array.from({length:Math.ceil(shot.dur*30)},(_,j)=>j/30)]
   const ok=candidates.filter(t=>t>=0&&t+e.length<=shot.dur+.0001).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target)).find(t=>{
    e.start=t
    const at=shot.start+peak(e),r=shot.reaction
    if(!manual&&r&&at>=r.start&&at<r.end)return false
    return placed.every(x=>t<x.start&&!conflict(e.channels,x.channels)?ordered(e,x):ordered(x,e))
   })
   if(ok==null&&!manual)continue
   e.start=ok??target
  }
  placed.push(e)
 }
 events.splice(0,events.length,...placed.sort((a,b)=>a.start-b.start))
}
function strongest(levels,row){
 const {voice,shot,line}=row,r=shot.reaction
 let best=-1
 for(let j=0;j<(levels?.length??0)&&j<line.duration*30;j++){
  const t=voice.start+j/30
  if(r&&t>=r.start&&t<r.end)continue
  if(levels[j]>0&&(best<0||levels[j]>levels[best]))best=j
 }
 return best
}
function ledger(){
 const used=new Set(),families=[]
 function count(i,f){return families.slice(Math.max(0,i-3),i).filter(s=>s?.has(f)).length}
 function allowed(i,n,v){
  const f=family(n,v)
  return !used.has(key(n,v))&&!families[i-1]?.has(f)&&count(i,f)<2
 }
 function record(i,e){
  const f=family(e.name,e.variant),id=key(e.name,e.variant)
  const out={familyRepeats:+!!families[i-1]?.has(f),familyWindow:+(count(i,f)>=2),variantReuse:+used.has(id)}
  used.add(id);(families[i]??=new Set()).add(f)
  return out
 }
 return {record,allowed}
}
function director(seed){
 const {record,allowed}=ledger()
 let previousAccent=''
 function finish(i,row,events,rest,levels){
  const {line,shot,voice,auto,level}=row
  if(auto&&!rest&&!line.inner&&line.duration>=1){
   const frame=strongest(levels,row)
   if(frame>=0&&(line.duration>1.2||!events.length)){
    const eligible=v=>allowed(i,'강세',v.name)&&family('강세',v.name)!==previousAccent&&
     !(v.channels.beatHand&&(['wave','adjust','reach','crush'].includes(shot.gesture)||shot.id.endsWith('_papers')))
    const options=actions['강세'].variants.filter(eligible)
    if(!options.length){
     for(const [name,channels] of [['끄덕임 얕게',{nod:.6}],['기울임 깊게',{lean:.92}],['눈썹·귀 짧게',{perk:.85}],['손짓 양손',{beatHand:.7,bothHands:1}]]){
      if(eligible({name,channels}))options.push({name,channels})
     }
    }
    const salt=Math.abs(Math.sin(seed*13+i*17+frame*11))
    const v=options[Math.floor(salt*options.length)%options.length]
    if(v){
     const strength=.8+.4*Math.abs(Math.sin(seed+i*41+frame))
     const channels=Object.fromEntries(Object.entries(v.channels).map(([k,w])=>[k,w*strength]))
     events.splice(level==='low'?0:1)
     events.push({name:'강세',variant:v.name,label:'강세:'+v.name,channels,peakFrame:frame,length:.36,start:voice.start-shot.start+frame/30-.18,strength})
     previousAccent=family('강세',v.name)
    }
   }
  }
  for(const e of events){
   const tag=e.name==='한숨'?'<sigh>':['폭소','억지 미소'].includes(e.name)?'<laugh>':null
   const cue=tag&&line.tags?.find(t=>t.tag===tag)
   if(!cue)continue
   const center=voice.start-shot.start+(cue.start+cue.end)/2
   e.length=Math.min(shot.dur,Math.max(.55,cue.end-cue.start+.36))
   e.attack=Math.min(.23,center,e.length/2)
   e.start=Math.max(0,Math.min(center-e.attack,shot.dur-e.length))
  }
  arrange(events,shot,!auto)
  if(auto)for(const e of events)record(i,e)
 }
 return {allowed,finish}
}
function audit(ep){
 const {record}=ledger(),stats={familyRepeats:0,familyWindow:0,variantReuse:0,missingAccents:0,timingErrors:0}
 let previous=''
 for(const [i,s] of ep.shots.entries()){
  const p=s.performance
  if(!p.auto)continue
  const events=p.events.slice().sort((a,b)=>a.start-b.start)
  const accents=events.filter(e=>accent(e)&&e.peakFrame!=null)
  if(!p.rest&&!p.inner&&p.duration>1.2&&(!accents.length||p.accentCount===0))stats.missingAccents++
  if(p.accentCount!==accents.length)stats.timingErrors++
  for(const [j,e] of events.entries()){
   const flags=record(i,e)
   for(const k in flags)stats[k]+=flags[k]
   if(accent(e)){
    if(previous===family(e.name,e.variant)&&!flags.familyRepeats)stats.familyRepeats++
    previous=family(e.name,e.variant)
   }
   if(j&&!ordered(events[j-1],e))stats.timingErrors++
  }
 }
 return stats
}
module.exports={director,audit,peak,arrange,family}
