// Times are episode seconds. Motion is sampled directly, including each individual key strike.
const types=['drink','phone','typing','mouse','pat','hug','highfive']
// Every daily hand action the timeline and the stage accept: the V9.4 types plus V12.1 stick (paper on a clock).
const actions=[...types,'stick']
const paired=['pat','hug','highfive']
const held=['drink','phone','typing','mouse']
const ramp=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(10+x*(6*x-15))}
function validate(it,what,actor,shots){
 actor(it.who,what)
 const check=(x,why)=>{if(!x)throw Error(what+': '+why)}
 if(paired.includes(it.type)){
  actor(it.partner,what)
  check(it.partner!==it.who,'partner must be another actor')
 }
 check(Number.isFinite(it.t0)&&Number.isFinite(it.t1)&&it.t0>=0&&it.t1-it.t0>=.8,'expected t0, t1 at least 0.8 seconds apart')
 if(it.hand!=null)check(['left','right'].includes(it.hand),'invalid hand')
 if(it.count!=null)check(Number.isInteger(it.count)&&it.count>=1&&it.count<=20,'invalid count')
 if(it.type==='phone')check(typeof (it.message??'')==='string','message must be text')
 if(it.desk!=null)check(Array.isArray(it.desk)&&it.desk.length===3&&it.desk.every(Number.isFinite),'desk must be [x,z,yaw]')
 // V12.1 stick: a time paper pressed onto an office clock's display (slot: paper centre, outward normal, tilt).
 if(it.type==='stick'){
  check(typeof it.text==='string'&&it.text.length>0,'stick needs the paper text')
  check(['left','right'].includes(it.hand),'stick needs the hand')
  const sl=it.slot,tm=it.times
  check(sl&&[sl.p,sl.n].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&Number.isFinite(sl.rot)&&Number.isFinite(sl.yaw),'stick slot needs p, n, rot and yaw')
  check(tm&&it.t0<tm.contact&&tm.contact<tm.release&&tm.release<it.t1,'stick times must run t0 < contact < release < t1')
 }
 check(shots.some(s=>(!it.shots||it.shots.includes(s.id))&&s.at/30<it.t1&&s.end/30>it.t0&&
 [it.who,...(paired.includes(it.type)?[it.partner]:[])].every(w=>s.players.some(p=>p.who===w))),'no matching shot and actors')
}
function phase(it,t){
 if(it.type==='stick')return stickPhase(it,t)
 const u=Math.max(0,Math.min(1,(t-it.t0)/(it.t1-it.t0)))
 const hold=ramp(u/.29)*ramp((1-u)/.23)
 const count=it.count??({typing:10,mouse:2,pat:2}[it.type]??1)
 const beat=(u-.19)/.64*count,hit=Math.floor(beat)
 const pulse=beat<0||beat>=count?0:Math.sin(Math.PI*(beat-hit))**2
 return {u,hold,hit,pulse,count,reach:ramp(u/.19)*ramp((1-u)/.17)}
}
// Eyes find the phone before the paw rises. The head follows after the lift has started.
function phonePhase(u,dialogue=false){
 const envelope=(start,rise,release,fall)=>ramp((u-start)/rise)*ramp((release-u)/fall)
 // Return to the conversation in stages, starting just before the paw lowers.
 if(dialogue)return {
  eyes:envelope(0,.13,.79,.14),
  lift:envelope(.08,.29,1,.29),
  head:envelope(.12,.27,.94,.23),
  torso:envelope(.19,.30,1,.22)
 }
 return {
  eyes:envelope(0,.15,.98,.23),
  lift:envelope(.08,.29,1,.29),
  head:envelope(.19,.23,1,.26)
 }
}
// Stick: the paw brings the paper from its rest to 12 cm off the display (reach), presses it on at contact, smooths it
// until release, then goes back to rest. held: the paper is still in the paw (the clock draws it from contact on).
function stickPhase(it,t){
 const {contact,release}=it.times,u=Math.max(0,Math.min(1,(t-it.t0)/(it.t1-it.t0)))
 const lift=contact-it.t0,back=it.t1-release
 // A cubic return keeps the speed peak low on the shorter withdrawal.
 const home=Math.max(0,Math.min(1,(it.t1-t)/(.85*back)))
 const reach=ramp((t-it.t0)/(.80*lift))*home*home*(3-2*home)
 // Keep the palm on the paper until release. First pull away from the display, then lower the arm.
 const press=ramp((t-contact+.39*lift)/(.39*lift))*ramp((release+.38*back-t)/(.38*back))
 const focus=ramp((t-it.t0)/(.45*lift))*ramp((it.t1-t)/(.56*back))
 const align=ramp((t-contact+.12*lift)/(.12*lift))
 return {u,hold:reach,reach,press,focus,align,contact:t>=contact&&t<release,held:t<contact-1e-6,hit:0,pulse:0,count:1}
}
// The frames an action is drawn on, by the same test the renderer uses (interaction/daily.js: t0 <= f/fps < t1,
// with the scene clock f/fps). Reviews count frames with this, never with rounded start and length.
function frames(it,fps=30){
 const out=[]
 for(let f=Math.max(0,Math.floor(it.t0*fps)-1);f/fps<it.t1;f++)if(f/fps>=it.t0)out.push(f)
 return out
}
module.exports={types,actions,paired,held,validate,phase,phonePhase,stickPhase,ramp,frames}
