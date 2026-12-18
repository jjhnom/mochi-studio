import {handoutTray} from './handouts.js'
import {copier} from './copier.js'
import {buildCoffee,reportLine} from './desk-coffee.js'
import {presentationKit} from './presentation.js'
import {diningTable,placeSetting} from './meal-props.js'
// Props that actors hand over or eat (V9 Beta). Sizes and attach points come from plan.cjs PROPS, so the geometry the
// hands reach for is the geometry drawn. Each builder returns {root, set(state)}.
import * as T from 'three'
import {paperSheet} from '../clock'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import plan from './plan.cjs'
const {PROPS}=plan
const {sin,cos,PI,sqrt}=Math
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.75,...o})
function add(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m.isMaterial?m:mat(m));o.position.set(x,y,z);p.add(o);return o}
function canvasTexture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
// Kraft paper takeout bag with a red band, the shop name and a twisted paper handle over the top.
function chickenBag(){
 const root=new T.Group(),[w,h,d]=PROPS.chicken_bag.size
 const kraft='#c8955c'
 const front=canvasTexture(512,452,(g,W,H)=>{
  g.fillStyle=kraft;g.fillRect(0,0,W,H)
  // paper fibres
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${120+Math.floor(i*37%60)},${80+i*13%40},40,.07)`;g.fillRect(i*97%W,i*61%H,2+i%5,1)}
  g.fillStyle='#d23a2a';g.fillRect(0,H*.36,W,H*.34)
  g.fillStyle='#ffe9b8';g.font='bold 92px "Malgun Gothic",sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.fillText('치킨나라',W/2,H*.53)
  // a little drumstick mark
  g.save();g.translate(W/2,H*.2);g.rotate(-.6)
  g.fillStyle='#e07a2b';g.beginPath();g.ellipse(0,0,34,44,0,0,2*PI);g.fill()
  g.fillStyle='#fff3da';g.fillRect(-7,36,14,34);g.beginPath();g.arc(-8,74,10,0,2*PI);g.arc(8,74,10,0,2*PI);g.fill()
  g.restore()
  g.fillStyle='rgba(60,30,10,.35)';g.font='30px "Malgun Gothic",sans-serif';g.fillText('바삭하게 · 따뜻하게',W/2,H*.86)
 })
 const side=canvasTexture(128,452,(g,W,H)=>{g.fillStyle=kraft;g.fillRect(0,0,W,H);g.fillStyle='#d23a2a';g.fillRect(0,H*.36,W,H*.34);g.strokeStyle='rgba(90,50,20,.35)';g.lineWidth=3;g.beginPath();g.moveTo(W/2,0);g.lineTo(W/2,H);g.stroke()})
 const plain=mat(kraft,{roughness:.92})
 const faces=[new T.MeshStandardMaterial({map:side,roughness:.92}),new T.MeshStandardMaterial({map:side,roughness:.92}),plain,plain,new T.MeshStandardMaterial({map:front,roughness:.9}),new T.MeshStandardMaterial({map:front,roughness:.9})]
 const body=add(root,new T.BoxGeometry(w,h,d,4,6,3),faces[0])
 body.material=faces
 // Crimped top edge and the folded opening.
 add(root,new RoundedBoxGeometry(w+.004,.018,d+.004,2,.006),mat('#b98450',{roughness:.95}),0,h/2-.009,0)
 add(root,new T.BoxGeometry(w-.01,.004,d-.03),mat('#7b5532'),0,h/2+.001,0)
 // Twisted paper handle: an wide arch across the folded opening, through the handle attach point.
 const top=PROPS.chicken_bag.attach.handle.p[1]
 const curve=new T.CatmullRomCurve3([new T.Vector3(-w*.34,h/2-.01,0),new T.Vector3(-w*.29,top-.045,0),new T.Vector3(0,top,0),new T.Vector3(w*.29,top-.045,0),new T.Vector3(w*.34,h/2-.01,0)])
 // Once released the flexible handle folds forward as the bag is hugged.
 const hinge=new T.Group();root.add(hinge);hinge.position.y=h/2
 const handle=add(hinge,new T.TubeGeometry(curve,40,.011,8,false),mat('#a87645',{roughness:.85}),0,-h/2,0)
 const parts=new Map([[body,[null,null,null,null,'front','front']],[handle,'handle']])
 return {root,parts,set({released=0}){hinge.rotation.x=released*PI/3}}
}
// A stack of report pages with a black binder clip on the far edge.
function papers(){
 const root=new T.Group(),[w,h,d]=PROPS.papers.size
 const sheet=canvasTexture(320,400,(g,W,H)=>{
  g.fillStyle='#fbfaf5';g.fillRect(0,0,W,H)
  g.fillStyle='#22304f';g.font='bold 34px "Malgun Gothic",sans-serif';g.fillText('보고서',22,58)
  g.fillStyle='#d9a441';g.fillRect(22,74,120,6)
  g.fillStyle='#9aa3b4';for(let i=0;i<11;i++)g.fillRect(22,110+i*24,W-44-(i%3)*40,7)
  g.strokeStyle='#4a7bd1';g.lineWidth=5;g.beginPath();g.moveTo(40,370);for(let i=0;i<6;i++)g.lineTo(40+i*45,370-(i*i*4)%60-i*8);g.stroke()
 })
 const pages=mat('#f3f1ea',{roughness:.9})
 for(let i=0;i<4;i++){const o=add(root,new T.BoxGeometry(w,.006,d),pages,(i%2?.003:-.002),-h/2+.004+i*.0075,(i%3-1)*.003);o.rotation.y=(i-1.5)*.006}
 const top=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:sheet,roughness:.85}))
 top.rotation.x=-PI/2;top.rotation.z=PI;top.position.y=-h/2+.004+3*.0075+.0035;root.add(top)
 const clip=new T.Group();root.add(clip);clip.position.set(0,0,d/2-.012)
 add(clip,new T.BoxGeometry(.07,.03,.03),mat('#1d1e24',{roughness:.4,metalness:.3}))
 for(const s of [-1,1]){const wire=new T.TorusGeometry(.022,.003,6,16,PI);const o=add(clip,wire,mat('#b9bec7',{metalness:.8,roughness:.3}),s*.02,.02,.01);o.rotation.y=PI/2}
 const parts=new Map([[top,'page'],...clip.children.map(o=>[o,'clip'])])
 return {root,parts,set(){}}
}
// V12.0 desk handoff: a navy approval board (결재판). The report sheet on top faces the holder; the back, which the
// audience sees once it is held up, carries a white "결재" label. A silver clip on the far edge.
function folder(){
 const root=new T.Group(),[w,h,d]=PROPS.folder.size
 const board=add(root,new T.BoxGeometry(w,h*.6,d),mat('#1f3f7a',{roughness:.55}),0,-h*.2,0)
 const sheet=canvasTexture(400,480,(g,W,H)=>{
  g.fillStyle='#fbfaf5';g.fillRect(0,0,W,H)
  g.fillStyle='#22304f';g.font='bold 44px "Malgun Gothic",sans-serif';g.fillText('보고서',28,70)
  g.fillStyle='#d9a441';g.fillRect(28,88,150,7)
  g.fillStyle='#9aa3b4';for(let i=0;i<12;i++)g.fillRect(28,128+i*24,W-56-(i%3)*50,8)
  g.strokeStyle='#4a7bd1';g.lineWidth=6;g.beginPath();g.moveTo(50,445);for(let i=0;i<6;i++)g.lineTo(50+i*55,445-(i*i*4)%60-i*9);g.stroke()
 })
 const page=new T.Mesh(new T.PlaneGeometry(w*.86,d*.84),new T.MeshStandardMaterial({map:sheet,roughness:.85}))
 page.rotation.x=-PI/2;page.rotation.z=PI;page.position.set(0,h*.1+.001,-d*.03);root.add(page)
 const label=canvasTexture(256,128,(g,W,H)=>{
  g.fillStyle='#1f3f7a';g.fillRect(0,0,W,H);g.strokeStyle='#e8edf6';g.lineWidth=6;g.strokeRect(10,10,W-20,H-20)
  g.fillStyle='#ffffff';g.font='bold 64px "Malgun Gothic",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('결 재',W/2,H/2+4)
 })
 const back=new T.Mesh(new T.PlaneGeometry(w*.5,w*.25),new T.MeshStandardMaterial({map:label,roughness:.6}))
 back.rotation.x=PI/2;back.position.set(0,-h/2-.001,d*.12);root.add(back)
 const clip=new T.Group();root.add(clip);clip.position.set(0,h*.1,d/2-.04)
 add(clip,new T.BoxGeometry(.16,.02,.05),mat('#c9ced8',{metalness:.8,roughness:.3}))
 add(clip,new T.CylinderGeometry(.008,.008,.17,10),mat('#9ea4b0',{metalness:.8,roughness:.3}),0,.012,.022).rotation.z=PI/2
 const parts=new Map([[page,'page'],[board,'page'],[back,'page'],...clip.children.map(o=>[o,'clip'])])
 return {root,parts,set(){}}
}
// Fried drumstick, meat down (-y) and bone up (+y), sized from PROPS.drumstick. A bite cuts a plane into the meat
// (a vertex flattening, so the silhouette changes) and shows the inside with tooth scallops.
function drumstick(){
 const root=new T.Group(),{attach}=PROPS.drumstick
 const R=new T.Vector3(.112,.152,.104)
 const nb=new T.Vector3(...attach.bite.n).normalize()
 // Surface distance of the meat along the bite normal and the cut plane depth.
 const reach=1/sqrt((nb.x/R.x)**2+(nb.y/R.y)**2+(nb.z/R.z)**2),depth=.034,cut=reach-depth
 const uniforms={bite:{value:0},biteN:{value:nb},biteD:{value:cut}}
 function biteMaterial(color,rough=.72){
  const m=mat(color,{roughness:rough})
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='uniform float bite,biteD;uniform vec3 biteN;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float over=dot(position+meatOffset,biteN)-biteD;
   if(bite>.5&&over>0.)transformed-=biteN*over;`)
  }
  m.customProgramCacheKey=()=>'drumstick-bite-'+color
  return m
 }
 // Each meat piece shifts its own vertices by its offset in the drumstick frame (meatOffset).
 function piece(geo,color,x,y,z,rough){
  const m=biteMaterial(color,rough)
  const before=m.onBeforeCompile
  m.onBeforeCompile=shader=>{before(shader);shader.vertexShader='uniform vec3 meatOffset;\n'+shader.vertexShader;shader.uniforms.meatOffset={value:new T.Vector3(x,y,z)}}
  m.customProgramCacheKey=()=>'drumstick-bite-'+color+x+','+y+','+z
  return add(root,geo,m,x,y,z)
 }
 const meat=new T.SphereGeometry(1,40,30);meat.scale(R.x,R.y,R.z)
 const muscle=piece(meat,'#c95f22',0,0,0,.6)
 // Crust bumps on the meat; a bump past the cut plane is hidden by the bite.
 const bumps=[]
 for(let i=0;i<70;i++){
  const a=i*2.4,hh=(i+.5)/35-1,r=sqrt(1-hh*hh),p=new T.Vector3(R.x*.94*cos(a)*r,R.y*.95*hh,R.z*.94*sin(a)*r)
  if(p.y>R.y*.7)continue
  const g=new T.SphereGeometry(1,10,8);g.scale(.021,.023,.019)
  const o=add(root,g,mat(i%3?'#d9752a':'#e58a35',{roughness:.65}),p.x,p.y,p.z)
  bumps.push({o,over:p.dot(nb)-cut+.012})
 }
 // Bone and knuckles.
 const end=attach.bone.p[1]+.17,base=.10,parts=new Map([[muscle,'meat'],...bumps.map(({o})=>[o,'meat'])])
 parts.set(add(root,new T.CylinderGeometry(.026,.033,end-base,14),mat('#ffda90',{roughness:.5}),0,(end+base)/2,0),'bone')
 for(const s of [-1,1])parts.set(add(root,new T.SphereGeometry(.031,14,12),mat('#ffeccb',{roughness:.5}),s*.022,end,0),'bone')
 // Bite face: the cut plane's outline (solved on the ellipsoid) with tooth scallops, pale meat inside.
 const u=new T.Vector3(1,0,0),v=new T.Vector3().crossVectors(nb,u).normalize()
 const shape=new T.Shape()
 const N=64
 for(let i=0;i<=N;i++){
  const t=i/N*2*PI,dir=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t))
  // Solve |c + r dir| on the ellipsoid, c = nb*cut.
  const c=nb.clone().multiplyScalar(cut)
  const A=(dir.x/R.x)**2+(dir.y/R.y)**2+(dir.z/R.z)**2,B=2*(c.x*dir.x/R.x**2+c.y*dir.y/R.y**2+c.z*dir.z/R.z**2),C=(c.x/R.x)**2+(c.y/R.y)**2+(c.z/R.z)**2-1
  let r=(-B+sqrt(B*B-4*A*C))/(2*A)
  // Tooth marks along the upper rim (two wide incisor scallops) and small ones elsewhere.
  r*=.985-.05*Math.abs(sin(t*7))**4
  const x=r*cos(t),y=r*sin(t)
  i?shape.lineTo(x,y):shape.moveTo(x,y)
 }
 const face=new T.Mesh(new T.ShapeGeometry(shape,2),new T.MeshStandardMaterial({color:'#f2d7ad',roughness:.8,side:T.DoubleSide,
  map:canvasTexture(128,128,(g,W,H)=>{g.fillStyle='#f4dcb4';g.fillRect(0,0,W,H);g.strokeStyle='rgba(205,150,95,.55)';g.lineWidth=2;for(let i=0;i<18;i++){g.beginPath();g.moveTo(0,i*8);g.bezierCurveTo(40,i*8+6,80,i*8-6,W,i*8+3);g.stroke()}})}))
 const basis=new T.Matrix4().makeBasis(u,v,nb)
 face.quaternion.setFromRotationMatrix(basis);face.position.copy(nb).multiplyScalar(cut+.001);root.add(face)
 parts.set(face,'meat')
 return {root,parts,set({bitten=false}={}){
  uniforms.bite.value=bitten?1:0
  face.visible=bitten
  for(const b of bumps)b.o.visible=!bitten||b.over<0
 }}
}
// Personal props use the same local coordinates for modelling and contacts.
function tile(root,color,x,y,z,w,h,d,r=.01){
 return add(root,new RoundedBoxGeometry(w,h,d,3,r),mat(color,{roughness:.54}),x,y,z)
}
function decal(root,x,y,z,w,h,draw,back=false){
 const tex=canvasTexture(512,Math.round(512*h/w),draw)
 const plane=add(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true}),x,y,z)
 if(back)plane.rotation.y=PI
 return plane
}
function carrot(g,W,H){
 g.save();g.translate(W/2,H/2);g.scale(W/100,H/100);g.rotate(.33)
 g.fillStyle='#fff5db';g.beginPath();g.arc(0,0,46,0,2*PI);g.fill()
 for(let s of [-1,1]){g.fillStyle='#52a988';g.beginPath();g.ellipse(6*s,-22,5,10,.45*s,0,2*PI);g.fill()}
 g.fillStyle='#ff813c';g.beginPath();g.moveTo(-16,-7);g.quadraticCurveTo(-16,-20,0,-16);g.quadraticCurveTo(21,-18,14,-4);g.lineTo(3,26);g.quadraticCurveTo(0,32,-4,25);g.fill();g.restore()
}
function drink(){
 const root=new T.Group()
 const cyl=(r,b,h,y,c)=>add(root,new T.CylinderGeometry(r,b,h,52),mat(c,{roughness:.47}),0,y,0)
 cyl(.143,.111,.326,0,'#fff3d1')
 cyl(.14,.126,.142,-.012,'#238d7a')
 cyl(.155,.155,.029,.162,'#ffdfb4')
 cyl(.141,.147,.027,.184,'#fff9ea')
 cyl(.033,.033,.015,.199,'#dcbb9e')
 decal(root,0,-.012,.141,.12,.12,carrot)
 const tip=new T.Vector3(0,.482,.065)
 const line=new T.CatmullRomCurve3([new T.Vector3(0,.19,0),new T.Vector3(0,.34,0),new T.Vector3(0,.41,.026),tip])
 add(root,new T.TubeGeometry(line,25,.017,12,false),mat('#29977a'),0,0,0)
 return {root,tip}
}
function phone(message,caller){
 const root=new T.Group()
 tile(root,'#263650',0,0,0,.27,.495,.044,.023)
 tile(root,'#ef946c',0,0,.022,.266,.491,.022,.018)
 for(const x of [-.088,-.031]){
  add(root,new T.CylinderGeometry(.026,.026,.015,24),mat('#273043'),x,.187,.037).rotation.x=PI/2
  add(root,new T.SphereGeometry(.008),mat('#86adbf'),x+.005,.191,.042)
 }
 decal(root,0,-.023,.034,.161,.161,carrot)
 const display=decal(root,0,0,-.023,.242,.457,(g,W,H)=>{
  if(caller){
   const sky=g.createLinearGradient(0,0,W,H)
   sky.addColorStop(0,'#163657');sky.addColorStop(1,'#047671');g.fillStyle=sky;g.fillRect(0,0,W,H)
   g.fillStyle='#cef8ee';g.textAlign='center';g.font='bold 46px Malgun Gothic';g.fillText('전화 수신',W/2,155)
   g.fillStyle='white';g.font='bold 101px Malgun Gothic';g.fillText(caller,W/2,322,W-46)
   g.save();g.translate(.34*W,505-.085*H);g.scale(.32,.17);carrot(g,W,H);g.restore()
   for(const s of [-1,1]){
    g.save();g.translate(W/2+s*123,H-158)
    g.fillStyle=s<0?'#ff6b60':'#26da99';g.beginPath();g.arc(0,0,77,0,PI*2);g.fill()
    g.rotate(s<0?0:-.85);g.fillStyle='white';g.font='bold 84px Arial';g.fillText('☎',0,28);g.restore()
   }
   return
  }
  const sky=g.createLinearGradient(0,0,W,H);sky.addColorStop(0,'#21325b');sky.addColorStop(1,'#885aa0');g.fillStyle=sky;g.fillRect(0,0,W,H)
  g.textAlign='center';g.fillStyle='white';g.font='bold 96px Arial';g.fillText('17:59',W/2,186)
  g.fillStyle='#fff9ec';g.beginPath();g.roundRect(18,310,W-36,230,27);g.fill()
  g.textAlign='left';g.fillStyle='#248073';g.font='bold 43px Malgun Gothic';g.fillText('팀 메신저',46,384)
  g.fillStyle='#293456';g.font='bold 47px Malgun Gothic';g.fillText(message||'새 메시지',46,482,W-92)
  g.fillStyle='white';g.fillRect(175,H-35,162,8)
 },true)
 return {root,set(a){display.material.opacity=.2+.8*a}}
}
function workstation(){
 const root=new T.Group(),keys=[]
 tile(root,'#cb8857',0,-.094,.205,2.45,.095,.82,.022)
 for(const x of [-1,1])tile(root,'#324054',x,-.59,.23,.116,.98,.65)
 tile(root,'#44607b',0,-.031,.025,.845,.04,.251)
 for(let i=-6;i<=6;i++)for(let j=-1;j<=1;j++){
  const k=tile(root,i===6?'#fc9b55':(j===1?'#9bbad1':'#f8e9d6'),i*.061,-.004,.024+j*.068,.055,.023,.057,.006)
  keys.push(k)
 }
 for(const s of [-1,1]){const k=tile(root,'#65849d',s*.528,-.014,0,.15,.068,.214,.032)
  tile(k,'#253043',0,.034,-.02,.012,.005,.078,.002);k.name='mouse'+s}
 tile(root,'#344560',.87,-.029,.315,.34,.034,.25)
 tile(root,'#52657b',.87,.15,.315,.072,.34,.073)
 const display=tile(root,'#27344b',.87,.439,.315,.96,.61,.06,.023)
 display.rotation.y=.45
 tile(display,'#6685a1',0,.07,.034,.075,.075,.01).rotation.z=PI/4
 tile(display,'#bcdff2',0,0,-.034,.906,.555,.009)
 for(let i=0;i<5;i++)tile(display,'#477d9e',.04,.16-i*.074,-.041,.56-(i%3)*.09,.024,.004)
 return {root,keys,set(key,amount){
  for(const k of keys){k.position.y=-.004-(k===key ? .011*amount:0);k.material.emissive.setHex(k===key?0xf18423:0);k.material.emissiveIntensity=amount*.6}
  for(const s of [-1,1]){const o=root.getObjectByName('mouse'+s);o.position.y=-.014-(o===key ? .009*amount:0)}
 }}
}
// V12.1: the time paper an actor carries to the office clock (same sheet the clock draws once it is stuck).
function note(m){const root=new T.Group();root.add(paperSheet(m?.text??'',m?.k??0));return {root}}
// Seated set. Local +Z looks towards the screen. The desktop and the chair share
// a floor origin independent of every actor, including on an unoccupied cut.
function seatedDesk({fit,who,message,call,caller,diner,coffee}){
 const {scale,base,seat,rest,waist,front,back,desk,keys:z}=fit
 const root=new T.Group(),floor=-base/scale,ink='#28384c',teal='#32787e',wood='#d59764'
 root.scale.setScalar(scale)
 const box=(...args)=>tile(root,...args)
 const column=(x,z,lo,hi,w,d)=>box(ink,x,(lo+hi)/2,z,w,hi-lo,d,.012)
 const seatWidth=2*waist+.11
 const frontEdge=fit.seatEdge??.035
 const pad=fit.floorSeat?.079:.114
 const cushion=box(teal,0,seat-pad/2,(frontEdge-.505)/2,seatWidth,pad,.505+frontEdge,fit.floorSeat?.027:.049)
 if(fit.floorSeat)box(ink,0,(floor+seat-pad)/2,-.27,seatWidth*.82,seat-pad-floor,.34,.018)
 else column(0,-.21,floor,seat-.1,.116,.116)
 if(!fit.floorSeat)box(ink,0,floor+.032,-.21,.86,.064,.54,.028)
 const tail=who==='otter'||who==='fox'
 const bridge=tail&&fit.floorSeat
 const low=seat+(bridge?.657:tail?.52:.32)
 const rear=box(teal,0,low+.19,-back-.062,seatWidth,.38,.124,.055)
 for(const s of [-1,1]){
  const x=s*(waist-.047)
  // A cantilever leaves the sides open for the tail when stepping in.
  const post=bridge?(who==='fox'?1.16:.949):back+.046
  column(x,-post,seat-(fit.floorSeat?.063:.105),low+.12,.045,.057)
  if(bridge){
   box(ink,x,low+.09,-(back+post)/2,.045,.048,post-back+.03)
   box(ink,x,floor+.022,-(post+.25)/2,.058,.044,post-.20)
  }else box(ink,x,seat-(fit.floorSeat?.057:.09),-back+.105,.045,.05,.32)
 }
 const step=fit.floorSeat?null:box('#40546a',0,rest-.027,.31,1.09,.054,.64,.022)
 if(step)for(const s of [-1,1])column(.45*s,.34,floor,rest-.042,.05,.45)
 if(diner)return {root,cushion,step,rear}
 const top=box(wood,0,desk-.039,front+.565,2.36,.078,1.13,.028)
 for(const s of [-1,1]){
  column(s*1.025,front+.795,floor,desk-.05,.096,.3)
  box(ink,s*1.025,floor+.032,front+.6,.127,.064,.84,.023)
 }
 const board=box('#37495f',0,desk+.017,z,.91,.034,.252,.015)
 const keys=[]
 for(let x=-6;x<=6;x++)for(let row=-1;row<=1;row++){
  const cap=box(x===-6?'#ff9961':row===1?'#94beca':'#fff1d8',x*.067,desk+.046,z+row*.074,.061,.024,.065,.008)
  keys.push(cap)
 }
 box('#305064',-.623,desk+.005,z+.028,call?.25:.301,.01,.33,.005)
 const mouse=box('#ff995c',-.615,desk+.054,z,.169,.088,.222,.042)
 const button=tile(mouse,'#ffc08c',0,.037,.036,.14,.026,.096,.012)
 tile(button,ink,0,.012,0,.014,.012,.053,.005)
 const monitorZ=front+.9
 box(ink,.24,desk+.024,monitorZ,.446,.048,.274,.02)
 column(.24,monitorZ,desk+.04,desk+.22,.085,.092)
 const monitor=box(ink,.24,desk+.607,monitorZ,1.315,.82,.075,.035)
 monitor.rotation.y=.57
 decal(monitor,0,0,.039,.139,.139,carrot)
 const mug=coffee?buildCoffee(root,fit):null
 const screens=coffee?[0,1,2,3].map(i=>decal(monitor,0,0,-.039,1.24,.73,(g,w,h)=>reportLine(g,w,h,i),true)):
 [false,true].map(mail=>decal(monitor,0,0,-.039,1.24,.73,(g,w,h)=>{
  g.fillStyle='#eaf4f8';g.fillRect(0,0,w,h)
  g.fillStyle='#16666d';g.fillRect(0,0,w,54)
  g.fillStyle='white';g.font='bold 28px "Malgun Gothic"';g.fillText(mail?'받은 편지함':'주간 보고서',22,37)
  g.fillStyle='white';g.fillRect(15,68,w-30,h-84)
  g.fillStyle='#213858'
  if(mail){
   g.font='bold 25px "Malgun Gothic"';g.fillText('RE   주간 보고서',38,112)
   g.fillStyle='#bd4d29';g.font='bold 51px "Malgun Gothic"';g.fillText(message,36,211,w-72)
  }else{
   for(let i=0;i<6;i++){
    g.fillStyle=i===5?'#eb935c':'#52aaa3';g.fillRect(49+69*i,260-22*(i+1),44,22*(i+1))
   }
   g.fillStyle='#ffe59a';g.fillRect(353,8,146,39)
   g.fillStyle=ink;g.font='bold 23px "Malgun Gothic"';g.fillText('새 메일  1',371,36)
  }
 },true))
 if(who==='otter'&&!coffee){
  box('#ff9549',.82,desk+.15,z+.21,.155,.3,.155,.064)
  box('#fff4e6',.82,desk+.315,z+.21,.16,.052,.16,.026)
 }
 const handset=call?phone(null,caller):null
 if(handset)root.add(handset.root)
 return {root,cushion,step,top,rear,board,monitor,mouse,button,keys,handset,coffee:mug,set(p){
  const selected=coffee?(p.coffee.done?3:p.coffee.line):Number(!!p.mail)
  screens.forEach((screen,i)=>screen.visible=i===selected)
  button.position.y=.037-.012*p.click
  for(const cap of keys){cap.position.y=desk+.046;cap.material.emissive.setHex(0)}
  const cap=keys[(6+(4+Math.sign(p.offset))*p.hand)*3+1]
  cap.position.y-=.011*p.strike
  cap.material.emissive.setHex(0xff8522).multiplyScalar(p.strike*.8)
 }}
}
// The live table replaces the background furniture only for conference shots.
function conferenceTable({half,length,top}){
 const root=new T.Group()
 const board=tile(root,'#c38a5c',0,-.058,0,half*2,.116,length,.057)
 tile(root,'#6c4434',0,-.127,0,2*half-.06,.038,length-.06,.019)
 tile(root,'#293d50',0,-.07,0,.24,.17,length-.28,.035)
 for(const s of [-1,1]){
  const z=s*(length/2-.47)
  tile(root,'#334b59',0,-top/2,z,.285,top-.05,.21,.031)
  tile(root,'#233a46',0,-top+.035,z,1.39,.07,.34,.032)
 }
 for(let z=0;z<length/2-.6;z+=2.46)for(const side of z?[1,-1]:[1]){
  const base=side*z
  tile(root,'#edb969',0,.016,base,.156,.012,.27,.006)
  for(const a of [-1,1])tile(root,'#213949',0,.024,base+.054*a,.088,.006,.024,.003)
 }
 return {root,board}
}
// Ink geometry and the pen follow the same curve. Rebuild the visible length
// from the episode clock, including immediately after a seek or a cut.
function conferenceNotes({fit,who,lines}){
 const root=new T.Group(),pen=new T.Group()
 root.scale.setScalar(fit.scale)
 const f=fit.front
 const colors={mochi:'#137f7c',bear:'#934849',kongi:'#d5872d',otter:'#795fa1',turtle:'#446739',fox:'#2b6382'}
 const accent=colors[who],navy='#23364a',gold='#f6b542'
 const folder=tile(root,accent,0,.009,f+.333,1.02,.018,.624,.009)
 tile(root,'#fff8e6',0,.025,f+.33,.968,.014,.573,.007)
 tile(root,'#c4d3d0',0,.033,f+.33,.009,.002,.57,.001)
 for(const x of [-.238,.238])tile(root,accent,x,.034,f+.555,.372,.003,.032,.001)
 for(let i=0;i<4;i++){
  const h=[.074,.14,.106,.195][i]
  tile(root,i===3?gold:accent,.385-.091*i,.034,f+.30+h/2,.067,.003,h,.001)
 }
 for(let i=0;i<6;i++)tile(root,'#a1bdbe',-.232,.034,f+.474-i*.069,.397,.002,.006,.001)
 for(let i=0;i<3;i++)tile(root,'#94acb8',.236,.034,f+.228-i*.048,.36-i*.032,.002,.01,.001)
 root.add(pen)
 const rod=(r1,r2,y,h,c)=>add(pen,new T.CylinderGeometry(r1,r2,h,14),c,0,y,0)
 rod(.029,0,.041,.082,navy)
 rod(.032,.032,.32,.48,gold)
 rod(.034,.034,.553,.042,navy)
 rod(.031,.031,.596,.047,'#fe8778')
 const axis=new T.Vector3(-.188,.204,-.104).normalize()
 pen.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
 const n=Math.max(1,lines)
 const path=(i,u)=>new T.Vector3(-.074-.298*u,.037,f+.334-i*.216/Math.max(4,n)+.012*Math.sin(38*u)+.006*Math.sin(71*u))
 const strokes=Array.from({length:lines},(_,i)=>{
  const curve=new T.CatmullRomCurve3(Array.from({length:65},(_,j)=>path(i,j/64)))
  const g=new T.TubeGeometry(curve,96,.004,5,false)
  const o=add(root,g,navy)
  return {o,curve}
 })
 function mark({progress,press,line}){
  const index=line,u=progress-index
  for(const [i,{o}] of strokes.entries()){
   const count=Math.floor(96*Math.max(0,Math.min(1,progress-i)))*30
   o.visible=count>0;o.geometry.setDrawRange(0,count)
  }
  const at=strokes[index]?.curve.getPointAt(u)??path(0,0)
  pen.position.set(-.204,.095,f+.29).lerp(at,press)
  return pen.position.clone().addScaledVector(axis,.302)
 }
 return {root,folder,pen,mark}
}
export const build={handoutTray,copier,presentationKit,conferenceTable,conferenceNotes,diningTable,placeSetting,seatedDesk,drink,phone,typing:workstation,mouse:workstation,chicken_bag:chickenBag,papers,folder,drumstick,note}
