// V9.5 — immutable episode-time cues. All times below are seconds unless marked as frames.
const profiles=require('./emotions.json')
const natural=require('./natural.cjs')
const speech=require('./speech.cjs')
const {actions}=require('../interaction/daily.cjs')
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const peak=(x,c,w)=>Math.exp(-(((x-c)/w)**2))
function cues(ep,i,a,shot){
 const enabled=a.acting??ep.shots[i].acting??ep.acting??(a.beats!=null)
 if(typeof enabled!=='boolean'||(a.tears!=null&&typeof a.tears!=='boolean'))throw Error('Invalid acting or tears')
 if(!enabled)return null
 const list=a.beats??[]
 if(!Array.isArray(list))throw Error('Expected acting beats')
 let prev=-1
 return list.map(b=>{
  const frame=Math.round(30*b.at)+shot.at
  if(!Number.isFinite(b.at)||b.at<0||frame<=prev||frame>=shot.end||
   !(b.emotion===null||Object.hasOwn(profiles,b.emotion))||
   (b.intensity!=null&&(!Number.isFinite(b.intensity)||b.intensity<0||b.intensity>1))||
   (b.blend!=null&&(!Number.isFinite(b.blend)||b.blend<.1||b.blend>4)))throw Error('Invalid acting beat in '+shot.id)
  prev=frame
  return {...b,frame}
 })
}
function nuance(e,name,u,time,phase,tears){
 const k=e.weight,w=clamp(e.tremble*1.3),tense=['당황','불안','억울함'].includes(name)
 const sad=name==='슬픔'||name==='감동'
 const wave=Math.sin(phase+time*13)
 const tremor=peak(u,.62,.39)+.6*peak(u,1.95,.43)
 const breath=tense?.34*Math.sin(e.phase*2):sad?.48*peak(u,.68,.18)+.32*peak(u,1.01,.12)-.46*peak(u,1.66,.45):name==='안도'?-.46*peak(u,1.28,.64):0
 e.air+=k*breath
 e.browL+=k*(tense?.29:.13)*peak(u,.46,.32)
 e.browR-=k*.08*peak(u,.63,.27)
 e.lip+=w*tremor*wave
 e.lid-=k*(sad?.31:tense?.18:0)*peak(u,1.33,.42)
 e.fidget=k*(tense?1:sad?.64:0)*tremor
 e.squeeze=k*(name==='분노'?ease(u/.32):.66*e.fidget)
 e.finger=wave
 e.listen=0;e.earSide=0
 e.feeling=name??null
 if(tears&&sad){
  e.wet=k*ease((u-.35)/.94)
  e.drop=ease((u-1.62)/1.2)
  e.since=u
 }
}
// A standing conversation keeps one idle clock through cuts and changes of speaker.
// Leave the stage pose intact for authored listening, travel and contact choreography.
function freeStanding(actor,shot){
 const {tracks,who}=actor
 if(!actor.naturalMotion||actor.loco)return
 if(shot.performance?.enabled===false||shot.performance?.listeners?.[who]!=null)return
 if(tracks.turn||tracks.gaze||tracks.lookUp||tracks.lean||tracks.tilt||tracks.lift||tracks.move||
    tracks.x?.length>1||tracks.z?.length>1||tracks.yaw?.length>1||tracks.pose?.some(k=>k[1]!=='stand'))return
 if(shot.interactions?.some(it=>(actions.includes(it.type)||it.type==='handoff'||it.type==='eat')&&
    [it.who,it.partner,it.giver,it.receiver].includes(who)))return
 return true
}
function conversationSeed(actor,shot){
 if(shot.players.length<2||actor.expression?.[0]?.listen==null||!freeStanding(actor,shot))return
 return actor.seed+natural.actorSeed(actor.who)
}

// A single impulse per feeling, even across camera cuts. Authored gestures and
// contact poses own the actor for their whole shot, including the approach.
function canEmote(actor,shot){
 if(!freeStanding(actor,shot)||actor.carry||shot.bagMove)return false
 const p=shot.performance
 if(p?.speaker===actor.who)return p.auto!==false&&!p.rest&&!p.events?.some(e=>e.channels.still)
 return !!p||shot.gesture==null
}
function gesture(name,age,attack,power,gain,side){
 const t=age/Math.max(1,attack/.55)
 if(!power||t<=0||t>=2.25)return
 // Prepare, accent, hold, return. The bear's larger arms need less travel.
 const pulse=(a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))
 let weight,lean,tilt,lift,left,right
 // Targets in radians: shoulder pitch, outward angle, elbow pitch, outward angle.
 if(name==='당황'){
  const flinch=pulse(0,.20,.26,.61),brace=pulse(.12,.36,.66,1.48)
  weight=.94*pulse(.04,.31,.75,1.56)
  lean=-.15*flinch+.051*brace
  tilt=.051*side*brace
  lift=.125*flinch+.045*brace
  left=right=[-.94,.52,-1.33,-.87]
 }else if(name==='억울함'){
  const draw=pulse(0,.28,.33,.69),appeal=pulse(.26,.71,1.23,2.15)
  weight=.95*pulse(.08,.53,1.32,2.25)
  lean=-.056*draw+.115*appeal
  tilt=side*(.041*draw-.124*appeal)
  lift=.05*draw-.034*appeal
  left=[-.97,.04,-.74,-.75]
  right=[-.69,.34+.65*appeal,-.86,.04]
  if(side<0)[left,right]=[right,left]
 }else if(name==='기쁨'){
  const dip=pulse(0,.16,.19,.43),up=pulse(.16,.46,.51,.82)+.56*pulse(.67,.91,.95,1.36)
  weight=.94*pulse(.04,.45,1.03,1.94)
  lean=.093*dip-.098*up
  tilt=side*.063*up
  lift=-.062*dip+.077*up
  left=right=[-.53,1.29+.61*up,-.48-.17*up,0]
 }else return
 const k=power*gain
 return {weight:Math.min(1,k*weight),lean:k*lean,tilt:k*tilt,lift:k*lift,left,right}
}

// Use the audible part of the existing clip, excluding any silence in the WAV.
const speechBounds=new WeakMap()
function bounds(v){
 if(!speechBounds.has(v)){
  const start=v.levels.findIndex(x=>x>0)
  let end=v.levels.length
  while(end>0&&!v.levels[end-1])end--
  speechBounds.set(v,start<0?null:{first:v.first+start,end:v.first+end})
 }
 return speechBounds.get(v)
}

function response(e,shot,actor,voices,f,position,seed,timing){
 const t=f/30
 e.pitch+=.027*natural.drift(.61*t,seed+5)
 e.roll+=.034*natural.drift(.47*t,seed+7)
 // Yield to this actor's next line before their mouth starts moving.
 let free=1
 for(const v of voices){
  if(v.who!==actor.who||v.lip===false||v.inner||f>=v.sceneEnd)continue
  const range=bounds(v)
  if(!range)continue
  free=Math.min(free,ease(Math.max(range.first-f,f-range.end)/7))
 }
 if(!free)return
 const look=shot.interactions?.find(it=>it.type==='look'&&it.who===actor.who)
 const self=position(actor),yaw=(self.yaw??0)*Math.PI/180
 for(const v of voices){
  if(v.lip===false||v.inner||v.who===actor.who||f<v.first||f>=v.sceneEnd||f>=v.first+v.levels.length+17)continue
  const speaker=shot.players.find(p=>p.who===v.who),range=bounds(v)
  if(!speaker||!range||f<range.first||f>=range.end+17)continue
  const cue=actor.gazeActing&&look?.attention?.find(c=>Math.abs(c.spokenAt-v.first/30)<.052)
  // Prefer the person the speaker addresses. Order the remaining listeners
  // by identity, so a different drawing order cannot retime their reactions.
  const gaze=shot.interactions?.find(it=>it.type==='look'&&it.who===speaker.who)
  const partner=gaze?.keys.filter(([at])=>at<=v.first/30).at(-1)?.[1]
  const listeners=shot.players.filter(p=>p!==speaker).map(p=>p.who)
  listeners.sort((a,b)=>Number(b===partner)-Number(a===partner)||a.localeCompare(b))
  const rank=listeners.indexOf(actor.who)
  const variation=natural.hash(range.first,seed)
  const delay=cue?.delay??(.08+.12*rank+.06*variation)
  const age=(f-range.first)/30-delay
  const tail=(range.end-f)/30
  const weight=free*ease(age/.22)*ease((tail+.55)/.55)
  if(!weight)continue
  const other=position(speaker)
  const side=Math.sign(((other.x??0)-(self.x??0))*Math.cos(yaw)-((other.z??0)-(self.z??0))*Math.sin(yaw))
  const question=/[?？]/.test(v.caption??'')
  const warm=/축하|고마|잘했|괜찮|수고|감사/.test(v.caption??'')
  const direct=cue?cue.role==='addressee':listeners.length===1||partner===actor.who
  const amount=weight*(direct?1:.53+.18*variation)
  // A question draws a held tilt. An acknowledgement dips, then settles back.
  const notice=peak(age,.28,.21),hold=ease((age-.14)/.40)
  const nodAt=.50+.28*variation
  let nod=peak(age,nodAt,.20)-.35*peak(age,nodAt+.28,.25)
  if(timing?.voice===v){
   const q=speech.reply(timing,f,delay)
   // Fade the correction out before a cut, keeping the continuous idle clock.
   const blend=ease((shot.end-1-f)/6)
   nod+=(q.nod-nod)*blend
   e.lean+=amount*blend*(.094*q.resume-.085*q.rest)
   e.pitch-=amount*blend*.068*q.resume
  }
  const late=ease((age-1.2)/.32)*peak(tail,.06,.24)
  e.listen=Math.max(e.listen,weight)
  e.earSide+=side*amount*(.23+.63*notice)
  if(!look)e.gaze+=(.78*side-e.gaze)*amount
  e.up+=.18*amount*notice
  e.browR+=amount*(question?.30:.16)*peak(age,.42,.32)
  e.pitch+=amount*((question?.05:.124)*nod-.048*notice+(direct?.083:.025)*late)
  e.roll+=side*amount*(question?.15:.072)*hold*(1-.46*ease((age-1)/.60))
  e.lean+=amount*(.13*hold+.064*nod)
  if(warm){
   e.mood+=.14*amount*hold
   e.blush+=.16*amount*hold
   e.lid-=.082*amount*hold
  }
 }
}

// Sample the most recent audible line (including its tail) and spatial sound cues.
function listen(src,actor,shot,f,voices,position,idleSeed,timing){
 if(!src||src.listen==null)return src
 const e={...src}
 if(idleSeed!=null)response(e,shot,actor,voices,f,position,idleSeed,timing)
 let best=0,dir=0,age=0,question=false,warm=false
 function hear(dt,tail,side,weight,isQuestion,kind=false){
  const a=ease((dt-.035)/.19)*ease((tail+.83)/.83)*weight
  if(a<=best)return
  best=a;dir=side;age=dt;question=isQuestion;warm=kind
 }
 if(idleSeed==null)for(const v of voices){
  if(!v.who||v.lip===false||v.inner||v.who===actor.who)continue
  const dt=(f-v.first)/30,tail=(v.first+v.levels.length-f)/30
  if(dt<0||tail<-.83)continue
  const other=shot.players.find(p=>p.who===v.who)
  if(!other)continue
  const x=position(actor),y=position(other),angle=(x.yaw??0)*Math.PI/180
  const side=((y.x??0)-(x.x??0))*Math.cos(angle)-((y.z??0)-(x.z??0))*Math.sin(angle)
  const cue=actor.gazeActing&&shot.interactions?.find(it=>it.type==='look'&&it.who===actor.who)?.attention?.find(c=>Number.isFinite(c.spokenAt)&&Math.abs(c.spokenAt-v.first/30)<.052)
  const wait=cue?.role==='speaker'?0:Math.max(0,cue?.delay??0)
  hear(dt-wait,tail,Math.sign(side),1,/[?？]/.test(v.caption??''),/축하|고마|잘했|괜찮|수고|감사/.test(v.caption??''))
 }
 for(const cue of shot.soundCues??[])hear(f/30-cue.t,cue.t+.26-f/30,cue.pan,1.12,false)
 if(best){
  e.listen=best
  e.earSide=dir*best*(.33+.67*peak(age,.27,.22))
  if(!shot.interactions?.some(it=>it.type==='look'&&it.who===actor.who))
   e.gaze=e.gaze*(1-.81*best)+.8*dir*best
  if(warm){
   const response=best*ease((age-.25)/.5)
   e.mood+=.14*response;e.blush+=.16*response
   e.lid-=.082*response
  }
  e.browR+=best*(question?.25:.12)*peak(age,.51,.27)
  e.pitch+=.071*best*peak(age,.64,.16)
  e.roll+=.065*dir*best*peak(age,.72,.43)
  e.up+=.23*best*peak(age,.33,.28)
 }
 return e
}
module.exports={cues,nuance,listen,conversationSeed,canEmote,gesture}
