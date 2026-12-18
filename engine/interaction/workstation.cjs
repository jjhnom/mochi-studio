// Fixed workstation in metres. Time is relative to a single episode cue across cuts.
const scales={bear:1.3,kongi:.8,mochi:1,turtle:1.12,otter:.88,fox:1.05}
const dolls={
 mochi:{leg:.414,hip:.208,waist:.47,depth:.37,arm:.385},
 kongi:{leg:.359,hip:.215,waist:.503,depth:.413,arm:.401},
 bear:{leg:.487,hip:.25,waist:.614,depth:.482,arm:.505},
 turtle:{leg:.37,hip:.235,waist:.575,depth:.47,arm:.47},
 otter:{leg:.4,hip:.205,waist:.475,depth:.375,arm:.388},
 fox:{leg:.44,hip:.2,waist:.47,depth:.37,arm:.385}
}
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
function layout(who,top){
 const scale=scales[who],{leg,depth,arm,waist}=dolls[who]
 // Design in local doll units. Move the whole rig up, keeping the trouser field in its original coordinates.
 const hip=leg+.094,base=top-(hip+.29)*scale
 const seat=hip-Math.max(.227,dolls[who].hip-.002),ankle=hip-.52*leg
 const front=Math.max(.565,depth+.146),keys=front+.139
 return {scale,hip,base,seat,rest:ankle-.135,leg,arm,waist,front,keys,back:who==='turtle'?.64:Math.max(.55,depth+.09),desk:hip+.29}
}
function configure(config,ep,players,at){
 const call=config.call??false,caller=config.caller??'부장님'
 if(typeof call!=='boolean'||call&&(config.visit||config.occupied===false||typeof caller!=='string'||!caller.trim()))
  throw Error('A desk call requires a seated actor and a caller name')
 const coffee=config.coffee??false
 if(typeof coffee!=='boolean'||coffee&&(call||config.visit||config.occupied===false))
  throw Error('Desk coffee requires an occupied seat and a free hand')
 const visit=config.visit??false
 if(typeof visit!=='boolean'||visit&&(config.top!=null||config.occupied===false))
  throw Error('A workstation visit uses a floor-height fit and an occupied station')
 const {who,x=0,z=0,yaw=0,start=at/30,top=1.12,message='처음부터 다시요',occupied=true}=config
 if(ep.design!=='v4'||!Object.hasOwn(scales,who)||![x,z,yaw,start,top].every(Number.isFinite)||start<0||typeof message!=='string'||typeof occupied!=='boolean')
  throw Error('Invalid v4 workstation')
 const fit=layout(who,top)
 if(visit){
  fit.base=-fit.rest*fit.scale
  fit.floorSeat=true
  fit.seat+=who==='bear'?.005:.009
  fit.seatEdge=who==='turtle'?-.076:-.049
 }else if(top+(fit.rest-fit.desk)*fit.scale<.06||top>1.6)throw Error('Invalid workstation height')
 const player=players.find(p=>p.who===who)
 if(occupied){
  if(!player||player.loco||player.carry||['x','z','yaw','move'].some(k=>player.tracks[k])||player.tracks.pose?.some(([,v])=>v!=='sit_desk'))
   throw Error('Workstation requires a stationary seated actor')
  Object.assign(player.tracks,{x:[[0,x]],z:[[0,z]],yaw:[[0,yaw]],pose:[[0,'sit_desk']]})
 }
 return {who,x,z,yaw,start,top:visit?(fit.desk-fit.rest)*fit.scale:top,message,occupied,fit,...coffee?{coffee}:{},...call?{call,caller}:{},...visit?{visit}:{} }
}
function sample(t,occupied=true){
 // Empty cuts retain the display, with no phantom typing or clicks.
 if(!occupied)return {mail:t>=5.1,hand:-1,offset:0,strike:0,click:0}
 const ramp=(a,b)=>ease((t-a)/(b-a))
 const mouse=ramp(3.76,4.65)-ramp(7.35,8.06)
 const click=ramp(4.93,5.1)-ramp(5.12,5.27)
 const read=ramp(5.31,5.95)-ramp(7.16,7.92)
 const idle=ramp(3.43,3.74)-ramp(7.95,8.21)
 const droop=ramp(6.45,7.12)-.51*ramp(8.02,9.5)
 const glance=ramp(3.45,3.68)-ramp(5.3,5.55)
 // Return to the home row between beats. A strike is centred on a whole video frame.
 const late=t>=8,step=late?13:7,beat=(t*30-(late?251:35))/step
 const i=Math.round(beat),active=i>=0&&i<(late?4:10)
 const pulse=active?ease(1-Math.abs(beat-i)*2):0
 return {idle,mouse,click,read,droop,glance,mail:t>=5.1,hand:i%2===0?-1:1,
  strike:pulse,offset:(i%4<2?1:-1)*pulse}
}
// 14-second seated call, sampled in episode frames. The left hand remains
// on its home key from the last keystroke through the return to the mouse.
function callPhase(f){
 const ramp=(a,b)=>ease((f-a)/(b-a))
 const span=(a,b,c,d)=>ramp(a,b)-ramp(c,d)
 const press=(c,w)=>ease(1-Math.abs(f-c)/w)
 const typing=sample(f<=66?Math.max(0,f+14)/30:0)
 const mouse=ramp(69,91),pick=span(110,135,350,377)
 const lift=span(138,190,295,347),ring=span(96,99,135,139)
 const buzz=span(96,99,105,108)+span(116,119,125,128)
 const look=span(98,107,148,170)+span(285,301,344,360)
 const listen=span(165,191,293,322)
 const nod=press(216,10)+.53*press(229,7)
 return {...typing,mouse,click:press(389,5),mail:false,idle:ramp(66,80),droop:span(233,255,371,409),
  glance:0,call:{look,listen,nod,pick,lift,ring,vibration:.011*buzz*Math.sin(f*2.36),
   lower:span(103,125,148,177)+span(311,337,353,375),surprise:span(239,256,276,310)}}
}
// Ten seconds, in episode frames. Settle the paw before moving the mug,
// then set it down before releasing the handle. No typing during reading.
function coffeePhase(f){
 const r=(a,b)=>ease((f-a)/(b-a))
 const span=(a,b,c,d)=>r(a,b)-r(c,d)
 const pick=span(45,80,245,274)
 const lift=span(86,135,190,239)
 const sip=span(138,155,164,183)
 const swallow=span(174,181,183,195)
 const click=span(277,282,284,289)
 // Short fixations, then a return to the left margin of the next line.
 const line=r(58,68)+r(197,207)
 const scan=r(7,31)-r(56,65)+r(74,106)-r(195,204)+r(213,247)
 const done=r(282,290)
 const gaze=(.188-.361*scan)*(1-done)
 const height=.125-.138*line+.124*done
 return {mouse:1,click,mail:false,idle:1,read:0,droop:0,glance:0,hand:1,strike:0,offset:0,
  coffee:{pick,lift,sip,swallow,gaze,height,line:Math.round(line),done:f>=282,
   consumed:r(141,161),turn:.164+.18*gaze+.041*lift,pitch:.123-.33*height-.076*sip+.048*swallow,
   tilt:.038*lift-.02*swallow}}
}
module.exports={coffeePhase,configure,layout,sample,dolls,scales,callPhase}
