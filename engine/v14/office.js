import {T,group,V,mesh,box,oval,line} from './surface'
const {PI,sin,cos}=Math
export const ink='#2a2b42',metal='#3f4957',oak='#e9a363',mint='#368f87'
const flat=c=>new T.MeshBasicMaterial({color:c})
export function texture(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return map
}
function surface(p,map,x,y,z,w,h){
 return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
const shade=texture(128,128,g=>{
 const a=g.createRadialGradient(64,64,0,64,64,64)
 a.addColorStop(0,'#341635cf');a.addColorStop(.48,'#33142d63');a.addColorStop(1,'#28143600')
 g.fillStyle=a;g.fillRect(0,0,128,128)
})
export function contact(p,x,y,z,w,h,opacity=.7){
 const s=surface(p,shade,x,y,z,w,h);s.rotation.x=-PI/2
 Object.assign(s.material,{transparent:true,depthWrite:false,opacity});return s
}
function rod(p,col,x,y,z,r,h,b=r){
 return mesh(p,new T.CylinderGeometry(r,b,h,24),col,x,y,z)
}
function plant(p,x,z,scale){
 const pot=group(p,x,0,z);pot.scale.setScalar(scale)
 rod(p,'#e0ad87',0,.36,0,.45,.72,.35);rod(p,'#ffd6b9',0,.68,0,.49,.12)
 for(let i=0;i<15;i++){
  const a=i*2.4,t=.22+.064*(i%7)
  const branch=group(pot,0,.69,0);branch.rotation.y=a
  const leaf=oval(branch,['#559678','#9caf64','#337664'][i%3],.52*t,1.04-t*.67,0,.19,1.11-t*.35,.071);leaf.rotation.z=-t
 }
}
export function office(){
 const room=new T.Scene()
 room.background=new T.Color('#fee1bb')
 const sun=new T.DirectionalLight(0xffdcc0,2.2);sun.position.set(-4,6,2)
 room.add(sun,new T.HemisphereLight(0xfff6fb,0xffc3b0,1.6))
 const wood=texture(1024,1024,(g,w,h)=>{
  g.fillStyle='#ae775a';g.fillRect(0,0,w,h)
  for(let i=0;i<18;i++)for(let j=-1;j<5;j++){
   const x=j*280+(i%3)*87,y=i*58
   g.fillStyle=['#d49467','#d19465','#c88b68','#da996e'][(i+j+9)%4];g.fillRect(x+1,y+1,279,57)
   for(let k=1;k<10;k++){g.fillStyle='#8a473318';g.fillRect(x+15*k,y+5*k,113,1)}
  }
  for(let i=-4;i<6;i++){
   g.fillStyle='#ffe0a353';g.beginPath();g.moveTo(i*196,0);g.lineTo(i*196+132,0);g.lineTo(i*196+510,h);g.lineTo(i*196+378,h);g.fill()
  }
 })
 surface(room,wood,0,.001,0,24,24).rotation.x=-PI/2
 const city=texture(1100,640,(g,w,h)=>{
  const a=g.createLinearGradient(0,0,0,h)
  for(const [q,c] of [[0,'#6f9dda'],[.43,'#a6d6fa'],[.76,'#f8cfc7'],[1,'#ecc0bb']])a.addColorStop(q,c)
  g.fillStyle=a;g.fillRect(0,0,w,h)
  for(let i=0;i<16;i++){
   g.fillStyle='#fff8ed73';g.beginPath();g.ellipse((i*491)%1132,64+(i*73)%221,28+i*4,7+i*.53,-.23,0,2*PI);g.fill()
  }
  for(let j=0;j<2;j++)for(let i=0;i<23;i++){
   const x=i*54,y=302+93*j+Math.floor((1+cos(17*i+6*j))*71)
   g.fillStyle=['#919cc6','#89a6c6','#a1aec7','#7284ac'][(i+j)%4];g.fillRect(x,y,51,h)
   for(let l=0;l<4;l++)for(let k=0;k<17;k++){
    g.fillStyle=(i+k*l)%5?'#bfd8e4aa':'#ffdfbb';g.fillRect(x+6+11*l,y+9+17*k,6,9)
   }
  }
 })
 for(let i=0;i<4;i++){
  const wall=group(room);wall.rotation.y=i*PI/2
  surface(wall,city,0,3.85,-7.85,16,8.1)
  box(wall,'#d0b09c',0,.5,-7.72,16,1,.18)
  for(let j=-4;j<=4;j++)box(wall,'#dfb296',j*2.03,4,-7.67,.124,8,.13)
  for(let y of [1.05,3.14,5.86,6.07,6.28,6.48,6.68,6.88])box(wall,'#e7bea4',0,y,-7.64,16,.096,.2)
  for(let x of [-4.75,-1,3.62]){
   box(wall,'#ce9368',x,1.44,-5.2,3.3,.15,1.35)
   for(let s of [-1,1])box(wall,'#835654',x+1.34*s,.73,-5.2,.13,1.43,1.18)
   box(wall,'#46495d',x,2.18,-5.46,1.63,.956,.12,.061)
   box(wall,'#637d99',x,2.19,-5.39,1.54,.833,.01)
   box(wall,metal,x,1.71,-5.47,.15,.47,.1)
   for(let j=0;j<4;j++)box(wall,['#70a29a','#f6d590','#b05b54','#657093'][j],x+1+j*.115,1.83,-5.39,.108,.69-.05*j,.37)
   box(wall,'#529497',x+.23,1.38,-4.24,1.06,1,.19,.088)
   box(wall,'#396b77',x+.23,.84,-4.66,1.03,.166,.96,.065)
   box(wall,metal,x+.23,.43,-4.66,.118,.86,.103)
   const y=5.32+.3*cos(x)
   rod(wall,metal,x,6.25,-4.62,.018,1.94)
   rod(wall,'#ce6043',x,y,-4.62,.116,.35,.45)
   rod(wall,flat('#fff0af'),x,y-.18,-4.62,.43,.032)
   oval(wall,flat('#ffdf89'),x,y-.18,-4.62,.172,.098,.172)
  }
  plant(wall,5.83,-4.08,1.31)
 }
 box(room,'#f2d8bc',0,7,-.2,16,.12,16)
 return room
}
function display(){
 let ctx
 const map=texture(544,324,g=>{ctx=g})
 function draw(f){
  const g=ctx,t=f/30
  const a=g.createLinearGradient(0,0,0,320);a.addColorStop(0,'#312765');a.addColorStop(.93,'#9565cd')
  g.fillStyle=a;g.fillRect(0,0,544,324)
  for(let i=0;i<37;i++){g.fillStyle='#ffd9af';g.fillRect((i*67+1000-7*t)%544,55+(i*173)%192,3,3)}
  for(let i=0;i<14;i++){
   g.fillStyle='#4b398b';g.fillRect(i*51-(t*35)%51,161+sin(i*3.41)*41,48,150)
   g.fillStyle='#b876d5';g.fillRect(i*51-(t*35)%51+14,177+sin(i*3.41)*41,7,14)
  }
  g.fillStyle='#19274e';g.fillRect(0,272,544,52)
  g.fillStyle='#80daac';g.fillRect(0,266,544,8)
  for(let i=0;i<6;i++){
   let x=i*165-(t*169)%165
   g.fillStyle='#423466';g.fillRect(x,232,55,34);g.fillStyle='#feb25a';g.fillRect(x,228,55,8)
   g.fillStyle='#ffe586';g.beginPath();g.arc(x+26,133+15*cos(i),10,0,PI*2);g.fill()
  }
  g.save();g.translate(139,230-92*Math.abs(sin(t*3.22+.49)));g.rotate(.33*sin(t*6.44))
  g.fillStyle='#ff882e';g.beginPath();g.moveTo(-24,-19);g.lineTo(25,-19);g.lineTo(-3,28);g.fill()
  g.fillStyle='#92ef63';g.fillRect(-6,-40,11,23);g.fillRect(-18,-30,34,10)
  g.fillStyle='#402444';g.fillRect(-11,-10,6,8);g.fillRect(7,-10,6,8);g.restore()
  g.fillStyle='#221a48';g.fillRect(0,0,544,48)
  g.font='bold 25px Malgun Gothic';g.fillStyle='#ffdb70';g.fillText('당근 대시',16,34)
  g.fillStyle='#fff';g.fillText(String(Math.floor(147+t*3)*10).padStart(6,'0'),208,34)
  g.fillStyle='#ff769f';g.fillText('♥  ♥  ♥',426,34)
  map.needsUpdate=true
 }
 return {map,draw}
}
export function station(scene,scale,base){
 const set=group(scene,0,base,0);set.scale.setScalar(scale)
 const swivel=group(set),desk=group(set),top=1.019
 const pad=box(swivel,'#459894',0,.367,.055,1.27,.15,.897,.068)
 for(let s of [-1,1])box(swivel,metal,s*.527,.826,-.437,.054,.9,.058)
 box(swivel,'#357c79',0,1.234,-.61,1.22,.336,.122,.056)
 rod(swivel,metal,0,.044,0,.074,.536)
 rod(swivel,ink,0,-.196,0,.115,.18)
 box(swivel,metal,0,.052,.596,1.028,.047,.469,.021)
 box(swivel,metal,0,.052,.313,.11,.047,.608)
 for(let j=0;j<5;j++){
  const foot=group(swivel);foot.rotation.y=2*PI*j/5
  box(foot,metal,0,-.221,.269,.08,.076,.641)
  oval(foot,ink,0,-.283,.53,.079,.085,.086)
 }
 contact(set,0,-base/scale+.006,0,2.16,1.98,.87)
 box(desk,oak,0,top-.066,1.465,3.19,.128,1.594,.045)
 box(desk,'#ffd294',0,top-.014,1.465,3.184,.028,1.59,.014)
 for(let s of [-1,1]){
  box(desk,metal,1.41*s,.286,1.52,.106,1.308,.508)
  box(desk,ink,1.41*s,-.326,1.52,.178,.084,1.406)
 }
 const pc=group(desk,0,top,1.937)
 box(pc,ink,0,.037,0,.799,.065,.438)
 box(pc,metal,0,.33,0,.13,.618,.089)
 const panel=group(pc,-.148,.917,0);panel.rotation.x=.085;panel.rotation.y=.42
 box(panel,ink,0,0,0,1.826,1.114,.116,.055)
 const game=display()
 surface(panel,game.map,0,.014,-.061,1.737,1.014).rotation.y=PI
 oval(panel,flat('#b4ffbe'),-.699,-.521,-.06,.014)
 box(desk,'#4c5d77',-.508,top+.009,.994,.532,.013,.559)
 box(desk,metal,.323,top+.028,1.048,1.052,.053,.437)
 const keys=[]
 for(let j=0;j<4;j++)for(let i=0;i<10;i++){
  const k=box(desk,i===9?'#f5a963':(i+j)%4?'#f4e7d8':'#c2d7d7',-.126+i*.099,top+.072,.903+.097*j,.088,.044,.086,.009)
  if(i>3&&i<8)keys.push(k)
 }
 const pointer=group(desk,-.505,top+.016,1.019)
 oval(pointer,'#d96839',0,.046,0,.117,.067,.192)
 oval(pointer,ink,0,.098,.073,.019,.022,.056)
 const cup=group(desk,1.135,top,1.49)
 rod(cup,'#fff5d5',0,.184,0,.162,.365,.134)
 rod(cup,'#d15e49',0,.244,0,.167,.088,.16)
 rod(cup,'#613c46',0,.376,0,.17,.042)
 contact(desk,1.18,top+.005,1.51,.59,.52)
 for(let i=0;i<3;i++)box(desk,['#cb7158','#f2e8d2','#81acb2'][i],-1.205,top+.043+.082*i,1.74,.511,.079,.694).rotation.y=.156*i
 scene.lights.attach(set)
 return {set,swivel,pointer,pad,top,update(f,mouse,down){
  game.draw(Math.min(f,990)-713)
  pointer.position.x=mouse
  keys.forEach((k,i)=>k.position.y=top+.072-(i===5?.015*down:0))
 }}
}
