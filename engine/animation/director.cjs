// V9.3. Compile in episode time. No decisions depend on the previously displayed frame.
const modes=['frame','track','pair','shoulder','reaction','push','insert','group'],RUN_ORBIT=35
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
function plan(ep,shots,position){
 for(const [i,s] of shots.entries()){
  const shot=ep.shots[i],cam=shot.camera,local=cam?.director
  const cfg=local??(!cam?.keys&&!cam?.follow?(shot.director??ep.director):false)
  if(!cfg)continue
  const c=cfg===true?{}:cfg,cast=s.players.map(a=>a.who)
  const fail=msg=>{throw Error('Camera '+s.id+': '+msg)}
  if(typeof c!=='object'||Array.isArray(c)||!cast.length)fail('expected director options and actors')
  const props=(s.interactions||[]).filter(a=>['handoff','eat','drink','phone','typing','mouse'].includes(a.type)).map(a=>a.id??a.type)
  const targets=new Set([...cast,...props])
  const voice=(ep.voices||[]).find(v=>v.start>=s.at/30&&v.start<s.end/30&&cast.includes(v.who))
  const who=c.subject??voice?.who??s.performance?.speaker??cast[0]
  if(!targets.has(who))fail('unknown subject '+who)
  const other=c.partner??cast.find(x=>x!==who)
  const player=s.players.find(a=>a.who===who)
  const feeling=shot.actors.find(a=>a.who===who)?.emotion??shot.emotion
  const mode=c.mode??(cam?.keys?'frame':!player?'insert':player.loco||player.tracks.x?.length>1||player.tracks.z?.length>1?'track':
   ['당황','분노','불안'].includes(feeling)?'reaction':other?(i&&voice?'shoulder':'pair'):'push')
  if(!modes.includes(mode))fail('invalid mode')
  if(['pair','shoulder'].includes(mode)&&(!player||!cast.includes(other)||other===who))fail('two distinct actors required')
  if(c.partner!=null&&(!cast.includes(other)||other===who))fail('invalid partner')
  for(const k of ['orbit','dist','push','aperture','band','rise','margin','side'])if(c[k]!=null&&!Number.isFinite(c[k]))fail(k)
  if(c.dist<=0||c.push<0||c.push>=.6||c.band<0||c.aperture<0||c.margin<0||c.margin>=.45||c.side!=null&&![1,-1].includes(c.side))fail('invalid lens or framing')
  const rack=c.rack
  if(rack&&(!targets.has(rack.from)||!targets.has(rack.to)||!Number.isFinite(rack.start)||!Number.isFinite(rack.end)||rack.start<0||rack.start>=rack.end||rack.end>s.dur))fail('invalid rack')
  if(c.focus!=null&&!targets.has(c.focus))fail('unknown focus')
  // group (V10.3): every actor of the shot is framed and checked.
  const check=c.check??(mode==='group'?cast.slice():mode==='pair'?[who,other]:[who])
  if(!Array.isArray(check)||!check.length||check.some(x=>!targets.has(x)))fail('invalid check targets')
  if(mode==='track'&&player?.loco&&!s.follow)s.follow={track:player.loco,lead:.08,smooth:.23,offset:[0,0]}
  const partner=s.players.find(a=>a.who===other)
  let axis,stance
  if(player&&partner&&position){
   const a=position(player,s.at),b=position(partner,s.at)
   axis=direction((b.x??0)-(a.x??0),(b.z??0)-(a.z??0))
   // V10 planner (face): the camera angle between two actors comes from where they stand when the shot starts, so a
   // step or a lean inside the shot does not swing the camera.
   if(c.face)stance={[who]:[a.x??0,a.z??0],[other]:[b.x??0,b.z??0]}
  }
  const reaction=s.reaction
  // V11.8 naturalMotion: a run is tracked from the runner's front three-quarter side (up to RUN_ORBIT degrees toward
  // where it is heading, never past the front), not square to the path: the face shows and the legs read as they
  // cross instead of hiding behind each other under the body. An explicit orbit wins.
  const run=mode==='track'&&player?.loco?.path&&player.naturalMotion&&c.orbit==null?player.loco.path:null
  const runOrbit=run?(()=>{const [a,b]=[run[0],run.at(-1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return l?Math.round(RUN_ORBIT*dx/l*10)/10:0})():null
  s.director={...c,...runOrbit!=null?{orbit:runOrbit}:{},subject:who,partner:other,mode,check,axis,...stance?{stance}:{},manual:[...Object.keys(s.camera),...(s.follow?['x','z']:[])],dur:s.dur,
   cut:local==null&&reaction&&cast.includes(reaction.who)?reaction:null}
  s.cinema=true
 }
}
function sample(d,t,time){
 if(d.cut&&Math.round(time*30)>=Math.round(d.cut.start*30)&&Math.round(time*30)<Math.round(d.cut.end*30)){
  const who=d.cut.who
  return {mode:'reaction',subject:who,partner:d.subject,side:d.side,axis:d.axis?-d.axis:undefined,...d.cut.orbit!=null?{orbit:d.cut.orbit}:{},focus:who,check:[who],manual:[],face:d.face,stance:d.stance,...d.cut.push!=null?{push:d.cut.push}:{},...d.cut.distScale!=null?{distScale:d.cut.distScale}:{},...d.dialogueCast?{dialogueCast:d.dialogueCast}:{},cut:true,progress:smooth((time-d.cut.start)/(d.cut.ease??.24))}
 }
 // V11.6 moments cuts carry their own push-in time (cut.ease); others keep 0.24 s.
 // A reaction pushes in fast (0.36 s); the V10 planner (face) eases it over 0.8 s so a cut does not start with a lurch.
 return {...d,progress:smooth(t/(d.mode==='reaction'?Math.min(d.face?.8:.36,d.dur):d.dur)),
  pull:d.rack?smooth((t-d.rack.start)/(d.rack.end-d.rack.start)):0}
}
// The same side of the dialogue axis for both directions of the shot/reverse shot.
function direction(dx,dz){return dx<0||dx===0&&dz<0?1:-1}
function bearing(dx,dz,side=1,angle=34,axis=direction(dx,dz)){
 const a=Math.atan2(dx,dz)*180/Math.PI
 return a+axis*angle*side
}
module.exports={plan,sample,bearing}
