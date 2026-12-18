// Eight scenes, with standalone reaction inserts at the end of scenes 6 and 7.
module.exports=(s,lines,caption,cast)=>{
 const ep={version:8,design:'v4',fps:30,size:[1080,1920],seed:s.seed,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.39},score:'dinner'}
 const layout=[
 ['order','주문 · 틸트 업',4.7,.75,9,7.95,2,.35],
 ['invite','로우 앵글',3.6,.28,13.7,12.8,2.1,.75],
 ['optional','투 숏',2.8,.25,12.6,12,2.08,.76],
 ['excuse','동료 투 숏',4.3,.29,11.1,10,1.87,.4],
 ['pressure','슬로 줌',3.8,.46,9.6,6.97,2.45,.22],
 ['stammer','얼굴 클로즈업',3.6,.25,7.8,7.23,1.94,.43],
 ['sigh','콩이 리액션',1.3,.14,6.87,6.84,1.55,.53],
 ['pat','어깨 토닥임',3.2,.28,12.9,12.32,2.03,.53],
 ['what','모찌 리액션',1.2,.17,8.2,6.6,1.93,.33],
 ['feast','치킨집 와이드',6.5,1.68,14.1,12.83,2.08,.4]]
 let f=0,last=0
 const frames=layout.map((r,i)=>Math.max(Math.round(r[2]*30),Math.ceil((r[3]+lines[i].duration+(i===9?1.35:.12))*30)))
 layout.forEach(([id,framing,len,lead,d1,d2,height,preview],i)=>{
  const l=lines[i],who=cast[l.who],dur=frames[i]/30,start=f/30,at=start+Math.round(lead*30)/30;f+=frames[i]
  const actors=[],fx=[],texts=[],props=[],events=[],listeners={}
  const cam={keys:[[0,{height,eyeY:i===1?.62:height,dist:d1,x:0,focusZ:.68,aperture:.39,exposure:1.03}],[dur,{dist:d2}]]}
  const add=(w,x,z,yaw,mood,...keys)=>actors.push({who:w,keys:[[0,{x,z,yaw,mood,pose:'stand',part:0,ears:.1,turn:0,gaze:0,shock:0,closed:0,lookUp:0}],...keys]})
  function beat(w,name,start,length,channels){
   const a=w===who?events:(listeners[w]??=[])
   a.push({name,variant:name,label:name,start,length,attack:Math.min(.29,length/2),channels})
  }
  const cue=(file,t,gain=.37)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const card=(text,t0,t1,style='dinner',icon)=>texts.push({text,t0,t1,style,icon})
  const m='mochi',b='bear',k='kongi'
  if(!i){
   cam.keys[0][1].height=1.18;cam.keys.splice(1,0,[1.2,{height:2.03}])
   add(m,0,0,0,.56,[.2,{lookUp:-.9,tilt:10}],[1.8,{lookUp:0,tilt:-4,mood:1}],[3.54,{closed:.93}],[4.17,{closed:0}])
   props.push({type:'desk',monitor:false,z:1.18,scale:.86})
   beat(m,'기대',2.1,1.63,{bounce:.63,perk:.7})
   card('order',0,2.45);cue('ding',.14)
  }else if([1,2,7].includes(i)){
   add(b,-.91,-.42,12,.67,[.56,{tilt:4,turn:6}],[1.55,{tilt:-5,mood:.96}],[2.54,{tilt:1,turn:10}])
   add(m,.97,.13,-16,i===1?.88:-.56,[.28,{gaze:-.72,lookUp:.59}],[1.28,{mood:i===2?.91:-.77,shock:i===2?.03:.64,turn:-10}],[2.52,{tilt:i===2?-7:6}])
   if(i===1){beat(m,'귀 처짐',1.12,2.62,{droopEar:1});beat(b,'제안',.2,1.5,{palm:1});cue('stinger',.01,.2)}
   if(i===2){beat(b,'손 흔들기',.1,2.5,{wave:1});beat(m,'쫑긋',1.18,1.65,{perk:1,bounce:.56});card('자율 참석',1.26,dur);cue('ding',1.47,.25)}
   if(i===7){beat(b,'폭소',.1,2.86,{belly:1});beat(m,'정지',.65,2.55,{still:1});cue('thud',1.26,.15);cue('thud',1.84,.15)}
  }else if(i===3){
   add(m,-.64,.2,-8,.41,[.45,{lift:.083,lookUp:.52}],[1.78,{lift:0,turn:-7}],[3.72,{closed:.32,mood:.92}])
   add(k,1,-.4,-26,.02,[1.47,{turn:-8,gaze:-.51}],[2.39,{shock:.96,lookUp:.62}])
   beat(m,'손 들기',.14,2.15,{raise:1});beat(k,'움찔',2.25,1.7,{recoil:1,widen:.8})
  }else if(i===4){
   add(b,0,0,0,.52,[.7,{closed:.4,tilt:6}],[1.68,{closed:.1,mood:.03}],[3.21,{tilt:-5,mood:.35}])
   beat(b,'압박',1.44,2.49,{lean:.81});card('glint',.57,1.05);cue('ice',.58,.15)
   fx.push({type:'vignette',color:'#34113f',strength:.54})
  }else if(i===5){
   add(m,0,0,0,-.5,[.36,{gaze:-.88,shock:.36}],[1.33,{gaze:.86,turn:7}],[2.42,{gaze:-.4,tilt:7,lookUp:-.57,mood:-.88}])
   beat(m,'한쪽 접기',.74,2.91,{foldEar:1});cue('sweat',.31);card('sweat',.35,1.82)
  }else if(i===6){
   add(k,0,0,-8,-.65,[.26,{closed:1,tilt:9}],[1.14,{closed:.85,tilt:3}]);beat(k,'체념',0,1.36,{slump:.79})
  }else if(i===8){
   add(m,0,0,0,-.5,[.25,{shock:1}],[1.05,{shock:.8}]);cam.keys.splice(1,0,[.22,{dist:d2}]);cue('boing',0,.24);cue('whoosh',dur-.22)
  }else{
   add(b,-.98,-.56,11,.95,[.64,{closed:.94}],[1.54,{closed:0}],[3.47,{closed:.96}],[4.26,{closed:.1}])
   add(m,1,0,-5,-.25,[.82,{lookUp:-.9,tilt:8}],[2.73,{mood:-.83,closed:.35}],[4.66,{lookUp:.06,tilt:1,closed:.51}])
   props.push({type:'dinner_table',z:1.21})
   beat(m,'한숨',2.34,2.69,{slump:.66,sigh:.78,droopEar:.86})
   card('배달 완료/고객님, 요청하신 대로/문 앞에 두고 갑니다.',.63,4.93,'notify','🛵')
   cue('notify',.63,.56);card('end',dur-1.42,dur)
  }
  ep.shots.push({id,scene:[1,2,3,4,5,6,6,7,7,8][i],start,dur,set:i===9?'chicken_shop':'office_dusk',gesture:id,framing,emotion:l.emotion,preview,actors,props,fx,texts,camera:cam,transition:i===9?'whip':'cut',
   performance:{speaker:who,inner:!!l.inner,enabled:true,seed:404+i,revision:71,auto:false,level:'normal',duration:l.duration,events,listeners,names:events.map(e=>e.name),accentCount:0}})
  l.gapBefore=at-last;last=at+l.duration
  if(i===8)card(caption(l),.11,dur,"caption")
  ep.voices.push({who,file:l.file,caption:i===8?"":caption(l),spoken:l.mouthText||l.spoken,tags:l.tags||[],lip:!l.inner,inner:!!l.inner,gain:1,start:at})
 })
 return ep
}
