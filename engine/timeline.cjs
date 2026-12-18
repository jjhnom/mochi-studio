const copierPlan=require('./interaction/copier.cjs')
const conferencePlan=require('./interaction/conference.cjs')
const dining=require('./interaction/meal.cjs')
const deskVisit=require('./interaction/desk-visit.cjs')
const workstation=require('./interaction/workstation.cjs')
const weather=require('./animation/weather.cjs')
const nuance=require('./animation/acting.cjs')
const speech=require('./animation/speech.cjs')
const emotion=require('./animation/emotion.cjs')
const {perform}=require('./performance.cjs')
const {acting}=require('./acting.cjs')
const {eyelid}=require('./motion.cjs')
const locomotion=require('./animation/locomotion.cjs')
const transition=require('./animation/action-transition.cjs')
const director=require('./animation/director.cjs')
const interaction=require('./interaction/plan.cjs')
const natural=require('./animation/natural.cjs')
const base={dist:6.8,height:1.62,move:0,yaw:0,turn:0,ears:0,shock:0,gaze:0,mood:0,lookUp:0,closed:0}
const poses=['stand','walk','sit_desk','hold_papers','laugh','freeze','slump']
function check(ok,msg){if(!ok)throw Error(msg)}
// V11.5 furLight: true, or {contact,fur,eyes} to keep only some parts (each defaults to true). Off: null.
function furLight(v){
 if(v==null||v===false)return null
 if(v===true)return {contact:true,fur:true,eyes:true}
 check(typeof v==='object'&&!Array.isArray(v),'furLight must be boolean or {contact,fur,eyes}')
 for(const k of Object.keys(v))check(['contact','fur','eyes'].includes(k),'Unknown furLight part '+k)
 const out={contact:v.contact??true,fur:v.fur??true,eyes:v.eyes??true}
 for(const k in out)check(typeof out[k]==='boolean','furLight.'+k+' must be boolean')
 return out
}
const frame=t=>Math.round(t*30)
function align(t){return Number.isFinite(t)&&t>=0&&Math.abs(t*30-frame(t))<1e-6}
const smooth=u=>u*u*(3-2*u)
function curves(keys,dur,allowed){
 const tracks={}
 let last=-1
 for(const [t,params] of keys||[]){
  check(Number.isFinite(t)&&t>=0&&t>last&&t<=dur,'Invalid local key time '+t)
  last=t
  for(let [name,value] of Object.entries(params)){
   if(name==='eyesClosed')name='closed'
   if(name==='closed'&&typeof value==='boolean')value=+value
   if(name==='count')name='n'
   check(allowed.includes(name)&&(name==='pose'?poses.includes(value):Number.isFinite(value)),'Invalid channel or value: '+name+' '+value)
   if(name==='n')check(value>=0&&value<=150,'Expected 0..150 papers')
   if(name==='fov')check(value>=20&&value<=80,'Invalid camera fov')
   if(name==='aperture')check(value>=0,'Expected non-negative aperture')
   if(name==='scale'||name==='dist'||name==='exposure')check(value>0,'Expected positive '+name)
   ;(tracks[name]??=[]).push([t,value])
  }
 }
 return tracks
}
function valueAt(track,t,name){
 let j=track.findIndex(k=>k[0]>t)
 if(j<0)return track.at(-1)[1]
 if(!j)return track[0][1]
 const [start,a]=track[j-1],[end,b]=track[j],u=(t-start)/(end-start)
 // V11.8 naturalMotion: a key carries a third value, its slope; velocity then runs through the key.
 if(track[j-1].length>2)return natural.hermite(track[j-1],track[j],u)
 return a+(b-a)*(['move','x','z','n','strength'].includes(name)?u:smooth(u))
}
function posesAt(keys=[],t=0){
 let weights={stand:1},seated=false
 for(const [at,name] of keys){
  if(at>t)break
  seated=name==='sit_desk'||(seated&&name==='slump')
  const alpha=at===0?1:smooth(Math.min(1,(t-at)/.3))
  for(const k in weights)weights[k]*=1-alpha
  if(seated&&name==='slump')weights.sit_desk+=alpha
  weights[name]=(weights[name]||0)+alpha
 }
 return weights
}
function sample(tracks,t){
 const result={}
 for(const [name,tr] of Object.entries(tracks))if(name!=='pose')result[name]=valueAt(tr,t,name)
 return result
}
function compile(ep){
 check(ep.fps===30&&Array.isArray(ep.size)&&ep.size.length===2&&ep.size.every(x=>Number.isInteger(x)&&x>0&&x%2===0)&&ep.size[0]*16===ep.size[1]*9,'Expected 30 fps and 9:16 even dimensions')
 check(Array.isArray(ep.shots)&&ep.shots.length,'No shots')
 // Named locomotion tracks in global time (engine/animation/locomotion.cjs). Optional; absent in EP.01-09.
 const tracks={}
 if(ep.locomotion!=null){
  check(typeof ep.locomotion==='object'&&!Array.isArray(ep.locomotion),'Expected locomotion tracks by name')
  check(['v4','soft','doll'].includes(ep.design),'Locomotion needs the compact design (v4, soft or doll)')
  for(const [name,tr] of Object.entries(ep.locomotion)){locomotion.validateTrack(name,tr);tracks[name]={...tr,name,frames:0}}
 }
 let count=0
 const ids=new Set()
 const locationStaging=require('./location-staging.cjs')
 const shots=ep.shots.map((shot,index)=>{
  const {id,start,dur,set,actors=[],camera,texts=[],transition='cut'}=shot
  check(id&&!ids.has(id)&&align(start)&&align(dur)&&dur>0&&frame(start)===count,'Shot '+id+' must be unique, contiguous and frame aligned')
  ids.add(id)
  check([...Object.keys(require('./workplace.json')),'corridor','office_dusk','office_night','cafe','home_office','chicken_shop','holiday','lobby','snowstop','boarding','bus','transfer','metro','platform','depart'].includes(set),'Unknown set '+set)
  check(['whip','cut'].includes(transition)&&(!count||transition!=='whip'||dur>=.1),'Invalid transition '+id)
  for(const l of texts)check(l.t0>=0&&l.t0<l.t1&&l.t1<=dur&&['emotion','clock','caption','title','notify','rota','dinner','manitto','latte','onboard','report','choice'].includes(l.style)&&typeof l.text==='string','Invalid text in '+id)
  // V12.1 choice card: 2-4 options, a pick and fill times inside the shot.
  for(const l of texts)if(l.style==='choice')check(Array.isArray(l.options)&&l.options.length>=2&&l.options.length<=4&&l.options.every(o=>typeof o.text==='string'&&(o.fill==null||Number.isFinite(o.fill)&&o.fill>=l.t0&&o.fill<l.t1))&&
   (l.pick==null||Number.isInteger(l.pick)&&l.pick>=0&&l.pick<l.options.length&&Number.isFinite(l.at)&&l.at>=l.t0&&l.at<l.t1),'Invalid choice card in '+id)
  check(typeof (shot.cinema??ep.cinema??false)==='boolean','Expected cinema boolean')
  const cast=new Set()
  const players=actors.map(a=>{
   check(['mochi','bear','kongi','turtle','otter','fox'].includes(a.who)&&!cast.has(a.who),'Unknown or duplicate actor '+a.who)
   cast.add(a.who)
   const player={who:a.who,seed:a.seed??ep.seed??0,tracks:curves(a.keys,dur,['pose','move','yaw','turn','ears','shock','gaze','mood','lookUp','closed','part','x','z','lean','lift','tilt','alert'])}
   const gazeActing=a.gazeActing??shot.gazeActing??ep.gazeActing??false
   check(typeof gazeActing==='boolean','gazeActing must be boolean')
   if(gazeActing){player.gazeActing=true;player.manualGaze=!!(player.tracks.gaze||player.tracks.lookUp);player.manualTurn=!!player.tracks.turn}
   // V11.8 naturalMotion is the default for every episode (user decision, 2026-12-16); false keeps the old motion.
   const naturalMotion=a.naturalMotion??shot.naturalMotion??ep.naturalMotion??true
   check(typeof naturalMotion==='boolean','naturalMotion must be boolean')
   if(naturalMotion){
    player.naturalMotion=true
    // Mouth opening and eyelids keep their own shaping; the pose track is a list of names.
    for(const name in player.tracks)if(!['pose','closed','part'].includes(name))player.tracks[name]=natural.slopes(player.tracks[name])
   }
   if(a.locomotion!=null){
    const track=tracks[a.locomotion]
    check(track&&track.who===a.who,'Unknown locomotion '+a.locomotion+' for '+a.who)
    check(!['x','z','move','yaw'].some(k=>player.tracks[k]),'Locomotion '+a.locomotion+' already places '+a.who+': remove x, z, move and yaw keys')
    player.loco=track
   }
   if(a.carry!=null){check(a.carry==='backpack'&&a.who==='mochi','Only mochi can carry the backpack');player.carry=a.carry}
   return player
  })
  const props=(shot.props||[]).map(p=>{
   const type=p.type??p.kind
   check(['laptop','dinner_table','desk','papers','chicken_bucket','drumstick_walker','xmas_tree','xmas_spill','elevator','slide_screen','file_box','wall_clock','side_table','office_clock'].includes(type),'Unknown prop '+type)
   const tracks=curves(p.keys,dur,['x','y','z','scale','yaw','n'])
   const init={x:0,y:0,z:0,scale:1,yaw:0,n:p.n??p.count??1}
   for(const k in init)if(p[k]!=null)init[k]=p[k]
   // wall_clock: seconds since midnight at the start of the episode. elevator: wall width on each side of the opening.
   if(type==='wall_clock')init.time=p.time??0
   // side_table (V12.0 desk handoff): height of the top in metres.
   if(type==='side_table'){check(p.top>.3&&p.top<2,'Expected side_table top between 0.3 and 2 m');init.top=p.top}
   if(type==='elevator'&&p.wall!=null){check(p.wall>0,'Expected positive elevator wall');init.wall=p.wall}
   // elevator embed: the set draws the wall around it (corridor), so only the doorway shows the car.
   if(type==='elevator'&&p.embed!=null){check(typeof p.embed==='boolean','Expected boolean elevator embed');init.embed=+p.embed}
   check(Object.values(init).every(Number.isFinite)&&init.scale>0&&init.n>=0&&init.n<=150,'Invalid prop')
   // office_clock (V12.1): the display's time, the face height, the paster's side and the papers (shot time).
   if(type==='office_clock')check(/^\d\d:\d\d$/.test(p.clock?.time)&&Number.isFinite(p.clock.y)&&[1,-1].includes(p.clock.side)&&Array.isArray(p.clock.papers)&&p.clock.papers.every(q=>typeof q.text==='string'&&Number.isFinite(q.at)),'Invalid office_clock')
   return {type,monitor:p.monitor!==false,init,tracks,...(type==='office_clock'?{clock:p.clock}:{})}
  })
  const fx=(shot.fx||[]).map(f=>{
   check(['shake','flash','vignette','tint'].includes(f.type),'Invalid effect')
   const t0=f.t0??0,t1=f.t1??dur
   check(t0>=0&&t0<t1&&t1<=dur&&Number.isFinite(f.strength??1),'Invalid effect timing')
   return {type:f.type,t0,t1,strength:f.strength??1,color:f.color??'#11132d',tracks:curves(f.keys,dur,['strength'])}
  })
  let follow=null
  if(camera?.follow){
   const {track,lead=.3,smooth=.3,offset=[0,0]}=camera.follow
   check(tracks[track]&&Number.isFinite(lead)&&smooth>0&&offset.length===2&&offset.every(Number.isFinite),'Invalid camera follow in '+id)
   follow={track:tracks[track],lead,smooth,offset}
  }
  const at=count;count+=frame(dur)
  const previous=ep.shots[index-1]
  const storySet=locationStaging.config(ep,shot,previous?.set!==set||previous?.scene!==shot.scene)
  const propCamera=shot.propCamera??ep.propCamera??false
  check(typeof propCamera==='boolean','propCamera must be boolean')
  const lit=furLight(shot.furLight??ep.furLight)
  check(!shot.meal||!shot.workstation,'Meal and workstation cannot share a shot')
  check(!shot.conference||!shot.workstation&&!shot.meal,'Conference cannot share a workstation or meal')
  check(shot.copier==null||!shot.meal&&!shot.workstation&&!shot.conference,'Copier cannot share other furniture')
  const copier=shot.copier==null?null:copierPlan.configure(shot.copier,ep,players,at)
  const conference=shot.conference==null?null:conferencePlan.configure(shot.conference,ep,players,at)
  const meal=shot.meal==null?null:dining.configure(shot.meal,ep,players,at)
  const desk=shot.workstation==null?null:workstation.configure(shot.workstation,ep,players,at)
  return {...copier?{copier}:{},...conference?{conference}:{},...meal?{meal}:{},...desk?{workstation:desk}:{},propCamera:propCamera&&camera?.director==null,...lit?{furLight:lit}:{},...storySet?{storySet}:{},environment:weather.config(ep,shot),timeScale:shot.timeScale,performance:shot.performance,handheld:shot.handheld,shoulder:shot.shoulder,reaction:shot.reaction,gesture:shot.gesture,bagMove:shot.bagMove,safeCaptions:ep.safeCaptions,cinema:shot.cinema??ep.cinema,motion:ep.motion,design:ep.design,id,at,end:count,dur,set,players,props,fx,camera:curves(camera?.keys,dur,['x','z','orbit','height','eyeY','dist',...conference?.presentation?['fov']:[],'focusZ','aperture','exposure']),follow,transition,texts,fluff:shot.fluff??ep.fluff??1.12,warmth:shot.warmth??ep.warmth??.88}
 })
 check(count<=108000,'Maximum length 1 hour')
 // V9 Beta interactions in episode time (engine/interaction/plan.cjs). Each applies to the shots listed in its shots,
 // or else to every shot that has all of its actors. Optional; absent in EP.01-09.
 if(ep.interactions!=null){
  const list=interaction.validate(ep.interactions,shots)
  for(const shot of shots){
   const cast=new Set(shot.players.map(p=>p.who))
   const who=it=>it.type==='handoff'?[it.giver,it.receiver]:interaction.daily.paired.includes(it.type)?[it.who,it.partner]:[it.who]
   const here=list.filter(it=>{
    const daily=interaction.daily.actions.includes(it.type)
    if(daily){
     if(it.t0>=shot.end/30||it.t1<=shot.at/30)return false
     if(it.shots?.includes(shot.id))check(who(it).every(w=>cast.has(w)),'Missing interaction actor in '+shot.id)
    }
    return it.shots?it.shots.includes(shot.id):who(it).every(w=>cast.has(w))
   })
   const desk=shot.workstation
   if(shot.copier)check(!here.some(it=>who(it).includes(shot.copier.who)&&!['tear','well','twitch','look'].includes(it.type)),'Conflicting copier action in '+shot.id)
   if(shot.conference)check(!here.some(it=>who(it).some(w=>shot.conference.presentation?.host.who===w||shot.conference.seats.some(a=>a.who===w))&&!['tear','well','twitch','look'].includes(it.type)),'Conflicting conference action in '+shot.id)
   if(shot.meal)check(!here.some(it=>who(it).some(w=>shot.meal.seats.some(a=>a.who===w))&&!['tear','well','twitch','look'].includes(it.type)),'Conflicting meal action in '+shot.id)
   if(desk?.occupied)check(!here.some(it=>who(it).includes(desk.who)&&!['tear','well','twitch','look'].includes(it.type)),'Conflicting workstation action in '+shot.id)
   for(const it of here.filter(x=>interaction.daily.actions.includes(x.type))){
    for(const other of here){
     if(it===other||!who(it).some(w=>who(other).includes(w)))continue
     if(interaction.daily.actions.includes(other.type))check(it.t1<=other.t0||other.t1<=it.t0,'Overlapping actions in '+shot.id)
     if(['handoff','eat'].includes(other.type))check(false,'Conflicting hands in '+shot.id)
    }
   }
   for(const player of shot.players){
    const link=transition.connect(player,shot,here,who)
    if(!link)continue
    player.actionTransition=link
    if(link.partner)here.push({id:'walk_look_'+player.who,type:'look',who:player.who,keys:[[0,link.partner]],automatic:true})
   }
   if(here.length)shot.interactions=here
  }
 }
 for(const tr of Object.values(tracks))tr.frames=count
 director.plan(ep,shots,(a,f)=>a.loco?locomotion.sample(a.loco,f):sample(a.tracks,0))
 for(const [i,shot] of shots.entries()){
  const timing=ep.shots[i].speechTiming??ep.speechTiming??false
  check(typeof timing==='boolean','speechTiming must be boolean')
  const speaker=shot.players.find(p=>p.who===shot.performance?.speaker)
  if(timing&&speaker&&shot.performance.auto&&!shot.performance.inner&&nuance.canEmote(speaker,shot))shot.speechTiming=true
 }
 emotion.prepare(ep,shots,sample)
 require('./animation/fabric.cjs').prepare(ep,shots,sample,posesAt)
 require('./animation/film.cjs').prepare(ep,shots)
 return {shots,count,size:ep.size}
}
function pose(shot,t,actor=shot.players[0]){
 return {...base,...sample(shot.camera,t),...sample(actor.tracks,t)}
}
function state(shot,f,voices){
 const t=(f-shot.at)/30
 const timing=speech.line(shot,voices)
 const layers=shot.texts.filter(l=>t>=l.t0&&t<l.t1)
 const playing=voices.filter(c=>f>=c.first&&f<c.first+c.levels.length)
 const active=shot.performance?.duration&&playing.length>1&&playing.some(c=>c.first===shot.at)
  ?playing.filter(c=>c.first>=shot.at):playing
 for(const clip of active)if(clip.caption)layers.push({style:'caption',text:clip.caption})
 const actors=shot.players.map(actor=>{
  const still=shot.performance?.speaker===actor.who&&shot.performance.events?.find(e=>e.channels.still)
  const elapsed=still?t-still.start-still.attack:-1
  const paused=elapsed>=0&&elapsed<.8
  const ease=x=>x*x*(3-2*x)
  const hold=still?still.start+still.attack+.4:0
  const weight=still?ease(Math.max(0,Math.min(1,(elapsed+.25)/.25,(1.05-elapsed)/.25))):0
  const poseTime=t+(hold-t)*weight
  const blink=paused?Math.min(1,Math.abs(elapsed-.4)/.075):null
  return sampleActor(poseTime)
  function sampleActor(t){
  const q=pose(shot,t,actor)
  const key=x=>{const {move,yaw,turn,ears,shock,dist,height,gaze,mood,lookUp}=pose(shot,x,actor)
   return [x,move,yaw,turn,ears,shock,dist,height,gaze,mood,lookUp]}
  let part=null,voice=-10,mouth=null
  for(const clip of active)if(clip.lip!==false&&clip.who===actor.who){
   voice=clip.start-shot.at/30
   const frame=f-clip.first,viseme=clip.mouth?.[frame]
   const level=viseme?.part??clip.levels[frame]
   if(level!=null&&(part==null||level>part)){part=level;mouth=viseme??null}
  }
  const idleSeed=nuance.conversationSeed(actor,shot)
  const emotion=nuance.listen(actor.expression?.[f-shot.at],actor,shot,f,voices,p=>p.loco?locomotion.sample(p.loco,f):sample(p.tracks,t),idleSeed,timing)
  const inner=(emotion||shot.copier?.who===actor.who||shot.conference?.presentation?.host.who===actor.who||shot.conference?.seats.some(s=>s.who===actor.who)||shot.workstation?.occupied&&shot.workstation.who===actor.who)&&part==null&&active.some(c=>c.who===actor.who&&c.lip===false)
  const xy=sample(actor.tracks,t)
  const loco=actor.loco?locomotion.sample(actor.loco,f):null
  if(loco){xy.x=loco.x;xy.z=loco.z}
  const link=actor.actionTransition,transitionPose=link&&transition.sample(link,f/30)
  const pos=k=>sample(actor.tracks,k)
  const prev=pos(t-.12),next=pos(t+.12)
  return {emotion,...(idleSeed!=null?{idleSeed}:{}),fabric:actor.fabric?.[f-shot.at],...(actor.secondary?{secondary:actor.secondary[f-shot.at]}:{}),poseTime:t,motion:shot.motion==="spring"?acting(actor,shot.end-shot.at,Math.round(t*30),sample,posesAt,idleSeed!=null?shot.at:0):null,who:actor.who,x:xy.x,z:xy.z,weights:posesAt(actor.tracks.pose,t),voice,keys:[key(t-.12),key(t),key(t+.12)],
   loco,...(transitionPose?{actionTransition:transitionPose,manualGaze:!!(actor.tracks.gaze||actor.tracks.lookUp)}:{}),...(loco&&actor.tracks.turn?{manualTurn:true}:{}),carry:actor.carry,speaking:part!=null,...(actor.naturalMotion?{naturalMotion:true}:{}),...(actor.gazeActing?{gazeActing:true,manualGaze:actor.manualGaze,manualTurn:actor.manualTurn}:{}) ,
   inPlace:!loco&&!actor.tracks.move&&![actor.tracks.x,actor.tracks.z].some(a=>a?.length>1),
   travel:Math.hypot((next.x??0)-(prev.x??0),(next.z??0)-(prev.z??0)),
   rig:{mouth,part:inner?0:part??q.part,blink:blink??(emotion?.weight>0?(1-q.closed)*emotion.blink:eyelid(f/30,actor.who,actor.seed,q.closed)),dist:q.dist}}
  }
 })
 const fx=shot.fx.filter(e=>t>=e.t0&&t<e.t1).map(e=>({...e,...sample(e.tracks,t)}))
 // A wall clock reads its start time plus the episode clock, so it keeps running across cuts.
 const props=shot.props.map(p=>({type:p.type,monitor:p.monitor,...p.init,...sample(p.tracks,t),...(p.type==='wall_clock'?{time:p.init.time+f/30}:{}),...(p.clock?{clock:p.clock}:{})}))
 const camera={dist:base.dist,height:base.height,...sample(shot.camera,t)}
 if(shot.follow){const [x,z]=locomotion.follow(shot.follow,f);camera.x=x+(camera.x??0);camera.z=z+(camera.z??0)}
 if(shot.copier)copierPlan.apply(shot,actors,f)
 if(shot.conference)conferencePlan.apply(shot,actors,voices,f)
 if(shot.meal)dining.apply(shot,actors,voices,f)
 if(shot.workstation?.occupied){
  const {who,start}=shot.workstation,p=shot.players.findIndex(a=>a.who===who)
  const actor=actors[p],tracks=shot.players[p].tracks
  const frame=f-Math.round(start*30)
  const path=shot.workstation.visit?deskVisit.approach(who,frame):null
  const phase=shot.workstation.coffee?workstation.coffeePhase(frame):shot.workstation.call?workstation.callPhase(frame):workstation.sample(path?(frame-deskVisit.lead)/30:f/30-start)
  if(phase.coffee)phase.coffee.mouthFree=!actor.speaking&&!tracks.part&&!active.some(c=>c.who===who&&c.lip===false)
  if((phase.call||phase.coffee)&&!actor.speaking&&!tracks.part)actor.rig.part=0
  actor.work={...shot.workstation,phase,manual:Object.keys(tracks),path}
  if(path){
   const {x,z,yaw,fit}=shot.workstation,a=yaw*Math.PI/180
   actor.x=x+(path.x*Math.cos(a)+path.z*Math.sin(a))*fit.scale
   actor.z=z+(path.z*Math.cos(a)-path.x*Math.sin(a))*fit.scale
  }
  actor.manualGaze=!!(tracks.gaze||tracks.lookUp)
  actor.manualTurn=!!tracks.turn
 }
 if(shot.performance)perform(shot,actors,camera,active,t,f,timing)
 if(shot.director)camera.director=director.sample(shot.director,t,f/30)
 if(shot.film)camera.film=shot.film[f-shot.at]
 const streams=actors.filter(a=>a.emotion?.wet>0&&!shot.interactions?.some(it=>it.type==='tear'&&it.who===a.who))
   .map(a=>({type:'well',who:a.who,amount:a.emotion.wet,drop:a.emotion.drop,since:a.emotion.since}))
 const desk=shot.workstation
 // A straight-on camera sees the back of the display. Leave keyed angles,
 // authored director orbits and multi-actor compositions alone.
 if(desk?.occupied&&camera.orbit==null){
  const d=camera.director
  if(!d)camera.orbit=desk.yaw-52
  else if(d.mode==='push'&&d.subject===desk.who&&d.orbit==null)d.orbit=desk.yaw-52
 }
 if(shot.copier&&camera.orbit==null&&!camera.director)camera.orbit=shot.copier.yaw-87
 const extra=shot.interactions||streams.length||desk||shot.meal||shot.conference||shot.copier?{...shot.copier?{copier:shot.copier}:{},...shot.conference?{conference:shot.conference}:{},...shot.meal?{meal:shot.meal}:{},...desk?{workstation:desk}:{},interactions:[...shot.interactions??[],...streams],clock:f/30}:{}
 return {t,layers,fx,project:{...actors[0],...extra,actors,props,storySet:shot.storySet,furLight:shot.furLight,environment:weather.sample(shot.environment,f,shot.at),safeCaptions:shot.safeCaptions,cinema:shot.cinema,design:shot.design,set:shot.set,gesture:shot.gesture,bagMove:shot.bagMove,camera,duration:shot.dur,fluff:shot.fluff,warmth:shot.warmth}}
}
module.exports={compile,state,pose,furLight}
