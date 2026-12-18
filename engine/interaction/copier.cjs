// Absolute frame cues keep the output tray and the stack in sync across cuts.
const {scales}=require('./workstation.cjs')
function configure(config,ep,players,at){
 const {who,x=0,z=0,yaw=0,start=at/30}=config
 const player=players.find(p=>p.who===who)
 if(ep.design!=='v4'||!Object.hasOwn(scales,who)||![x,z,yaw,start].every(Number.isFinite)||start<0)
  throw Error('Invalid v4 copier')
 if(!player||player.loco||player.carry||['x','z','yaw','move'].some(k=>player.tracks[k])||
   player.tracks.pose?.some(([,v])=>v!=='stand'))throw Error('Copier needs a stationary standing actor')
 Object.assign(player.tracks,{x:[[0,x]],z:[[0,z]],yaw:[[0,yaw]],pose:[[0,'stand']]})
 return {who,x,z,yaw,start,scale:scales[who]}
}
function sample(f){
 const r=(a,b)=>{const u=Math.max(0,Math.min(1,(f-a)/(b-a)));return u*u*(3-2*u)}
 const pulse=(a,b,c,d)=>r(a,b)-r(c,d)
 const press=pulse(34,39,42,47),reach=pulse(7,33,48,75)
 const pages=[63,91,119].map(a=>r(a,a+24))
 const take=r(148,176),lift=r(182,203),pull=r(192,224)
 const tap1=pulse(224,235,236,246),tap2=pulse(248,258,259,270)
 return {press,reach,running:f>=39,pages,take,lift,pull,tap1,tap2,
  ready:pages[2]===1,look:r(48,68),check:r(267,289),
  squareX:r(226,236),squareZ:r(249,259),
  lean:.065*reach+.083*pulse(145,175,192,221)}
}
function apply(shot,actors,f){
 const {who,start}=shot.copier,i=shot.players.findIndex(p=>p.who===who)
 const a=actors[i],tracks=shot.players[i].tracks
 a.print=sample(f-Math.round(30*start))
 a.manualTurn=!!tracks.turn
 a.manualGaze=!!(tracks.gaze||tracks.lookUp)
 if(!a.speaking&&!tracks.part)a.rig.part=0
}
module.exports={configure,sample,apply}
