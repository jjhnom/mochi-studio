// Connect a finished hand action to the first steps without retiming either track.
// All envelopes use episode time so the same pose is available on a direct seek.
const {ramp,stickPhase,actions}=require('../interaction/daily.cjs')
const {HANDS}=require('../interaction/plan.cjs')
const locomotion=require('./locomotion.cjs')
const rad=Math.PI/180
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const finish=(t,start,end)=>ramp((t-start)/(end-start))

function connect(player,shot,list,owns){
 const track=player.loco
 if(!player.naturalMotion||!track||!locomotion.isWalk(track))return null
 const first=track.keys.findIndex((k,i)=>i>0&&k[1]>track.keys[i-1][1])
 if(first<0)return null
 const start=track.keys[first-1][0]
 if(start<shot.at/30||start>=shot.end/30)return null
 const hand=list.filter(it=>owns(it).includes(player.who)&&
  actions.includes(it.type))
 const prior=hand.filter(it=>it.t0<start).sort((a,b)=>b.t1-a.t1)[0]
 if(!prior||prior.who!==player.who||!['stick','phone'].includes(prior.type)||prior.t1>start||start-prior.t1>2.2)return null
 if(hand.some(it=>it!==prior&&it.t0>=prior.t1&&it.t0<start+.48))return null
 const {type,t0,t1,times}=prior
 const look=list.find(it=>it.type==='look'&&it.who===player.who)
 const angle=wrap(-locomotion.bearingOffset(track,start)*rad)
 const partner=type==='phone'&&!look&&player.gazeActing&&shot.players.length===2
  ?shot.players.find(a=>a.who!==player.who).who:null
 return {type,t0,t1,times,start,angle,side:prior.hand?HANDS[prior.hand]:-1,partner,
  autoLook:!look||look.automatic===true}
}
function sample(link,t){
 const {type,t0,t1,times,start,angle,side,autoLook}=link
 const done=start+.48
 const free=type==='stick'?times.release+.42*(t1-times.release):t1
 if(t<=free&&t<=start-.72)return null
 // As the working paw retracts, keep a little bend for the first step.
 const arm=finish(t,free,Math.max(free+.17,t1+.16))*
  (1-.70*finish(t,t1,Math.max(t1+.26,start)))*(1-finish(t,start,start+.46))
 // Finish reading the clock as the paw drops. Phone-to-partner gaze uses the regular phone phases.
 const settle=Math.min(start-.12,t1+.86)
 const clock=type==='stick'?(1-stickPhase({t0,t1,times},t).focus)*
  finish(t,free,t1)*(1-finish(t,Math.max(free,settle-.42),Math.max(t1+.06,settle))):0
 // Eyes lead the head, then shoulders. Root motion and planted feet stay on the walk track.
 const preview=(lead,span)=>finish(t,Math.max(free,start-lead),Math.max(free,start-lead)+span)*
  (1-finish(t,start-.06,done))
 const yaw=Math.max(-.70,Math.min(.70,angle))
 const phone=type==='phone'
 const eyes=preview(.67,.23),head=phone?preview(.41,.48):preview(.52,.36),body=preview(.38,.32)
 const tail=phone?Math.max(.24,Math.min(.50,start+.15-t1)):.24
 const releaseHead=Math.max(t1,start-(phone?.78:.52))
 return {side,arm,phoneTail:tail,clock:autoLook?clock:0,eyes:autoLook?yaw*eyes*.46:0,
  head:autoLook?yaw*head*(phone?.45:.60):0,body:autoLook?yaw*body*.23:0,
  lookEyes:1-finish(t,Math.max(t1,start-.65),Math.max(t1,start-.65)+.28),
  lookHead:1-finish(t,releaseHead,releaseHead+(phone?.64:.34)),
  lookBody:1-finish(t,Math.max(t1,start-.38),Math.max(t1,start-.38)+.32)}
}
module.exports={connect,sample}
