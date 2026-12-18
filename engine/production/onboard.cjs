// EP.08 「먼저 들어가 보겠습니다」: 단비's first day. Introductions at 17:57, everyone waits for the 부장 at 17:59,
// 단비 leaves at 18:00 sharp, the 부장 waves her off, mochi watches the elevator close, then stays to write her training doc.
// Each row: id, framing label, minimum length, voice lead, camera start/end distance, look height, review preview.
module.exports=(s,lines,caption,cast)=>{
 const ep={version:8,pacing:'8.1',design:'v4',fps:30,size:[1080,1920],seed:s.seed,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.36},score:'onboard'}
 const layout=[
 ['intro','투 숏 · 신입 소개',2.4,.7,11.4,10.6,2.15,.6],
 ['hello','단비 미디엄 · 인사',1.6,.25,6.9,6.3,1.85,.55],
 ['kongi','콩이 클로즈업',1.6,.2,6.4,5.9,1.55,.55],
 ['wait','모찌 책상 · 눈치',1.6,.3,8.9,7.8,2.18,.55],
 ['leave','단비 · 6시 정각',1.6,.95,7.4,6.6,1.9,.6],
 ['wave','부장 · 엉거주춤 배웅',2.2,.3,10.6,9.8,2.2,.55],
 ['lift','엘리베이터 · 모찌 시점',2.0,.38,9.6,8.8,1.9,.62],
 ['stay','투 숏 · 남아서',1.6,.5,10.4,9.4,2.2,.6]]
 const tails=[.12,.12,.12,.12,.15,.12,.12,.5]
 let f=0,last=0
 const m='mochi',b='bear',k='kongi',d='otter'
 const shared={style:'onboard'}
 layout.forEach(([id,framing,len,lead,d1,d2,height,preview],i)=>{
  const l=lines[i],who=cast[l.who]
  const frames=Math.max(Math.round(len*30),Math.ceil((lead+l.duration+tails[i])*30))
  const dur=frames/30,start=f/30,at=start+Math.round(lead*30)/30;f+=frames
  const actors=[],fx=[],texts=[],props=[],events=[],listeners={}
  const cam={keys:[[0,{height,eyeY:height,dist:d1,x:0,focusZ:.68,aperture:.42,exposure:1.03}],[dur,{dist:d2}]]}
  const add=(w,x,z,yaw,mood,...keys)=>{
   const first={x,z,yaw,mood,pose:'stand',part:0,ears:.1,turn:0,gaze:0,shock:0,closed:0,lookUp:0}
   if(keys[0]?.[0]===0)Object.assign(first,keys.shift()[1])
   actors.push({who:w,keys:[[0,first],...keys]})
  }
  function beat(w,name,start,length,channels){
   const a=w===who?events:(listeners[w]??=[])
   a.push({name,variant:name,label:name,start,length,attack:Math.min(.29,length/2),channels})
  }
  const cue=(file,t,gain=.37)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const card=(text,t0,t1,o={})=>texts.push({...shared,text,t0:Math.max(0,t0),t1:Math.min(dur,t1),...o})
  const clock=(time,o={})=>card('clock',0,dur,{times:[[0,time]],...o})
  const voiceEnd=lead+l.duration
  if(id==='intro'){
   add(b,-.8,0,18,.8,[.5,{turn:8}],[1.6,{tilt:-3}])
   add(d,.85,.15,-12,.1,[.4,{closed:.2}],[dur,{closed:.25}])
   props.push({type:'desk',x:-2.3,z:-1.7,yaw:20},{type:'desk',x:2.3,z:-1.8,yaw:-20})
   beat(b,'소개',.35,Math.max(1.4,dur-.5),{palm:.8,bounce:.25,smile:.6})
   beat(d,'꾸벅',lead+.6,1,{nod:.45})
   card('title',0,Math.min(2.4,dur),{top:'동물주식회사   EP.08     ·     신입 첫 출근',main:'🦦 먼저 들어가 보겠습니다'});clock('17:57');cue('ding',.1,.26)
  }else if(id==='hello'){
   add(d,0,0,0,.3,[.3,{closed:.18}],[voiceEnd*.55,{lookUp:-.3,closed:.4}],[Math.min(dur,voiceEnd*.55+.5),{lookUp:0,closed:.25}])
   beat(d,'인사',voiceEnd*.5,Math.max(.8,dur-voiceEnd*.5-.1),{nod:.95,down:.4})
   card('name',.35,dur,{label:'단비',sub:'신입 · 입사 1일 차',color:'#ffb36b',bg:'#4a2a14e8'})
  }else if(id==='kongi'){
   add(k,0,0,-6,1,[.3,{lookUp:.35,shock:.25}],[1.2,{tilt:6,shock:.1}],[dur,{lookUp:.2}])
   beat(k,'신남',.15,Math.max(1,dur-.3),{perk:1,bounce:.7,smile:1})
   cue('boing',.08,.2)
  }else if(id==='wait'){
   add(m,0,0,0,-.4,[0,{pose:'sit_desk',closed:.3,gaze:-.45,lookUp:-.3,turn:-12}],[1,{gaze:.4,turn:10}],[2,{gaze:-.4,turn:-10}],[dur,{gaze:.3}])
   props.push({type:'desk',z:.75})
   beat(m,'눈치',.2,Math.max(1,dur-.3),{droopEar:.7,glance:.8})
   card('inner',0,dur);clock('17:59');cue('tick',.15,.4);cue('tick',1.15,.4)
  }else if(id==='leave'){
   // the clock flips to 18:00 and rings in the silence; she answers it, then turns to go
   add(d,0,.1,0,.15,[.35,{lookUp:.25,gaze:.3}],[.75,{lookUp:0,gaze:0}],[Math.max(.9,voiceEnd-.25),{yaw:0}],[dur,{yaw:55,closed:.2}])
   props.push({type:'desk',z:.85,monitor:false})
   beat(d,'칼퇴',lead,Math.max(.9,l.duration),{nod:.35,smile:.3})
   card('clock',0,dur,{big:true,ring:true,times:[[0,'17:59'],[.3,'18:00']]})
   cue('tick',.3,.45)
   ep.onboard={breeze:start+voiceEnd}
  }else if(id==='wave'){
   // 부장 in front, 단비 strolling out behind him, tumbler in hand
   add(b,-.75,.55,30,.35,[.2,{shock:.45,lookUp:-.1}],[dur,{shock:.3,closed:.2}])
   add(d,.1,-1.5,80,.3,[.05,{pose:'walk'}],[dur,{x:3.1,z:-1.6,pose:'walk'}])
   beat(b,'배웅',.15,Math.max(1.2,dur-.3),{wave:.55,recoil:.3,widen:.5})
  }else if(id==='lift'){
   // what mochi sees: 단비 inside the elevator, waving while the doors slide shut
   props.push({type:'elevator',z:-1,n:100,keys:[[Math.max(.1,dur-1.3),{n:100}],[dur-.1,{n:0}]]})
   add(d,0,-2.35,0,.45,[.2,{closed:.2}])
   beat(d,'손 인사',.15,Math.max(1,dur-.5),{wave:1})
   card('inner',0,dur);cue('ding',.05,.35)
  }else{
   // the 부장 turns back to mochi; a stack of papers lands on the desk with "교육 자료 좀"
   add(m,.55,.2,-14,-.2,[0,{pose:'sit_desk'}],[voiceEnd-.2,{shock:0}],[voiceEnd+.1,{shock:.6,mood:-.9}],[dur,{closed:.45,mood:-.95}])
   add(b,-1,-.7,22,.75,[.4,{turn:10}],[dur,{closed:.6}])
   props.push({type:'desk',x:.55,z:.95},{type:'papers',x:1.05,z:.9,n:22,keys:[[0,{y:14}],[Math.max(.1,voiceEnd-.35),{y:14}],[voiceEnd-.1,{y:.854}]]})
   beat(b,'툭',lead,Math.max(1,l.duration),{beatHand:.6,smile:.5})
   beat(m,'귀 처짐',voiceEnd,Math.max(.5,dur-voiceEnd-.05),{droopEar:1,slump:.7})
   clock('18:01');cue('stack-hit',voiceEnd-.1,.4)
  }
  ep.shots.push({id:'ob_'+id,scene:i+1,start,dur,set:'office_dusk',gesture:'ob_'+id,framing,emotion:l.emotion,preview,actors,props,fx,texts,camera:cam,transition:'cut',
   performance:{speaker:who,inner:!!l.inner,enabled:true,seed:(s.seed??808)+i,revision:71,auto:false,level:'normal',duration:l.duration,events,listeners,names:events.map(e=>e.name),accentCount:0}})
  l.gapBefore=i?+(at-last).toFixed(4):null;last=at+l.duration
  ep.voices.push({who,file:l.file,caption:caption(l),spoken:l.mouthText||l.spoken,tags:l.tags||[],lip:!l.inner,inner:!!l.inner,gain:1,start:at})
 })
 // Night tag without dialogue: mochi alone writing the training doc whose rule two is "퇴근은 6시 정각".
 const dur=4.6,start=f/30
 ep.shots.push({id:'ob_night',scene:9,start,dur,set:'office_night',gesture:'ob_night',framing:'밤 · 혼자 남은 모찌',emotion:'야근 피로',preview:.4,
  actors:[{who:m,keys:[[0,{x:0,z:0,yaw:0,pose:'sit_desk',mood:-.8,part:0,ears:.1,turn:-10,gaze:-.3,shock:0,closed:.35,lookUp:-.5}],[2.2,{turn:-4,closed:.45}]]}],
  props:[{type:'desk',z:.75},{type:'papers',x:.93,y:.854,z:.56,n:22,scale:.7}],fx:[],
  texts:[{...shared,text:'clock',t0:0,t1:dur-1.4,times:[[0,'21:30']],night:true},{...shared,text:'doc',t0:.5,t1:dur-1.3,y:1560},{...shared,text:'end',t0:dur-1.45,t1:dur,main:'EP.08    먼저 들어가 보겠습니다    ·    끝',emoji:'🦦🥤'}],
  camera:{keys:[[0,{height:2.05,eyeY:1.3,dist:8.4,x:0,focusZ:.64,aperture:1.25,exposure:1.12}],[dur,{dist:7.7}]]},transition:'cut',
  performance:{speaker:m,inner:false,enabled:true,seed:(s.seed??808)+8,revision:71,auto:false,level:'normal',duration:dur,events:[{name:'타자',variant:'타자',label:'타자',start:.3,length:2.4,attack:.29,channels:{beatHand:.5,slump:.5,droopEar:.8}}],listeners:{},names:['타자'],accentCount:0}})
 ep.sfx.push({file:'sad-trombone.wav',t:start+1.55,gain:.26})
 return ep
}
