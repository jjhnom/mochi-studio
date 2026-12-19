import {hand,shape,armColor,seam} from './hands'
import {T,V,group,mesh,box,oval,grid,line,coat,smooth,sat,dye,blend,fuzzy,bell} from './surface'
const {PI,sin,cos,sqrt,abs,max,min}=Math
const white='#fffaf2',ink='#242948',gold='#edb537',shoe='#723c36'
// One continuous parameter domain across forearm, wrist and palm. Fibre roots
// and the underlying surface are transported by exactly the same frame palette.
function arm(body,s,def,lod){
 const fox=def.id==='fox',ham=def.id==='kongi',long=fox||def.id==='otter',turtle=def.id==='turtle'
 const palm=hand(body,s,def,lod)
 const skin=Object.fromEntries(['O','X','Y','Z'].map(k=>[k,{value:Array.from({length:32},()=>V())}]))
 const geo=new T.CylinderGeometry(1,1,.8,44,72,true).translate(0,-.1,0),a=geo.attributes.position
 for(let i=0;i<a.count;i++){
  const y=a.getY(i),[width,depth]=shape(def.id,y)
  a.setXYZ(i,a.getX(i)*width,y,a.getZ(i)*depth)
 }
 seam(geo,44)
 const rgb=dye(def.palm)
 coat(body,geo,turtle?0:Math.round(16200*lod),q=>{
  let c=armColor(def,q,rgb)
  return {rgb:c.map(k=>k*(.91+.09*smooth((q.y+.353)*6))),l:(ham?.014:.019)+.006*bell((q.y+.15)/.21),dir:V(0,.86,.076)}
 },637+s,null,skin)
 const cloth=def.shirt
 const sleeve=grid(body,new T.MeshStandardMaterial({color:cloth,side:T.DoubleSide}),32,36)
 const cuff=grid(body,new T.MeshStandardMaterial({color:fox?'#d56c25':cloth,side:T.DoubleSide}),32,6)
 const rest=V(s*.461*def.body,1.356,0)
 const cap=oval(body,cloth,...rest.toArray(),.192,.198,.19)
 const up=V(0,1,0)
 function pose({wrist,elbow,angle,curl,fan,freeWrist=false,shoulder=rest,contact=false}){
  cap.position.copy(shoulder)
  const p=palm.wrist
  p.position.copy(wrist);p.rotation.set(...angle,'ZXY')
  const fwd=up.clone().applyQuaternion(p.quaternion)
  const lower=wrist.clone().sub(elbow).normalize(),diff=lower.angleTo(fwd)
  // Preserve roll and finger animation, soften the swing around the wrist.
  const limit=freeWrist?.345*Math.tanh(diff/.345):contact?.44:1.19
  if(diff>limit && diff>1e-7){
   const correction=new T.Quaternion().setFromUnitVectors(fwd,lower)
   p.quaternion.premultiply(new T.Quaternion().slerp(correction,1-limit/diff))
  }
  palm.pose(curl,fan)
  const axis=up.clone().applyQuaternion(p.quaternion)
  const right=V(1,0,0).applyQuaternion(p.quaternion)
  const guide=wrist.clone().addScaledVector(axis,freeWrist?-.108:-.064)
  const path=new T.CatmullRomCurve3([shoulder,elbow,guide,wrist])
  const length=path.getLength(),reach=min(.677,length*.826)
  const point=y=>y>=0?wrist.clone().addScaledVector(axis,y):path.getPointAt(1+y*2*reach/length)
  for(let j=31;j>=0;j--){
   let y=j/38.75-.5,dir=point(y+.002).sub(point(y-.002)).normalize()
   const U=skin.X.value[j].copy(right).addScaledVector(dir,-right.dot(dir)).normalize()
   right.copy(U)
   skin.O.value[j].copy(point(y));skin.Y.value[j].copy(dir);skin.Z.value[j].crossVectors(U,dir)
  }
  let lengthFrac=long?max(.44,1-.136/length):.474
  let frames=path.computeFrenetFrames(80,false)
  const ring=(u,t,r)=>{
   const i=Math.round(80*t)
   return path.getPointAt(t).addScaledVector(frames.normals[i],r*cos(u*2*PI)).addScaledVector(frames.binormals[i],r*sin(u*2*PI))
  }
  const end=long?.146:.168
  sleeve.update((u,v)=>ring(u,lengthFrac*v,.19*(1-v)+end*v+.017*sin(PI*v)+.004*cos(12*PI*u+v*4)))
  cuff.update((u,v)=>ring(u,lengthFrac-.011+.035*v-.018*v**5,end+.007*sin(v*PI)-.056*v**5))
  const q=V(0,.124,0).applyQuaternion(p.quaternion).add(wrist)
  const b=skin.O.value[24].clone().lerp(skin.O.value[25],.18)
  return {axis:axis.toArray(),shoulder:shoulder.toArray(),elbow:elbow.toArray(),wrist:wrist.toArray(),upper:shoulder.distanceTo(elbow),lower:elbow.distanceTo(wrist),flex:axis.angleTo(lower)*180/PI,join:q.distanceTo(b),reach}
 }
 return {pose,palm,skin}
}
function leg(root,s,def){
 const ink=def.pants
 const foot=group(root),thigh=oval(root,ink,0,0,0,.221,.352,.228),calf=oval(root,ink,0,0,0,.195,.252,.194)
 oval(foot,shoe,0,.122,.056,.218,.148,.323)
 oval(foot,'#4a2b38',0,.057,.056,.215,.061,.319)
 oval(foot,'#e5aa5e',0,.083,.059,.217,.038,.322)
 oval(foot,shoe,0,.126,.062,.222,.12,.327)
 const up=V(0,1,0)
 function join(o,a,b,r){o.position.lerpVectors(a,b,.5);o.scale.y=.5*a.distanceTo(b)+r;o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())}
 return {foot,place(x,y,z,bob,seated=false){
  if(seated){
   const hip=V(.208*def.hips*s,.742+bob,0),knee=V(.247*s,.694,.425)
   const ankle=V(.254*s,.265,.547)
   foot.position.set(ankle.x,.084,ankle.z)
   foot.rotation.x=.156
   join(thigh,hip,knee,.128);join(calf,knee,ankle,.109)
   return
  }
  foot.scale.x=def.hips;foot.position.set(s*.226*def.hips+x,y+.026,z)
  const ankle=V(s*.226*def.hips+x,y+.21,z),hip=V(.208*def.hips*s,.81+bob,0)
  let knee=hip.clone().lerp(ankle,.5);knee.z+=.049+y*.68
  thigh.scale.x=.221*def.hips;calf.scale.x=.195*def.hips;join(thigh,hip,knee,.154);join(calf,knee,ankle,.114)
 }}
}
function uniform(body,def,lod){
 const w=.619*def.body,d=.493*def.body
 const bear=def.id==='bear',rabbit=def.id==='mochi',fox=def.id==='fox',turtle=def.id==='turtle',ham=def.id==='kongi',otter=def.id==='otter'
 const formal=bear||fox||turtle
 const shirt=grid(body,new T.MeshStandardMaterial({color:def.shirt,side:T.DoubleSide}),88,48,(t,v)=>{
  let a=t*PI*2,y=.763+v*.852
  let r=(.977+.045*sin(v*PI)-.286*v**3-.06*Math.exp(-v*34))
  r+=.013*sin(7*a+5*v)*Math.exp(-v*4)+.012*sin(33*v+sin(a*4))*Math.exp(-v*5)
  return V(w*sin(a)*r,y+.011*sin(5*a+v*3),d*cos(a)*r)
 })
 const a=shirt.geometry.attributes.position,colors=[]
 for(let i=0;i<a.count;i++){
  let y=a.getY(i),x=a.getX(i),z=a.getZ(i)
  const occ=.36*smooth((y-1.122)*2.3)+.13*smooth((abs(x)-.402)*5)+.15*Math.exp(-((y-.93)**2+(x-.028)**2)*34)*smooth(z*3)
  colors.push(1-occ,1-occ,1-.8*occ)
 }
 shirt.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 shirt.material.vertexColors=true
 oval(body,def.shirt,0,.813,0,w*.967,.094,d*.962)
 oval(body,def.pants,0,.696,0,w*.923,.259,d*.973)

 const badge=group(body,0,1.062,d+.031)
 badge.visible=!formal
 if(!formal){
  const cord=otter?'#e3a330':ham?'#937c73':ink
  for(let s of [-1,1])line(body,cord,.022,[[s*.357,1.58,d*.44],[s*.286,1.407,d*.839],[s*.158,1.269,d*1.015],[0,1.058,d+.047]])
  box(badge,otter?ink:ham?'#ffeddf':ink,0,-.157,0,.208,.282,.037,.022)
  box(badge,'#fff9ef',0,-.165,.022,.167,.207,.011,.004)
  for(let i=0;i<2;i++)box(badge,'#766073',0,-.225+i*.022,.032,.09,.006,.005)
  oval(badge,def.fur,0,-.118,.034,.039,.039,.006)
  mesh(badge,new T.TorusGeometry(.029,.012,12,30),gold)
 }
 const tie=group(body,0,1.365,d-.017)
 for(let s of [-1,1])if(!otter&&!ham){
  const collar=oval(body,white,s*.129,1.408,d-.054,.146,.145,.079);collar.rotation.z=-s*.42
  if(formal)collar.scale.y=.134
 }
 if(formal){
  const color=turtle?'#185747':bear?'#b80731':'#eeb638'
  box(tie,color,0,-.01,.054,.118,.122,.069,.03).rotation.z=.78
  let blade=grid(tie,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.55}),12,18,(t,v)=>{
   let h=fox?.302:.466,k=t*2-1
   return V(k*(.043+.034*v),-.041-v*h+.068*abs(k)*v**6,.038+.043*sin(v*2.5)-.008*k*k)
  })
  if(fox){
   for(let y of [.945,.84])oval(body,gold,0,y,d+.008,.023)
   box(body,'#ffcf69',.229,1.23,d-.013,.149,.045,.025).rotation.z=.18
   for(let s of [-1,1])line(body,'#36254d',.012,[[s*.27,1.461,d*.81],[s*.204,1.283,d*.94],[s*.132,1.214,d*1.005],[0,.976,d*1.038]])
  }
 }else if(rabbit){
  box(body,ink,0,1.339,.564,.273,.049,.048,.021)
  box(body,gold,0,1.339,.591,.076,.061,.021)
 }else if(otter){
  oval(body,'#ae99d6',0,1.448,-.365,.551,.296,.261)
  for(let s of [-1,1])line(body,'#f6eadf',.01,[[s*.144,1.453,.436],[s*.115,1.322,.51],[s*.093,1.19,.539]])
 }
 const pack=group(body)
 if(otter){
  line(pack,'#b66d2d',.036,[[-.423,1.557,.118],[-.296,1.405,.443],[-.055,1.217,.548],[.345,.947,.456],[.542,.851,.276]])
  box(pack,'#f3ad39',.535,.784,.319,.45,.376,.215,.079)
  box(pack,'#e09829',.535,.821,.416,.452,.174,.049,.027)
  oval(pack,'#8f4e24',.535,.781,.447,.039)
 }
 const bag=group(body,0,1.133,-.417)
 box(bag,'#cf8d33',0,0,-.222,1.01,.964,.507,.165)
 box(bag,'#fac854',0,.026,-.291,1.008,.935,.482,.162)
 box(bag,'#f6b644',0,-.172,-.531,.837,.364,.134,.067)
 box(bag,'#c87b27',0,-.062,-.606,.739,.019,.018)
 box(bag,'#744634',.313,-.103,-.622,.037,.099,.021)
 for(let s of [-1,1]){
  line(bag,'#ffcf5b',.059,[[s*.34,.23,0],[s*.438,.453,.332],[s*.46,.272,.747],[s*.547,-.096,.749],[s*.541,-.281,.339],[s*.43,-.267,-.179]])
 }

 const cup=group(body,-.55,1.021,.632)
 if(otter){
  mesh(cup,new T.CylinderGeometry(.123,.101,.441,48),'#ed822a')
  mesh(cup,new T.CylinderGeometry(.132,.132,.037,48),'#f8c45f',0,.218,0)
  mesh(cup,new T.CylinderGeometry(.121,.122,.051,48),'#874e3a',0,.259,0)
  oval(cup,'#fff4cf',.068,.041,.091,.034,.044,.018)
 }
 const tail=group(body,0,.69,-d*.89)
 if(rabbit||ham)fuzzy(tail,[0,0,-.104],[.165,.158,.17],[1,.945,.919],.037,Math.round(7500*lod))
 if(fox||otter){
  const geo=new T.SphereGeometry(1,68,49),a=geo.attributes.position
  for(let i=0;i<a.count;i++){
   let t=(a.getZ(i)+1)*.5,r=fox?.277*(.65+.84*t):.215*(1.27-.85*t)
   a.setXYZ(i,.695*t+r*a.getX(i),-.155*sin(t*PI)+.294*t*t+r*a.getY(i),-.985*t)
  }
  geo.computeVertexNormals()
  coat(tail,geo,Math.round(27400*lod),({x,y,z})=>({rgb:blend(dye(fox?'#ef7826':'#986046'),[1,.954,.871],fox?smooth((-z-.692+.034*cos(y*31))*16):0),l:fox?.048:.028,dir:V(.56,.135,-.98)}))
 }
 if(turtle){
  const shell=group(body,0,1.057,-.449)
  oval(shell,'#d0b05e',0,0,0,.843,.722,.387)
  oval(shell,'#5f6d32',0,0,-.081,.778,.67,.41)
  const project=(x,y)=>[x,y,-.081-.41*sqrt(max(.016,1-(x/.778)**2-(y/.67)**2))]
  let corners=Array.from({length:6},(_,i)=>[.387*sin(i*PI/3),.359*cos(i*PI/3)])
  corners.forEach(([x,y],i)=>{
   let [u,v]=corners[(i+1)%6]
   const edge=(a,b)=>line(shell,'#394820',.016,Array.from({length:10},(_,i)=>project(x+(a-x)*i/9,y+(b-y)*i/9)))
   edge(u,v);edge(x*1.88,y*1.84)
  })
 }
 return {bag,badge,shirt,tail,pack,tie,cup}
}
export function bodyRig(root,def,lod=1){
 const body=group(root),arms=[-1,1].map(s=>arm(body,s,def,lod)),legs=[-1,1].map(s=>leg(root,s,def))
 const {bag,badge,shirt,tail,pack,tie,cup}=uniform(body,def,lod)
 const fabric=shirt.geometry.attributes.position
 const neutral=fabric.array.slice()
 let raised=false
 function drape(poses){
  const active=poses.some(a=>a.lift)
  if(!active&&!raised)return
  raised=active
  for(let i=0;i<fabric.count;i++){
   const x=neutral[i*3],y=neutral[i*3+1],z=neutral[i*3+2]
   const influence=(poses[x>0?1:0].lift||0)*smooth((y-1.046)/.435)*smooth((abs(x)/def.body-.355)/.183)
   fabric.setXYZ(i,x+Math.sign(x)*.062*influence,y+.098*influence,z+.072*influence)
  }
  fabric.needsUpdate=true;shirt.geometry.computeVertexNormals()
 }
 return {body,arms,legs,tail,bag,badge,cup,pack,pose(p){
  drape(p.arms)
  body.position.set(p.sway,p.bob,0)
  shirt.scale.y=1+.005*p.breath
  bag.visible=def.id==='mochi'&&p.carry;pack.visible=p.carry;cup.visible=p.carry
  bag.rotation.x=-.026+.031*p.follow;bag.rotation.z=.037*p.follow
  badge.rotation.z=p.swing;badge.rotation.x=-.074-.079*abs(p.follow)
  tail.rotation.y=p.tail??.11*p.follow;tail.rotation.x=p.seated?.137+.04*p.follow:.096*p.follow
  tie.rotation.z=.36*p.swing
  legs.forEach((l,i)=>l.place(...p.walk[i],p.bob,p.seated))
  return arms.map((a,i)=>a.pose(p.arms[i]))
 }}
}
