import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI}=Math
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const ball=new T.SphereGeometry(1,24,16),cube=new T.BoxGeometry(),palette=new Map()
function place(p,m,x=0,y=0,z=0){p.add(m);m.position.set(x,y,z);return m}
const group=(p,...xyz)=>place(p,new T.Group(),...xyz)
function mat(c){
 if(c.isMaterial)return c
 if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial({color:c,roughness:.66}))
 return palette.get(c)
}
const obj=(p,g,c,...xyz)=>place(p,new T.Mesh(g,mat(c)),...xyz)
function oval(p,c,x,y,z,w,h=w,d=w){const m=obj(p,ball,c,x,y,z);m.scale.set(w,h,d);return m}
function box(p,c,x,y,z,w,h,d,r=0){
 const m=obj(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,c,x,y,z)
 if(!r)m.scale.set(w,h,d)
 return m
}
function tube(p,c,r,pts){return obj(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a))),18,r,8),c)}
function label(p,x,y,z,w,h,txt,bg,fg='#fff'){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*h/w)
 const g=cv.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,cv.width,cv.height);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle'
 g.font='900 '+Math.round(cv.height*.71)+'px "Malgun Gothic"';g.fillText(txt,512,cv.height*.49,970)
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
 return obj(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
const ink='#202944',snow='#f2fcff',mustard='#ffb52e',red='#e93d35',blue='#186bde',mint='#079f84'
export function satchel(p){
 const bag=group(p)
 tube(bag,ink,.037,[[-.17,.29,0],[-.15,.46,0],[.15,.46,0],[.17,.29,0]])
 box(bag,'#984011',0,0,0,.77,.82,.37,.15)
 box(bag,mustard,0,.014,.048,.752,.795,.374,.146)
 box(bag,'#e57212',0,-.148,.227,.627,.363,.162,.07)
 box(bag,'#ffb324',0,-.148,.255,.601,.313,.172,.066)
 box(bag,ink,0,-.074,.344,.5,.02,.011)
 box(bag,paper,.176,-.123,.36,.036,.085,.015,.007)
 for(const s of [-1,1])box(bag,ink,s*.274,.16,.219,.066,.176,.042,.02)
 oval(bag,paper,0,.182,.252,.095,.079,.026)
 for(const s of [-1,1]){
  oval(bag,paper,s*.045,.263,.252,.028,.061,.019).rotation.z=-s*.26
  oval(bag,ink,s*.034,.188,.28,.011)
 }
 return bag
}
const paper='#fff4d8'
// Padded articulated arm with a wrist target in torso space. The fingers
// sweep over the palm, leaving two shallow grooves at the tips.
function winterArm(m,{arm,s}){
 const sleeve=group(m.body),cuff=group(sleeve),paw=group(sleeve)
 const rings=Array.from({length:5},(_,i)=>oval(sleeve,'#ee4537',0,0,0,.189-i*.009,.17,.184-i*.009))
 oval(cuff,'#892134',0,0,0,.153,.091,.153)
 oval(cuff,'#ca3431',0,-.048,0,.151,.067,.151)
 const cream='#fff4e5'
 oval(paw,cream,0,0,0,.132,.133,.106)
 oval(paw,cream,-s*.112,.007,.038,.058,.083,.06).rotation.z=-s*.28
 for(let j=-1;j<=1;j++){
  const pad=oval(paw,cream,j*.074,.092-.021*Math.abs(j),.018,.055,.078,.087)
  pad.rotation.z=-j*.18
  oval(paw,'#f6b7ae',j*.068,.105-.022*Math.abs(j),.101,.026,.027,.01)
 }
 oval(paw,'#f5b3ac',0,-.016,.102,.064,.045,.014)
 for(const j of [-1,1]){
  tube(paw,'#cc9b86',.004,[[j*.039,.072,.1],[j*.039,.111,.094],[j*.04,.14,.08]])
 }
 const up=new T.Vector3(0,1,0)
 return (on,gesture,t,u,bag,turn,squeeze,beat)=>{
  arm.visible=!on;sleeve.visible=on
  if(!on)return
  const start=new T.Vector3(.454*s*squeeze,1.535,.024)
  const wrist=new T.Vector3(s*.60*squeeze,1.001+.039*sin(t*5+s),.289)
  let rot=-2.46,spread=-s*.22
  const blend=(x,y,z,f)=>wrist.lerp(new T.Vector3(x,y,z),f)
  if(gesture==='wave'&&s<0){
   const f=smooth(u/.21)*(1-smooth((u-.66)/.21))
   blend(-.81+.113*sin(t*12),1.94+.055*cos(10*t),.55,f)
   rot+=2.53*f;spread+=f*(.2+.52*sin(12*t))
  }else if(gesture==='reach'&&s<0){
   const f=smooth(u/.23)*(1-smooth((u-.8)/.25))
   blend(-.66-.09*sin(t*6),1.715+.055*cos(t*6),1.04,f)
   rot+=2.54*f;spread+=.29*f
  }else if(['adjust','crush','reach'].includes(gesture)){
   const f=gesture==='adjust'&&s<0?smooth(turn*1.9):1
   blend(bag.x+s*.301,bag.y+.202+.044*sin(PI*turn),bag.z+.252,f)
   rot+=2.21*f;spread=s*1.34*f
  }else if(gesture==='shiver'){
   const f=smooth(u/.37)*(1-smooth((u-.62)/.22))
   blend(s*.23,1.44+.028*cos(t*29),.543,f)
   rot+=1.5*f;spread=-.51*s
  }else if(gesture==='sweat'&&s>0){
   const f=smooth((u-.35)/.23)*(1-smooth((u-.71)/.25))
   blend(.54,1.96,.67,f);rot+=2.24*f
  }else if(gesture==='hop'){
   const f=Math.sin(PI*Math.min(1,u/.42))
   blend(s*.85,1.625,.38,f);rot+=1.87*f
  }
  if(gesture==='droop'||gesture==='hop'){
   wrist.x+=s*.065;wrist.z+=.092
   const slump=smooth((u-.46)/.4)
   start.y-=.136*slump;wrist.y-=.053*slump
  }
  if(beat){
   const g=beat
   if(g.grip){
    blend(s*.383*squeeze,1.39+.055*g.grip,.59*squeeze,g.grip)
    rot+=1.32*g.grip
   }
   if(g.farewell&&s>0){
    blend(.81+.102*sin(13*t),1.85+.038*cos(13*t),.57,g.farewell)
    rot+=2.38*g.farewell
    spread+=.34*sin(13*t)*g.farewell
   }
   const free=!['adjust','reach','wave','crush'].includes(gesture)
   const weight=free?1:.24
   start.y+=.047*g.raise-.088*g.slump+.12*g.shrug
   wrist.y+=weight*(.25*g.raise-.08*g.slump+.131*g.shrug-((s===g.handSide||g.bothHands)?.163*g.beatHand:0))
   if(free){
    blend(s*.47,1.53,.57,g.fist)
    blend(s*.154,1.38,.626,g.gather)
    blend(-s*.29,1.29+s*.083,.587,g.fold)
    if(s<0){
     blend(-.71,1.52,.59,g.palm);rot+=1.86*g.palm
     blend(-.77+.094*sin(t*15),1.93,.53,g.wave);rot+=2.48*g.wave
    }
   }
  }
  const bend=start.clone().lerp(wrist,.46)
  bend.x+=s*.21;bend.y-=.18
  if(m.fabric){
   bend.x+=.083*m.fabric.cuff;bend.y+=.053*m.fabric.lift;bend.z+=.04*m.fabric.drag
  }
  const axis=wrist.clone().sub(bend).normalize()
  const end=wrist.clone().addScaledVector(axis,-.141)
  const arc=new T.QuadraticBezierCurve3(start,bend,end)
  rings.forEach((p,j)=>{
   p.position.copy(arc.getPoint(j/4))
   p.quaternion.setFromUnitVectors(up,arc.getTangent(j/4))
  })
  cuff.position.copy(end);cuff.quaternion.setFromUnitVectors(up,axis)
  paw.scale.setScalar(1-.14*Math.max(beat?.fist||0,beat?.grip||0))
  paw.position.copy(wrist);paw.rotation.set(rot,0,spread,'ZXY')
 }
}
function sweatDrop(head){
 const drop=group(head)
 const blue=new T.MeshBasicMaterial({color:'#59ccff'})
 oval(drop,blue,0,0,0,.063,.082,.052)
 obj(drop,new T.ConeGeometry(.059,.127,24),blue,0,.092,0)
 oval(drop,new T.MeshBasicMaterial({color:'#efffff'}),-.019,.014,.048,.015,.025,.008)
 return (active,u)=>{
  drop.visible=active
  if(active){
   const fall=smooth((u-.42)/.49)
   drop.scale.setScalar(smooth((u-.36)/.1)*(1-smooth((u-.8)/.14)))
   drop.position.set(-.511-.055*fall,.282-.49*fall,.632)
  }
 }
}

// Place each hanging board on the near side of the overhead rails. Its
// world size is capped by the camera frustum, including at peak zoom.
function wayfinding(scene){
 const panels=new Map()
 const specs={
  snowstop:['BUS   273   •   시청 방면','#1356a3',snow],
  boarding:['273   |   시청 방면','#132036','#ffcb45'],
  metro:['②   이번 역   을지로입구','#006a56',snow],
  transfer:['↘   ②   지하철 환승   120 m','#0a594e',snow],
  platform:['②    을지로입구    →    시청','#0a594e',snow]
 }
 const hide=()=>{for(const {mount} of panels.values())mount.visible=false}
 function show(camera,set){
  const key=set==='bus'?'boarding':set==='depart'?'platform':set
  const [text,bg,fg]=specs[key]
  if(!panels.has(key)){
   const mount=group(scene)
   box(mount,ink,0,0,-.042,1.056,.201,.075,.029)
   if(key!=='snowstop'){
    for(const x of [-.39,.39])box(mount,'#54647b',x,.31,-.05,.023,.47,.022)
   }else box(mount,snow,0,.098,0,1.05,.024,.06,.012)
   const face=label(mount,0,0,0,1,.159,text,bg,fg)
   panels.set(key,{mount,face})
  }
  const {mount,face}=panels.get(key)
  mount.visible=true
  const depth=camera.position.z-(key==='snowstop'?-1.66:key==='platform'?-1.12:set==='bus'?2.4:.76)
  const units=2*depth*Math.tan(camera.fov*PI/360)/1920
  const size=Math.min(865,Math.max(704,(key==='snowstop'?3.86:2.69)/units))
  const y=key==='snowstop'?Math.max(353,960-(4.13-camera.position.y)/units+camera.rotation.x*depth/units):
   key==='platform'?(set==='depart'?119:275):key==='transfer'?125:Math.min(254,135+(camera.position.z-7)*16)
  mount.scale.setScalar(size*units)
  mount.position.set(0,(960-y)*units,-depth).applyMatrix4(camera.matrixWorld)
  mount.quaternion.copy(camera.quaternion)
  mount.updateMatrixWorld(true)
  const corners=[[-.5,-.0795],[.5,.0795]].map(([a,b])=>face.localToWorld(new T.Vector3(a,b,0)).project(camera))
  const [l,r]=corners
  return {text,left:540*(1+l.x),right:540*(1-r.x),top:960*(1-r.y),bottom:960*(1-l.y)}
 }
 return {show,hide}
}

function outfit(m){
 const coat=group(m.body),bag=satchel(m.body),straps=group(m.body)
 const down='#f3493b',panels=[]
 for(let i=0;i<4;i++){
  const w=[.59,.62,.605,.55][i]
  const puff=oval(coat,down,0,.969+i*.193,.007,w,.17,w*.84)
  panels.push(puff)
  puff.geometry=ball.clone()
  const pts=puff.geometry.attributes.position
  for(let k=0;k<pts.count;k++){
   const round=v=>Math.sign(v)*Math.pow(Math.abs(v),.68)
   pts.setXYZ(k,round(pts.getX(k)),round(pts.getY(k)),round(pts.getZ(k)))
  }
  puff.geometry.computeVertexNormals()
 }
 box(coat,'#94273a',0,1.218,.525,.043,.712,.028,.012)
 box(coat,paper,0,1.401,.56,.046,.095,.034,.01)
 for(const s of [-1,1]){
  box(coat,'#ac2c3d',s*.405,1.089,.495,.04,.19,.025,.016).rotation.z=s*.39
  tube(straps,ink,.053,[[s*.32,1.58,-.35],[s*.34,1.68,.02],[s*.36,1.49,.485],[s*.425,1.2,.53],[s*.52,.975,.17]])
 }
 const arms=m.side.map(side=>winterArm(m,side)),drop=sweatDrop(m.head)
 oval(coat,'#ffda93',0,1.56,0,.65,.139,.57)
 return (set,t,u,bagMove,gesture,beat)=>{
  const on=commuteSets.includes(set),platform=set==='platform'||set==='depart',bus=set==='bus',train=set==='metro'
  coat.visible=on;bag.visible=straps.visible=on&&!platform;m.badge.visible=!on
  drop(on&&gesture==='sweat',u)
  if(!on){arms.forEach(p=>p(false));return}
  gesture??=bus?'adjust':train?'crush':null
  const squeeze=set==='transfer'?.952:bus||train?.87+.057*cos(t*5):1
  coat.scale.set(squeeze,1,squeeze)
  straps.scale.copy(coat.scale)
  const f=m.fabric
  panels.forEach((p,i)=>{
   const a=(3-i)/3
   p.position.x=f?.065*f.hem*a*a:0
   p.position.y=.969+i*.193+(f?.052*f.lift*a:0)
   p.position.z=.007+(f?.036*f.drag*a:0)
   p.rotation.z=f?.078*f.hem*a:0
  })
  const catchUp=bus?smooth(bagMove?(t-bagMove[0])/(bagMove[1]-bagMove[0]):(u-.63)/.29):0
  const pull=gesture==='reach'?smooth((u-.6)/.36):0
  const x=bus?.646*(1-catchUp):train?.03+.92*pull:.655
  bag.position.set(x+.032*sin(t*6),1.146+.047*cos(t*7)+pull*.23,bus?.35+.45*catchUp:train?.795:.238)
  bag.rotation.set(-.1,bus?.91-.86*catchUp:train?.12:.73,.086*sin(t*6)+pull*.42)
  if(f){bag.rotation.z+=.18*f.badge;bag.position.y+=.036*f.lift}
  if(bus)bag.position.y+=.092*sin(PI*catchUp)
  for(const pose of arms)pose(true,gesture,t,u,bag.position,catchUp,squeeze,beat)
  if(gesture==='hop')m.root.position.y+=.31*Math.sin(Math.PI*Math.min(1,u/.3))
  if(gesture==='droop')m.body.rotation.z-=.115*smooth((u-.51)/.28)
  if(bus||train){
   m.body.rotation.z+=.064*sin(t*4.4)+.036*cos(t*6.8)
   m.body.scale.x*=.965+.032*cos(t*4)
  }
 }
}
export const commuteSets=['snowstop','boarding','bus','transfer','metro','platform','depart']
function passenger(p,i,x,y,z,back=false){
 const r=group(p,x,y,z)
 const c=['#4763a3','#5f437a','#567c76','#b45e39','#cc7794','#445576','#879aba','#adb871'][i%8]
 const f=['#c18154','#efc39a','#97919b','#ffe2ac','#a45133'][i%5]
 const cap=['#e58152','#3f5a85','#e3b159','#3b907f'][i%4]
 for(const s of [-1,1]){
  oval(r,ink,s*.18,.389,0,.202,.48,.23)
  oval(r,c,s*.48,1.18,0,.2,.5,.235)
 }
 for(let a=0;a<4;a++)oval(r,c,0,.742+a*.236,0,.559,.281,.49)
 oval(r,cap,0,1.61,0,.6,.154,.55)
 oval(r,f,0,2.188,0,.713,.67,.625)
 for(const s of [-1,1]){
  oval(r,f,s*.505,2.6,0,.202,.212,.142)
  oval(r,'#764543',s*.519,2.604,.088,.132,.14,.074)
  oval(r,ink,s*.242,2.24,.569,.083,.106,.048)
  oval(r,snow,s*.242-.021,2.28,.611,.023)
  oval(r,'#e6947e',s*.385,2.084,.513,.086,.045,.029)
 }
 oval(r,paper,0,2.032,.575,.248,.161,.106)
 oval(r,'#382a33',0,2.09,.677,.084,.061,.037)
 if(i%3!==1){
  oval(r,cap,0,2.711,0,.664,.358,.58)
  oval(r,cap,0,2.613,0,.72,.13,.629)
  oval(r,paper,0,3.091,0,.139)
 }
 if(back){r.rotation.y=PI;box(r,'#3e4257',0,1.13,-.48,.83,1,.39,.18)}
 return r
}
export function commuteRig(scene){
 const front=group(scene),people=[]
 for(const s of [-1,1]){
  const r=passenger(front,s===1?5:2,s*1.46,0,.5,true);oval(r,'#373451',0,.09,0,.513,.1,.32)
  people.push([s,r])
 }
 const draw=(m,set,t,dur,bagMove,gesture,beat)=>{
  const u=t/dur
  m.dress??=outfit(m);m.dress(set,t,u,bagMove,gesture,beat)
  front.visible=['boarding','bus','metro','platform'].includes(set)
  if(!front.visible)return
  for(const [s,r] of people){
   const tangle=gesture==='reach'?smooth((u-.66)*4):0
   const slide=set==='platform'?smooth(u*2.5):0
   const gap=set==='boarding'?1.95-.51*smooth(u*1.35):set==='bus'?1.48-.225*smooth(u*2):1.34
   r.position.set(s*(gap+slide*2.7+(s>0?.19:.052))+.103*sin(t*4.4)-tangle*.28,0,.56+.22*s+tangle*1.12+slide)
   if(set==='bus'){r.position.x=s<0?-1.21-.19*(1-smooth(u*3)):1.94;r.position.z=s<0?1.48:-.13}
   if(gesture==='reach')r.position.x+=s*.37
   r.rotation.y=PI-s*(set==='metro'?1.64:.48)
   r.rotation.z=.054*sin(t*4.4)+s*.05
   r.scale.setScalar(set==='bus'&&s<0?.886:set==='metro'?(s===1?1.115:.94):(s===1?1.01:1.09))
  }
 }
 const signs=wayfinding(scene)
 draw.sign=signs.show
 draw.reset=()=>{front.visible=false;signs.hide()}
 return draw
}
export function winterRoom(set){
 const root=new T.Scene(),updates=[]
 root.userData.tick=t=>updates.forEach(f=>f(t))
 place(root,new T.DirectionalLight('#e3f6ff',1.94),-3,6,4)
 root.add(new T.HemisphereLight('#f1fcff','#c0b6cc',1.65))
 root.background=new T.Color('#b2d8ff')
 const pavement='#939fb5'
 const floor=box(root,pavement,0,-.081,0,32,.16,32)
 const bus=set==='bus'||set==='boarding'
 if(set==='snowstop'){
  floor.material=mat(snow)
  for(let i=-4;i<=4;i++){
   const y=2+sin(i*3.9)
   box(root,'#7291bb',i*1.62,y,-8,1.5,y*2,1)
   for(let j=0;j<7;j++)for(let k=-1;k<2;k++)box(root,j%3?'#496593':'#ffdf99',i*1.62+.44*k,.3+.6*j,-7.48,.21,.28,.06)
  }
  for(const s of [-1,1]){
   box(root,ink,s*2,2,-2,.13,4,.18)
   oval(root,snow,s*2,.1,-1,1.21,.32,.86)
  }
  box(root,'#6f97c2',0,2,-2.22,4,.15,.16)
  box(root,oakColor,0,.76,-1.78,3.66,.14,.65,.06)
  for(const s of [-1,1])box(root,ink,1.41*s,.38,-1.79,.14,.75,.55)
  for(let i=0;i<228;i++){
   const flake=oval(root,snow,4*sin(i*71),0,1-6*(.5+.5*cos(i*34)),.012+.019*(i%4)/3)
   updates.push(t=>{flake.position.y=6-((i*.732+t*(.64+.15*(i%5)))%6);flake.position.x=4*sin(i*71)+.25*sin(t*2+i)-.21*t})
  }
 }else if(bus||set==='metro'){
  const rail=bus?'#ffb222':'#c2ced9',stripe=bus?blue:mint
  box(root,ink,0,2,-7,13,9,.3)
  box(root,snow,0,5.03,-2,8,.15,12)
  for(const s of [-1,1]){
   box(root,snow,3.1*s,2,-2,.12,6,14)
   box(root,'#406389',3*s,2.75,-2,.12,2.8,12)
   box(root,rail,(bus?1.61:1.88)*s,2.42,.41,.094,4.84,.094,.038)
   box(root,rail,s*1.29,4.44,-1,.091,.091,10)
  }
  for(let j=0;j<4;j++){
   const z=-.64-j*1.52
   box(root,rail,0,4.42,z,5,.084,.084)
   for(let i=-2;i<=2;i++){
    if((Math.abs(i)<=1&&!j)||(!bus&&j===1))continue
    const loop=group(root,i*.862,4.41,z)
    box(loop,ink,0,-.198,0,.068,.39,.064)
    obj(loop,new T.TorusGeometry(.173,.044,10,30),bus?mustard:paper,0,-.513,0)
    updates.push(t=>loop.rotation.z=.19*sin(t*4.4-j*.28)+.045*cos(6*t+i))
   }
  }
  box(root,stripe,0,3.8,-4.68,6.1,1.54,.22)
  for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
   const n=5*j+i+2,r=passenger(root,n,(i+.27*(j%2))*1.39,0,-1.17-j*1.08,n%4===0)
   r.scale.setScalar(.9+(n*7%5)*.073)
   r.rotation.y+=(n%3-1)*.64
   updates.push(t=>{r.rotation.z=.063*sin(t*4.4+.18*n);r.position.x=(i+.27*(j%2))*1.39+.078*cos(t*4.4+.4*j)})
  }
 }else{
  for(let i=-10;i<11;i++)box(root,'#677381',i*.78,.003,0,.011,.01,13)
  box(root,mustard,0,.017,-.98,24,.036,.33)
  for(let i=-36;i<=36;i++)box(root,'#f8d67a',.15*i,.039,-.98,.077,.018,.21)
  box(root,'#23375b',0,2.4,-6,26,6,.2)
  const wagon=group(root,0,0,-2.65)
  box(wagon,'#c4d4eb',0,2,-.37,27,4.4,.48)
  box(wagon,mint,0,.732,.02,27,.37,.1)
  for(let i=-4;i<=4;i++){
   const x=2.95*i
   box(wagon,ink,x,2.327,0,2.777,2.226,.12,.06)
   box(wagon,'#567596',x,2.327,.07,2.61,2.062,.12,.052)
   if(i!==0||set!=='depart'){
    for(const s of [-1,1]){
     const r=passenger(wagon,Math.abs(i*2+s),x+s*.59,.69,.18,i%2===0)
     r.scale.setScalar(.84)
    }
   }
   box(wagon,'#dce7ed',x,.62,.84,2.97,1.26,.111)
   box(wagon,mint,x,.782,.913,2.97,.322,.04)
   box(wagon,ink,x+1.46,2.32,.83,.097,4.1,.08)
  }
  if(set==='depart'){
   const bag=satchel(wagon);bag.scale.setScalar(1.82);bag.position.set(.14,2.093,.62)
   updates.push(t=>{wagon.position.x=.83+Math.max(0,t-1.84)**2*1.24;bag.rotation.z=.09*sin(t*5)})
  }

 }
 return root
}
const oakColor='#b96936'
