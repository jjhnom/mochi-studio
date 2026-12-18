import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {avenue} from './avenue.js'
import workplace from './workplace.json'
export {workplace}

// The background pass draws behind the cast. Keep furniture behind the acting marks.
export function buildWorkplace(id){
 const scene=new T.Scene(),plan=workplace[id],ticks=[]
 scene.userData.lighting=plan
 scene.userData.tick=(t,env)=>ticks.forEach(fn=>fn(t,env))
 const night=id==='rooftop_night',rain=id==='meeting_rain'
 const ink='#203452',milk='#fff6dd',honey='#ffb54b',aqua='#29b4ab',red='#f16653',wood='#cf8854'
 const rnd=i=>{const x=Math.sin(i*57.26+7.2)*12478;return x-Math.floor(x)}
 const materials=new Map(),geometry=new Map()
 function mesh(g,c,x,y,z){
  if(typeof c==='string'){
   if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.71}))
   c=materials.get(c)
  }
  const obj=new T.Mesh(g,c);obj.position.set(x,y,z);scene.add(obj);return obj
 }
 function box(x,y,z,w,h,d,c,r=0){
  const key=[w,h,d,r].join()
  if(!geometry.has(key))geometry.set(key,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d))
  return mesh(geometry.get(key),c,x,y,z)
 }
 const ball=new T.SphereGeometry(1,16,12)
 function oval(x,y,z,w,h,d,c){const o=mesh(ball,c,x,y,z);o.scale.set(w,h,d);return o}
 const tube=(x,y,z,r,h,c,k=1)=>mesh(new T.CylinderGeometry(r,r*k,h,24),c,x,y,z)
 const lit=color=>new T.MeshBasicMaterial({color})
 function paint(x,y,z,w,h,width,height,fn){
  const el=document.createElement('canvas');el.width=width;el.height=height
  fn(el.getContext('2d'),width,height)
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
 }
 function sign(x,y,z,w,h,txt,bg,fg){
  return paint(x,y,z,w,h,960,Math.round(960*h/w),(g,W,H)=>{
   g.fillStyle=bg;g.beginPath();g.roundRect(0,0,W,H,.17*H);g.fill()
   g.textAlign='center';g.textBaseline='middle';g.font='900 '+Math.floor(H*.62)+'px "Malgun Gothic"'
   g.fillStyle=fg;g.fillText(txt,W/2,H*.47,W*.87)
  })
 }
 if(plan.weather)return avenue({scene,plan,id,box,oval,tube,paint,lit,mesh,rnd})
 const floorColor={office_day:'#f0ca8c',meeting_rain:'#4a7695',pantry:'#df995a',copy_room:'#9bbcb9',corner_store:'#e6e0ce',rooftop_night:'#29355c'}[id]
 scene.background=new T.Color(floorColor)
 const key=new T.DirectionalLight(plan.key,night?1.1:2.24);key.position.set(-5,7,3)
 scene.add(key,new T.HemisphereLight(night?'#8ba5e4':'#fffdf8',rain?'#657193':'#ecbc91',night?.93:1.68))
 paint(0,-.005,0,24,24,1536,1536,(g,W,H)=>{
  const plank=id==='pantry'||id==='office_day'
  g.fillStyle=floorColor;g.fillRect(0,0,W,H)
  for(let i=0;i<32;i++)for(let j=0;j<32;j++){
   g.fillStyle=i%2===j%2?'#ffffff10':'#0d172712'
   g.fillRect(i*48,j*48,47,47)
  }
  if(plank){
   g.fillStyle=floorColor;g.fillRect(0,0,W,H)
   for(let j=0;j<64;j++)for(let i=-1;i<9;i++){
    const x=184*i+Math.floor(178*rnd(j))
    g.fillStyle='rgba(85,32,13,'+(.15*rnd(i+8*j))+')';g.fillRect(x,j*24,183,23)
   }
   g.fillStyle='#fff8bc64'
   for(let i=-2;i<=2;i++){const x=W/2+i*90;g.beginPath();g.moveTo(x-120,553);g.lineTo(x-50,553);g.lineTo(x+310,1100);g.lineTo(x+240,1100);g.fill()}
  }
  let grad=g.createLinearGradient(0,550,0,820);grad.addColorStop(0,'#0a153888');grad.addColorStop(1,'#0a153800');g.fillStyle=grad;g.fillRect(0,0,W,H)
 }).rotation.x=-Math.PI/2
 function plant(x,y,z,s=1){
  tube(x,y+.23*s,z,.268*s,.46*s,milk,.72)
  tube(x,y+.45*s,z,.255*s,.04*s,'#673d2d')
  for(let j=-3;j<=3;j++){
   const a=j*.32
   oval(x+.47*s*Math.sin(a),y+s*(.42+.54*Math.cos(a)),z+.14*Math.sin(j*3.7)*s,.125*s,.56*s,.12*s,['#26a27b','#167759','#63c865'][(j+3)%3]).rotation.z=-a
  }
 }
 function pendant(x,y,z,c){
  tube(x,y+1.96,z,.021,4,ink);tube(x,y,z,.116,.32,c,3.15)
  oval(x,y-.165,z,.273,.108,.26,lit('#fff5be'))
  const l=new T.PointLight('#ffbf59',1.1,2.6);l.position.set(x,y-.29,z+.14);scene.add(l)
 }
 function city(){
  paint(0,3,-7,30,18,3000,1800,(g,W,H)=>{
   const gradient=g.createLinearGradient(0,350,0,1120)
   const palette=night?['#12163f','#4147a0','#fc83ae']:rain?['#344e76','#6699b0','#c0d6df']:['#31a8ed','#7ae1ff','#fff7cc']
   palette.forEach((c,i)=>gradient.addColorStop(i/2,c));g.fillStyle=gradient;g.fillRect(0,0,W,H)
   if(night){
    for(let i=0;i<580;i++){g.fillStyle='#fffaee';g.beginPath();g.arc(W*rnd(i),950*rnd(i+913),rnd(i+245)*2.6,0,7);g.fill()}
    g.shadowColor='#fff1bc';g.shadowBlur=45;g.fillStyle='#fff2b6';g.beginPath();g.arc(1335,649,52,0,7);g.fill();g.shadowBlur=0
   }else if(!rain){
    for(let i=0;i<38;i++){
     const x=W*rnd(i),y=440+450*rnd(300+i)
     for(let j=-2;j<=2;j++){g.fillStyle='#fffff5';g.beginPath();g.ellipse(x+j*34,y,53,45-9*Math.abs(j),0,0,7);g.fill()}
    }
   }
   for(let row=0;row<3;row++)for(let j=0;j<44;j++){
    const x=j*75-33*row,y=815+row*95+157*rnd(239*row+j),w=64+37*rnd(j)
    g.fillStyle=(night?['#574784','#343a75','#1d234b']:rain?['#607e9b','#425e7e','#304968']:['#a8def2','#70b7d9','#4d91b1'])[row]
    g.fillRect(x,y,w,900);g.fillRect(x+14,y-14,28,16)
    if(j%3===0)g.fillRect(x+14,y-50,3,53)
    for(let m=0;m<5;m++)for(let n=0;n<17;n++){
     if(rnd(j*715+m*35+n)<.46)continue
     g.fillStyle=night?(n%4?'#ffdb90':'#da88ef'):rain?'#ffd9a9':'#ecfaff'
     g.fillRect(x+5+m*11,y+8+n*18,7,10)
    }
   }
  })
 }
 if(night||rain||id==='office_day')city()
 if(id==='office_day'||rain){
  const trim=rain?'#203349':'#fef7eb'
  for(let j=-5;j<=5;j++)box(j*1.81+.53,3,-3.68,.086,11,.12,trim)
  for(let y of [.75,3.14,5.56])box(0,y,-3.68,18,.083,.142,trim)
  box(0,.36,-3.66,18,.72,.19,trim)
  if(rain){
   const data=new Float32Array(245*6),geo=new T.BufferGeometry()
   const pos=new T.BufferAttribute(data,3);geo.setAttribute('position',pos)
   const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:'#d2faff',transparent:true,opacity:.68}))
   lines.frustumCulled=false;scene.add(lines)
   ticks.push(t=>{
    for(let i=0;i<245;i++){
     const y=7-((rnd(599+i)*7+t*(1.4+rnd(i)*3.6))%7)
     const x=rnd(i+544)*8-4+y*.12
     pos.setXYZ(i*2,x,y,-3.82);pos.setXYZ(i*2+1,x+.027,y+.09+.16*rnd(133+i),-3.82)
    }
    pos.needsUpdate=true
   })
   // The audience reverse angle looks toward the opposite wall.
   const backStart=scene.children.length
   box(0,3,16.7,26,10,.12,'#29405b')
   for(let i=-6;i<=6;i++)box(i*1.88,2.53,16.6,1.8,3.74,.075,i%2?'#476681':'#46607b')
   for(let i=-3;i<=3;i++)box(i*3.76,3.96,16.47,1.14,.085,.16,lit('#ffecbe'))
   box(0,.66,16.4,24,.17,.21,'#885937')
   const back=scene.children.slice(backStart)
   ticks.push((t,env)=>{for(const o of back)o.visible=!!env?.presentation})
   const first=scene.children.length
   box(0,.88,-2.13,5.9,.16,1.48,'#744129',.07)
   for(let x of [-1.81,-.8,.8,1.81]){
    box(x,.78,-1.15,.72,1.33,.22,'#226275',.1)
    box(x,.22,-1.15,.12,.44,.14,ink)
    box(x,1.29,-2.96,.74,1.12,.22,'#1a4961',.1)
   }
   const backgroundSeats=scene.children.slice(first)
   ticks.push((t,env)=>{for(const o of backgroundSeats)o.visible=!env?.conference})
   box(1.36,2.77,-3.11,2.02,1.46,.1,ink,.05)
   paint(1.36,2.77,-3.04,2,1.36,600,405,(g,W,H)=>{
    g.fillStyle='#102c52';g.fillRect(0,0,W,H)
    for(let i=0;i<5;i++){let h=[74,164,132,212,276][i];g.fillStyle=i===4?'#ffe488':'#41dcdf';g.fillRect(233+i*62,335-h,42,h)}
    g.lineWidth=36;g.strokeStyle='#52a6cf';g.beginPath();g.arc(118,205,65,0,7);g.stroke()
    g.strokeStyle='#ff998d';g.beginPath();g.arc(118,205,65,0,2.41);g.stroke()
   })
   for(let x of [-1.61,1.61])pendant(x,4.18,-1.5,'#153d54')
  }else{
   for(let j=0;j<7;j++)box(0,4.07+j*.149,-3.47,17,.09,.17,milk).rotation.x=.47
   for(const x of [-1.69,1.69]){
    box(x,.87,-2.24,2.69,.13,1.25,wood,.047)
    for(const s of [-1,1])box(x+s*.93,.4,-2.24,.14,.8,.9,milk)
    box(x,1.28,-2.6,.09,.67,.14,ink)
    box(x,1.67,-2.54,1.19,.81,.11,ink,.04)
    box(x,1.67,-2.47,1.08,.68,.02,'#86e1ee')
    box(x,1.78,-2.44,.79,.29,.02,milk)
    box(x,.91,-1.31,.76,1.12,.23,'#35838c',.13)
    tube(x,.25,-1.29,.065,.5,ink)
    plant(x-Math.sign(x)*.73,.946,-2.04,.45)
   }
   plant(1.96,0,-1.16,1.52)
   pendant(-1.38,3.41,-2.02,'#ffc443')
   pendant(-.81,3.83,-2.02,'#ff8658')
   box(1.67,2.96,-3.23,.17,6.4,.57,'#eab679')
  }
 }
 if(night){
  box(0,.47,-3.3,16,.94,.24,'#415273')
  for(let j=-10;j<=10;j++)box(j*.78,1.3,-3.3,.042,.82,.057,'#314267')
  box(0,1.69,-3.3,18,.06,.084,'#b4c8ea')
  for(const x of [-2.15,2.15]){
   tube(x,2.29,-2.26,.054,4.58,ink)
   box(x,4.65,-2.26,.38,.13,.38,ink)
   tube(x,4.43,-2.26,.138,.36,lit('#ffbd78'))
   plant(x,0,-1.9,.94)
  }
  const cable=[]
  for(let i=-18;i<=18;i++){
   const x=i*.357,y=3.68+.182*x*x
   cable.push(new T.Vector3(x,y,-2.31))
   tube(x,y-.072,-2.31,.031,.14,ink)
   oval(x,y-.174,-2.31,.056,.079,.056,lit(i%3?'#ffe592':'#ff9c76'))
  }
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cable),85,.013,7),ink,0,0,0)
  for(const y of [.52,.82,1.03])box(-1.34,y,-2.23,1.85,.17,y<.7?.66:.12,'#aa6253',.038)
  for(let x of [-1.99,-.71])box(x,.285,-2.26,.11,.55,.47,ink)
 }
 if(id==='pantry'){
  box(0,3,-3.24,14,11,.15,'#f8cf88')
  for(let j=0;j<12;j++)box(0,1.18+.18*j,-3.145,14,.012,.01,'#f9f1dd')
  for(let j=-14;j<=14;j++)box(j*.35,2.12,-3.14,.01,2.2,.012,'#f9f1dd')
  box(0,.54,-2.7,14,1.08,.86,'#4ca491')
  box(0,1.12,-2.67,14,.12,1.08,milk,.035)
  for(let i=-6;i<=6;i++){
   const x=.82*i
   box(x,.52,-2.23,.796,.99,.06,'#348878',.035)
   box(x,.9,-2.19,.32,.042,.04,honey,.01)
   box(x,3.85,-2.9,.792,1.19,.72,'#ffcb87',.04)
   oval(x,3.42,-2.51,.052,.052,.048,'#834721')
  }
  box(0,3.19,-2.87,14,.067,.43,lit('#fff4ac'))
  box(-1.34,1.88,-2.47,1.17,1.4,.76,red,.124)
  box(-1.34,1.78,-2.08,.89,.88,.06,'#37282d',.045)
  sign(-1.34,2.36,-2.055,.91,.23,'COFFEE','#8d3430',milk)
  tube(-1.34,2.09,-1.96,.107,.22,'#b3bcc1')
  tube(-1.34,1.5,-1.94,.16,.32,milk,.79)
  box(1.37,2.35,-2.45,1.56,.089,.71,wood)
  for(let j=0;j<4;j++){
   const x=.83+.35*j
   tube(x,2.58,-2.45,.148,.37,[milk,honey,red,aqua][j])
   tube(x,2.782,-2.45,.151,.06,'#874723')
   box(x,2.59,-2.305,.18,.136,.016,milk)
  }
  for(let j=0;j<3;j++){
   const x=.94+.35*j
   tube(x,1.36,-2.42,.145,.37,[red,milk,aqua][j],.82)
   mesh(new T.TorusGeometry(.095,.028,8,24),[red,milk,aqua][j],x+.135,1.39,-2.39)
  }
  plant(1.96,1.18,-2.21,.62)
  paint(-.68,4.16,-2.44,.91,.91,320,320,g=>{
   g.translate(160,160)
   g.fillStyle='#864736';g.beginPath();g.arc(0,0,158,0,7);g.fill()
   g.fillStyle='#fff8de';g.beginPath();g.arc(0,0,139,0,7);g.fill()
   g.fillStyle='#402f42';for(let j=0;j<12;j++){g.fillRect(-4,-123,8,20);g.rotate(Math.PI/6)}
   g.rotate(.9);g.fillRect(-6,-105,12,112);g.rotate(-2);g.fillRect(-8,-77,16,83)
   g.fillStyle='#f25536';g.beginPath();g.arc(0,0,13,0,7);g.fill()
  })
  pendant(.67,3.86,-1.2,'#f28343')
 }
 if(id==='copy_room'){
  box(0,3,-3.52,18,10,.24,'#a0c1b6')
  for(const y of [4.93,5.13]){
   box(0,y,-3.19,18,.12,.11,'#508982')
   box(0,y,-3.04,18,.034,.26,lit('#d6fff9'))
  }
  for(let x of [-3.23,1.56,3.72]){
   box(x,2.25,-2.86,2.12,4.5,.85,'#445664')
   for(let j=0;j<5;j++){
    box(x,.22+.84*j,-2.37,2.16,.07,.81,milk)
    for(let k=0;k<9;k++){
     const xx=x-.883+k*.219,yy=.59+.84*j
     box(xx,yy,-2.35,.195,.642,.509,[ink,'#438791',milk,'#eaa94b','#c65549'][(k+2*j)%5],.016)
     box(xx,yy+.083,-2.087,.122,.294,.02,'#fff7e1')
     oval(xx,yy-.194,-2.08,.036,.036,.014,ink)
    }
   }
  }
  const x=-1.19
  box(x,.845,-1.92,1.53,1.69,1.1,'#eef6f5',.091)
  for(let j=0;j<3;j++){
   const y=.27+j*.3
   box(x,y,-1.35,1.38,.272,.074,'#b4c9ce',.034)
   box(x,y+.048,-1.298,.56,.054,.041,ink,.019)
  }
  box(x,1.24,-1.32,1.29,.38,.08,ink)
  box(x,1.76,-1.92,1.64,.21,1.14,'#344e67',.06)
  box(x,1.925,-1.92,1.48,.174,1.1,'#f9fdf6',.062)
  box(x,2.062,-1.92,1.1,.131,.8,'#acc4cc',.04)
  box(x-.27,1.59,-1.26,.61,.25,.07,'#182639')
  box(x-.27,1.59,-1.217,.52,.17,.03,lit('#45e9cc'))
  const sheet=box(x,1.19,-1.1,.78,.022,.57,milk)
  ticks.push(t=>{sheet.position.z=-1.65+.66*Math.min(1,(t%2.8)/1.45);sheet.rotation.x=.23*Math.max(0,Math.sin(t*2.24))})
  box(-1.24,3.11,-3.31,2.44,1.59,.13,wood,.04)
  box(-1.24,3.11,-3.2,2.29,1.48,.09,'#ba7744')
  for(let j=0;j<5;j++){
   const x=-2.1+j*.42,y=3.26-.37*(j%2)
   box(x,y,-3.09,.414,.656,.043,[milk,'#ffdb72','#ff9a9e'][j%3]).rotation.z=.27*Math.cos(j*4)
   oval(x,y+.22,-3.04,.037,.037,.026,red)
  }
  sign(-1.22,4.32,-3.23,1.99,.48,'COPY ROOM',ink,milk)
 }
 if(id==='corner_store'){
  box(0,3,-3.6,15,10,.2,'#f4ffeb')
  for(let x of [-3.2,-1.6,0,1.6,3.2]){
   box(x,1.91,-3.18,1.587,3.8,.59,'#2c5675',.037)
   box(x,1.88,-2.875,1.432,3.49,.05,'#92ebf2')
   for(let j=0;j<6;j++){
    const y=.24+j*.56
    box(x,y,-2.65,1.44,.056,.5,milk)
    box(x,y,-2.38,1.46,.061,.04,j%2?red:honey)
    for(let i=0;i<7;i++){
     const x1=x-.59+.197*i
     tube(x1,y+.225,-2.611,.084,.367,[red,honey,aqua,milk,'#616fd2','#f88bad'][(j+Math.floor(i/3)+Math.floor(4+x))%6])
     tube(x1,y+.423,-2.611,.058,.064,milk)
     box(x1,y+.23,-2.525,.106,.103,.014,milk,.006)
    }
   }
   box(x+.72,2,-2.37,.044,3.49,.075,lit('#daffff'))
   box(x+.61,1.72,-2.28,.063,.61,.073,ink,.029)
  }
  for(let j=-18;j<=18;j++){
   const c=j%2?'#ff605d':'#ffedc2'
   box(j*.45,5.38,-2.57,.45,1.13,1.07,c)
   oval(j*.45,4.82,-2.08,.224,.185,.052,c)
  }
  box(0,4.21,-2.72,16,1.03,.88,'#00766c')
  for(let j=0;j<3;j++)box(0,3.77+.115*j,-2.23,16,.108,.02,lit(['#ffc03a','#fd5736','#ff98a1'][j]))
  sign(0,4.34,-2.21,3.18,.657,'MOCHI   24','#00766c','#fff5a8')
  for(let x of [-2.01,2.01]){
   box(x,1.02,-1.39,1.31,2.04,.58,'#c7503e')
   for(let j=0;j<3;j++){
    box(x,j*.56+.32,-1.08,1.31,.122,.58,'#ffbd45')
    for(let k=-1;k<=1;k++){
     box(x+k*.404,.63+j*.56,-1.14,.37,.494,.23,[honey,'#9950ae','#00bca6'][j],.056).rotation.z=.08*k
     oval(x+k*.404,.63+j*.56,-1.01,.117,.108,.026,milk)
    }
   }
   box(x*.74,2.21,-1.19,.16,.11,.42,red)
   sign(x*.628,2.21,-1.08,.80,.42,'1+1','#ed3153','#fff9c2')
  }
 }
 return scene
}
