// Episode-time acting curves. Bake once, never integrate from the last displayed frame.
const locomotion=require('./locomotion.cjs')
const acting=require('./acting.cjs')
const profiles=require('./emotions.json')
const postures=require('./postures.json')
const {actorSeed}=require('./natural.cjs')
const POSE=['hang','raise','cover','shrug','slump','open','shift']
const {sin,cos,PI,exp,min,max}=Math
const bound=(x,l=0,h=1)=>max(l,min(h,x))
const ramp=x=>{const q=bound(x);return q*q*(3-2*q)}
const bell=(t,c,w)=>exp(-(((t-c)/w)**2))
function spring(state,key,target,hz,zeta){
 const p=state[key]??={x:0,v:0},w=2*PI*hz
 for(let k=0;k<4;k++){
  p.v+=(w*w*(target-p.x)-2*zeta*w*p.v)/120
  p.x+=p.v/120
 }
 return p.x
}
const KEYS=['weight','glare','mood','shock','part','lid','pupil','browL','browR','droop','asym','pitch','gaze','up','blush','lean','sink','roll','spread','curl','breath','tremble']
const KEYS_POSE=[...KEYS,...POSE]
function prepare(ep,shots,sample){
 const memory=new Map()
 let hasGestures=false
 for(const [i,shot] of shots.entries())for(const [j,actor] of shot.players.entries()){
  const a=ep.shots[i].actors[j],beats=acting.cues(ep,i,a,shot)
  const old=memory.get(actor.who),same=old?.end===shot.at&&!a.resetEmotion
  let name=a.emotion??(beats&&same&&old.acting?old.name:null),p=profiles[name]
  if(name!=null&&!Object.hasOwn(profiles,name))throw Error('Unknown emotion '+name)
  let power=a.intensity??(beats&&same&&old.name===name?old.power:1),physics=a.physics??ep.shots[i].physics??ep.physics??!!(p||beats)
  const wind=a.wind??ep.shots[i].wind??ep.wind??0
  // V11.7: hold an emotion-specific body pose through the line (opt-in; off keeps the old curves exactly).
  const posture=a.bodyPosture??ep.shots[i].bodyPosture??ep.bodyPosture??false
  const gestures=a.emotionGestures??ep.shots[i].emotionGestures??ep.emotionGestures??false
  if(typeof gestures!=='boolean')throw Error('emotionGestures must be boolean')
  if(typeof posture!=='boolean')throw Error('bodyPosture must be boolean')
  const gain=postures._gain[actor.who]??1,side=actor.seed%2?1:-1
  if(a.resetEmotion!=null&&typeof a.resetEmotion!=='boolean')throw Error('Invalid resetEmotion')
  if(!Number.isFinite(power)||power<0||power>1||typeof physics!=='boolean'||!Number.isFinite(wind)||Math.abs(wind)>1)throw Error('Invalid intensity, physics or wind')
  if(beats)shot.soundCues=(ep.sfx??[]).filter(x=>Number.isFinite(x.pan)&&x.pan!==0)
  if(!beats&&!p&&!physics&&!(same&&old.last.weight>0))continue
  let last=same?old.last:null,continuing=same&&(name||beats&&old.acting)&&name===old.name&&old.power===power
  let state=same&&physics&&old.last.physics?old.state:{},start=continuing?old.start:shot.at
  const phase=(actor.seed%127)*.37+actor.who.length
  const expressive=gestures&&beats&&acting.canEmote(actor,shot)
  let gestureEnabled=expressive&&(!continuing||old.gestureEnabled)
  const delay=.038*actorSeed(actor.who)
  actor.expression=[]
  let prev,idx=0,blend=continuing?old.blend:null
  if(continuing&&beats&&old.acting){
   // Resume the attack from its original source even if a cut bisects it.
   prev=old.prev;last=old.origin;continuing=false
  }
  for(let f=shot.at;f<shot.end;f++){
   if(beats?.[idx]?.frame===f){
    const b=beats[idx++]
    last=actor.expression.at(-1)??(same?old.last:last)
    name=b.emotion;p=profiles[name];power=b.intensity??a.intensity??1
    start=f;continuing=false;blend=b.blend;gestureEnabled=expressive
   }
   const t=(f-shot.at)/30,u=(f-start)/30,clock=f/30
   const attack=blend??(name==='당황'?.16:name==='분노'?.29:beats&&!name?1.25:.5)
   const q=sample(actor.tracks,t),out={}
   const strength=p?power*(.87+.13*bell(u,.8,.55)):0
   const pose=posture?postures[name]:null
   for(const key of posture?KEYS_POSE:KEYS){
    const lag=key==='gaze'||key==='up'?0:key==='lean'||key==='curl'||key==='sink'||POSE.includes(key)?.14:.058
    const w=continuing?1:ramp((u-lag)/attack)
    const target=key==='weight'?strength:POSE.includes(key)?(pose?.[key]??0)*gain*strength:(pose&&(key==='curl'||key==='spread')?pose[key]??p?.[key]??0:p?.[key]??0)*strength
    out[key]=(last?.[key]??0)*(1-w)+target*w
   }
   const e=out,k=e.weight
   if(posture)e.side=side
   const rate=2.3+3.1*e.breath
   e.phase=(prev?.phase??last?.phase??phase)+rate/30
   e.air=sin(e.phase)*e.breath
   e.blink=1
   for(const at of p?.blinks??[]){
    const delta=u-at
    e.blink=min(e.blink,1-power*ramp(1-Math.abs(delta)/(delta<0?.061:.106)))
   }
   // Long holds keep blinking after the initial expression beats.
   if(p&&u>2.4){
    const period=3.9-.82*p.breath+.31*sin(phase)
    const beat=(u-2.4)%period
    e.blink=min(e.blink,1-power*ramp(1-Math.abs(beat-period*.52)/.104))
   }
   const action=k*bell(u,.64,.2),settle=ramp((u-.65)/.65)
   if(name==='안도'||name==='체념'){
    e.exhale=action-.72*settle
    e.air+=e.exhale
    e.blink*=1-power*ramp((u-.58)/.19)*ramp((1.53-u)/.41)
    e.part+=.36*action
   }
   if(name==='행복'||name==='기쁨'){
    e.blink*=1-power*ramp((u-.65)/.21)*ramp((1.66-u)/.28)
    e.pitch+=.068*k*sin(13*u)*bell(u,1.11,.55)
   }
   if(name==='불안'||name==='당황')e.gaze+=.58*k*Math.tanh(5*sin(5.8*u))
   if(name==='감동'){e.mood-=.55*k*(1-settle);e.up-=.54*k*(1-settle)}
   e.micro=k*(.04*Math.tanh(6*sin(3*clock+phase))+.019*cos(11*clock))
   e.lip=e.tremble*(sin(44*clock)+.42*sin(73*clock))
   if(beats){
    acting.nuance(e,name,u,clock,phase,a.tears!==false)
    if(gestureEnabled){
     const gesture=acting.gesture(name,u-delay,attack,power,gain,side)
     if(gesture){e.gesture=gesture;hasGestures=true}
    }
    if(!continuing&&last){
     const fade=ramp(u/attack)
     for(const channel of ['fidget','squeeze','lip','air','blink','pitch','gaze','part','mood','lid','browL','browR']){
      e[channel]=(last[channel]??0)*(1-fade)+e[channel]*fade
     }
     if(last.wet&&!e.wet&&fade<1&&a.tears!==false){
      e.wet=last.wet*(1-fade);e.drop=last.drop;e.since=last.since+u
     }
    }
   }
   // Drive independent damped oscillators from acceleration of the pose, not camera motion.
   const motion=actor.loco?locomotion.sample(actor.loco,f):null
   const turn=(q.turn??0)+(motion?.yaw??q.yaw??0),dy=prev?((turn-prev.turn+540)%360-180):0
   const velocity=bound(dy/9,-1,1)
   const impulse=(name==='기쁨'?1:name==='당황'?.8:name==='분노'?-.55:0)*action
   const load=e.sink+.024*e.air+.038*impulse-.055*k*bell(u,.31,.125)
   const rest=e.droop+.1*e.pitch
   const driven=load+(motion?.dip??0)+.12*(motion?.lift??0)+(q.lift??0)
   const v=prev?bound((driven-prev.driven)*20,-1,1):0
   e.physics=physics
   e.ear=physics?spring(state,'ear',rest-.23*v,3.3,.59):rest
   e.tip=physics?spring(state,'tip',e.ear,2.45,.48)-e.ear:0
   e.sway=physics?spring(state,'sway',velocity,2.7,.55):0
   e.bounce=physics?spring(state,'bounce',load,3.8,.64):load
   e.soft=physics?spring(state,'soft',v,3.1,.52):0
   e.flutter=physics?bound(.68*wind*(.72+.28*sin(clock*4.3))-.55*e.sway+.16*e.soft,-1,1):0
   e.swing=physics?spring(state,'swing',.18*velocity+.12*v+.08*wind+.008*bound(motion?.accel??0,-8,8),1.85,.49):0
   prev={driven,turn,phase:e.phase}
   actor.expression.push(e)
  }
  memory.set(actor.who,{name,power,start,blend,gestureEnabled,acting:!!beats,origin:last,prev,end:shot.end,last:actor.expression.at(-1),state})
 }
 // Ease out before an interruption (new beat, manual pose, prop or travel).
 // Walk backwards through contiguous frames so a camera cut alone has no effect.
 if(!hasGestures)return
 const tails=new Map()
 for(let i=shots.length-1;i>=0;i--)for(const actor of shots[i].players){
  const shot=shots[i],next=tails.get(actor.who)
  let tail=next?.at===shot.end?next.tail:0
  for(let j=shot.end-shot.at-1;j>=0;j--){
   const g=actor.expression?.[j]?.gesture
   if(!g){tail=0;continue}
   if(tail<10){
    const fade=ramp(tail/10)
    for(const key of ['weight','lean','tilt','lift'])g[key]*=fade
    tail++
   }
  }
  tails.set(actor.who,{at:shot.at,tail})
 }
}
module.exports={prepare,profiles}
