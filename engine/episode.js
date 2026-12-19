import {meeting} from './meeting'
import {createStage,backdropReady} from './stage'
import {state} from './timeline.cjs'
import propCamera from './interaction/prop-camera.cjs'
const navy='rgba(11,23,57,.88)',yellow='#ffdf69'
function notify(ctx,layer,t){
 const [title,...lines]=layer.text.split('/')
 const u=Math.min(1,(t-layer.t0)/.42)
 ctx.save()
 ctx.translate(60,310-640*(1-u)**3+16*Math.sin(Math.PI*u))
 ctx.shadowColor='#08143366';ctx.shadowBlur=22;ctx.shadowOffsetY=8
 ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(0,0,960,207,46);ctx.fill()
 ctx.shadowColor='transparent'
 ctx.fillStyle='#ffca51';ctx.beginPath();ctx.arc(100,104,66,0,Math.PI*2);ctx.fill()
 ctx.textBaseline='middle';ctx.font='78px "Segoe UI Emoji"';ctx.fillText(layer.icon||'🍗',51,110)
 ctx.fillStyle='#b44421';ctx.font='bold 44px "Malgun Gothic"';ctx.fillText(title,193,58,720)
 ctx.fillStyle='#172447';ctx.font='bold 46px "Malgun Gothic"';ctx.fillText(lines.join(' '),193,135,735)
 ctx.restore()
}
// EP.06 overlays: title, opened slip, gifts, slip rain, inner-voice tag and end card.
function paper(ctx,x,y,w,h,rot,text,size,small){
 ctx.save();ctx.translate(x,y);ctx.rotate(rot)
 ctx.shadowColor='#0a142f55';ctx.shadowBlur=small?8:26;ctx.shadowOffsetY=small?3:10
 ctx.fillStyle='#fffdf4';ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,small?6:18);ctx.fill()
 ctx.shadowColor='transparent'
 ctx.strokeStyle='#e4ddc8';ctx.lineWidth=small?2:5;ctx.beginPath();ctx.moveTo(0,-h/2+6);ctx.lineTo(0,h/2-6);ctx.stroke()
 if(!small){ctx.fillStyle='#8a8fa3';ctx.font='bold '+Math.round(size*.36)+'px "Malgun Gothic"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('나의 마니또는',0,-h*.27)}
 ctx.fillStyle='#1d2a4a';ctx.font='900 '+size+'px "Malgun Gothic"';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText(text,0,small?2:h*.08)
 if(!small){ctx.fillStyle='#e0444b';ctx.font=Math.round(size*.5)+'px "Segoe UI Emoji"';ctx.fillText('♥',w*.34,h*.3)}
 ctx.restore()
}
function manittoCard(ctx,layer,t){
 const u=t-layer.t0,left=layer.t1-t,k=layer.text
 const rect=(x,y,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 const txt=(v,x,y,n,c,f='900')=>{ctx.font=f+' '+n+'px "Malgun Gothic"';ctx.fillStyle=c;ctx.fillText(v,x,y)}
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.globalAlpha=Math.min(1,u/.2,left/.25)
 if(k==='title'){
  rect(80,108,920,164,44,navy);txt('동물주식회사   EP.06     ·     12월 송년 이벤트',540,154,34,yellow)
  txt('🎁 마니또는 부장님',540,221,61,'white')
 }else if(k==='slip'||k==='slip_small'){
  const big=k==='slip',p=Math.min(1,u/.35),pop=1+.18*Math.sin(Math.PI*p)*(1-p)
  const s=(big?1:.62)*(.35+.65*(1-(1-p)**3))*pop
  ctx.translate(big?540:760,big?820:560);ctx.scale(s,s)
  paper(ctx,0,0,620,400,-.05,'부장님',150)
 }else if(k==='gift'){
  for(const [i,x] of [[0,760],[1,900]]){
   const b=Math.abs(Math.sin(u*5+i*1.4))*30*Math.max(0,1-u/2.4),pop=Math.min(1,(u-i*.25)/.25)
   if(pop<=0)continue
   ctx.save();ctx.translate(x,560-b);ctx.scale(pop,pop);ctx.font='150px "Segoe UI Emoji"';ctx.fillText('🎁',0,0);ctx.restore()
  }
  if(u>.6){ctx.globalAlpha*=Math.min(1,(u-.6)/.2);rect(700,680,260,96,48,navy);txt('× 2',830,728,58,yellow)}
 }else if(k==='rain'){
  ctx.globalAlpha=Math.min(1,left/.35)
  for(let i=0;i<24;i++){
   const born=(i*.083)%1.9,a=u-born
   if(a<0)continue
   const x=60+((i*197)%960)+40*Math.sin(a*2+i),y=-120+a*(620+120*((i*7)%5))
   if(y>2000)continue
   paper(ctx,x,y,170,104,.9*Math.sin(a*2.2+i*1.3),'부장님',40,true)
  }
 }else if(k==='inner'){
  rect(400,96,280,78,39,'#132244e6');txt('속마음',540,136,38,'#cfe0ff','bold')
 }else if(k==='end'){
  ctx.globalAlpha=Math.min(1,u*2.5);rect(0,0,1080,1920,0,'#11132bf2')
  txt('동물주식회사',540,845,101,yellow);txt('EP.06    마니또는 부장님    ·    끝',540,1010,49,'white')
  paper(ctx,540,1260,300,190,-.08,'부장님',72)
 }
 ctx.restore()
}
// EP.07/08 overlays: title, office clock (flips and rings at 18:00), name tag, inner-voice tag, training doc and end card.
// Layers may override the EP.07 wording (top, main, label, sub, color, bg, emoji).
function latteCard(ctx,layer,t){
 const u=t-layer.t0,left=layer.t1-t,k=layer.text
 const rect=(x,y,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 const txt=(v,x,y,n,c,f='900')=>{ctx.font=f+' '+n+'px "Malgun Gothic"';ctx.fillStyle=c;ctx.fillText(v,x,y)}
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.globalAlpha=Math.min(1,u/.2,left/.25)
 if(k==='title'){
  rect(80,108,920,164,44,navy);txt(layer.top||'동물주식회사   EP.07     ·     상무님 방문',540,154,34,yellow)
  txt(layer.main||'🐢 라떼는 말이야',540,221,61,'white')
 }else if(k==='clock'){
  // times: [[t,'17:52'],...]; the last entry flagged ring:true rings and shakes
  const times=layer.times,i=times.findLastIndex(x=>x[0]<=t),[at,v]=times[Math.max(0,i)],since=t-at
  const big=layer.big,ring=layer.ring&&v==='18:00'
  const cx=big?540:820,cy=big?(layer.y??250):(layer.y??372),s=big?1.25:.8
  ctx.translate(cx,cy);ctx.scale(s,s)
  if(ring)ctx.rotate(.06*Math.sin(since*48)*Math.max(.25,1-since/1.6))
  const pop=1+.1*Math.max(0,1-since*6)*(i>0?1:0)
  rect(-190,-82,380,164,36,'#0f1a36ee');ctx.strokeStyle=ring?'#ff6b6b':'#3a4a78';ctx.lineWidth=6;ctx.beginPath();ctx.roundRect(-190,-82,380,164,36);ctx.stroke()
  txt('🕐',-128,0,62,'white','400')
  ctx.save();ctx.translate(46,4);ctx.scale(pop,pop);txt(v,0,0,88,ring?'#ff8b7a':layer.night?'#b9c6e8':v>='17:5'&&!ring?yellow:'#fff')
  ctx.restore()
  if(ring){
   const r=Math.min(1,since/.15)
   ctx.globalAlpha*=r;rect(70,-150,170,70,35,'#ff5d5d');txt('퇴근!',155,-115,40,'white')
   ctx.strokeStyle='#ffd166';ctx.lineWidth=8;ctx.lineCap='round'
   for(const a of [-1,1])for(const j of [0,1]){const rr=62+22*j+10*((since*3)%1),c=a>0?0:Math.PI;ctx.beginPath();ctx.arc(a*150,0,rr,c-.42,c+.42);ctx.stroke()}
  }
 }else if(k==='name'){
  const p=Math.min(1,u/.3),x=-280*(1-(1-(1-p)**3))
  ctx.translate(x,0)
  const c=layer.color||'#b9f09a'
  rect(70,420,470,132,30,layer.bg||'#173a2be8');rect(70,420,14,132,7,c)
  ctx.textAlign='left';txt(layer.label||'라떼 상무',112,466,56,c);txt(layer.sub||'근속 38년 · 거북이',114,524,32,'#f3eadf','bold')
 }else if(k==='inner'){
  rect(400,96,280,78,39,'#132244e6');txt('속마음',540,136,38,'#cfe0ff','bold')
 }else if(k==='end'){
  ctx.globalAlpha=Math.min(1,u*2.5);rect(0,0,1080,1920,0,'#11132bf2')
  txt('동물주식회사',540,845,101,yellow);txt(layer.main||'EP.07    라떼는 말이야    ·    끝',540,1010,49,'white')
  txt(layer.emoji||'🐢☕',540,1220,130,'white','400')
 }else if(k==='zoom'){
  // close-up of the slide line with the typo; a red circle is drawn around 상숭 at layer.circle
  const p=Math.min(1,u/.35),s=.6+.4*(1-(1-p)**3)
  ctx.translate(540,layer.y??520);ctx.scale(s,s)
  ctx.shadowColor='#0008';ctx.shadowBlur=30;rect(-440,-200,880,400,30,'#fbfcff');ctx.shadowColor='transparent'
  rect(-440,-200,880,70,30,'#2b3a67');ctx.fillRect(-440,-160,880,30)
  txt('🔍 3분기 매출 보고서',0,-165,36,'white')
  txt('매출 상숭 12% ↑',0,10,96,'#1d2a4a')
  const c=Math.min(1,Math.max(0,(u-(layer.circle??1))/.4))
  if(c){ctx.strokeStyle='#ff3b3b';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.ellipse(-38,12,138,80,-.08,-Math.PI*.6,-Math.PI*.6+2*Math.PI*c*1.05);ctx.stroke()}
  ctx.fillStyle='#55607a';ctx.font='bold 30px "Malgun Gothic"';ctx.fillText('발표: 박 과장',250,140)
 }else if(k==='doc'){
  // training document slides up; the second rule gets a marker stroke
  const p=Math.min(1,u/.45),y=(layer.y??1290)+420*(1-p)**3
  ctx.save();ctx.translate(540,y);ctx.rotate(-.03)
  ctx.shadowColor='#0008';ctx.shadowBlur=30;rect(-380,-250,760,500,22,'#fffdf6');ctx.shadowColor='transparent'
  txt(layer.head||'📄 신입 교육 자료',0,-185,50,'#1d2a4a');ctx.fillStyle='#e6e1d2';ctx.fillRect(-330,-140,660,4)
  const rows=layer.rows||['1. 출근은 9시','2. 퇴근은 6시 정각','3. 모르면 물어보기']
  const mark=layer.mark===-1?0:Math.min(1,Math.max(0,(u-.9)/.35)),row=layer.mark??1
  if(mark){ctx.fillStyle='#ffe066aa';ctx.fillRect(-320,-107+row*95,560*mark,62)}
  ctx.textAlign='left';rows.forEach((r,i)=>txt(r,-310,-75+i*95,44,'#283457','bold'))
  ctx.textAlign='center';txt(layer.by||'작성: 모찌',230,190,30,'#8a8fa3','bold')
  ctx.restore()
 }
 ctx.restore()
}
// V12.1 choice card: a game dialogue box in the lower third (above the captions). The cursor blinks on the first
// option, slides to the picked one just before layer.at, then the pick flashes and the rest dim. An option with fill
// stays an empty slot until that time, then its text stamps in. Times are shot seconds, like t0 and t1.
function choiceCard(ctx,layer,t){
 const opts=layer.options,n=opts.length,row=116,head=82,bottom=1488,h=head+n*row+26,top=bottom-h,x0=64,w=952
 const e=1-(1-Math.min(1,Math.max(0,(t-layer.t0)/.28)))**3
 const picked=layer.pick!=null&&t>=layer.at
 const ease=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)}
 ctx.save()
 ctx.globalAlpha=e;ctx.translate(0,90*(1-e))
 ctx.shadowColor='#050a1c99';ctx.shadowBlur=30;ctx.shadowOffsetY=10
 ctx.fillStyle='rgba(9,14,36,.94)';ctx.beginPath();ctx.roundRect(x0,top,w,h,30);ctx.fill()
 ctx.shadowColor='transparent'
 ctx.strokeStyle='#ffffff';ctx.lineWidth=6;ctx.beginPath();ctx.roundRect(x0+3,top+3,w-6,h-6,28);ctx.stroke()
 ctx.strokeStyle=yellow;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(x0+15,top+15,w-30,h-30,20);ctx.stroke()
 ctx.textBaseline='middle';ctx.textAlign='left'
 ctx.fillStyle=yellow;ctx.font='bold 38px "Malgun Gothic"';ctx.fillText('◆ 선택',x0+44,top+54)
 const y=i=>top+head+row*i+row/2
 // Cursor row: the first option, then a 0.18 s slide to the pick 0.45 s before it is made.
 const move=layer.pick!=null?ease((t-(layer.at-.45))/.18):0
 const cy=y(0)+(layer.pick!=null?(y(layer.pick)-y(0))*move:0)
 opts.forEach((o,i)=>{
  const yy=y(i),filled=o.fill==null?o.text!=='':t>=o.fill
  const chosen=picked&&i===layer.pick
  ctx.save()
  if(picked&&!chosen)ctx.globalAlpha*=.42
  if(chosen){
   const pop=1+.06*Math.max(0,1-(t-layer.at)/.22)
   ctx.translate(x0+w/2,yy);ctx.scale(pop,pop);ctx.translate(-(x0+w/2),-yy)
   ctx.fillStyle=yellow;ctx.beginPath();ctx.roundRect(x0+92,yy-row/2+12,w-140,row-24,22);ctx.fill()
  }
  ctx.font='900 60px "Malgun Gothic"'
  if(!filled){
   // An empty slot: a dashed box where the text will appear.
   ctx.setLineDash([18,12]);ctx.strokeStyle=chosen?navy:'#9fb0d8';ctx.lineWidth=4
   ctx.beginPath();ctx.roundRect(x0+150,yy-36,380,72,14);ctx.stroke();ctx.setLineDash([])
  }else{
   const stamp=o.fill==null?1:Math.min(1,(t-o.fill)/.25),k=1+.5*(1-stamp)**2
   ctx.save();ctx.translate(x0+150,yy);ctx.scale(k,k)
   if(o.fill!=null&&stamp<1){ctx.shadowColor=yellow;ctx.shadowBlur=40*(1-stamp)}
   ctx.fillStyle=chosen?navy:'#ffffff';ctx.fillText(o.text,0,4,(w-230)/k)
   ctx.restore()
  }
  ctx.restore()
 })
 // Cursor: blinks until the pick, then stays.
 if(picked||Math.floor((t-layer.t0)*3.4)%2===0){
  ctx.fillStyle=picked?navy:yellow;ctx.beginPath()
  const cx=x0+70+(picked?28:0)
  ctx.moveTo(cx,cy-24);ctx.lineTo(cx+34,cy);ctx.lineTo(cx,cy+24);ctx.closePath();ctx.fill()
 }
 if(picked&&t<layer.at+.18){ctx.globalAlpha*=.7*(1-(t-layer.at)/.18);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(x0,top,w,h,30);ctx.fill()}
 ctx.restore()
}
function block(ctx,layer,t){
 if(layer.style==='emotion'){
  ctx.save()
  const shade=ctx.createLinearGradient(0,1230,0,1920),accent=layer.accent||'#ffdf94'
  shade.addColorStop(0,'rgba(18,18,36,0)');shade.addColorStop(.68,'rgba(18,18,36,.84)');shade.addColorStop(1,'#121224')
  ctx.fillStyle=shade;ctx.fillRect(0,1230,1080,690)
  ctx.textBaseline='middle';ctx.textAlign='left'
  ctx.fillStyle=accent;ctx.font='bold 36px "Malgun Gothic"'
  ctx.fillText('모찌의 하루     /     '+String(layer.index).padStart(2,'0'),82,1446)
  ctx.font='900 114px "Malgun Gothic"';ctx.fillStyle='#fff9f5';ctx.fillText(layer.text,76,1556)
  ctx.font='bold 53px "Malgun Gothic"';ctx.fillText(layer.line,82,1687,924)
  for(let i=0;i<layer.total;i++){
   ctx.fillStyle=i<layer.index?accent:'#58586b'
   ctx.fillRect(84+i*920/layer.total,1790,920/layer.total-10,8)
  }
  ctx.restore();return
 }
 if(layer.style==='latte'||layer.style==='onboard'||layer.style==='report')return latteCard(ctx,layer,t)
 if(layer.style==='manitto')return manittoCard(ctx,layer,t)
 if(layer.style==='dinner'){
  const u=t-layer.t0,k=layer.text
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
  const txt=(v,x,y,n,c)=>{ctx.font='900 '+n+'px "Malgun Gothic"';ctx.fillStyle=c;ctx.fillText(v,x,y)}
  const rect=(x,y,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  if(k==='order'){
   rect(80,108,920,164,44,navy);txt('동물주식회사   EP.04     ·     금요일 17:50',540,154,36,yellow)
   txt('회식은 자율입니다',540,221,61,'white')
   const dy=Math.min(1,Math.max(0,(u-.63)/.52))
   ctx.globalAlpha=1-dy;ctx.translate(540,876+dy*390);ctx.scale(1-dy*.73,1-dy*.73)
   rect(-333,-385,666,770,82,'#20223b');rect(-311,-362,622,724,62,'#fff7e4')
   rect(-93,-338,186,33,20,'#20223b');txt('치킨나라',0,-223,61,'#b93821')
   ctx.font='225px "Segoe UI Emoji"';ctx.fillText('🍗',0,-48)
   txt('후라이드 한 마리',0,120,52,navy);rect(-263,193,526,119,36,'#0b8074');txt('✓  주문 완료',0,249,56,'white')
  }else if(k==='glint'){
   ctx.translate(415,964);ctx.rotate(u*3);ctx.scale(1,1.28)
   ctx.shadowColor='#ffe292';ctx.shadowBlur=35;ctx.fillStyle='white';ctx.beginPath()
   for(let i=0;i<8;i++){const r=(i%2?22:160)*Math.sin(u*Math.PI/.48);ctx.lineTo(r*Math.sin(i*Math.PI/4),r*Math.cos(i*Math.PI/4))}ctx.fill()
  }else if(k==='sweat'){
   ctx.translate(823,865+180*u*u);ctx.fillStyle='#74dffc';ctx.strokeStyle='#fff';ctx.lineWidth=6;ctx.beginPath()
   ctx.moveTo(0,-68);ctx.bezierCurveTo(-130,94,130,94,0,-68);ctx.fill();ctx.stroke()
  }else if(k==='end'){
   ctx.globalAlpha=Math.min(1,u*2.5);rect(0,0,1080,1920,0,'#11132bf2')
   txt('동물주식회사',540,845,101,yellow);txt('EP.04    회식은 자율입니다    ·    끝',540,1010,49,'white')
  }else{rect(282,185,516,125,54,navy);txt(k,540,241,72,yellow)}
  ctx.restore();return
 }
 if(layer.style==='rota'){
  const [title,...rows]=layer.text.split('/')
  ctx.save()
  ctx.translate(540,135)
  ctx.shadowColor='#09213844';ctx.shadowBlur=20;ctx.shadowOffsetY=9
  ctx.fillStyle='#fff9e9';ctx.beginPath();ctx.roundRect(-424,0,848,112+rows.length*104,34);ctx.fill()
  ctx.shadowColor='transparent';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#146764';ctx.font='bold 49px "Malgun Gothic"';ctx.fillText(title,0,58,792)
  rows.forEach((row,i)=>{
   const [job,user]=row.split('|'),y=152+104*i
   ctx.fillStyle='#e6e4dc';ctx.fillRect(-374,y-50,748,3)
   ctx.fillStyle='#283457';ctx.fillText(job,-180,y,359)
   const u=Math.max(0,t-layer.t0-(layer.delays?.[i]??0))
   if(!u)return
   ctx.save();ctx.translate(188,y);ctx.rotate(-.054);const k=1+.44*Math.max(0,1-u*7)
   ctx.scale(k,k);ctx.strokeStyle=ctx.fillStyle=user==='김 대리'?'#ce3c4b':'#22836d'
   ctx.lineWidth=5;ctx.strokeRect(-141,-38,282,76);ctx.fillText(user,0,0,244);ctx.restore()
  })
  ctx.restore();return
 }
 if(layer.design==='thanks'){
  const u=Math.min(1,(t-layer.t0)*4)
  ctx.save();ctx.globalAlpha=u;ctx.fillStyle='#101b30';ctx.fillRect(0,0,1080,1920)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const draw=(text,y,n,c)=>{ctx.fillStyle=c;ctx.font='900 '+n+'px "Malgun Gothic"';ctx.fillText(text,540,y,960)}
  draw('동물주식회사',620,64,'#fff')
  for(let i=0;i<10;i++){
   ctx.fillStyle=i<Math.floor((t-layer.t0)*12)?'#ffd46d':'#45536e'
   ctx.beginPath();ctx.arc(180+80*i,752,15,0,Math.PI*2);ctx.fill()
  }
  draw('정시 퇴근 성공!',927,108,'#81f6ce')
  layer.text.split('/').forEach((s,i)=>draw(s,1150+88*i,57,'#fff'))
  ctx.restore();return
 }
 if(layer.design==='countdown'){
  ctx.save()
  ctx.globalAlpha=Math.min(1,Math.max(0,(layer.t1-t)*4))
  ctx.fillStyle='#0c1324';ctx.fillRect(0,0,1080,1920)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const draw=(s,y,n,color)=>{ctx.fillStyle=color;ctx.font='900 '+n+'px "Malgun Gothic"';ctx.fillText(s,540,y,955)}
  draw('동물주식회사    /    EP.'+layer.episode+' 특별편',620,44,'#b9cfec')
  ctx.fillStyle=t<1?'#ffd46d':'#81f6ce';ctx.fillRect(140,709,800,4)
  draw(t<1?'17:59:59':'18:00:00',885,165,ctx.fillStyle)
  draw(layer.text,1130,90,'#fff')
  ctx.restore();return
 }
 if(layer.style==='notify')return notify(ctx,layer,t)
 if(layer.style==='choice')return choiceCard(ctx,layer,t)
 const caption=layer.style==='caption',clock=layer.style==='clock'
 const lines=layer.text.split('/').map(line=>line.split(/(\{[^{}]*\}|<[^<>]*>|\[[^\[\]]*\]|《[^《》]*》|『[^『』]*』|【[^【】]*】)/).filter(Boolean))
 const font=n=>'bold '+n+'px "Malgun Gothic",sans-serif'
 const accent={'{':yellow,'<':'#ff9ec7','[':'#8fd8ff','《':'#b9f09a','『':'#ffb36b','【':'#d4a6ff'}
 const val=w=>accent[w[0]]?w.slice(1,-1):w
 const width=row=>row.reduce((a,w)=>a+ctx.measureText(val(w)).width,0)
 let size=caption?72:clock?140:96
 ctx.save()
 ctx.font=font(size)
 size*=Math.min(1,885/Math.max(1,...lines.map(width)))
 ctx.font=font(size);ctx.textBaseline='middle';ctx.lineJoin='round'
 const step=size*1.34,y=caption?(layer.y??1590):clock?206:(layer.titleY??380)
 const h=lines.length*step+66,w=Math.max(...lines.map(width))+108
 if(!clock){

  ctx.fillStyle=navy;ctx.beginPath();ctx.roundRect(540-w/2,y-h/2,w,h,39);ctx.fill()
  if(!caption){ctx.fillStyle=yellow;ctx.fillRect(465,y-h/2+4,150,8)}
 }
 lines.forEach((row,i)=>{
  let x=540-width(row)/2
  const baseline=y+(i-(lines.length-1)*.5)*step-2
  for(const word of row){
   const text=val(word)
   if(clock){ctx.strokeStyle='#101d40';ctx.lineWidth=19;ctx.strokeText(text,x,baseline)}
   ctx.fillStyle=clock?(layer.color||yellow):(accent[word[0]]||'#fff')
   ctx.fillText(text,x,baseline);x+=ctx.measureText(text).width
  }
 })
 ctx.restore()
 if(caption)return {left:(540-w/2)/1080,right:(540+w/2)/1080,top:(y-h/2)/1920,bottom:(y+h/2)/1920}
}
const layer=()=>document.createElement('canvas')
window.setup=async(plan,voices,castFactory)=>{
 await backdropReady;await document.fonts.ready
 const [w,h]=plan.size,stage=layer(),output=layer(),prev=layer()
 for(const c of [output,prev]){c.width=w;c.height=h}
 const ctx=output.getContext('2d',{alpha:false}),old=prev.getContext('2d'),draw=createStage(stage,castFactory)

 const inserts=new Map(plan.shots.filter(s=>s.propCamera).map(s=>[s.id,propCamera.windowFor(s,voices)]))
 const choices=new Map()
 function projectAt(shot,f){
  const row=state(shot,f,voices)
  // Resolve bite geometry before measuring any candidate after the bite, including random seeks.
  for(const g of draw.pending(row.project)){
   const fb=Math.round(g*30),at=plan.shots.find(x=>x.at<=fb&&x.end>fb)
   if(at){const bite=state(at,fb,voices);draw(bite.t,bite.project,w)}
  }
  return row
 }
 function scene(c,shot,f){
  const {t,layers,project,fx}=projectAt(shot,f)
  if(shot.gesture?.startsWith?.('mic_'))return meeting(c,stage,draw,project,shot,t,w,h,layers,block)
  const planned=inserts.get(shot.id)
  const insert=planned&&f>=planned.start&&f<planned.end?planned:null
  if(insert&&!choices.has(shot.id)){
   const trial={}
   for(const sample of [Math.floor((insert.start+insert.end)/2),insert.start,insert.end-1]){
    const v=projectAt(shot,sample)
    draw(v.t,v.project,w,insert,null,trial)
   }
   let selection=draw.choosePropCamera(trial)
   if(selection.view)for(let i=insert.start;i<insert.end;i++){
    const v=projectAt(shot,i)
    const reason=draw(v.t,v.project,w,insert,{...selection,checking:true})
    if(reason){selection={reason,frame:i};break}
   }
   choices.set(shot.id,selection)
  }
  const custom=castFactory?.shot?.(shot,f,voices,w,h)
  const chin=custom?custom.chin:draw(t,project,w,insert,insert?choices.get(shot.id):null)
  if(window.inspectInteraction)window.inspectInteraction(draw.inspectInteraction())
  if(window.inspectSign)window.inspectSign(project.sign)
  const jitter=fx.find(e=>e.type==='shake')?.strength??0
  const pad=w*.04*Math.max(0,jitter)
  c.drawImage(custom?.canvas??stage,pad*(Math.sin(f*7.34)-1),pad*(Math.cos(f*2.38)-1),w+2*pad,h+2*pad)
  c.save();c.scale(w/1080,h/1920)
  for(const e of fx){
   if(e.type==='shake')continue
   c.globalAlpha=Math.min(1,Math.max(0,e.strength))
   if(e.type==='vignette'){
    const g=c.createRadialGradient(540,910,320,540,910,1100)
    g.addColorStop(0,'transparent');g.addColorStop(1,e.color);c.fillStyle=g
   }else c.fillStyle=e.type==='flash'?'white':e.color
   c.fillRect(0,0,1080,1920)
  }
  c.globalAlpha=1
  if(shot.set==='snowstop'){
   c.fillStyle='#faffff'
   for(let i=1;i<=112;i++){
    const y=(i*631+t*(118+i%6*35))%2040-60
    const x=(i*293+60*Math.sin(t*1.2+i)-44*t+1200)%1200-60
    c.globalAlpha=.32+(i%5)*.115
    c.beginPath();c.arc(x,y,2+i%6,0,Math.PI*2);c.fill()
   }
   c.globalAlpha=1
  }
  const captions=layers.filter(l=>l.style==='caption')
  for(const l of layers)if(l.style!=='caption')block(c,castFactory&&l.style==='title'?{titleY:221,...l}:l,t)
  const caption=captions.length?block(c,{style:'caption',y:chin?Math.min(1700,Math.max(1590,Math.ceil((chin+154)/10)*10)):1590,text:captions.map(l=>l.text).join('/')}):null
  if(window.inspectLocation){
   const info=draw.inspectLocation()
   const x0=pad*(Math.sin(f*7.34)-1)/w,y0=pad*(Math.cos(f*2.38)-1)/h
   const covered=({x,y,visible})=>{
    const u=x0+x*(1+2*pad/w),v=y0+y*(1+2*pad/h)
    return visible&&caption&&u>=caption.left&&u<=caption.right&&v>=caption.top&&v<=caption.bottom
   }
   window.inspectLocation(info?{...info,caption,captionOverlap:info.marks.map(({id,points})=>({id,count:points.filter(covered).length}))}:null)
  }
  c.restore()
 }
 const current=layer();current.width=w;current.height=h
 const next=current.getContext('2d')
 window.frame=f=>{
  const index=plan.shots.findIndex(s=>s.end>f),shot=plan.shots[index]
  const n=f-shot.at
  if(index>0&&n<3&&shot.transition==='whip'){
   scene(old,plan.shots[index-1],shot.at-1)
   scene(next,shot,f)
   const x=Math.round(w*[.14,.55,.91][n])
   ctx.save()
   for(const delta of [0,-.092,-.06,-.03,.03,.06,.092]){
    ctx.globalAlpha=delta ? .17 : 1
    const dx=Math.round(delta*w)
    ctx.drawImage(prev,-x+dx,0);ctx.drawImage(current,w-x+dx,0)
   }
   ctx.restore()
  }else scene(ctx,shot,f)
  return output.toDataURL('image/jpeg',.97).split(',')[1]
 }
}
