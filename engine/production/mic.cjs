module.exports=(s,lines,caption,cast)=>{
 const ep={version:8,design:'v4',motion:'spring',cinema:true,safeCaptions:true,fps:30,size:[1080,1920],score:'mic',music:{file:'score.wav',gain:.37},seed:s.seed,shots:[],sfx:[],voices:[]}
 const list=[
 ['home',4,.29,'수면 바지 공개',.6],['join',3.6,.59,'화상회의',.66],['clock',4,.48,'시간 경과',.79],
 ['slip',8.3,.26,'마이크 사고',.85],['panic',3.5,.74,'급속 줌',.31],['name',1.7,.23,'안경 벗기',.41],
 ['agree',3.4,.05,'안도',.59],['task',3.5,.16,'업무 지시',.59],['end',4,.64,'정면 응시',.44]]
 const m='mochi',b='bear',k='kongi'
 let frame=0,prev=0
 list.forEach(([id,len,lead,framing,preview],i)=>{
  const l=lines[i],who=cast[l.who],start=frame/30
  // V8.2 tighten: shrink the authored shot toward the voice (at most 22%) and scale every beat with it.
  const r=s.tighten?Math.min(1,Math.max(.78,(l.duration+.55)/(len-lead*.5))):1
  const dur=Math.max(Math.round(len*r*30)/30,Math.ceil((lead*r+l.duration+.1)*30)/30),sfx0=ep.sfx.length
  frame+=Math.round(dur*30)
  const actors=[],events=[],listeners={},props=[]
  const actor=(who,mood,...keys)=>actors.push({who,keys:[[0,{x:0,z:0,pose:i===0?'stand':'sit_desk',mood,shock:0,closed:0,tilt:0,ears:.05,lookUp:0,turn:0,gaze:0,part:0}],...keys]})
  const beat=(w,name,start,length,channels)=>{const arr=w===who?events:(listeners[w]??=[]);arr.push({name,variant:name,start,length,attack:.28,channels})}
  const cue=(file,t,gain=.3)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  let keys=[[0,{dist:8.7,height:1.86,eyeY:1.93,focusZ:.67,aperture:.45,exposure:1.03}]]
  if(!i){
   actor(m,.93,[.52,{closed:.85,tilt:-6}],[1.4,{closed:0,tilt:2}],[3.28,{turn:9,lookUp:-.4}])
   beat(m,'기대',.23,1.53,{perk:.7});cue('ding',3.59,.23)
   keys.push([1.24,{height:1.86,dist:8.1}],[2.14,{height:.52,dist:5.1,eyeY:.97}],[2.85,{height:.52,dist:5.1}],[3.95,{height:1.54,dist:10.2}])
  }else if(i===1){
   actor(b,.28,[.53,{tilt:6}],[2.3,{tilt:0,mood:.9}]);actor(k,.03,[1.65,{mood:.05}],[2.55,{mood:1,closed:.79}])
   actor(m,.21,[1.6,{mood:.16}],[2.6,{mood:1,closed:.76}])
   beat(m,'반색',1.88,1.62,{bounce:.7,perk:.9});beat(b,'인사',1.36,1.63,{palm:.7})
   cue('notify',.03,.22)
  }else if(i===2){
   actor(b,.3,[1.28,{turn:7}],[2.93,{turn:-7,tilt:5}])
   actor(m,.9,[1.22,{mood:-.12,closed:.38}],[2.71,{closed:.54,mood:-.78,tilt:8}])
   actor(k,.23,[1.44,{closed:.9,tilt:14}],[2.18,{closed:.29,tilt:1}],[3.35,{closed:1,tilt:19}])
   beat(m,'귀 처짐',1.35,3.8,{droopEar:.92,slump:.67});beat(b,'설명',.48,1.31,{beatHand:.64})
   for(let j=0;j<6;j++)cue('tick',.16+j*.49,.42)
  }else if(i===3){
   actor(m,-.67,[1.04,{closed:.58,tilt:-8}],[2.87,{turn:12,gaze:.61}],[4.4,{turn:0,closed:.18}],[6.73,{gaze:-.7,lookUp:-.8,closed:0}],[7.55,{shock:.88}])
   actor(b,.02,[4.26,{mood:-.15}],[5.2,{tilt:-7,shock:.4}])
   actor(k,-.12,[4.28,{closed:.92}],[4.57,{closed:0,shock:1}],[5.29,{lookUp:-.93}],[6.28,{lookUp:0}])
   beat(m,'한숨',0,3.82,{slump:.78,exhale:.71,foldEar:1});beat(k,'깜짝',4.31,1.52,{recoil:1,raise:.85})
   keys.push([4.19,{dist:7.26}]);props.push({type:'laptop',z:1.19,x:.37,scale:.81})
   for(const t of [5.05,5.74,6.46])cue('notify',t,.32)
  }else if(i===4){
   actor(m,-.91,[.2,{shock:1}],[2.94,{gaze:-.44,tilt:-4}])
   beat(m,'경악',0,3.89,{perk:.68,widen:.94,recoil:.5});cue('ice',.1,.19)
   keys.push([.28,{dist:5.5,height:1.94}],[3.49,{dist:6.51}])
  }else if(i===5){
   actor(b,-.1,[.64,{tilt:9}],[1.54,{tilt:0,closed:.2}]);beat(b,'응시',.38,1.48,{lean:.52})
   keys[0][1].height=2.39;keys.push([1.69,{dist:7.22}])
  }else if(i===6){
   actor(b,.02,[1.12,{mood:.24}],[2.48,{mood:.93}]);actor(m,-.72,[1.72,{shock:.76}],[2.7,{shock:.35,mood:.48}]);actor(k,-.23,[2.24,{shock:.83,mood:.48}])
   keys[0][1].height=2.39;beat(b,'동의',.73,1.48,{nod:.98});cue('ding',2.46,.27)
  }else if(i===7){
   actor(b,.96,[1.08,{tilt:-6}],[2.86,{tilt:6}]);actor(m,.56,[1.08,{mood:.43}],[2.42,{mood:-.87,shock:.77}]);actor(k,.13,[1.9,{closed:.14}],[2.88,{closed:1,tilt:9}])
   beat(b,'부탁',.69,1.84,{wave:1});beat(m,'얼음',1.77,1.85,{still:1});cue('whip',3.21,.18)
  }else{
   actor(m,-.61,[.37,{lookUp:-.64}],[1.45,{lookUp:0,closed:.24}],[2.72,{closed:.06,mood:-.96}])
   beat(m,'현타',.26,4.42,{slump:.65,droopEar:1});props.push({type:'laptop',z:1.14,scale:.78})
   keys.push([3.89,{dist:10.9,height:1.68}]);cue('sad-trombone',1.98,.24)
  }
  if(r<1){
   for(const a of actors)for(const k of a.keys)k[0]*=r
   for(const k of keys)k[0]*=r
   for(const e of [...events,...Object.values(listeners).flat()]){e.start*=r;e.length*=r}
   for(const c of ep.sfx.slice(sfx0))c.t=start+(c.t-start)*r
  }
  const at=start+Math.round(lead*r*30)/30
  l.gapBefore=at-prev;prev=at+l.duration
  ep.shots.push({start,dur,...(r<1?{timeScale:r}:{}),id:'mic_'+id,gesture:'mic_'+id,scene:[1,2,3,4,6,7,7,8,8][i],...(i===3?{inserts:[{scene:5,at:4.3*r}]}:{}),set:who===b?'office_dusk':'home_office',actors,camera:{keys},props,framing,preview,emotion:l.emotion,performance:{speaker:who,inner:!!l.inner,enabled:true,auto:false,revision:71,level:'normal',seed:505+i,duration:l.duration,names:events.map(e=>e.name),events,listeners,accentCount:0}})
  ep.voices.push({who,start:at,spoken:l.mouthText||l.spoken,caption:caption(l),inner:!!l.inner,lip:!l.inner,file:l.file,gain:1,tags:l.tags||[]})
 })
 return ep
}
