// Graphics composed on the final canvas, after the 3D scene has been drawn.
module.exports=function install(s){
 const draw=window.frame,encode=HTMLCanvasElement.prototype.toDataURL
 let frame
 const at=i=>s[i-1].at,seconds=i=>(frame-at(i))/30
 function panel(g,game,t,w=1080,h=1920){
  const c='#fff8ed',gold='#ffdb50',ink='#132346',mint='#75f4ca'
  g.save();g.scale(w/1080,h/1920)
  const a=Math.min(1,t*5)
  g.translate(92,98-400*(1-a)**3)
  const rect=(x,y,w,h,color,r=0)=>{g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
  const label=(txt,x,y,size,col=c,font='Malgun Gothic')=>{g.fillStyle=col;g.font='900 '+size+'px "'+font+'"';g.fillText(txt,x,y)}
  g.shadowColor='#0b143966';g.shadowBlur=24;g.shadowOffsetY=14
  rect(0,0,896,286,ink,38);g.shadowColor='transparent'
  if(game){
   rect(10,10,876,266,'#383072',30)
   label('당근 대시',40,73,48,gold)
   label(String(1200+100*Math.floor(t/1.08)).padStart(6,'0'),345,73,52,c,'Consolas')
   for(let i=0;i<3;i++)for(let j=0;j<6;j++)for(let k=0;k<7;k++)if(['0110110','1111111','1111111','0111110','0011100','0001000'][j][k]==='1')rect(660+i*67+k*7,33+j*7,7,7,'#ff6f92')
   g.beginPath();g.roundRect(12,88,872,186,[0,0,28,28]);g.clip()
   rect(0,88,896,180,'#7467bb')
   for(let i=0;i<14;i++){
    const x=900-(t*90+i*81)%1100
    rect(x,196-i%3*27,68,130,'#5b4795');rect(x+13,205-i%3*27,12,12,'#c1a2e7')
    rect(x,106+i%4*16,6,6,c)
   }
   rect(0,234,896,42,'#56376c');rect(0,233,896,14,mint)
   for(let j=0;j<20;j++)rect(j*54-(t*370%54),249,26,10,'#8a5590')
   const u=t/1.08%1,hop=Math.max(0,1-((u-.51)*2.25)**2)
   for(let j=0;j<3;j++){
    const x=323-u*400+j*400
    rect(x,195,46,38,'#e65473');rect(x+10,184,26,20,'#ff9d99')
    rect(x+15,203,8,9,ink);rect(x+32,203,8,9,ink)
    if(x>158){rect(x+8,117,29,37,'#ffab26',14);rect(x+13,118,18,30,gold,9);rect(x+16,121,6,12,c)}
   }
   const sprite=['..g.g..','.ggggg.','...g...','.ooooo.','oooowoo','oyooboo','.ooooo.','..ooo..','...o...']
   sprite.forEach((row,y)=>[...row].forEach((k,x)=>{if(k!=='.')rect(117+9*x,150+y*9-hop*66,9.2,9.2,({g:mint,o:'#ff9137',y:gold,w:c,b:ink})[k])}))
  }else{
   label('당근전자',40,83,51);label('실시간',252,80,30,mint)
   const pct=Math.min(1,.2+t/2.6)
   label('▼ '+(9.7*pct).toFixed(2)+'%',42,195,69,'#73baff','Consolas')
   label('내 주식',44,247,32,'#b5c7e9')
   for(let y=52;y<=242;y+=45)rect(397,y,450,2,'#2c4166')
   let x,y
   g.beginPath()
   for(let i=0;i<=100*pct;i++){
    x=398+4.42*i;y=53+1.65*i+13*Math.sin(i*.32)+7*Math.sin(i*.92)+5*Math.sin(i*.12)
    g.lineTo(x,y)
   }
   g.lineJoin='round';g.strokeStyle='#6eb9ff';g.lineWidth=9;g.stroke()
   rect(x-10,y-10,20,20,'white',10)
  }
  g.restore()
 }
 window.frame=f=>{frame=f;return draw(f)}
 const which=()=>frame>=at(4)&&frame<at(5)?4:frame>=at(9)&&frame<at(11)?9:0
 HTMLCanvasElement.prototype.toDataURL=function(...args){
  const i=which()
  if(i&&args[0]==='image/jpeg'&&this.width===s.width&&this.height===s.height)
   panel(this.getContext('2d'),i===9,seconds(i),this.width,this.height)
  return encode.apply(this,args)
 }
 window.probeWorkstation=item=>{
  const i=which()
  if(!i)return
  for(const screen of item.monitor.children){
   if(!screen.visible||screen.position.z>0)continue
   const tex=screen.material.map,canvas=tex?.image
   if(!canvas?.getContext)continue
   const c=canvas.getContext('2d')
   c.save();c.scale(canvas.width/896,canvas.height/286);c.translate(-92,-98)
   c.fillStyle='#132346';c.fillRect(92,98,896,286)
   panel(c,i===9,Math.max(.2,seconds(i)));c.restore()
   tex.needsUpdate=true
  }
 }
}

