// Draw the participants from the same animation clock and voice state.
export function meeting(c,stage,draw,project,shot,t,w,h,layers,block){
 // V8.2 tighten: the authored meeting beats are in seconds of the original shot length.
 const clockT=t;t/=shot.timeScale||1
 const id=shot.id.slice(4),mint='#68f2b7',ink='#112039',snow='#fffaf3',gold='#ffda73'
 const ease=x=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,x)))
 c.save();c.scale(w/1080,h/1920)
 const rect=(x,y,b,d,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,b,d,r);c.fill()}
 const text=(s,x,y,n,col=snow,align='center')=>{
  c.textAlign=align;c.textBaseline='middle';c.font='bold '+n+'px "Malgun Gothic"';c.fillStyle=col;c.fillText(s,x,y)
 }
 const mic=(x,y,s,color)=>{
  c.save();c.translate(x,y);c.scale(s,s)
  rect(-9,-22,18,29,9,color);c.strokeStyle=color;c.lineWidth=4;c.lineCap='round'
  c.beginPath();c.arc(0,-1,15,0,Math.PI);c.moveTo(0,14);c.lineTo(0,22);c.moveTo(-8,22);c.lineTo(8,22);c.stroke();c.restore()
 }
 const slip=id==='slip',panic=id==='panic',clock=id==='clock',end=id==='end'
 const grid=['join','clock','task'].includes(id)||slip&&t>=4.3||id==='agree'&&t>=2
 const names={mochi:'모찌 · 나',bear:'곰 부장',kongi:'콩이',turtle:'라떼 상무',otter:'단비',fox:'박 과장'}
 const bar=(selected=false)=>{
  rect(95,1760,890,112,56,'#152139')
  rect(130,1771,258,90,45,selected?mint:'#31435c')
  mic(185,1816,1.18,selected?ink:mint);text('마이크 켜짐',285,1814,30,selected?ink:snow)
  rect(432,1796,56,42,9,snow);c.beginPath();c.moveTo(493,1806);c.lineTo(512,1797);c.lineTo(512,1837);c.lineTo(493,1826);c.fill()
  rect(568,1795,59,42,10,snow);text('•••',597,1814,24,ink)
  rect(681,1773,275,86,44,'#eb4f61');text('회의 나가기',818,1815,35)
 }
 if(grid){
  rect(0,0,1080,1920,0,'#101a2e')
  rect(49,76,20,20,10,mint)
  text('주간 팀 미팅',91,84,48,snow,'left')
  text(clock?['오전 9:00','오전 9:35','오전 10:17'][t<1.16?0:t<2.32?1:2]:id==='join'?'오전 9:00':'오전 10:17',1029,84,44,clock?gold:snow,'right')
  const tile=(who,x,y,b,d,active)=>{
   const a=project.actors.find(r=>r.who===who)
   const mult={mochi:1,bear:1.3,kongi:.8,turtle:1.12,otter:.88,fox:1.05}[who],wide=b>600
   const cy=(who==='mochi'?1.92:1.78)*mult
   const camera={...project.camera,dist:mult*(wide?9.45:7.61),eyeY:cy+.13,height:cy}
   draw(t,{...project,camera,actors:[a],set:who==='mochi'?'home_office':who==='bear'?'office_dusk':'lobby',props:[]},Math.min(810,w))
   c.save()
   rect(x-7,y-7,b+14,d+14,38,active?mint:'#283750')
   rect(x,y,b,d,32,ink);c.clip()
   const sh=stage.width*d/b
   c.drawImage(stage,0,(stage.height-sh)/2,stage.width,sh,x,y,b,d)
   rect(x+18,y+d-82,who==='mochi'?225:199,65,21,'#0a1732df')
   if(who==='kongi'){
    mic(x+56,y+d-50,.79,'#fc94a1');c.strokeStyle='#fc94a1';c.lineWidth=5;c.beginPath();c.moveTo(x+36,y+d-70);c.lineTo(x+76,y+d-30);c.stroke()
   }else mic(x+56,y+d-50,.79,active?mint:snow)
   text(names[who],x+91,y+d-51,32,snow,'left')
   if(active)for(let j=0;j<4;j++){
    const n=12+31*Math.abs(Math.sin(t*13+j*1.6))
    rect(x+b-87+j*15,y+d-52-n/2,9,n,5,mint)
   }
   c.restore()
  }
  tile(slip?'mochi':'bear',41,161,998,748,true)
  tile(slip?'bear':'mochi',41,942,485,501,false)
  tile('kongi',554,942,485,501,false)
  bar(slip)
  if(slip){
   const u=ease((t-5.05)/.22)
   if(u){
    c.save();c.translate(0,90*(1-u));c.globalAlpha=u
    const n=t<5.74?1:t<6.46?2:3
    rect(105,1456,870,95+66*n,35,'#f9fafc')
    text('콩이   ·   나에게만',156,1507,35,'#14796d','left')
    for(let j=0;j<n;j++)text(['대리님','마이크','마이크요!!!!!!!'][j],156,1580+65*j,48,j===2?'#d93550':ink,'left')
    c.restore()
   }
   const z=ease((t-7.25)/.34)
   if(z){
    rect(0,0,1080,1920,0,'rgba(6,11,29,'+z*.69+')')
    c.save();c.translate(185+355*z,1816-940*z);c.scale(1+5*z,1+5*z)
    rect(-39,-39,78,78,39,mint);mic(0,0,1,ink);c.restore()
    c.globalAlpha=z;text('마이크 켜짐',540,1222,86,mint);c.globalAlpha=1
   }
  }
 }else{
  draw(t,{...project,actors:[project.actors[0]]},w)
  c.drawImage(stage,0,0,1080,1920)
  if(id==='home'){
   c.globalAlpha=1-ease((t-1.2)/.38)
   rect(85,120,910,190,47,'#17233ae8');text('동물주식회사    EP.05',540,171,41,gold)
   text('음소거인 줄 알았는데',540,247,69)
   c.globalAlpha=1
   if(t>1.97&&t<3.13){rect(294,1297,492,109,52,'#fff4d9');text('수면 바지 출근',540,1347,49,'#9a4b21')}
  }else if(slip){
   rect(59,128,295,87,40,'#142644d9');mic(110,173,1,mint);text('모찌 · 나',234,168,39);bar()
  }else if(panic){
   const grad=c.createRadialGradient(540,885,180,540,885,1040)
   grad.addColorStop(0,'#497dff10');grad.addColorStop(1,'#082360ca')
   rect(0,0,1080,1920,0,grad);rect(361,168,358,93,45,'#122345de');text('속마음',540,211,48,snow)
  }else if(end){
   if(t<2.94){rect(247,162,586,106,50,'#1a2542ef');text('회의가 종료되었습니다',540,212,45)}
   const u=ease((t-2.76)/.47)
   c.globalAlpha=u;rect(0,0,1080,1920,0,'#101a2efa')
   mic(540,700,3,mint);text('동물주식회사',540,909,101,gold)
   text('EP.05   음소거인 줄 알았는데   ·   끝',540,1062,47)
   c.globalAlpha=1
  }else{
   rect(55,117,330,92,44,ink);mic(110,163,1,mint);text('곰 부장',250,160,46);bar()
  }
 }
 c.save();c.textAlign='start';c.textBaseline='alphabetic'
 for(const layer of layers)block(c,layer.style==="caption"?{...layer,y:grid?1590:1563}:layer,clockT)
 c.restore();c.restore()
}
