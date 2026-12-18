import * as T from 'three'
import weather from './animation/weather.cjs'
const {sin,cos,PI}=Math
const {travel,loop}=weather
// The room is a separate depth pass. No precipitation, foliage or extras draw over the cast.
export function avenue({scene,plan,id,box,oval,tube,paint,lit,mesh,rnd}){
 const inside=id==='atrium_day',fall=id==='maple_walk',rain=id==='rain_arcade',snow=id==='snow_square'
 const night=rain||snow,ticks=[],cream='#fff3d3',navy='#344163',wood='#975943',gold='#ffb342'
 const light=lit('#ffedaa'),ice=lit('#a6f4ff'),pink=lit('#ff8ca9')
 const group=(x=0,y=0,z=0)=>{const g=new T.Group();scene.add(g);g.position.set(x,y,z);return g}
 const key=new T.DirectionalLight(night?'#ffe2ca':'#fff1cf',night?1.24:2.15)
 key.position.set(-5,8,5);scene.add(key,new T.HemisphereLight(night?'#afc8ff':'#feffff',night?'#946287':'#ffc384',night?1.32:1.92))
 scene.background=new T.Color(night?'#263269':'#8edaff')
 const sky=paint(0,6,-25,78,28,32,512,(g,w,h)=>{
  const gradient=g.createLinearGradient(0,0,0,h)
  const colors=snow?['#111947','#364387','#ed95a1']:rain?['#14254b','#423f81','#ed87ab']:fall?['#358db6','#93dbea','#ffdc98']:['#2985dd','#83d9fa','#fff3c7']
  colors.forEach((c,i)=>gradient.addColorStop([0,.4,.72][i],c));g.fillStyle=gradient;g.fillRect(0,0,w,h)
 })
 sky.material.transparent=false
 if(!rain)oval(snow?-2.45:3.7,snow?8.34:8.6,-23,1.03,1.03,.16,lit(night?'#fff4dd':'#ffeba9'))
 for(let j=0;j<6;j++){
  const g=group(0,(snow?[5.16,5.77,10.42][j%3]:6.2+j%3*1.73),-20+j*.52),c=lit(night?'#404779':'#fff9e6')
  for(let i=-2;i<=2;i++)g.add(oval(i*.86,.16*cos(i*2),0,1.12,.32+.45*rnd(j*10+i),.47,c))
  ticks.push(cfg=>{g.visible=cfg.clouds;g.position.x=travel(cfg.time,-13+5*j,.38+j*.047,38)})
 }
 // Skyline facades are batched onto two transparent planes, at different depths.
 for(let k=0;k<2;k++)paint(0,3,-17+4*k,48,10,3072,640,(g,w,h)=>{
  for(let j=0;j<30;j++){
   const x=j*104+27*k,y=100+Math.floor((.58*rnd(j+88*k)+.25*k)*280)
   g.fillStyle=(night?['#353868','#262958','#191f48']:['#a1cce2','#82b4cc','#6096af'])[k+j%2]
   g.fillRect(x,y,96,640-y);g.fillRect(x+24,y-11,44,12)
   for(let i=0;i<4;i++)for(let l=0;l<15;l++){
    g.fillStyle=night?(rnd(i+j*15+l*7)<.45?'#fec780':'#515285'):'#d3f3fa'
    g.fillRect(x+10+i*21,y+12+23*l,12,11)
   }
  }
 })
 const tile=inside?'#e7bf8e':fall?'#edb978':rain?'#44486b':'#bccfec'
 box(0,-.111,3,36,.2,13,tile)
 for(let i=-10;i<=10;i++)box(i*1.35,-.008,2,.012,.006,10,night?'#7683ac':'#b79073')
 for(let i=-3;i<=4;i++)box(0,-.008,i,27,.006,.014,night?'#7683ac':'#b79073')
 box(0,-.24,-7,40,.35,7,'#3b455d')
 for(let i=-6;i<7;i++)box(i*2,-.055,-6.7,1.14,.01,.076,cream)
 box(0,-.05,-3.55,38,.12,.15,'#b1bacd')
 function car(index){
  const sign=index%2?1:-1,g=group(0,0,sign===1?-5.28:-7.88)
  const c=['#f59732','#7ed5d1','#f36c61','#fcf1d2'][index]
  g.add(box(0,.42,0,2.48,.58,1.15,c,.17),box(-.12,.84,0,1.54,.68,1.05,'#284267',.21),
   box(-.12,1.154,0,1.4,.12,.96,c,.05),box(-.09,.91,0,.081,.5,1.09,c))
  for(const d of [-1,1]){
   g.add(oval(d*.76,.22,0,.264,.264,.62,'#22273a'),oval(d*.76,.22,0,.134,.134,.639,'#b2c2ce'),
    box(d*1.12,.5,0,.23,.17,1.14,d===sign?light:pink,.045))
  }
  if(index===0)g.add(box(-.12,1.27,0,.43,.17,.38,light,.05))
  ticks.push(c=>{g.visible=c.traffic;g.position.x=travel(c.time,[-6,3,8,-11][index],sign*(sign===1?3.1:3.9),28)})
 }
 for(let i=0;i<4;i++)car(i)
 // Small commuters with swinging legs, button-downs, badges and a briefcase.
 function commuter(i){
  const g=group(0,0,-2.72-i*.24),s=i%2?1:-1
  const coat=[navy,'#168e92','#b36b68'][i],fur=['#b6754b','#ffddac','#958cb1'][i]
  const upper=group();g.add(upper)
  upper.add(oval(0,1.05,0,.39,.46,.31,coat),oval(0,1.72,0,.545,.494,.46,fur),
    oval(0,1.59,.402,.26,.16,.12,cream),oval(0,1.66,.528,.066,.045,.045,navy),
    box(0,1.13,.317,.125,.168,.024,cream),box(0,1.29,.27,.045,.19,.038,navy))
  const legs=[],arms=[]
  for(const d of [-1,1]){
   upper.add(oval(d*.36,2.07,0,.155,i===1?.37:.149,.128,fur),oval(d*.206,1.765,.435,.048,.069,.038,navy))
   const leg=group(d*.165,.73,0),arm=group(d*.34,1.31,0)
   leg.add(oval(0,-.31,0,.134,.37,.145,navy),oval(0,-.61,.057,.15,.131,.204,'#423547'))
   arm.add(oval(0,-.23,0,.127,.32,.126,coat),oval(0,-.5,0,.108,.119,.105,fur))
   if(d===-s)arm.add(box(0,-.77,0,.17,.421,.58,'#874c38',.056))
   legs.push(leg);arms.push(arm);upper.add(arm);g.add(leg)
  }
  if(rain)upper.add(oval(0,2.54,0,1,.34,1,i%2?'#ee6877':'#ffd868'),tube(.46,1.91,0,.024,1.17,navy))
  g.scale.setScalar(.79);g.rotation.y=s*1.08
  ticks.push(c=>{
   const speed=.92+i*.18,phase=c.time*speed*6+i
   g.visible=c.staff;g.position.x=travel(c.time,[-.34,-5.27,5.72][i],speed*s,17)
   upper.position.y=.043*Math.abs(sin(phase))
   legs.forEach((leg,j)=>{leg.rotation.x=(j?1:-1)*.54*sin(phase);arms[j].rotation.x=-.68*leg.rotation.x})
  })
 }
 for(let i=0;i<3;i++)commuter(i)
 function tree(x,z,scale){
  const trunk=group(x,0,z);trunk.scale.setScalar(scale)
  trunk.add(tube(0,1.55,0,.105,3.1,wood,1.65))
  const crown=group(0,2.45,0);trunk.add(crown)
  for(let i=-2;i<=2;i++){
   const y=.76-.14*Math.abs(i)
   const branch=tube(.21*i,.12,0,.055,1.4,wood);branch.rotation.z=-.48*i
   crown.add(branch,oval(.48*i,y+.48,.12*sin(i),.81,.85,.72,['#e85b30','#ff8a22','#ffbf2f','#f56a27','#dc492c'][i+2]))
  }
  const leaves=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({roughness:.95}),225)
  const part=new T.Object3D()
  for(let i=0;i<225;i++){
   const j=i%5-2,a=2*PI*rnd(i+315),b=rnd(i+451)*1.31,r=.78+.16*rnd(927+i)
   part.position.set(.48*j+r*cos(a)*cos(b),1.24-.14*Math.abs(j)+r*sin(a)*cos(b),.12*sin(j)+r*sin(b))
   part.scale.set(.105+.131*rnd(i+415),.08+.082*rnd(i+123),.14)
   part.rotation.z=a;part.updateMatrix()
   leaves.setMatrixAt(i,part.matrix)
   leaves.setColorAt(i,new T.Color(['#ff9b26','#ff6f1e','#ffbb35','#e8431d','#ffa117'][i%5]))
  }
  crown.add(leaves)
  ticks.push(c=>{crown.rotation.z=-.14*c.wind*(.73+.27*sin(4*c.time+x))})
 }
 if(inside){
  for(let i=-5;i<=5;i++)box(i*3+1.5,3.2,-4.06,.097,6.4,.16,navy)
  for(const y of [.14,3.44,5.4])box(0,y,-4.06,28,.135,.16,navy)
  box(0,.145,-3.81,29,.27,.6,'#ce935d')
  for(const s of [-1,1]){
   box(s*2.93,.43,-1.68,2.25,.48,1.03,'#269b99',.127)
   box(s*2.93,.91,-2.07,2.25,.94,.31,'#38b5ad',.124)
   box(s*2.45,.93,-1.79,.49,.5,.22,'#ffbe53',.096).rotation.z=-s*.24
   tube(s*1.31,5.04,-1.97,.019,2.04,navy)
   tube(s*1.31,4,-1.97,.2,.34,'#d78230',2.22)
   oval(s*1.31,3.805,-1.97,.29,.104,.29,light)
  }
  const x=-1.93
  tube(x,.414,-1,.42,.81,'#faead4',.82)
  for(let j=-3;j<=3;j++){
   const leaf=group(x,.77,-1)
   leaf.add(oval(0,.63,.02*j,.164,.72-.041*Math.abs(j),.085,j%2?'#29847d':'#54ad69'))
   ticks.push(c=>leaf.rotation.z=j*.35-.19*c.wind*(.8+.2*cos(3*c.time+j)))
  }
 }else if(fall){
  for(const d of [-1,1]){
   tree(d*2.32,-1.81,1.16);tree(d*4.74,-3,.97)
   for(let i=0;i<5;i++)oval(d*(1.89+i*.47),.36,-2.4,.62,.42,.58,i%2?'#b8552d':'#df892f')
  }
  for(let j=0;j<46;j++){
   const leaf=oval(5*rnd(j+1)-2.5,.009,-2.48+2.99*rnd(79+j),.068,.013,.029,j%2?'#dd5723':'#ffaa1b')
   leaf.rotation.y=j*1.6
  }
 }else if(rain){
  for(let i=-1;i<=1;i++){
   const x=i*4.5
   box(x,2,-10.6,4.47,5,1,'#27294a')
   box(x,1.44,-10,4.06,2.71,.09,lit(i?'#9edbdb':'#ffac71'))
   for(let k=-2;k<3;k++)box(x+k*.96,1.42,-9.92,.093,2.9,.146,navy)
   box(x,3.61,-9.94,4.05,.91,.13,i?ice:pink,.12)
   paint(x,3.61,-9.82,3.92,.84,768,156,(g,w,h)=>{
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#302655';g.font='bold 106px Malgun Gothic'
    g.fillText(['책방','달빛 제과점','꽃집'][i+1],w/2,h/2,w*.9)
   })
   for(let k=-5;k<=5;k++)box(x+k*.394,2.97,-9.59,.4,.19,1.13,k%2?'#cc4066':cream,.05).rotation.x=.32
  }
  for(let i=-13;i<=13;i++)box(i*.51,4.95,-1.68,.51,.24,2.34,i%2?'#a63261':'#ffdfac',.04).rotation.x=.18
  for(const side of [-1,1]){
   tube(side*2.5,2.42,-2.09,.069,4.84,navy)
   tube(side*1.84,4.57,-2.08,.019,.54,navy)
   oval(side*1.84,4.28,-2.08,.132,.132,.132,light)
  }
  box(0,4.73,-2.09,15,.092,.12,navy)
  for(let i=0;i<54;i++){
   const shine=oval(5*rnd(i+5)-2.5,.006,-3.34+4.77*rnd(i+73),.15+.28*rnd(i+65),.004,.016,i%3?pink:ice)
   ticks.push(c=>{shine.scale.x=.23+.14*sin(i+5*c.time);shine.visible=c.weather==='rain'})
  }
 }else{
  for(const s of [-1,1]){
   const x=s*2.17,z=-2.24
   tube(x,1.52,z,.051,3.06,navy)
   oval(x,3.14,z,.214,.27,.214,light)
   tube(x,3.4,z,.07,.145,navy,3)
   for(let j=0;j<3;j++){
    const a=s*(2.55+.91*j),b=-4.14-.07*j
    for(let k=0;k<4;k++){
     const y=.76+.68*k+.4*j
     tube(a,y,b,.051,1.69,'#186560',23-k*4)
     tube(a,y+.22,b,.042,1.3,'#e5edff',23-k*4)
    }
    oval(a,.17,b,1.1,.38,1,cream)
   }
  }
  for(let i=-15;i<=15;i++){
   const y=3.92+i*i*.012,x=i*.267
   box(x,y,-3.22,.29,.021,.026,navy).rotation.z=.09*i
   const bulb=oval(x,y-.091,-3.22,.055,.087,.055,i%4===1?pink:light)
   ticks.push(c=>bulb.scale.setScalar(.074+.012*sin(c.time*3+x)))
  }
 }
 // One draw per particle family. Fixed random attributes, analytic positions on every seek.
 function particles(type,n){
  const leaf=type==='leaf',wet=type==='rain'
  const geo=wet?new T.BoxGeometry(.011,.24,.011):new T.SphereGeometry(1,7,5)
  const material=new T.MeshBasicMaterial({color:wet?'#d9ecff':0xffffff,transparent:!leaf,depthWrite:leaf,opacity:wet?.62:.93})
  const pool=new T.InstancedMesh(geo,material,n),o=new T.Object3D()
  pool.frustumCulled=false;scene.add(pool)
  const data=Array.from({length:n},(_,i)=>{
   if(leaf)pool.setColorAt(i,new T.Color(['#ffbc2c','#eb4f1d','#f58b20'][i%3]))
   return [rnd(i+27),rnd(i+482),rnd(i+985),rnd(i+1284)]
  })
  ticks.push(c=>{
   pool.visible=leaf?fall:c.weather===type
   if(!pool.visible)return
   pool.count=Math.round(c.intensity*n)
   for(let i=0;i<pool.count;i++){
    const [x,y,z,r]=data[i],speed=(wet?10:leaf?1.22:.72)*(.77+.52*r)
    const t=c.time,h=loop(y*7-t*speed,7),wave=t*2+i
    const drift=wet?.18:.56
    o.position.set(x*13-6.5+(7-h)*c.wind*drift+(wet?0:.32*sin(wave)),h,inside?-4.3-z*4:-.58-z*6.1)
    o.rotation.set(leaf?wave:0,leaf?i+t*3:0,wet?Math.atan(drift*c.wind):wave)
    if(!wet){
     const size=leaf?.056+.047*r:.015+.027*r
     o.scale.set(size,leaf?size*.45:size,leaf?size*.18:size)
    }
    o.updateMatrix();pool.setMatrixAt(i,o.matrix)
   }
   pool.instanceMatrix.needsUpdate=true
  })
 }
 if(fall)particles('leaf',79)
 particles('rain',680);particles('snow',387)
 scene.userData.tick=(time,cfg)=>{for(const tick of ticks)tick(cfg??{time,weather:plan.weather,traffic:true,staff:true,clouds:true,wind:.24,intensity:1})}
 return scene
}
