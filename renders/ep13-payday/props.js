import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
let R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
R.setSize(720,1024)
let scene=new T.Scene(),cam=new T.PerspectiveCamera(36,720/1024,.1,55)
let key=new T.DirectionalLight(0xffedd9,2.05);key.position.set(-3,6,6);scene.add(key,new T.HemisphereLight(0xfff5ff,0xc5bcff,1.94))
const obj=(par,geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat.isMaterial?mat:new T.MeshStandardMaterial({color:mat}));par.add(m);m.position.set(x,y,z);return m}
const box=(p,col,x,y,z,w,h,d,r=.02)=>obj(p,new RoundedBoxGeometry(w,h,d,4,r),col,x,y,z)
const group=p=>{let g=new T.Group();p.add(g);return g}
const desk=group(scene),phone=group(desk),water=group(scene)
const clamp=v=>Math.max(0,Math.min(1,v)),S=v=>clamp(v)**2*(3-2*clamp(v)),sin=Math.sin
let seed=133
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function tex(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
let wood=tex(1200,1400,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ffcf9b');g.addColorStop(1,'#a05846');c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let i=0;i<3400;i++){
  let x=rand()*w,y=rand()*h
  c.fillStyle=rand()<.5?'#6331200e':'#ffeecc14';c.fillRect(x-rand()*600,y,rand()*840,rand()*2.5)
 }
 c.rotate(-.42);c.filter='blur(31px)';c.fillStyle='#ffe09e72'
 for(let i=0;i<10;i++)c.fillRect(-900,60+i*172,2600,84)
})
obj(desk,new T.PlaneGeometry(11,13),new T.MeshBasicMaterial({map:wood}),0,0,-.2)
function shadow(p,x,y,w,h,r,z){
 let t=tex(512,512,(c)=>{c.filter='blur(15px)';c.fillStyle='#301324a0';c.beginPath();c.roundRect(36,32,440,447,r);c.fill()})
 obj(p,new T.PlaneGeometry(w*1.18,h*1.16),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),x,y,z)
}
const pad=group(desk);pad.position.set(-3.19,1.46,0);pad.rotation.z=-.23
shadow(pad,.08,-.15,2.4,3,12,-.18)
box(pad,0x5ba999,0,0,-.06,2.4,3,.18,.08)
box(pad,0xffedca,0,0,.04,2.36,2.93,.1,.035)
for(let i=0;i<14;i++)box(pad,0xcba9a0,0,1.06-.174*i,.097,2.08,.007,.005)
const pen=group(desk);pen.position.set(2.18,-1,0);pen.rotation.z=-.33
shadow(pen,.08,-.08,.26,4,40,-.16)
box(pen,0x396384,0,0,0,.208,3.9,.21,.09)
for(let y of [1.07,1.19,-1.63])box(pen,0xfeaf45,0,y,0,.218,.077,.22,.03)
box(pen,0xffd870,0,1.38,.13,.064,.97,.04)
shadow(phone,.08,-.13,3.46,6.72,44,-.185)
box(phone,0x263364,0,0,.03,3.49,6.75,.45,.22)
box(phone,0x0e1224,0,0,.2,3.402,6.66,.19,.09)
for(let y of [1.42,.78])box(phone,0x7783a4,-1.75,y,.08,.068,.46,.14)
let ui=tex(960,1920,()=>{}),c=ui.image.getContext('2d')
ui.generateMipmaps=false;ui.minFilter=T.LinearFilter
obj(phone,new T.PlaneGeometry(3.23,6.46),new T.MeshBasicMaterial({map:ui,transparent:true}),0,0,.299)
const navy='#141e38',mint='#71f0c8',teal='#006955',red='#b63835',cream='#fffbf2',gray='#62728a'
function rect(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function txt(s,x,y,size,color=navy,align='left',width=830){
 c.font='900 '+size+'px "Malgun Gothic", sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=c.strokeStyle=color;c.lineWidth=size*.024;c.lineJoin='round';c.strokeText(s,x,y,width);c.fillText(s,x,y,width)
}
const price=n=>Math.round(n).toLocaleString('en-US')+'원'
const tx=[[6,'급여 입금',2800000],[219,'카드값',-1380000],[389,'월세',-1100000],[505,'보험료',-240000],[694,'통신비',-76800]]
let face
window.init=async src=>{face=new Image();face.src=src;await face.decode()}
function screen(f){
 let chat=f>=975&&f<1117,coffee=f>=1117,shoe=f>=608&&f<690,plan=f>=142&&f<216
 c.clearRect(0,0,960,1920);c.save();c.beginPath();c.roundRect(0,0,960,1920,78);c.clip()
 let g=c.createLinearGradient(0,0,520,1370);g.addColorStop(0,chat?'#b5defc':coffee?'#fff3d3':'#e3f7ed');g.addColorStop(1,chat?'#e2f0ff':'#fffaf2')
 c.fillStyle=g;c.fillRect(0,0,960,1920)
 txt(f<216?'09:00':f<502?'09:01':f<975?'09:02':'09:03',82,62,37)
 rect(338,24,284,66,36,'#101325');rect(798,45,73,32,8,navy);rect(875,53,6,16,3,navy)
 for(let i=0;i<4;i++)rect(711+i*17,77-i*8-10,11,10+i*8,4,navy)
 let title=chat?'콩이':coffee?'사내 카페':shoe?'나의 찜 목록':plan?'적금 이체':'당근은행'
 txt('‹',64,199,83);txt(title,480,194,58,navy,'center')
 for(let i=0;i<3;i++)rect(817+24*i,189,12,12,6,navy)
 if(chat){
  for(let [i,start,msg] of [[0,978,'모찌 언니!'],[1,1018,'오늘 월급날이잖아요!'],[2,1071,'커피 사 주세요!']]){
   let a=S((f-start+1)/6);if(!a)continue
   let y=342+i*243+(1-a)*60
   c.globalAlpha=a;c.save();c.beginPath();c.arc(128,y+61,76,0,7);c.clip();c.drawImage(face,54,531,230,230,52,y-15,152,152);c.restore()
   txt('콩이',239,y+12,43)
   let w=[416,680,554][i];rect(228,y+59,w,139,39,i===2?'#ffe37a':'#ffffff')
   txt(msg,266,y+126,64,navy,'left',w-75);c.globalAlpha=1
  }
 }else if(coffee){
  rect(54,310,852,805,55,navy)
  txt('오늘의 메뉴',480,417,57,'#ffda70','center')
  for(let [i,s,n] of [[0,'아메리카노',1700],[1,'카페라테',2500],[2,'바닐라라테',2900]]){
   let y=573+148*i
   if(!i&&f>1133)rect(89,y-64,782*S((f-1133)/8),128,30,'#225958')
   txt(s,130,y,59,i?cream:mint);txt(price(n),828,y,61,i?cream:mint,'right')
  }
  if(f>=1180){
   let a=S((f-1180)/8);c.translate(0,(1-a)*620);rect(43,480,874,1000,65,'#fffcf5')
   txt('아메리카노   ×   2잔',480,606,64,navy,'center');txt('3,400원',480,755,118,navy,'center')
   rect(137,867,686,4,2,'#d8cec5');txt('내 잔액',141,965,57,gray);txt('3,200원',816,965,68,navy,'right')
   if(f>=1213){rect(98,1066,764,146,42,'#ffded1');txt('200원 부족',480,1133,77,red,'center')}
  }
 }else if(shoe){
  rect(61,315,838,800,58,'#fffefd')
  c.save();c.translate(481,593-15*sin(f*.12));c.rotate(-.18)
  c.fillStyle='#3e8779';c.fill(new Path2D('M-263 50L-244 -110 Q-239 -155 -199 -130 Q-90 -44 -53 -164 L-10 -169 Q110 -36 233 -8 Q286 12 286 67 L-233 104Z'))
  rect(-273,34,570,86,43,'#ffc45c');rect(-268,32,565,60,30,'#ffe6b5')
  c.rotate(.64);for(let i=0;i<3;i++)rect(-106+i*53,-142,25,89,12,'#fff7e7')
  c.restore();txt('데일리 운동화',480,866,55,navy,'center');txt('60,000원',480,1001,94,teal,'center')
  rect(63,1176,834,152,38,navy);txt('잔액   80,000원',480,1246,64,mint,'center')
 }else if(plan){
  txt('내 적금 통장으로',480,383,60,teal,'center')
  const n=Math.min(7,Math.floor((f-142)/5)+1)
  txt(price(10**(n-1)),480,579,110,navy,'center')
  rect(115,700,730,4,2,'#aac7bf');txt('출금 가능   2,800,000원',480,804,54,gray,'center')
  rect(87,958,786,166,45,navy);txt('이체하기',480,1038,72,mint,'center')
 }else{
  let j=tx.filter(t=>f>=t[0]).length-1,i=Math.max(0,j),[start,label,amount]=tx[i],v=S((f-start+1)/16)
  let sum=tx.slice(0,i).reduce((v,t)=>v+t[2],0)
  rect(48,316,864,459,56,navy);txt('모찌의 월급 통장',480,433,55,cream,'center')
  txt(price(sum+v*amount),480,601,119,j===4?'#ffda70':mint,'center',792)
  for(let k=j;k>=0;k--){
   let [at,name,amt]=tx[k],a=S((f-at+1)/6),y=919+(j-k)*171+(1-a)*50
   c.globalAlpha=a
   if(k===j)rect(51,y-75,858,152,40,amt>0?'#b1f4d8':'#ffded2')
   txt(name,91,y,59,navy);txt((amt>0?'+':'−')+price(Math.abs(amt)),866,y,65,amt>0?teal:red,'right',525);c.globalAlpha=1
  }
 }
 c.restore();ui.needsUpdate=true
}
const shelf=obj(water,new T.PlaneGeometry(18,18),new T.MeshBasicMaterial({map:wood}),0,0,-.1)
let cups=[]
for(let i=0;i<2;i++){
 let cup=group(water);cup.position.set(i?1.05:-1.05,0,0)
 shadow(cup,.12,-.21,1.7,1.87,250,-.09)
 const paper=new T.MeshStandardMaterial({color:0xfff8e9,side:T.DoubleSide})
 const cyl=(a,b,h,z,m)=>{let o=obj(cup,new T.CylinderGeometry(a,b,h,72,1,true),m,0,0,z);o.rotation.x=Math.PI/2}
 cyl(.887,.652,2.1,1.05,paper)
 const ring=(r,t,z,m)=>obj(cup,new T.TorusGeometry(r,t,14,72),m,0,0,z)
 ring(.887,.044,2.095,0xfff8ee);ring(.65,.022,.03,0xdecbbc)
 let pool=obj(cup,new T.CircleGeometry(.85,72),new T.MeshPhongMaterial({color:0x8dd8eb,shininess:41,specular:0x456682}),0,0,1.87)
 let wave=ring(.58,.014,1.89,0xe8ffff),ice=[]
 for(let j=0;j<2;j++){
  let a=j*Math.PI+.17*i,block=group(cup)
  box(block,new T.MeshPhongMaterial({color:0x93c6e9,transparent:true,opacity:.81,specular:0xbaffff,shininess:23}),0,0,0,.658,.658,.658,.097)
  box(block,0xdaf8ff,-.03,.25,.33,.39,.027,.012,.005)
  box(block,0xf2ffff,.245,.1,.33,.019,.213,.014,.004)
  for(let k=0;k<6;k++)obj(block,new T.SphereGeometry(rand()*.028+.008,8,8),0xcffaff,rand()*.42-.21,rand()*.42-.21,.327)
  ice.push({block,a,hit:1475+31*i+j*11})
 }
 cups.push({ice,wave})
}
window.paint=f=>{
 water.visible=f>=1464;desk.visible=!water.visible
 if(water.visible){
  for(const {ice,wave} of cups){
   let v=0
   for(let {block,a,hit} of ice){
    const dt=(f-hit)/30,drop=Math.max(-dt,0),t=Math.max(dt,0)
    block.visible=dt>-.35
    let bob=Math.exp(-6*t)*sin(19*t)
    block.position.set(.412*Math.cos(a),.414*sin(a)+drop*2.4,2.095+34*drop**2-.21*bob)
    block.rotation.set(.16+.18*sin(a)+drop*3+.1*bob,.27*sin(a+2)-3*drop,a*.61+drop*3+.21*bob)
    if(dt>=0)v=t
   }
   wave.scale.setScalar(.8+.6*S(v*4));wave.visible=v<.45
  }
  cam.position.set(.38*sin(f*.051),-5.4,8.85+.55*S((f-1464)/90));cam.lookAt(0,0,1.45)
 }else{
  screen(f)
  let amt=tx.map(([at])=>{let n=f-at;return n<0?0:Math.exp(-.23*n)*sin(2.45*n)}).reduce((a,b)=>a+b)
  phone.rotation.z=.045*sin(.011*f+.7)+.022*amt;phone.position.x=.066*amt
  let y=f>=1180?.69:f>=608&&f<690?.64:f>=823&&f<880?.22:1.05
  let z=f<72?8.97-.88*S(f/67):f>=823&&f<880?9.78:8.63+.17*sin(f*.039)
  cam.position.set(-.42+.48*sin(.023*f),y-1.11,z);cam.lookAt(0,y,.20)
 }
 R.render(scene,cam);return R.domElement.toDataURL('image/jpeg',.965).split(',')[1]
}
