// V11.2: deterministic attention events. Timing is episode time, never playback
// time. A new event starts from the weights at its own onset, even on a fast cut.
const layers=['eyes','head','torso']
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const r3=v=>Math.round(v*1000)/1000
const ease=u=>{u=clamp(u);return u*u*u*(u*(6*u-15)+10)}
const DEFAULT={lead:{eyes:0,head:.13,torso:.27},span:{eyes:.12,head:.35,torso:.55}}
const key=t=>JSON.stringify(t)
function merge(from,target,w){
 const map=new Map()
 for(const x of from){const k=key(x.target);map.set(k,{target:x.target,w:(map.get(k)?.w??0)+x.w*(1-w)})}
 const k=key(target);map.set(k,{target,w:(map.get(k)?.w??0)+w})
 return [...map.values()].filter(x=>x.w>1e-10)
}
function events(it){
 return it.attention??it.keys.map(([at,target])=>({at,target,role:'authored',lead:it.lead??DEFAULT.lead,span:it.span??DEFAULT.span}))
}
function blend(it,t){
 const cues=events(it),out={}
 for(const layer of layers){
  let from=[{target:null,w:1}],active=null,initial=null,start=-Infinity,span=1
  const sample=at=>active?merge(from,active.target,ease((at-start)/span)):from
  for(const [i,e] of cues.entries()){
   const lead=e.lead?.[layer]??DEFAULT.lead[layer],duration=e.span?.[layer]??DEFAULT.span[layer]
   // A first key at zero is already established, matching the ordinary look.
   if(i===0&&e.at===0){from=[{target:e.target,w:1}];active=null;initial=e;start=0;continue}
   const next=Math.max(start+1/120,e.at+lead)
   if(t<next)break
   from=sample(next);active=e;start=next;span=duration
  }
  const weights=sample(t)
  const unchanged=active&&from.length===1&&key(from[0].target)===key(active.target)
  out[layer]={weights,target:active?.target??weights.at(-1)?.target??null,progress:active&&!unchanged?ease((t-start)/span):1,start:Number.isFinite(start)?start:null,cue:active??initial}
 }
 return out
}
// Use explicit partners or a uniquely named person being addressed. The
// caller supplies the original addressee as the fallback; camera planning
// keeps using its own unchanged rule.
function namedAddress(line,who,cast,scene){
 if(line.with&&cast[line.with]!==who&&scene.cast.includes(cast[line.with]))return {who:cast[line.with],fraction:0,explicit:true}
 const text=line.spoken??line.text??''
 const found=[]
 for(const [name,target] of Object.entries(cast)){
  if(target===who||!scene.cast.includes(target))continue
  const q=new RegExp(name+'(?:\\s*씨|\\s*님|야|아)(?:[가이](?=\\s*(?:고르|골라|정해|결정|선택|말해|해줘|해주세요|하세요|받아|주세요))|(?![가이은는을를의]))').exec(text)
  if(q)found.push({who:target,fraction:q.index/Math.max(1,text.length),explicit:true})
 }
 return found.length===1?found[0]:null
}
function roles(scene,speaker,address,previous){
 const order=scene.cast.filter(w=>w!==speaker&&w!==address?.who).sort((a,b)=>{
  if(a===previous)return -1;if(b===previous)return 1
  const p=scene.place[speaker],x=scene.place[a],y=scene.place[b]
  return Math.hypot(x[0]-p[0],x[1]-p[1])-Math.hypot(y[0]-p[0],y[1]-p[1])||a.localeCompare(b)
 })
 return Object.fromEntries(scene.cast.map(who=>{
  const rank=order.indexOf(who)
  const role=who===speaker?'speaker':who===address?.who?'addressee':who===previous?'previous':'observer'
  const delay=role==='speaker'?-.10:role==='addressee'?(address.explicit ? .20+.44*address.fraction : .12):role==='previous'?.18+.045*Math.max(0,rank):.29+.075*Math.max(0,rank)
  const head=role==='speaker'?.11:role==='addressee'?.16:role==='previous'?.15:.20+.025*Math.max(0,rank)
  return [who,{role,delay:r3(delay),lead:{eyes:0,head:r3(head),torso:r3(head+.16)},span:{eyes:.12,head:.35,torso:.52}}]
 }))
}
function dialogue(scene,lines,voices,cast,addressee){
 const cueByLine=new Map(),byActor=new Map(scene.cast.map(w=>[w,[]]))
 let previous=null,quietUntil=-Infinity
 for(const i of scene.lines){
  if(lines[i].inner||voices[i].lip===false){quietUntil=Math.max(quietUntil,voices[i].start+(lines[i].duration??0));continue}
  const v=voices[i],speaker=v.who,address=namedAddress(lines[i],speaker,cast,scene)??{who:addressee(scene,i),fraction:0,explicit:false}
  const role=roles(scene,speaker,address,previous)
  cueByLine.set(i,{speaker,address,...role})
  for(const who of scene.cast){
   const target=who===speaker?address.who:speaker
   if(!target||target===who)continue
   const list=byActor.get(who),r=role[who]
   const at=list.length?r3(Math.max(list.at(-1).at+.034,v.start+r.delay,quietUntil)):0
   list.push({at,target,role:r.role,line:i+1,spokenAt:v.start,delay:r.delay,lead:r.lead,span:r.span,addressed:address.explicit})
  }
  previous=speaker
 }
 return {cueByLine,byActor}
}
function handoff(keys,who,give,other){
 if(!give)return keys.map(([at,target])=>({at,target,role:'partner',lead:DEFAULT.lead,span:DEFAULT.span}))
 const receiver=who===give.receiver,delay=receiver?.18:.07
 return [
  {at:0,target:other,role:'partner',lead:DEFAULT.lead,span:DEFAULT.span},
  {at:r3(give.times.offer+delay),target:give.id,role:receiver?'inspect':'offer',lead:{eyes:0,head:.15,torso:.28},span:{eyes:.13,head:.34,torso:.5}},
  {at:r3((give.desk&&receiver?give.times.contact:give.times.release)+(receiver?.42:.26)),target:other,role:'partner',lead:{eyes:0,head:.16,torso:.28},span:{eyes:.12,head:.36,torso:.52}}
 ]
}
function reactionDelay(cue,duration){
 const after=Math.max(.12,cue?.delay??0)+(cue?.lead?.head??.12)+.10
 return r3(Math.max(after,Math.min(.9,duration*.4)*.72))
}
module.exports={layers,DEFAULT,events,blend,namedAddress,roles,dialogue,handoff,reactionDelay}
