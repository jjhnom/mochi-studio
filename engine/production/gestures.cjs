const actions=require('./actions.json')
const native=['shiver','wave','adjust','sweat','crush','reach','hop','droop']
const aliases={wave:'손 흔들기',jump:'깡총',raise:'손 들기',nod:'끄덕임',cross:'팔짱',laugh:'폭소',sigh:'한숨',point:'가리키기',open:'양손 펴 보이기',scratch:'머리 긁기',clasp:'두 손 맞잡기',cheek:'뺨 감싸기'}
// V11.7 hand gestures: variants marked extra join automatic choice only with handGestures true (script or line).
const HANDS=['point','scratch','clasp','cheek','open']
const levels=['low','normal','high']
function random(...parts){
 let h=2166136261
 for(const c of parts.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 h=Math.imul(h^(h>>>15),0x846ca68b)
 return ((h^(h>>>16))>>>0)/4294967296
}
function peaks(a,duration){
 if(duration<1||!a)return []
 const candidates=[]
 for(let i=1;i<a.length-1;i++)if(a[i]>.52&&a[i]>(a[i-1]||0)&&a[i]>=(a[i+1]||0))candidates.push(i)
 candidates.sort((i,j)=>a[j]-a[i]||i-j)
 const picked=[]
 for(const i of candidates){
  if(picked.every(j=>Math.abs(j-i)>=36))picked.push(i)
  if(picked.length===2)break
 }
 return picked
}
const matchMood=e=>Object.keys(actions).find(name=>actions[name].moods?.includes(e))
const continuity={boarding:'ride',bus:'ride',transfer:'subway',metro:'subway',platform:'exit',depart:'exit'}
const identity=(name,variant)=>name===variant?name:name+':'+variant
function rests(rows){
 const choices=[],result=new Set(),lastMood=new Map()
 for(const [i,row] of rows.entries()){
  const {line:l,auto,who,group,scene,selected}=row
  if(selected==='none'||selected===false)result.add(i)
  const prev=rows[i-1],before=lastMood.get(who)
  lastMood.set(who,group)
  if(!auto||!i||scene!==prev.scene||i===rows.length-1||l.punchline||l.sceneFirst||/[!?][?!]$/.test(l.text))continue
  if(group!==prev.group&&group!==before)continue
  const score=l.duration-(prev.shot.emotion===row.shot.emotion?2:0)+(row.level==='low'?-1:row.level==='high'?1:0)
  choices.push({i,score})
 }
 const fraction=rows.reduce((sum,r)=>sum+({low:.35,normal:.3,high:.25})[r.level],0)/rows.length
 const target=Math.min(Math.max(Math.round(rows.length*fraction),Math.ceil(rows.length*.25)),Math.floor(rows.length*.35))
 for(const {i} of choices.sort((a,b)=>a.score-b.score||a.i-b.i)){
  if(result.size>=target)break
  result.add(i)
 }
 return result
}
function planGestures(ep,script,lines,envelopes=[]){
 const rows=ep.shots.map((shot,i)=>{
  const line=lines[i],voice=ep.voices[i],selected=line.gesture??script.gesture,level=line.gestureLevel??script.gestureLevel??'normal'
  if(!levels.includes(level))throw Error('Invalid gestureLevel: '+level)
  const auto=selected==null||selected===true||selected==='auto'
  const mood=matchMood(shot.emotion)
  const hands=(script.lines?.[i]?.handGestures??line.handGestures??script.handGestures)===true
  return {shot,line,voice,who:voice.who,level,auto,selected,mood,hands,group:mood||'상황',scene:line.scene??continuity[shot.set]??shot.set}
 })
 const modern=ep.version>=7.1
 const director=modern?require('./beats.cjs').director(script.seed??71):null
 const quiet=rests(rows),history=new Map(),usage=new Map()
 for(const [i,row] of rows.entries()){
  const {shot,line:l,voice:v,level,selected,auto,who,mood,hands}=row
  const seed=script.seed??ep.seed??71,lead=v.start-shot.start
  const prev=history.get(who)||{last:new Set(),at:new Map()},now=new Set()
  const events=[],names=[]
  const quietLine=quiet.has(i)
  const max=level==='low'?1:2
  const make=(name,at=null)=>{
   const a=actions[name]
   if(!a)throw Error('Unknown gesture '+name)
   const accent=at!=null
   const length=Math.min(shot.dur,a.duration??l.duration+.48)
   let start=Math.min(shot.dur-length,Math.max(0,lead+(a.end?l.duration-length+.2:-.13)))
   if(accent)start=lead+at/30-length/2
   const when=shot.start+start+length/2
   const variants=auto&&a.variants?.length?(name==='강세'&&!modern?a.variants.slice(0,4):a.variants):[a.channels?{name,channels:a.channels}:a.variants[0]]
   const choices=variants.map(x=>{
    const id=identity(name,x.name)
    return {...x,id,rank:(usage.get(id)||0)+random(seed,i,name,x.name,at)}
   }).filter(x=>{
    if(!auto)return true
    // Folded arms are reserved for explicit requests, including the cross alias.
    if(x.channels.fold)return false
    if(x.extra&&!hands)return false
    if(HANDS.some(k=>x.channels[k])&&(['reach','wave','crush','adjust'].includes(shot.gesture)||shot.id.endsWith('_papers')))return false
    if(modern&&(!director.allowed(i,name,x.name)||events.some(e=>e.name===name)))return false
    if(modern&&name==='말줄임'&&mood==='한숨'&&x.channels.down)return false
    if(now.has(x.id)||prev.last.has(x.id)||when-(prev.at.get(x.id)??-Infinity)<6)return false
    if(who!=='mochi'&&(x.channels.foldEar||x.channels.droopEar))return false
    if(['reach','wave','crush','adjust'].includes(shot.gesture)&&(x.channels.gather||x.channels.palm||x.channels.fist))return false
    if(shot.id.endsWith('_papers')&&(x.channels.beatHand||x.channels.raise||x.channels.palm||x.channels.fist))return false
    if(shot.reaction&&when>=shot.reaction.start&&when<shot.reaction.end)return false
    return true
   }).sort((a,b)=>a.rank-b.rank)
   if(!choices.length)return false
   const choice=choices[0]
   const strength=accent ? .8+.4*random(seed,'gain',i,at) : 1
   const channels=Object.fromEntries(Object.entries(choice.channels).map(([k,v])=>[k,v*strength]))
   events.push({name,variant:choice.name,label:choice.id,channels,start,length,...(accent?{peakFrame:at,strength}:{})})
   names.push(choice.id)
   if(auto){
    now.add(choice.id);prev.at.set(choice.id,when)
    usage.set(choice.id,1+(usage.get(choice.id)||0))
   }
   return true
  }
  if(!auto){
   const explicit=quietLine?[]:[selected].flat()
   shot.gesture='none'
   for(const n of explicit){
    if(script.direction==='winter'&&native.includes(n)){shot.gesture=n;names.push(n)}
    else make(aliases[n]??n)
   }
  }else if(!quietLine){
   const text=l.text.trim().replace(/[\]}>”"’]+$/g,'')
   const punct=Object.keys(actions).find(n=>actions[n].punct&&new RegExp('(?:'+actions[n].punct+')$').test(text))
   const sendOff=modern&&shot.set==='depart'&&/가방|출근|열차/.test(l.text)
   const laughing=modern&&l.tags?.some(t=>t.tag==='<laugh>')&&['폭소','억지 미소'].includes(mood)
   if(laughing)make(mood)
   else if(sendOff)make('배웅')
   else if(punct)make(punct)
   if(!sendOff&&!laughing&&mood&&names.length<max){
    const tired=modern&&mood==='한숨'
    if(tired&&shot.set==='platform')make('멍하니 정지')
    else if(!make(mood)&&tired){
     const bag=['bus','boarding','snowstop','transfer','metro'].includes(shot.set)
     if(!(bag&&make('가방 끈 쥐기'))&&!make('말줄임'))make('멍하니 정지')
    }
   }
   if(modern&&!names.length){
    const alternatives={
     '한숨':['눈 굴리기','억지 미소'],
     '움찔':['질문','멍하니 정지','말줄임'],
     '기대':['강조','손 흔들기','깡총'],
     '눈 굴리기':['한숨','말줄임'],
     '억지 미소':['말줄임','멍하니 정지'],
     '폭소':['강조','기대']
    }
    for(const other of alternatives[mood]||[])if(make(other))break
   }
   if(!modern&&!l.inner&&names.length<max&&l.duration>=1){
    const limit=level==='high'||l.duration>=3.5?max:1
    const candidates=peaks(envelopes[i]??l.levels,l.duration)
    for(const frame of candidates){
     if(names.length>=max||events.filter(e=>e.peakFrame!=null).length>=limit)break
     const peak=v.start+frame/30
     if(shot.reaction&&peak>=shot.reaction.start-.1&&peak<shot.reaction.end+.1)continue
     make('강세',frame)
    }
   }
  }
  if(modern){
   director.finish(i,row,events,quietLine,envelopes[i]??l.levels)
   if(auto){
    names.splice(0,names.length,...events.map(e=>e.label))
    now.clear()
    for(const e of events)now.add(e.label)
   }
  }
  prev.last=now;history.set(who,prev)
  shot.performance={speaker:who,events,names,seed:((script.seed??71)+i*103+shot.id.length*17)*.381966,auto,enabled:true,
   ...(modern?{duration:l.duration,revision:71}:{}),inner:!!l.inner,level,rest:!names.length,accentCount:events.filter(e=>e.peakFrame!=null).length}
 }
 return ep
}
function summarize(ep){
 const hist=new Map(),counts=new Map(),families=new Map()
 let total=0,rest=0,repeats=0,cooldown=0,maxAccents=0,over=0
 for(const s of ep.shots){
  const p=s.performance,labels=p.names
  if(!labels.length)rest++
  const last=hist.get(p.speaker)||{names:new Set(),at:new Map()}
  const now=new Set()
  const accentCount=Math.max(p.accentCount??0,p.events.filter(e=>e.peakFrame!=null).length)
  maxAccents=Math.max(maxAccents,accentCount)
  if(p.auto&&Math.max(labels.length,p.events.length)>2)over++
  if(p.auto)for(const e of p.events){
   const label=identity(e.name,e.variant)
   const at=s.start+e.start+e.length/2
   if(last.names.has(label))repeats++
   if(at-(last.at.get(label)??-Infinity)<6-1e-7)cooldown++
   last.at.set(label,at);now.add(label)
   counts.set(label,1+(counts.get(label)||0))
   const fam=ep.version>=7.1?require('./beats.cjs').family(e.name,e.variant):e.name
   families.set(fam,1+(families.get(fam)||0));total++
  }
  last.names=now;hist.set(p.speaker,last)
 }
 const top=map=>{
  const [name,count]=[...map].sort((a,b)=>b[1]-a[1])[0]||[null,0]
  return {name,count,ratio:total?count/total:0}
 }
 return {...(ep.version>=7.1?require('./beats.cjs').audit(ep):{}),gestureTypes:counts.size,families:families.size,gestures:total,mostUsed:top(counts),mostUsedFamily:top(families),
  restLines:rest,restRatio:rest/ep.shots.length,consecutiveRepeats:repeats,cooldownViolations:cooldown,maxAccents,overLimit:over}
}
function verify(ep){
 const stats=summarize(ep)
 if(stats.familyRepeats||stats.familyWindow||stats.variantReuse||stats.missingAccents||stats.timingErrors||stats.consecutiveRepeats||stats.cooldownViolations||stats.mostUsed.ratio>.4||stats.maxAccents>2||stats.overLimit)
  throw Error('Gesture limits: '+JSON.stringify(stats))
 return stats
}
module.exports={planGestures,peaks,summarize,verify}
