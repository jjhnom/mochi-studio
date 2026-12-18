const {compile}=require('../timeline.cjs')
module.exports=(s,lines,caption,cast)=>{
 const ep={design:'v4',fps:30,size:[1080,1920],seed:217,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.47},score:'coffee'}
 const layout=[
 ['ask','cafe',11.7,2.04,0,10.7,-.11,.65,.39],
 ['dream','holiday',9.55,2.18,0,7.24,0,.24,.28],
 ['clash','cafe',8.14,2.53,.14,7.53,0,.29,.47],
 ['plea','cafe',10.22,1.91,-.23,9.38,-.36,.23,.33],
 ['delegate','lobby',9.86,2.52,0,9.56,0,.33,.52],
 ['question','lobby',10.48,1.78,0,9.94,0,.15,.29],
 ['answer','lobby',9.28,2.68,.04,8.06,0,.17,.55],
 ['alone','lobby',7.76,2.25,0,12.76,0,.56,1.59]]
 if(lines.map(l=>cast[l.who]).join()!=='mochi,mochi,bear,mochi,bear,kongi,bear,mochi')throw Error('배역 순서를 확인하세요')
 const lengths=layout.map((r,i)=>Math.ceil(30*(r[7]+lines[i].duration+r[8])))
 let left=Math.max(0,Math.round(30*s.seconds)-lengths.reduce((a,b)=>a+b)),frame=0
 layout.forEach(([id,set,dist,height,x,zoom,pan,lead],i)=>{
  const pad=Math.round(left/(8-i));left-=pad
  const line=lines[i],dur=(lengths[i]+pad)/30,start=frame/30
  frame+=lengths[i]+pad
  const actors=[],texts=[],fx=[]
  const cam={keys:[[0,{dist,height,x,focusZ:.66,aperture:.41,exposure:1.03}],[dur,{dist:zoom,x:pan}]]}
  if(i===6)cam.keys.splice(1,0,[dur*.54,{dist:9.28}],[dur*.60,{dist:7.92}])
  const actor=(who,x,z,yaw,k,...rest)=>actors.push({who,keys:[[0,{x,z,yaw,pose:'stand',part:0,mood:.17,gaze:0,lookUp:0,tilt:0,ears:.12,turn:0,closed:0,lift:0,...k}],...rest.map(([p,key])=>[p*dur,key])]})
  const cue=(file,t,gain=.55)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const card=(text,delays=[],t1=dur)=>texts.push({style:'rota',text,delays,t0:0,t1})
  const m='mochi',b='bear'
  if(i===0){
   actor(m,-.88,.35,14,{mood:.36,lookUp:.36,gaze:.42},[.28,{tilt:-3,turn:5,lift:.05}],[.72,{tilt:2,ears:.04,mood:.62}])
   actor(b,.81,-.48,-19,{lookUp:-.55,gaze:-.58},[.57,{turn:-12,tilt:4,closed:.24}],[.91,{closed:0,tilt:0}])
   card('동물주식회사  EP.02    ·    대리의 뜻',[],2)
  }else if(i===1){
   actor(m,0,0,0,{mood:.87,tilt:-7},[.27,{lift:.16,tilt:7,closed:.87,ears:.01}],[.55,{lift:0,closed:0,tilt:0}],[.8,{lift:.12,tilt:-4,mood:1}])
   cue('ding',0,.33)
   fx.push({type:'flash',keys:[[0,{strength:.85}],[.23,{strength:0}]]})
  }else if(i===2){
   actor(b,0,0,-10,{turn:-9,gaze:-.55,lookUp:-.4,mood:-.08},[.3,{tilt:7,closed:.26}],[.55,{tilt:1,closed:0,turn:3}],[.93,{mood:.48,gaze:0}])
   cue('tick',.05)
  }else if(i===3){
   actor(m,-.59,.55,18,{lookUp:.66,gaze:.58,mood:-.27,ears:.3},[.23,{ears:.85,tilt:8,shock:.37}],[.77,{lift:-.07,mood:-.73,tilt:4}])
   actor(b,1.53,1.19,-39,{turn:-12,lookUp:-.62,gaze:-.64})
  }else if(i===4){
   actor(b,.31,-.24,-12,{mood:.4,turn:-7,gaze:-.44},[.37,{tilt:5}],[.78,{tilt:-3,mood:.64}])
   card('월요일  ·  업무 배정표/부장 업무|김 대리',[dur-.49])
   cue('thud',dur-.49)
  }else if(i===5){
   actor('kongi',.72,.35,-17,{gaze:-.63,lookUp:.5,shock:.31,mood:-.4},[.33,{tilt:-8,turn:-9,lift:.07}],[.84,{turn:11,lookUp:.8,tilt:5}])
   actor(m,-.72,-.45,4,{pose:'slump',closed:.32,mood:-.82,ears:.65},[.42,{gaze:.64}],[.68,{turn:19,tilt:4}])
  }else if(i===6){
   actor(b,0,-.28,0,{mood:.53,tilt:5},[.43,{tilt:-5}],[.59,{pose:'laugh',mood:.96,tilt:1}],[.93,{tilt:8}])
   card('월요일  ·  업무 배정표/부장 업무|김 대리/김 대리 업무|김 대리',[0,1.59])
   cue('thud',1.59)
  }else{
   actor(m,0,0,0,{mood:-.41,lookUp:.6},[.29,{gaze:.58,tilt:7}],[.51,{gaze:0,turn:0,tilt:0,lookUp:0,mood:-.91,ears:.65}],[.7,{pose:'slump',closed:.45,tilt:-6}],[.93,{closed:.74,ears:.82}])
   card('김 대리 휴가 신청서/대체 근무자|없음',[dur-2.16],dur-1.24)
   cue('tick',dur-2.16,.87)
   texts.push({style:'title',text:'동물주식회사/{대리의 뜻 · 끝}',t0:dur-1.23,t1:dur})
  }
  ep.shots.push({id,set,start,dur,camera:cam,actors,texts,fx,props:[],emotion:line.emotion})
  ep.voices.push({who:cast[line.who],file:line.file,caption:caption(line),spoken:line.spoken,lip:!line.inner,inner:line.inner,gain:.91,start:start+Math.round(lead*30)/30})
 })
 compile(ep)
 return ep
}
