const {planGestures}=require('./gestures.cjs')
const frames={wide:'전신 와이드',knee:'무릎 위',bust:'상반신',portrait:'얼굴 클로즈업',shoulder:'어깨 너머',pair:'두 명 구도',low:'낮은 앵글',high:'높은 앵글'}

const scale={mochi:1,bear:1.27,kongi:.81,turtle:1.1,otter:.88,fox:1.05}
function camera(s,l,shot,v,i,previous){
 const manual=l.camera??s.camera
 const opt=l.framing??s.framing
 const speaker=shot.actors.find(a=>a.who===v.who),listener=shot.actors.find(a=>a!==speaker)
 const surprise=['당황','놀람'].includes(shot.emotion)||/[!?]{2}/.test(l.text)
 const sad=['직장인 현타','절망','야근 피로'].includes(shot.emotion)
 const custom=!!shot.framing
 const change=s.direction==='winter'&&custom
 let key=opt||(!i?'wide':listener?(i%2?'pair':'shoulder'):sad?'high':surprise?'portrait':l.duration>=3?'bust':shot.emotion==='행복'?'low':'knee')
 if(!frames[key])throw Error('Unknown framing '+key)
 if(manual===false){shot.framing=shot.framing||'기본';return}
 const forced=manual&&typeof manual==='object'&&('keys' in manual||'dist' in manual||'height' in manual||'eyeY' in manual||'x' in manual)
 let name=forced?(opt?frames[key]:'직접 지정'):change&&!opt?shot.framing:frames[key]
 if(previous.length>=2&&previous.slice(-2).every(n=>n===name)){
  if(opt&&!forced)throw Error('같은 구도를 세 번 연속 지정했습니다. '+shot.id)
  if(!forced){key=key==='bust'?'knee':'bust';name=frames[key]}
 }
 const keep=change&&!opt&&shot.framing===name
 shot.framing=name
 shot.handheld=manual?.handheld??l.handheld??s.handheld??false
 if(forced){
  const {handheld,...params}=manual
  shot.camera={keys:manual.keys??[[0,{...shot.camera.keys[0][1],...params}]]}
  return
 }
 const dur=shot.dur,lead=v.start-shot.start
 const entrance=shot.id.endsWith('_shadow'),desk=shot.props.some(p=>p.type==='desk')
 const size=scale[v.who],base=shot.camera.keys[0][1]
 if(!keep){
  const two=listener&&['pair','shoulder','wide'].includes(key)
  const dist=two?Math.max(10.3,base.dist)+(key==='wide'?1.18:0):({wide:12.1,knee:8.92,bust:7.36,portrait:6.66,high:8.53,low:8.55,pair:10,shoulder:8.36})[key]*size
  const height=two?2.04:(desk?1.95:key==='wide'?1.81:2.01)*size
  const x=two||desk?0:speaker.keys[0][1].x??0
  const first={...base,x,dist:desk&&key!=='wide'?Math.max(base.dist,dist):dist,height,eyeY:key==='low'?.44:key==='high'?3.16*size:1.59}
  if(key==='shoulder'&&listener){
   first.x=(speaker.keys.at(-1)[1].x??speaker.keys[0][1].x)*.47
   first.height=2.21; first.focusZ=entrance?-1.6:(speaker.keys[0][1].z??0)+.66;first.aperture=.53
   shot.shoulder=listener.who
  }
  const finish=sad?1.105:l.duration>=3?.856:.943
  shot.camera.keys=[[0,first],[dur,{dist:first.dist*finish,x:first.x+(i%2?.064:-.064)}]]
  if(entrance)shot.camera.keys[1][1].dist=Math.max(9.52,shot.camera.keys[1][1].dist)
 }
 if(surprise){
  const at=Math.max(.06,Math.min(dur-.26,lead+.14))
  const keys=shot.camera.keys,from=keys[0][1].dist
  const target=from*(keep?.875:.87)
  shot.camera.keys=[keys[0],[at,{dist:from}],[at+.2,{dist:target}],...keys.slice(1).filter(([t])=>t>at+.22)]
  if(!keep)shot.camera.keys.at(-1)[1].dist=target*1.04
 }else if(keep&&l.duration>=3){
  const end=shot.camera.keys.at(-1)[1]
  end.dist=Math.min(end.dist??base.dist,base.dist*.922)
 }
}
function direct6(ep,s,lines,envelopes,version=7.1){
 ep.version=version
 const previous=[]
 for(const [i,shot] of ep.shots.entries()){
  const l=lines[i],v=ep.voices[i]
  const listener=shot.actors.find(a=>a.who!==v.who)
  const mode=l.reaction??s.reaction

  camera(s,l,shot,v,i,previous)
  previous.push(shot.framing)
  if(!listener||mode===false||l.inner||!(l.duration>2.5||/\?!|!\?|서류|야근|반전/.test(l.text)||shot.emotion==='서류'))continue
  // Replace a window of existing pictures. No silence, no audio splice.
  const end=Math.floor(Math.min(s.seconds,v.start+l.duration-.075,shot.start+shot.dur)*30)
  const len=Math.min(26,Math.max(15,Math.round(l.duration*7.5)),end-Math.ceil((v.start+.23)*30))
  if(len<15)continue
  const expression=/야근|서류/.test(l.text)?'직장인 현타':shot.emotion==='폭소'?'눈 굴리기':shot.emotion==='기대'?'억지 미소':'당황'
  shot.reaction={start:(end-len)/30,end:end/30,who:listener.who,expression}
  const sound=mode?.sfx??s.reactionSfx
  if(sound){
   const pop=sound==='boing'||(sound===true&&expression==='당황')
   ep.sfx.push({file:pop?'boing.wav':'sweat.wav',t:shot.reaction.start,gain:.34})
  }
 }
 return planGestures(ep,s,lines,envelopes)
}
module.exports={direct6,frames}
