const original=require('../../episodes/ep01.json')
const {compile}=require('../timeline.cjs')
const cast={'모찌':'mochi','콩이':'kongi','부장':'bear','상무':'turtle','단비':'otter','박 과장':'fox'}
const moods={'놀람':[-.64,.01,.4],'기대':[.38,.08,.1],'행복':[.96,0,.06],'짜증':[-.85,.32,.53],'직장인 현타':[-.77,.42,.66],'부장님 등장':[.22,0,0],'억지 미소':[.19,.24,.46],'절망':[-1,.42,.82],'야근 피로':[-.9,.5,.76],'폭소':[1,0,.1],'당황':[-.66,.02,.58],'서류':[.49,0,0]}
const special={'부장님 등장':'bear','서류':'bear','야근 피로':'mochi'}
function emotion(l){
 let e=l.emotion
 if(e&&(!Object.hasOwn(moods,e)||special[e]&&special[e]!==cast[l.who]))throw Error('감정 또는 배역 확인 '+e+' '+l.who)
 const bad=/야근|망했|힘들|싫어|안 돼|못 해|짜증|큰일|왜 없|취소|또 일|죽겠|피곤|하필/.test(l.text)
 if(bad&&(!e||e==='행복'||e==='기대'))return '직장인 현타'
 return e||(/서류|간단한 건데/.test(l.text)&&l.who==='부장'?'서류':/헉|뭐라고|네\?/.test(l.text)?'당황':/좋아|드디어|신난/.test(l.text)?'행복':'기대')
}
const tagNames=new RegExp(Object.keys(require('./voice-tags.json').tags).join('|'),'g')
function caption(l){
 l={...l,text:l.text.replace(tagNames,'').replace(/ +/g,' ').trim()}
 let rows=l.text.split('/')
 const len=s=>s.replace(/[{}<>\[\]《》『』【】]/g,'').length
 if(rows.length===1&&len(l.text)>14){
  const points=[...l.text.matchAll(/\s+/g)].map(m=>m.index).filter(i=>!/[<{\[《『【][^>}\]》』】]*$/.test(l.text.slice(0,i)))
  const at=points.sort((a,b)=>Math.abs(a-l.text.length/2)-Math.abs(b-l.text.length/2))[0]
  if(at)rows=[l.text.slice(0,at),l.text.slice(at).trim()]
 }
 if(rows.length>2||rows.some(r=>!r.trim()||len(r)>20))throw Error('한 줄 20자 이내, 두 줄까지 나눠 주세요. '+l.text)
 return rows.map(r=>/[<{\[《『【]/.test(r)?r:l.who==='부장'?'<'+r+'>':l.who==='콩이'?'['+r+']':l.who==='상무'?'《'+r+'》':l.who==='단비'?'『'+r+'』':l.who==='박 과장'?'【'+r+'】':r).join('/')
}
function validate(s){
 if(typeof s.title!=='string'||!s.title.trim()||!Number.isInteger(s.episode)||s.episode<1||!Array.isArray(s.lines)||!s.lines.length||s.lines.length>40||!(s.seconds>0&&s.seconds<=180))throw Error('title, episode, seconds, lines 확인')
 for(const l of s.lines){
  if(!Object.hasOwn(cast,l.who)||typeof l.text!=='string'||(l.inner!=null&&typeof l.inner!=='boolean'))throw Error('배역 또는 대사 확인 '+JSON.stringify(l))
  if(l.set&&![...Object.keys(require('../workplace.json')),'cafe','lobby','holiday','office_dusk','office_night'].includes(l.set))throw Error('장소 확인 '+l.set)
  if(l.framing&&!(s.studioVersion===10&&l.framing==='clock')&&!Object.hasOwn(require('./direct6.cjs').frames,l.framing))throw Error('구도 확인 '+l.framing)
  if((l.framing==='pair'||l.with!=null)&&(!Object.hasOwn(cast,l.with)||l.with===l.who))throw Error('함께 나올 배우를 확인하세요')
  emotion(l);caption(l)
 }
}
function layout(s,lines){
 validate(s)
 if(s.direction==='winter')return require('./winter.cjs')(s,lines,caption)
 if(s.direction==='leave')return require('./leave.cjs')(s,lines,caption,cast)
 const ep={...original,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.55},safeCaptions:true}
 const specs=lines.map((l,i)=>{
  const who=cast[l.who],e=emotion(l),last=i===lines.length-1
  const scene=(l.framing||l.with)?'solo':({'부장님 등장':'shadow','서류':'papers','야근 피로':'night'})[e]||
   (who==='kongi'?'kongi':who==='bear'?(e==='폭소'?'smile':'solo'):e==='행복'?'chicken':e==='당황'?'freeze':i===0?'wait':'solo')
  const lead=scene==='shadow' ? 1.33 : !i ? .83 : scene==='night' ? .94 : .44
  const tail=(last?1.85:.42)+(scene==='papers'?1.1:0)
  return {who,e,scene,last,lead,min:Math.ceil(30*Math.max((scene==='papers'?3.1:scene==='shadow'?2.65:i?1.8:2.8)+(last?1.5:0),lead+l.duration+tail))}
 })
 let extra=Math.max(0,Math.round(30*s.seconds)-specs.reduce((n,r)=>n+r.min,0)),frame=0
 const label='EP.'+String(s.episode).padStart(2,'0')+' '+s.title
 for(const [i,l] of lines.entries()){
  const {who,e,scene,last,lead,min}=specs[i]
  const pad=Math.min(45,Math.round(extra/(lines.length-i)));extra-=pad
  const start=frame/30,dur=(min+pad)/30
  frame+=min+pad
  const voiceAt=Math.round((lead+pad/75)*30)/30
  const shot=structuredClone(original.shots.find(a=>a.id===scene)||original.shots[0])
  const scale=dur/shot.dur
  Object.assign(shot,{start,dur,id:'s'+(i+1)+'_'+scene,texts:[],emotion:e})
  if(l.set)shot.set=l.set
  if((l.film??s.film)!=null)shot.film=l.film??s.film
  if(l.environment!=null)shot.environment=l.environment
  if(l.windKeys!=null)shot.windKeys=l.windKeys
  const add=(style,text,t0,t1)=>shot.texts.push({style,text,t0,t1})
  const cue=(name,t,gain=.77)=>ep.sfx.push({file:name+'.wav',t:start+t,gain})
  const end=last?dur-1.5:dur
  if(!i)add('title','동물주식회사 EP.'+String(s.episode).padStart(2,'0')+'/{'+s.title+'}',0,Math.min(2,end))
  if(l.inner&&(!i?end>2.2:true))add('clock','(속마음)',i?0:2,end)
  if(last){add('title','동물주식회사/{'+label+' · 끝}',end,dur);cue(scene==='night'?'sad-trombone':'ding',dur-1.8,.68)}
  shot.props=shot.props.filter(p=>!['chicken_bucket','drumstick_walker'].includes(p.type))
  for(const group of [shot.camera,...shot.actors,...shot.props,...shot.fx]){
   for(const k of group.keys||[])k[0]=Math.min(dur,k[0]*scale)
  }
  const [mood,closed,ears]=moods[e]
  if(scene==='solo'||scene==='wait'||scene==='kongi'){
   const desk=scene==='wait',small=who==='kongi',boss=who==='bear'
   const pose=desk?'sit_desk':e==='폭소'?'laugh':['절망','직장인 현타'].includes(e)?'slump':['당황','억지 미소'].includes(e)?'freeze':'stand'
   const dist=desk?9:small?6.2:boss?9:7.4
   shot.props=desk?shot.props:[]
   shot.camera.keys=[[0,{x:0,height:desk?2.07:small?1.67:boss?2.55:2,dist,focusZ:.75,aperture:1.14}],[dur,{dist:dist*.92}]]
   shot.actors=[{who,keys:[[0,{x:0,z:0,part:0,pose,mood,closed,ears,turn:small?-13:9,tilt:3,gaze:small?-.55:.32,lookUp:small?.38:.08,shock:e==='당황'?.75:0}],[dur*.36,{tilt:-5,turn:small?-6:4,lift:.035,ears:ears*.6}],[dur*.76,{tilt:1,lift:-.02,gaze:0,ears,closed:Math.min(.78,closed+.09)}]]}]
  }
  if(l.framing||l.with){
   const player=shot.actors[0],pair=!!l.with
   const scale={mochi:1,bear:1.25,kongi:.82,turtle:1.1,otter:.88,fox:1.05}
   const a=scale[who],other=cast[l.with],b=pair?scale[other]:a
   const distance=pair?5.24*(a+b):a*(l.framing==='portrait'?6.36:10.7)
   shot.camera.keys=[[0,{x:0,height:1.96*Math.max(a,b),dist:distance,focusZ:.64,aperture:.6}],[dur,{dist:distance*.957}]]
   if(pair){
    const offset=.79*(a+b)/2
    Object.assign(player.keys[0][1],{x:-offset,yaw:12,gaze:.42,lookUp:b-a})
    shot.actors.push({who:other,keys:[[0,{x:offset,z:-.26,yaw:-16,part:0,turn:-5,gaze:-.47,lookUp:a-b,mood:.02,tilt:0}],[dur*.66,{tilt:-5,closed:.12}],[dur*.91,{turn:-13,closed:0,tilt:3,mood:-.28}]]})
   }
  }
  if(scene==='papers'){
   const offset=end-3.02
   for(const g of [...shot.props.filter(p=>p.type==='papers'),...shot.fx])for(const k of g.keys)if(k[0])k[0]=k[0]/scale+offset
   shot.props.filter(p=>p.type==='papers').forEach((p,j)=>cue('stack-hit',p.keys.at(-1)[0],.72+.14*j))
  }
  if(scene==='shadow'){
   cue('stinger',.46)
   const keys=shot.actors[0].keys
   for(const k of keys){
    const t=k[0]/scale
    k[0]=t<1.34?t*voiceAt/1.34:t<=2.26?voiceAt+t-1.34:dur
   }
  }
  if(scene==='freeze')cue('ice',0)
  if(scene==='kongi')cue('boing',.02,.55)
  if(scene==='chicken')cue('ding',.62*scale,.58)
  if(scene==='night'&&l.notify&&(i||end>2.5)){add('notify',l.notify,i?.22:2,Math.min(end,i?3.15:5));shot.texts.at(-1).icon='✉';cue('notify',.22)}
  if(shot.transition==='whip')cue('whoosh',0,.45)
  for(const a of shot.actors)for(const [,k] of a.keys)if('part' in k)k.part=0
  ep.shots.push(shot)
  ep.voices.push({who,start:start+voiceAt,caption:caption(l),spoken:l.spoken,file:l.file,lip:!l.inner,inner:!!l.inner,gain:.91})
 }
 compile(ep)
 return ep
}
function direct(s,lines,envelopes,version=7.1){
 // V10 integrated direction is opt-in per script; every other script keeps its path below unchanged.
 if(s.studioVersion!=null){
  if(s.studioVersion!==10)throw Error('studioVersion는 10만 지원합니다.')
  return require('./studio10.cjs').direct10(s,lines,envelopes,version,{caption,emotion,cast})
 }
 if(s.direction==='mic')return require('./mic.cjs')(s,lines,caption,cast)
 if(s.direction==='dinner')return require('./dinner.cjs')(s,lines,caption,cast)
 if(s.direction==='manitto')return require('./manitto.cjs')(s,lines,caption,cast)
 if(s.direction==='latte')return require('./latte.cjs')(s,lines,caption,cast,envelopes)
 if(s.direction==='onboard')return require('./onboard.cjs')(s,lines,caption,cast)
 if(s.direction==='report')return require('./report.cjs')(s,lines,caption,cast)
 const ep=layout(s,lines)
 if(version===8)require('./cadence.cjs').retime(ep,s,lines)
 require('./direct6.cjs').direct6(ep,s,lines,envelopes,version)
 compile(ep)
 return ep
}
module.exports={validate,direct,direct7:(s,l,a)=>direct(s,l,a,7),emotion,caption,moods}
