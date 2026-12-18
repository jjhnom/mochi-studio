const handouts=require('./handouts.cjs')
const presentation=require('./presentation.cjs')
// Positions use metres. Cues are seconds from one shared scene origin, even on reverse cuts.
const desk=require('./workstation.cjs')
const rad=Math.PI/180
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
const half=1.18,spacing=2.46
function configure(config,ep,players,at){
 const {seats:ids,start=at/30,x=0,z=0,yaw=0,top=1.12,turns,notes=[]}=config
 if(!Array.isArray(ids)||ids.length<2||ids.length>6||new Set(ids).size!==ids.length||
    ids.some(id=>!Object.hasOwn(desk.scales,id))||![x,z,yaw,top,start].every(Number.isFinite)||start<0)
  throw Error('Conference requires 2–6 distinct seated actors and a valid table')
 // Pairs run from the far end to the near end. Centre the shorter row.
 const seats=ids.map((who,i)=>{
  const sign=i%2?-1:1,a=yaw*rad
  const count=sign===1?Math.ceil(ids.length/2):Math.floor(ids.length/2)
  const side=-sign*(half+desk.scales[who]*desk.layout(who,top).front)
  const along=(Math.floor(i/2)-(count-1)/2)*spacing
  const seat=desk.configure({who,x:x+side*Math.cos(a)+along*Math.sin(a),
   z:z-side*Math.sin(a)+along*Math.cos(a),yaw:yaw+90*sign,top,start},ep,players,at)
  return {...seat,diner:true,index:i,opposite:ids[i^1]??ids[i-1]}
 })
 const valid=c=>c&&ids.includes(c.who)&&Number.isFinite(c.at)&&c.at>=0&&Number.isFinite(c.duration)&&c.duration>0
 if(turns!=null&&(!Array.isArray(turns)||turns.some((c,i)=>!valid(c)||c.to!=null&&(!ids.includes(c.to)||c.to===c.who)||
   c.question!=null&&typeof c.question!=='boolean'||i&&c.at<=turns[i-1].at)))
  throw Error('Invalid conference turns')
 if(!Array.isArray(notes)||notes.some((c,i)=>!valid(c)||c.duration<.7||notes.slice(0,i).some(p=>p.who===c.who&&c.at<p.at+p.duration+.4)))
  throw Error('Invalid conference notes')
 const room={x,z,yaw,top,start,half,length:spacing*Math.ceil(ids.length/2),seats,turns,notes}
 if(config.presentation!=null)room.presentation=presentation.configure(config.presentation,room,players)
 if(config.handouts!=null)room.handouts=handouts.configure(config.handouts,room,players)
 return room
}
function dialogue(cfg,voices){
 if(cfg.turns!=null)return cfg.turns
 return voices.filter(c=>c.lip!==false&&cfg.seats.some(s=>s.who===c.who)&&c.first>=Math.round(cfg.start*30))
  .map(c=>({at:c.first/30-cfg.start,who:c.who,duration:c.levels.length/30})).sort((a,b)=>a.at-b.at)
}
// Each stroke has a permanent slot on the page. Reconstruct it directly on seek.
function writing(notes,who,t){
 let read=0,press=0,progress=0,line=0
 const entries=notes.filter(c=>c.who===who)
 for(const [i,{at,duration}] of entries.entries()){
  const u=t-at
  if(u>=-.13)line=i
  read+=ease((u+.42)/.31)-ease((u-duration-.11)/.38)
  press+=ease((u+.13)/.13)-ease((u-duration)/.13)
  progress+=ease(u/duration)
 }
 return {read:Math.min(1,read),press,progress,line,count:entries.length}
}
function sample(cfg,seat,turns,t){
 const {who,index,opposite}=seat,ink=writing(cfg.notes,who,t)
 const ramp=(a,d)=>ease((t-a)/d)
 const beat=(a,b,c,d)=>ramp(a,b-a)-ramp(c,d-c)
 const weights={ [opposite]:1 }
 let turn=0,pitch=.035,gesture=0,nod=0,question=0,speaker=null
 const lag=[.04,.13,.07,.18,.11,.22][index]
 const setTarget=(id,w)=>{
  if(!w)return
  for(const k in weights)weights[k]*=1-w
  weights[id]=(weights[id]||0)+w
 }
 const aim=(id,blend)=>{
  const other=cfg.seats.find(s=>s.who===id),a=seat.yaw*rad
  const dx=other.x-seat.x,dz=other.z-seat.z
  const angle=Math.atan2(dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a))
  const limit=1.15
  turn+=blend*(Math.max(-limit,Math.min(limit,angle*.87))-turn)
  pitch+=blend*(Math.atan2(seat.fit.scale-other.fit.scale,Math.hypot(dx,dz))-pitch)
 }
 aim(opposite,1)
 for(const [i,cue] of turns.entries()){
  const {at,duration,question:ask}=cue
  if(t<at-.6)break
  const mine=cue.who===who
  if(t>=at)speaker=t<at+duration?cue.who:null
  const previous=i?turns[i-1].who:null
  const id=mine?cue.to??(previous&&previous!==who?previous:opposite):cue.who
  // Eyes acquire the new speaker first. A questioner looks up before raising a paw.
  const onset=at+(mine?-.38:lag)
  // When turning to a neighbour on the same side, the eye sockets cannot
  // sweep through the whole angle. Let the head carry the second half.
  setTarget(id,ramp(onset,.40))
  aim(id,ramp(onset+.055,.46))
  const end=Math.min(at+duration,turns[i+1]?.at??Infinity)
  if(mine){
   const u=(t-at)/Math.max(.01,end-at)
   const hold=beat(at-.19,at+.16,end-.06,end+.26)
   if(ask)question=Math.max(question,hold)
   gesture=Math.max(gesture,hold*(.67+.33*Math.cos(2*Math.PI*(u-.24))))
  }else{
   const listeners=cfg.seats.filter(s=>s.who!==cue.who)
   const rank=(listeners.findIndex(s=>s.who===who)+i)%listeners.length
   const when=at+.54+rank*.83
   if(rank<2&&when+.51<end)nod+=beat(when,when+.195,when+.21,when+.51)
  }
 }
 const read=ink.read
 nod*=1-read
 setTarget('page',read)
 turn+=read*(-.205-turn)
 pitch+=read*(.46-pitch)+.158*nod
 const busy=1-read
 return {speaker,weights,turn,pitch,ink,nod,tilt:busy*(.045*question-.047*nod),gesture:gesture*busy,question:question*busy}
}
function apply(shot,actors,voices,f){
 const cfg=shot.conference,turns=dialogue(cfg,voices),t=(f-Math.round(30*cfg.start))/30
 const pass=cfg.handouts&&handouts.sample(cfg.handouts,f-Math.round(30*cfg.start))
 if(cfg.presentation)presentation.presenter(cfg.presentation,shot,actors,t)
 for(const seat of cfg.seats){
  const i=shot.players.findIndex(a=>a.who===seat.who),actor=actors[i],tracks=shot.players[i].tracks
  const conference=sample(cfg,seat,turns,t)
  if(pass&&cfg.handouts.order.includes(seat.who))conference.pass=pass
  if(cfg.presentation)presentation.listen(cfg.presentation,seat,conference,t)
  if(!tracks.part&&!actor.speaking)actor.rig.part=0
  actor.manualGaze=!!(tracks.gaze||tracks.lookUp)
  actor.manualTurn=!!tracks.turn
  actor.work={...seat,manual:Object.keys(tracks),phase:{conference,read:0,droop:0,glance:0}}
 }
}
module.exports={configure,apply,sample,dialogue}
