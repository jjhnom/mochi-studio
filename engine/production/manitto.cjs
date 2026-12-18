// EP.06 「마니또는 부장님」: eight shots in the office at dusk, ending on a rain of slips that all say 부장님.
// Each row: id, framing label, minimum length, voice lead, camera start/end distance, look height, review preview.
module.exports=(s,lines,caption,cast)=>{
 const ep={version:8,pacing:'8.1',design:'v4',fps:30,size:[1080,1920],seed:s.seed,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.36},score:'manitto'}
 const layout=[
 ['box','로우 앵글 · 뽑기 통',3.2,.7,10.4,9.4,2.3,.62],
 ['slip','쪽지 클로즈업',2.6,.3,7.6,6.9,1.95,.7],
 ['ask','투 숏',2.4,.3,12.6,12,2.05,.55],
 ['cheap','부장 미디엄',2.2,.25,9.4,8.6,2.45,.5],
 ['kongi','콩이 클로즈업',2.4,.85,6.4,5.9,1.55,.55],
 ['both','마주 보기',1.6,.15,10.8,10.2,1.85,.5],
 ['two','부장 흐뭇',2.4,.25,9.6,8.9,2.4,.55],
 ['reveal','와이드 · 쪽지 비',4.6,1.05,13.2,11.6,1.95,.42]]
 const tails=[.14,.14,.12,.12,.12,.12,.14,2.6]
 let f=0,last=0
 const m='mochi',b='bear',k='kongi'
 const tree={type:'xmas_tree',x:-2.35,z:-1.9,scale:1.25}
 layout.forEach(([id,framing,len,lead,d1,d2,height,preview],i)=>{
  const l=lines[i],who=cast[l.who]
  const frames=Math.max(Math.round(len*30),Math.ceil((lead+l.duration+tails[i])*30))
  const dur=frames/30,start=f/30,at=start+Math.round(lead*30)/30;f+=frames
  const actors=[],fx=[],texts=[],props=[],events=[],listeners={}
  const cam={keys:[[0,{height,eyeY:height,dist:d1,x:0,focusZ:.68,aperture:.42,exposure:1.03}],[dur,{dist:d2}]]}
  const add=(w,x,z,yaw,mood,...keys)=>actors.push({who:w,keys:[[0,{x,z,yaw,mood,pose:'stand',part:0,ears:.1,turn:0,gaze:0,shock:0,closed:0,lookUp:0}],...keys]})
  function beat(w,name,start,length,channels){
   const a=w===who?events:(listeners[w]??=[])
   a.push({name,variant:name,label:name,start,length,attack:Math.min(.29,length/2),channels})
  }
  const cue=(file,t,gain=.37)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const card=(text,t0,t1)=>texts.push({text,t0:Math.max(0,t0),t1:Math.min(dur,t1),style:'manitto'})
  const voiceEnd=lead+l.duration
  if(id==='box'){
   cam.keys[0][1].eyeY=.9;cam.keys.splice(1,0,[1.4,{eyeY:1.35}])
   add(b,0,0,0,.82,[.45,{tilt:4}],[1.5,{tilt:-3,mood:1,closed:.6}],[2.6,{tilt:2,closed:.1}])
   props.push(tree)
   beat(b,'통 흔들기',.55,1.6,{bounce:.3})
   card('title',0,Math.min(2.4,dur));cue('ding',.12,.3)
  }else if(id==='slip'){
   add(m,0,0,0,.55,[.5,{shock:.75,mood:-.5,lookUp:-.35}],[1.4,{closed:.32,mood:-.9}],[dur,{closed:.4}])
   props.push({...tree,x:2.2})
   beat(m,'귀 처짐',.9,Math.max(1.2,dur-1),{droopEar:1,slump:.45})
   card('slip',.05,Math.min(dur,lead+.95));card('inner',0,dur);cue('stinger',.08,.22)
  }else if(id==='ask'){
   add(b,-.92,-.42,14,.45,[.6,{tilt:4,turn:6}],[1.8,{tilt:-3}])
   add(m,.95,.12,-18,.62,[.25,{closed:.55,gaze:-.6,lookUp:.55}],[1.5,{tilt:-6}],[dur,{closed:.5}])
   props.push(tree)
   beat(m,'두 손 모으기',.15,Math.max(1,dur-.3),{gather:.85,bounce:.15})
  }else if(id==='cheap'){
   add(b,0,0,0,.95,[.3,{closed:.92}],[1.5,{closed:.35,tilt:-6}],[dur,{closed:.8}])
   beat(b,'손사래',.05,Math.min(1.5,dur-.2),{wave:.9});beat(b,'웃음',Math.min(1,dur-1.2),Math.max(.8,dur-1.1),{belly:.8})
  }else if(id==='kongi'){
   add(k,0,0,-6,.05,[.35,{shock:.85,lookUp:.35}],[1.4,{shock:.35,gaze:.4}])
   props.push({...tree,x:2.3,z:-2.2})
   beat(k,'움찔',.4,1.4,{recoil:1,widen:.8})
   card('slip_small',.3,dur);cue('ice',.32,.2)
  }else if(id==='both'){
   add(k,-.86,0,32,-.1,[.08,{shock:1}],[dur,{shock:.55}])
   add(m,.86,.05,-32,-.2,[.08,{shock:1}],[dur,{shock:.7}])
   beat(m,'깜짝',0,dur,{recoil:.9,perk:1});beat(k,'깜짝',.05,dur-.05,{recoil:.9,widen:1})
   cue('boing',.02,.25)
  }else if(id==='two'){
   add(b,0,0,0,1,[.4,{closed:.85,tilt:5}],[1.7,{tilt:-4}],[dur,{closed:.7}])
   props.push(tree)
   beat(b,'흐뭇',.2,Math.max(1,dur-.4),{nod:.55,belly:.35})
   card('gift',.25,dur);cue('ding',.3,.26)
  }else{
   add(m,0,.35,0,-.65,[.5,{lookUp:-.75,tilt:6}],[Math.min(voiceEnd,dur),{closed:.42,mood:-.95,lookUp:-.4}],[dur,{closed:.55}])
   props.push({type:'xmas_spill',z:1.25,scale:.92},{...tree,x:-2.6,z:-2.2})
   beat(m,'현타',.4,Math.min(4,dur-.5),{slump:.7,droopEar:1})
   card('inner',0,voiceEnd+.2);card('rain',.25,dur-1.25);card('end',dur-1.45,dur)
   cue('whoosh',.2,.3);cue('sad-trombone',voiceEnd+.15,.24)
  }
  ep.shots.push({id:'xm_'+id,scene:i+1,start,dur,set:'office_dusk',gesture:'xm_'+id,framing,emotion:l.emotion,preview,actors,props,fx,texts,camera:cam,transition:'cut',
   performance:{speaker:who,inner:!!l.inner,enabled:true,seed:(s.seed??606)+i,revision:71,auto:false,level:'normal',duration:l.duration,events,listeners,names:events.map(e=>e.name),accentCount:0}})
  l.gapBefore=i?+(at-last).toFixed(4):null;last=at+l.duration
  ep.voices.push({who,file:l.file,caption:caption(l),spoken:l.mouthText||l.spoken,tags:l.tags||[],lip:!l.inner,inner:!!l.inner,gain:1,start:at})
 })
 return ep
}
