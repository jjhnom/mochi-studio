const {compile}=require('../timeline.cjs')
module.exports=(s,lines,caption)=>{
 const ep={design:'v4',fps:30,size:[1080,1920],seed:331,motion:'spring',cinema:true,safeCaptions:true,shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.43},score:'winter'}
 const layout=[
 ['snowstop',10.9,2.23,9.72,.83,.46],
 ['boarding',11.52,2.21,9.32,.42,.37],
 ['bus',8.93,1.57,8.23,.29,.49],
 ['transfer',10.83,2.33,9.74,.38,.48],
 ['metro',11.45,2.28,8.48,.45,.46],
 ['metro',8.8,1.67,8.04,.35,.45],
 ['platform',9.96,2.22,11.18,1.08,.73],
 ['depart',11.56,2.38,10.75,.77,1.64]]
 if(lines.length!==8||lines.some(l=>l.who!=='모찌'))throw Error('겨울 출근길은 모찌 8장면입니다.')
 const lengths=layout.map((r,i)=>Math.ceil((r[4]+r[5]+lines[i].duration)*30))
 let frame=0,extra=Math.max(0,s.seconds*30-lengths.reduce((a,b)=>a+b))
 layout.forEach(([set,dist,height,zoom,lead],i)=>{
  const pad=Math.round(extra/(8-i));extra-=pad
  const line=lines[i],start=frame/30,dur=(lengths[i]+pad)/30;frame+=lengths[i]+pad
  const keys=[],texts=[],fx=[]
  const camera={keys:[[0,{dist,height,x:0,focusZ:.51,aperture:.24,exposure:1}],[dur,{dist:zoom}]]}
  const cue=(file,t,gain=.5)=>ep.sfx.push({file:file+'.wav',t:start+t,gain})
  const k=(t,p)=>keys.push([t*dur,t?p:{x:0,z:0,yaw:0,turn:0,part:0,pose:'stand',lift:0,ears:.21,shock:0,mood:-.26,gaze:0,lookUp:0,tilt:0,closed:0,...p}])
  const card=(text,t0,t1,style='rota')=>texts.push({text,t0,t1,style})
  if(i===0){
   card('동물주식회사   EP.03   ·   '+s.title,0,1.86)
   k(0,{pose:'walk',x:-.69,z:-.69,yaw:24,closed:.27})
   k(.48,{x:0,z:0,pose:'freeze',ears:.7,mood:-.6,tilt:5})
   k(.76,{pose:'stand',closed:.06,mood:.63,gaze:.57,tilt:-5,turn:12})
   k(1,{turn:24,lookUp:.38})
  }else if(i===1){
   k(0,{z:-.72,pose:'walk',turn:-14,shock:.36})
   k(.44,{z:.07,pose:'stand',gaze:.4,turn:16,mood:-.46})
   k(.8,{turn:-9,ears:.77,shock:.79,tilt:-6})
   cue('notify',0,.32)
  }else if(i===2){
   k(0,{x:-.18,shock:.33,turn:7})
   k(.28,{turn:23,lookUp:-.72,gaze:.87,ears:.65,mood:-.78})
   k(.6,{tilt:7,shock:.77})
   k(.84,{x:0,turn:-4,lookUp:0,gaze:-.35,closed:.87,ears:.91})
   k(.95,{closed:.29,shock:.04,tilt:-6})
   if(line.bagStart==null)cue('boing',dur*.79,.39)
  }else if(i===3){
   k(0,{pose:'walk',x:-.87,yaw:38,closed:.17,mood:-.71})
   k(.52,{x:-.04,turn:-15,lookUp:-.65,ears:.84,tilt:7})
   k(1,{x:.79,closed:.58,lookUp:-.09,tilt:0})
   cue('whoosh',0,.24)
  }else if(i===4){
   k(0,{turn:-19,gaze:-.65,closed:.27})
   k(.37,{turn:12,gaze:.72,shock:.58,ears:.48})
   k(.78,{pose:'freeze',turn:0,gaze:0,shock:1,mood:-.79})
   cue('ding',0,.32)
  }else if(i===5){
   k(0,{x:.07,shock:.56,turn:13,mood:-.65})
   k(.36,{tilt:-9,turn:-16,ears:.75,shock:.83})
   k(.69,{tilt:8,turn:13,gaze:.7,shock:1})
   k(.97,{x:-.45,z:.64,tilt:-12,turn:22,ears:.91,closed:.83})
   cue('whoosh',dur*.777,.57)
  }else if(i===6){
   k(0,{x:-.38,pose:'walk',z:-.64,tilt:11,shock:.83})
   k(.3,{x:0,pose:'stand',z:.18,turn:-6,tilt:-5,shock:.27,closed:.88})
   k(.5,{closed:.1,tilt:0,shock:.44,gaze:0,turn:0})
   k(.85,{pose:'slump',closed:.33,mood:-.94,ears:.84})
   cue('thud',.64,.44)
  }else{
   k(0,{x:-.84,yaw:16,turn:12,lookUp:.15,gaze:.74,shock:.62})
   k(.41,{turn:26,tilt:-7,shock:.9})
   k(.7,{turn:-14,gaze:0,pose:'slump',shock:0,ears:.78,tilt:5,closed:.35,mood:-1})
   k(.95,{closed:.82,tilt:0})
   card('동물주식회사/{가방은 출근 중 · 끝}',dur-1.36,dur,'title')
   cue('tick',dur-1.36,.77)
  }
  ep.shots.push({id:'rush'+i,set,dur,start,actors:[{who:'mochi',keys}],props:[],texts,camera,fx,emotion:line.emotion})
  require('./commute-direction.cjs')(ep.shots.at(-1),i)
  if(set==='bus'&&line.bagStart!=null){
   const end=Math.round(30*lead)/30+line.duration
   if(!(line.bagStart>=0&&line.bagStart<end))throw Error('Invalid bagStart')
   ep.shots.at(-1).bagMove=[line.bagStart,end]
  }
  ep.voices.push({who:'mochi',caption:caption(line),file:line.file,spoken:line.spoken,inner:!!line.inner,lip:!line.inner,gain:.91,start:start+Math.round(30*lead)/30})
 })
 compile(ep);return ep
}
