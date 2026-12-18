// EP.09 「제가 밤새 만들었습니다」: a silent 2 a.m. cold open plants mochi's "상숭" typo, then 박 과장 presents the
// report as his own, the 부장 spots the typo on the screen, mochi says it out loud, and the 부장 hands down the verdict.
// Each row: id, framing label, minimum length, voice lead, camera start/end distance, look height, review preview.
module.exports=(s,lines,caption,cast)=>{
 const ep={version:8,pacing:'8.1',design:'v4',fps:30,size:[1080,1920],seed:s.seed,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.36},score:'report'}
 const layout=[
 ['present','박 과장 · 발표',2.4,.55,10.8,10,2.15,.6],
 ['boss','부장 · 흐뭇',1.6,.2,9,8.4,2.45,.55],
 ['mochi','모찌 · 굳음',1.6,.25,7.2,6.6,1.95,.6],
 ['kongi','투 숏 · 속닥',1.6,.2,8.4,7.8,1.8,.6],
 ['zoom','부장 · 오타 발견',1.6,.9,9.2,8.4,2.45,.62],
 ['excuse','박 과장 · 식은땀',1.6,.2,7.4,6.8,2.1,.55],
 ['speak','모찌 · 한마디',1.6,.3,7.4,6.8,1.95,.6],
 ['verdict','와이드 · 판결',4.2,.9,15.5,14.2,2.05,.45]]
 const tails=[.12,.12,.12,.12,.12,.12,.12,2.4]
 const m='mochi',b='bear',k='kongi',fx_='fox'
 const shared={style:'report'}
 const blank=(w,x,z,yaw,mood)=>({x,z,yaw,mood,pose:'stand',part:0,ears:.1,turn:0,gaze:0,shock:0,closed:0,lookUp:0})
 // Cold open (no dialogue): 2 a.m., mochi typing the report; the doc already says 상숭.
 const open=2.4
 ep.shots.push({id:'rp_dawn',silent:true,scene:0,start:0,dur:open,set:'office_night',gesture:'rp_dawn',framing:'새벽 2시 · 복선',emotion:'야근 피로',preview:.5,
  actors:[{who:m,keys:[[0,{...blank(m,0,0,0,-.6),pose:'sit_desk',closed:.55,lookUp:-.5,turn:-6}],[1.4,{closed:.68}],[open,{closed:.5}]]}],
  props:[{type:'desk',z:.75},{type:'papers',x:.93,y:.854,z:.56,n:9,scale:.7}],fx:[],
  texts:[{...shared,text:'title',t0:0,t1:2.2,top:'동물주식회사   EP.09     ·     옆 팀 박 과장',main:'🦊 제가 밤새 만들었습니다'},
   {...shared,text:'clock',t0:0,t1:open,times:[[0,'02:00']],night:true},
   {...shared,text:'doc',t0:.25,t1:open,y:1560,mark:-1,head:'📊 3분기 매출 보고서',rows:['1. 매출 상숭 12% ↑','2. 비용 절감 8%','3. 4분기 목표 15%'],by:'작성: 모찌'}],
  camera:{keys:[[0,{height:2.05,eyeY:1.3,dist:8.4,x:0,focusZ:.64,aperture:1.25,exposure:1.12}],[open,{dist:7.9}]]},transition:'cut',
  performance:{speaker:m,inner:false,enabled:true,seed:(s.seed??909)+20,revision:71,auto:false,level:'normal',duration:open,events:[{name:'타자',variant:'타자',label:'타자',start:.1,length:2.1,attack:.29,channels:{beatHand:.6,droopEar:.6}}],listeners:{},names:['타자'],accentCount:0}})
 let f=Math.round(open*30),last=0
 layout.forEach(([id,framing,len,lead,d1,d2,height,preview],i)=>{
  const l=lines[i],who=cast[l.who]
  const frames=Math.max(Math.round(len*30),Math.ceil((lead+l.duration+tails[i])*30))
  const dur=frames/30,start=f/30,at=start+Math.round(lead*30)/30;f+=frames
  const actors=[],fx=[],texts=[],props=[],events=[],listeners={}
  const cam={keys:[[0,{height,eyeY:height,dist:d1,x:0,focusZ:.68,aperture:.42,exposure:1.03}],[dur,{dist:d2}]]}
  const add=(w,x,z,yaw,mood,...keys)=>{
   const first=blank(w,x,z,yaw,mood)
   if(keys[0]?.[0]===0)Object.assign(first,keys.shift()[1])
   actors.push({who:w,keys:[[0,first],...keys]})
  }
  function beat(w,name,start,length,channels){
   const a=w===who?events:(listeners[w]??=[])
   a.push({name,variant:name,label:name,start,length,attack:Math.min(.29,length/2),channels})
  }
  const cue=(file,t,gain=.37)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const card=(text,t0,t1,o={})=>texts.push({...shared,text,t0:Math.max(0,t0),t1:Math.min(dur,t1),...o})
  const voiceEnd=lead+l.duration
  const screen={type:'slide_screen',x:-.72,z:-1.1,yaw:16,scale:.95}
  if(id==='present'){
   add(fx_,.78,.1,-14,.9,[.3,{closed:.55,tilt:4}],[1.4,{tilt:-3}],[dur,{closed:.5}])
   props.push(screen)
   beat(fx_,'발표',.2,Math.max(1.4,dur-.4),{palm:.9,smile:1,bounce:.2})
   card('name',.35,dur,{label:'박 과장',sub:'옆 팀 · 영업 2팀',color:'#d4a6ff',bg:'#2e1f4ae8'})
   cue('ding',lead+.3,.18)
  }else if(id==='boss'){
   add(b,0,0,0,1,[.3,{closed:.75,tilt:5}],[1.4,{tilt:-4}],[dur,{closed:.7}])
   beat(b,'흐뭇',.1,Math.max(1,dur-.2),{belly:.7,nod:.6,smile:1})
  }else if(id==='mochi'){
   add(m,0,0,0,-.65,[.2,{shock:.45,lookUp:.15}],[dur,{shock:.3,closed:.15}])
   beat(m,'귀 쫑긋',.15,Math.max(1,dur-.3),{perk:1,widen:.6,recoil:.3})
   card('inner',0,dur);cue('stinger',.12,.16)
  }else if(id==='kongi'){
   add(k,.5,.15,-24,-.3,[.2,{turn:-14,gaze:-.6,lean:.05}],[dur,{gaze:-.5}])
   add(m,-.62,0,16,-.55,[.5,{gaze:.4,turn:8}],[dur,{closed:.2}])
   beat(k,'속닥',.1,Math.max(1,dur-.2),{lean:.5,widen:.5,raise:.3})
   beat(m,'끄덕',.6,Math.max(.8,dur-.8),{nod:.4})
  }else if(id==='zoom'){
   // the 부장 squints at the screen in the silence; the slide close-up shows 상숭 and gets circled as he says it
   add(b,0,0,-12,-.1,[.3,{closed:.45,lookUp:.2,gaze:-.45}],[lead+.2,{closed:.3}],[dur,{closed:.2,shock:.3}])
   cam.keys[0][1].eyeY=height+.55
   beat(b,'갸웃',.25,Math.max(1,dur-.4),{widen:.4,nod:.2})
   card('zoom',.15,dur,{y:500,circle:lead+l.duration*.58-.15})
   cue('whoosh',.15,.22);cue('ice',lead+l.duration*.58+.1,.22)
  }else if(id==='excuse'){
   add(fx_,0,0,0,-.2,[.2,{shock:.65,lookUp:.2}],[1,{gaze:.5,turn:12}],[dur,{gaze:-.4,turn:-10}])
   beat(fx_,'허둥',.1,Math.max(1,dur-.2),{recoil:.6,widen:.8,avert:.6})
   cue('sweat',.15,.3)
  }else if(id==='speak'){
   add(m,0,0,0,.25,[.3,{closed:.3,tilt:4}],[dur,{closed:.35}])
   beat(m,'한마디',.2,Math.max(1,dur-.3),{nod:.5,palm:.5,beatHand:.4})
  }else{
   // verdict: wide on everyone; after the line 박 과장 freezes, the sparkle is gone
   add(b,-1.6,.1,22,-.2,[.3,{closed:.5}],[dur,{closed:.4}])
   add(fx_,-.5,.05,10,.2,[voiceEnd,{shock:0}],[voiceEnd+.15,{shock:1,lookUp:.1}],[dur,{shock:.8}])
   add(m,.62,.1,-14,.2,[voiceEnd+.2,{mood:.7,closed:.4}],[dur,{closed:.5}])
   add(k,1.45,.25,-20,.4,[voiceEnd+.3,{mood:1}],[dur,{mood:.9}])
   props.push({...screen,x:.1,z:-2.6,yaw:0})
   beat(b,'판결',lead,Math.max(1,l.duration),{beatHand:.6,nod:.4})
   beat(fx_,'얼음',voiceEnd+.1,Math.max(1,dur-voiceEnd-.3),{recoil:1,widen:1})
   beat(m,'뿌듯',voiceEnd+.2,1.2,{smile:1,nod:.3});beat(k,'킥킥',voiceEnd+.3,1.2,{bounce:.6,smile:1})
   card('end',dur-1.45,dur,{main:'EP.09    제가 밤새 만들었습니다    ·    끝',emoji:'🦊📊'})
   cue('ice',voiceEnd+.1,.3)
   ep.report={tag:start+voiceEnd+.3}
  }
  ep.shots.push({id:'rp_'+id,scene:i+1,start,dur,set:'office_dusk',gesture:'rp_'+id,framing,emotion:l.emotion,preview,actors,props,fx,texts,camera:cam,transition:'cut',
   performance:{speaker:who,inner:!!l.inner,enabled:true,seed:(s.seed??909)+i,revision:71,auto:false,level:'normal',duration:l.duration,events,listeners,names:events.map(e=>e.name),accentCount:0}})
  l.gapBefore=i?+(at-last).toFixed(4):null;last=at+l.duration
  ep.voices.push({who,file:l.file,caption:caption(l),spoken:l.mouthText||l.spoken,tags:l.tags||[],lip:!l.inner,inner:!!l.inner,gain:1,start:at})
 })
 return ep
}
