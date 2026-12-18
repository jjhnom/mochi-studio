// EP.07 「라떼는 말이야」: the executive's first visit. Panic at 17:50, a very slow walk out of the elevator
// while the clock flips, a boast about overtime that backfires, and 18:00 sends everyone home except the 부장.
// Each row: id, framing label, minimum length, voice lead, camera start/end distance, look height, review preview.
module.exports=(s,lines,caption,cast,envelopes)=>{
 const ep={version:8,pacing:'8.1',design:'v4',fps:30,size:[1080,1920],seed:s.seed,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.36},score:'latte'}
 const layout=[
 ['rush','부장 미디엄 · 비상',2.4,.7,9.8,8.9,2.4,.55],
 ['kongi','콩이 클로즈업',1.6,.2,6.4,5.9,1.55,.55],
 ['mochi','모찌 · 현타',1.6,.25,7.4,6.8,1.95,.6],
 ['door','엘리베이터 · 느린 등장',2.6,.4,11.2,9.4,2.05,.6],
 ['boast','투 숏 · 아부',1.6,.2,11.6,11,2.15,.55],
 ['yagun','상무 클로즈업 · 돋보기',1.6,.8,6,5.3,2.4,.55],
 ['best','모찌 · 반짝',1.6,.25,6.6,6.1,1.85,.6],
 ['leave','와이드 · 18시',4.6,.85,17.6,16.4,1.95,.45]]
 const tails=[.12,.12,.12,.12,.12,.12,.12,2.6]
 let f=0,last=0
 const m='mochi',b='bear',k='kongi',r='turtle'
 // Longest quiet run in the middle of a take (frames at 30 fps), used to find where "부장은 남고" starts.
 function pause(env,dur){
  if(!env)return [dur*.55,dur*.62]
  const peak=Math.max(...env.filter(v=>v!=null)),n=env.length
  let best=[Math.round(n*.55),Math.round(n*.62)],run=null
  for(let j=Math.round(n*.25);j<n*.85;j++){
   const quiet=env[j]==null||env[j]<peak*.12
   if(quiet&&run==null)run=j
   if(!quiet&&run!=null){if(j-run>best[1]-best[0])best=[run,j];run=null}
  }
  return [best[0]/30,best[1]/30]
 }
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
  const card=(text,t0,t1,o={})=>texts.push({text,t0:Math.max(0,t0),t1:Math.min(dur,t1),style:'latte',...o})
  const voiceEnd=lead+l.duration
  if(id==='rush'){
   add(b,0,0,0,-.2,[.3,{shock:.9,lookUp:.2}],[1.2,{turn:-14,shock:.6}],[2,{turn:12}],[dur,{turn:0,shock:.5}])
   props.push({type:'desk',x:-2.1,z:-1.6,yaw:20},{type:'desk',x:2.2,z:-1.8,yaw:-20})
   beat(b,'허둥지둥',.25,Math.max(1.4,dur-.4),{recoil:.8,bounce:.45,widen:.8,beatHand:.7})
   card('title',0,Math.min(2.4,dur));card('clock',0,dur,{times:[[0,'17:50']]});cue('notify',.1,.3)
  }else if(id==='kongi'){
   add(k,0,0,-6,.7,[.3,{shock:.6,lookUp:.3}],[1.2,{shock:.2,mood:.9}])
   beat(k,'들썩',.15,Math.max(1,dur-.3),{perk:1,bounce:.55,widen:.7})
   cue('boing',.08,.22)
  }else if(id==='mochi'){
   add(m,0,0,0,-.5,[.4,{closed:.35,mood:-.85,lookUp:-.3}],[dur,{closed:.45}])
   props.push({type:'desk',x:0,z:-1.4})
   beat(m,'귀 처짐',.3,Math.max(1,dur-.4),{droopEar:1,slump:.5,exhale:.6})
   card('inner',0,dur);card('clock',0,dur,{times:[[0,'17:51']]})
  }else if(id==='door'){
   // doors open on the ding; he starts talking in the doorway and shuffles forward while the clock races
   props.push({type:'elevator',z:-1,n:0,keys:[[.05,{n:0}],[.75,{n:100}]]})
   const walkEnd=Math.max(1.2,voiceEnd-.1)
   add(r,0,-2.35,0,.35,[.05,{pose:'walk'}],[walkEnd,{z:.05,pose:'walk'}],[Math.min(dur,walkEnd+.3),{pose:'stand',closed:.15}])
   beat(r,'느긋',lead,Math.max(1,l.duration),{breath:.4,nod:.25})
   const flips=[.3,.6,.9].map(p=>+(lead+l.duration*p).toFixed(3))
   card('clock',0,dur,{big:true,times:[[0,'17:52'],...flips.map((t,j)=>[t,['17:54','17:56','17:58'][j]])]})
   card('name',lead+.5,dur)
   cue('ding',.03,.42);for(const t of flips)cue('tick',t,.42)
  }else if(id==='boast'){
   add(b,-.9,.1,26,.85,[.3,{closed:.75,tilt:4}],[1.4,{tilt:-4}],[dur,{closed:.7}])
   add(r,.95,-.15,-22,.2,[.6,{closed:.45}],[dur,{closed:.5}])
   beat(b,'굽신',.1,Math.max(1,dur-.2),{nod:.9,smile:.8,bounce:.3})
   beat(r,'끄덕',.5,Math.max(.8,dur-.7),{nod:.2})
  }else if(id==='yagun'){
   // over-the-glasses look in the silence, then the line
   add(r,0,0,-8,-.25,[.35,{lookUp:-.28,gaze:.35,closed:.1}],[lead+.4,{lookUp:-.18}],[dur,{gaze:.2}])
   beat(r,'돋보기 너머',.3,Math.max(1,dur-.4),{nod:.3,beatHand:.4})
   cue('stinger',.25,.16)
  }else if(id==='best'){
   add(m,0,0,0,1,[.3,{lookUp:.35,mood:1}],[1.2,{closed:.6,tilt:6}],[dur,{closed:.65}])
   beat(m,'귀 쫑긋',.2,Math.max(1,dur-.3),{perk:1,smile:1,bounce:.6})
   card('inner',0,dur);card('clock',0,dur,{times:[[0,'17:59']]});cue('ding',.2,.22)
  }else{
   // 18:00 rings in the silence, "다들 퇴근하게" sends mochi and kongi off, "부장은 남고" freezes the 부장
   const [p0,p1]=pause(envelopes?.[i],l.duration),home=lead+p0,stay=lead+p1
   add(r,.05,-.25,0,.3,[.3,{closed:.2}],[stay,{gaze:-.5,turn:-12}],[dur,{closed:.35}])
   add(b,-1.2,.15,22,.6,[stay,{shock:0}],[stay+.15,{shock:1,lookUp:.1}],[voiceEnd+.4,{shock:.7,mood:-.9}],[dur,{closed:.3}])
   add(m,.98,.15,-20,.6,[home,{shock:.4,yaw:-20}],[home+.3,{mood:1,yaw:80,pose:'stand'}],[home+.45,{pose:'walk',x:.98,z:.15}],[Math.min(dur,home+2.4),{x:4.6,z:.5,pose:'walk'}])
   add(k,1.68,.3,-24,.6,[home+.1,{shock:.4,yaw:-24}],[home+.4,{mood:1,yaw:80,pose:'stand'}],[home+.55,{pose:'walk',x:1.68,z:.3}],[Math.min(dur,home+2.3),{x:5,z:.7,pose:'walk'}])
   beat(r,'정리',.4,Math.max(1,dur-.8),{nod:.35})
   beat(m,'만세',home,1.2,{perk:1,bounce:.8,smile:1});beat(k,'만세',home+.1,1.2,{perk:1,bounce:.8,widen:.6})
   beat(b,'얼음',stay+.1,Math.max(1,dur-stay-.3),{recoil:1,widen:1,droopEar:1,slump:.6})
   card('clock',0,Math.min(dur,voiceEnd+.6),{big:true,ring:true,times:[[0,'18:00']]})
   card('end',dur-1.45,dur)
   // punch in on the 부장 when he hears he stays
   cam.keys=[cam.keys[0],[stay+.2,{dist:d1-.8,x:0,height}],[stay+.6,{dist:8.6,x:-1.15,height:2.45,eyeY:2.45}],[dur,{dist:8.2}]]
   cue('ice',stay+.2,.3)
   cue('boing',home+.05,.2);cue('sad-trombone',voiceEnd+.15,.26)
   ep.leave={home:start+home,stay:start+stay}
  }
  ep.shots.push({id:'lt_'+id,scene:i+1,start,dur,set:'office_dusk',gesture:'lt_'+id,framing,emotion:l.emotion,preview,actors,props,fx,texts,camera:cam,transition:'cut',
   performance:{speaker:who,inner:!!l.inner,enabled:true,seed:(s.seed??707)+i,revision:71,auto:false,level:'normal',duration:l.duration,events,listeners,names:events.map(e=>e.name),accentCount:0}})
  l.gapBefore=i?+(at-last).toFixed(4):null;last=at+l.duration
  ep.voices.push({who,file:l.file,caption:caption(l),spoken:l.mouthText||l.spoken,tags:l.tags||[],lip:!l.inner,inner:!!l.inner,gain:1,start:at})
 })
 return ep
}
