// Bake a deterministic response at four physics steps per output frame.
// The cache is local to the loaded shot, independent of playback order.
const cache=new WeakMap()
const dt=1/120,rad=Math.PI/180
const {sin,cos,exp,PI}=Math
const natural=require('./animation/natural.cjs')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function spring(hz,damping){
 let value,velocity=0
 const w=hz*2*PI
 return target=>{
  if(value===undefined)value=target
  velocity+=dt*(w*w*(target-value)-2*damping*w*velocity)
  value+=dt*velocity
  return value
 }
}
function bake(actor,n,sample,posesAt,startFrame){
 const out=[],tracks=actor.tracks
 const head=spring(4.7,.64),stem=spring(3.7,.51),tip=spring(3.15,.41)
 const cheeks=spring(5.2,.43),rise=spring(4.6,.58),lean=spring(3.6,.72),cord=spring(3.2,.45)
 const [scale,step]=({bear:[1.3,.318],mochi:[1,.263],kongi:[.8,.222],turtle:[1.12,.24],otter:[.88,.24],fox:[1.05,.27]})[actor.who]
 let previous,distance=0
 const stationary=![tracks.x,tracks.z,tracks.move].some(a=>a?.length>1)
 const at=t=>({x:0,z:0,move:0,ears:0,turn:0,shock:0,lean:0,lift:0,tilt:0,alert:0,mood:0,...sample(tracks,t)})
 const travel=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z)||Math.abs(q.move-p.move)
 for(let i=0;i<4*n;i++){
  const t=i*dt,p=at(t),weights=posesAt(tracks.pose,t)
  const {walk=0,freeze=0,laugh=0,sit_desk:sit=0,slump=0}=weights
  if(previous)distance+=stationary?dt*walk*step*3.1:travel(p,previous)/scale
  previous=p
  const speed=walk*(stationary?1:clamp(travel(at(t-.074),at(t+.074))/.131,0,1))
  const phase=distance*PI/step
  const sway=sin(phase)*speed
  const pulse=sin(17.3*t+.43*sin(5.6*t)-1.1)
  const chuckle=laugh*(.5+.5*pulse)**1.6*(.66+.34*cos(5.52*t))
  const shake=freeze*(.45+.43*p.shock)*(.63*sin(49*t)+.37*sin(66*t))
  // V11.8 naturalMotion: about 19 breaths a minute instead of 33, rate and depth wandering per actor.
  const breathing=actor.naturalMotion?natural.breath(t+startFrame/30,(actor.seed||0)+natural.actorSeed(actor.who)):sin(3.47*t+.37*sin(1.4*t)+(actor.who==='bear'?1.5:0))
  const target=p.lift+.034*chuckle+.006*breathing*(1-freeze)-.049*speed*cos(phase)**2
  const height=rise(target)
  const yaw=head(p.turn)
  const shift=lean(p.lean+.046*sway)
  const lag=clamp((yaw-p.turn)*rad,-.29,.29)
  const desired=.15+.445*p.ears+.21*slump-.15*p.alert+.03*breathing
  const base=stem(desired+.09*speed*sin(phase)+.043*chuckle)
  const bend=tip(base+lag+.87*(height-target))
  const volume=.15+.48*Math.max(p.mood,laugh)+.18*p.shock
  const puff=cheeks(volume+2.4*(height-target)+.084*chuckle-.07*sway)
  const badge=cord(.82*shift+.34*lag+.082*sway)
  if(i%4===0)out.push({phase,step,speed,sway,chuckle,shake,breathing,yaw,shift,height,
   lean:p.lean,tilt:p.tilt*rad,lag,alert:p.alert,base,bend,cheekLag:puff-volume,badge,
   squash:clamp(1.2*(target-height)+.28*p.lift,-.069,.056)})
 }
 return out
}
function acting(actor,count,frame,sample,posesAt,startFrame=0){
 if(cache.get(actor)?.startFrame!==startFrame)
  cache.set(actor,{startFrame,frames:bake(actor,count,sample,posesAt,startFrame)})
 return cache.get(actor).frames[frame]
}
// Constant velocity on the planted half-cycle. The cubic swing matches
// position and velocity at toe-off and heel strike.
function footCycle(a,step,speed){
 const u=((a/(2*PI))%1+1)%1
 const t=u<.5?2*u:2*u-1
 const forward=u<.5?.5-t:-.5-t+2*t*t*(3-2*t)
 return [speed*step*forward,u<.5?0:.094*speed*sin(PI*t)**2]
}
module.exports={acting,footCycle}
