import {armClearance} from './animation/arm-clearance.js'
import {seatActor} from './interaction/workstation.js'
import {dolls,scales} from './interaction/workstation.cjs'
import {remotePose} from './remote'
import {manittoPose} from './manitto'
import {lattePose} from './latte'
import {reportPose} from './report'
import {dinnerPose} from './props'
import {bodyBeat,armBeat,handBusy,armBusy,foldArms} from './performance'
const REST_TWIST=1,REST_STRAIGHT=.2
import {commuteRig,commuteSets} from './commute'
import {footCycle} from './acting.cjs'
import {animateDetail,shoeDetail} from './detail'
import {softBody} from './soft-body'
import {poseLocomotion,settleLocomotion,resetLocomotion,carryPack,inspectActor,motionOf} from './animation/rig'
import {fileStack,propPool} from './props'
import {eyelid} from './motion.cjs'
import {breath as calmBreath,actorSeed,drift} from './animation/natural.cjs'
import {bodyAct,faceAct,pawPress} from './animation/expression.js'
import {compose,survey,setFaceSamples,sightOf} from './animation/cinematography'
import {createInteractions,carrying} from './interaction/index.js'
import {createPropCamera} from './interaction/prop-camera.js'
import {createStorySet} from './story-set.js'
import * as lighting from './lighting.js'
import {portraitBadge,finishMaterial,tailoredLeg} from './wardrobe'
import {environment,parquet,backdropReady} from './dusk'
export {backdropReady}
import {portrait,express,tailCoat,plushPaw} from './portrait'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI,abs,max,min}=Math, V=(...v)=>new T.Vector3(...v)
const ballGeo=new T.SphereGeometry(1,32,22), materials=new Map()
function mat(c){if(c.isMaterial)return c
 if(!materials.has(c))materials.set(c,finishMaterial(c))
 return materials.get(c)}
function place(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function group(p,...v){return place(p,new T.Group(),...v)}
function mesh(p,g,c,...v){return place(p,new T.Mesh(g,mat(c)),...v)}
function ball(p,c,x,y,z,w,h=w,d=w){const m=mesh(p,ballGeo,c,x,y,z);m.scale.set(w,h,d);return m}
function box(p,c,x,y,z,w,h,d,r=0){return mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)}
function line(p,c,r,pts){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),16,r,8,false),c)}
function texture(w,h,fn){let el=document.createElement('canvas');el.width=w;el.height=h;fn(el.getContext('2d'),w,h);let tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex}
function flat(c){return new T.MeshBasicMaterial(typeof c=='string'?{color:c}:{map:c})}
const cream='#ffe9c0',orange='#f19a40',ink='#341d27',stripe='#bf5723',navy='#2a3451',shirt='#fff8ee',leather='#904325',brass='#efba60'
// Compact skeleton lengths measured from the hip to the knee and ankle.
const builds={
 mochi:{leg:.532,hip:.201,waist:.442,depth:.356,arm:.361},
 kongi:{leg:.45,hip:.21,waist:.492,depth:.397,arm:.395},
 bear:{leg:.61,hip:.245,waist:.592,depth:.476,arm:.493},
 turtle:{leg:.5,hip:.23,waist:.56,depth:.46,arm:.46},
 otter:{leg:.5,hip:.2,waist:.45,depth:.36,arm:.37},
 fox:{leg:.55,hip:.198,waist:.45,depth:.355,arm:.37}
}
function actorModel(stage,species,plush,compact,doll,soft,detail){
 const bunny=doll&&species==='mochi',face=bunny?'rabbit':species
 const build=compact&&(doll?dolls:builds)[species]
 const bear=species==='bear',ham=species==='kongi',turtle=species==='turtle',otter=species==='otter',fox=species==='fox'
 const shirt=bunny?'#b7e4d9':ham?'#83c6f5':turtle?'#f7f2e8':otter?'#c3b1ec':fox?'#4c3d82':'#fff8ee',orange=bunny?'#fff6e9':bear?'#83431f':ham?'#ffb555':turtle?'#86b866':otter?'#8e5f3c':fox?'#e07f36':'#f19a40',cream=bunny?'#fff6e9':bear?'#955127':turtle?'#9ccb7a':otter?'#8a5b39':fox?'#4a3028':'#ffe9c0'
 const root=group(stage),body=group(root),side=[]
 ball(body,cream,0,1.73,0,.193,.256,.183);const f=portrait(body,face,plush,detail)
 const blouse=ball(body,shirt,0,1.385,0,.34,.45,.246)
 if(bear){
  f.head.scale.multiplyScalar(doll ? .951 : .85)
  ball(body,cream,0,1.784,0,.286,.225,.264)
  ball(body,shirt,0,1.676,.023,.346,.096,.294)
  if(!soft)ball(body,shirt,0,1.538,0,compact ? .599 : .548,.214,.313)
  blouse.scale.set(.546,.441,.403)
  blouse.position.set(0,1.355,.046)
 }
 if(doll&&!bear)f.head.scale.set(1.015,1.026,1.018)
 if(compact){
  blouse.position.set(0,1.331,.012)
  blouse.scale.set(build.waist,bear ? .458 : .431,build.depth)
 }
 blouse.visible=!soft
 blouse.geometry=new T.SphereGeometry(1,60,48)
 const pos=blouse.geometry.attributes.position
 for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
 const folds=.027*Math.sin(y*25+Math.abs(x)*6)*Math.exp(-((y+.45)**2)/.046)
 const ease=compact ? 1-.173*y+.32*folds : 1+folds
 pos.setXYZ(i,x*ease,y,z*ease)
 }
 blouse.geometry.computeVertexNormals()
 if(compact&&!soft){
  ball(body,navy,0,1.036,0,build.waist*.966,.235,build.depth*.99)
  ball(body,'#51332c',0,1.077,.013,build.waist*1.008,.052,build.depth)
 }else if(!compact){
 line(body,'#e8d4c6',.004,[[0,1.56,.231],[0,1.39,.248],[0,1.22,.23]])
 for(let y of [1.493,1.389])ball(body,'#e5ccaa',0,y,.249,.014,.014,.008)
 ball(body,navy,0,1.046,0,bear ? .474 : .321,.158,bear ? .353 : .23)
 ball(body,'#4f2d21',0,1.116,.024,bear ? .492 : .331,.063,bear ? .381 : .245)
 box(body,brass,0,1.137,bear ? .409 : .246,.112,.072,.024,.01)
 }
 for(const s of [-1,1]){
  if(soft){
   const collar=ball(body,bunny?'#e2faf2':ham?'#ade1fc':otter?'#d8cdf4':fox?'#fbfbff':'#fffaf6',s*.128,1.571,build.depth*.86,.112,.119,.022)
   collar.rotation.set(-.48,s*.17,-s*.65)
  }
  else box(body,shirt,s*.119,1.593,compact ? build.depth*.84 : bear ? .381 : .215,.14,.194,.047,.016).rotation.z=-s*.56
  if(compact&&!bear&&!turtle&&!fox){
   const d=build.depth
   line(body,navy,.018,[[s*.184,1.652,d*.57],[s*.156,1.55,d*.789],[s*.112,1.46,d*.939],[0,1.28,d+.049]])
  }else if(!bear)line(body,navy,.017,[[s*.174,1.68,.167],[s*.148,1.55,.186],[s*.112,1.473,.24],[0,1.28,.267]])
  const hip=group(root,s*(bear ? .215 : .155),.995,0)
  const knee=group(hip,0,compact ? -build.leg*.48 : -.418,0)
  const foot=group(knee,0,compact ? -build.leg*.52 : -.465,0)
  if(compact){
   const {leg,hip:r}=build
   hip.position.x=s*r
   if(soft){
    const shoe=ball(foot,'#58312b',0,.008,.059,r*.926,.137,r*1.314)
    shoe.geometry=new T.SphereGeometry(1,40,26)
    const points=shoe.geometry.attributes.position
    for(let j=0;j<points.count;j++){
     const y=points.getY(j),z=points.getZ(j)
     points.setY(j,Math.max(-.7,y*(1-.28*z)))
    }
    shoe.geometry.computeVertexNormals()
    ball(foot,'#3a2328',0,-.074,.063,r*.899,.055,r*1.272)
    foot.rotation.y=s*.136
    if(detail)shoeDetail(foot,r,bear)
   }else{
   ball(hip,navy,0,-leg*.21,0,r*1.028,leg*.52,r*1.19)
   ball(knee,navy,0,-leg*.13,0,r*.942,leg*.444,r*1.09)
   ball(knee,'#354061',0,-leg*.32,0,r*.932,.046,r*1.055)
   ball(foot,'#62372b',0,.012,.068,r*.945,.136,r*1.367)
   ball(foot,'#30222c',0,-.067,.068,r*.947,.063,r*1.36)
   ball(foot,brass,0,.103,r*1.16,.048,.019,.026)
   }
  }else{
  tailoredLeg(hip,mat(navy),true)
  tailoredLeg(knee,mat(navy),false)
  ball(knee,orange,0,-.38,0,.091,.125,.103)
  ball(foot,'#542a22',0,0,.065,.13,.106,.216)
  box(foot,'#2c1e29',0,-.066,.074,.253,.056,.424,.026)
  box(foot,brass,0,.088,.122,.099,.022,.04,.009)
  }
  const arm=group(body,s*(bear ? .478 : .287),1.57,0)
  if(compact){arm.position.x=s*build.arm;arm.scale.set(bear?1.54:turtle?1.4:1.27,1,bear?1.37:turtle?1.3:1.2)}
  else if(bear){arm.scale.set(1.39,1.16,1.28);hip.scale.set(1.29,1,1.18)}
  if(!soft){
  ball(arm,shirt,0,-.158,0,.127,.222,.132)
 line(arm,'#ddbdab',.0036,[[-.101,-.218,.062],[0,-.231,.129],[.1,-.243,.068]])
  box(arm,'#f6e3cf',0,-.292,0,.24,.092,.254,.03)
  ball(arm,shirt,0,-.07,0,.116,.109,.127)
  }
  const elbow=group(arm,0,-.319,0)
  ball(elbow,orange,0,-.149,0,soft ? .096 : .087,.231,soft ? .101 : .094)
  ball(elbow,cream,0,-.318,.006,detail ? .114:.102,detail ? .152:.135,detail ? .115:.103)
  ball(elbow,cream,-s*.079,-.302,.047,.045,.073,.05)
  for(let j=-1;j<2;j++){
   if(detail)ball(elbow,cream,.049*j,-.392+.014*abs(j),.061,.046,.064,.061)
   else ball(elbow,cream,.048*j,-.377,.045,.043,.059,.062)
  }
  plushPaw(elbow,s,face,detail)
  const armSolids=elbow.children.filter(o=>o.geometry===ballGeo)
  // Keep the contact solver's palm coordinates intact at rest. The wrist
  // carries fingers and fur with it, but never rotates the forearm or props.
  const wrist=soft?group(elbow):null
  if(wrist)for(const o of [...elbow.children]){
   if(o.isMesh&&(o.position.y<-.25||o.name==='pawFur'))wrist.add(o)
  }
  side.push({s,arm,elbow,wrist,hip,knee,foot,armSolids})
  if(otter&&s>0){
   // Orange tumbler she never puts down.
   const cup=group(elbow,0,-.36,.1);cup.name='tumbler';f.tumbler=cup
   mesh(cup,new T.CylinderGeometry(.062,.052,.3,24),'#ff9a52')
   mesh(cup,new T.CylinderGeometry(.064,.064,.06,24),'#fff4e6',0,.17,0)
   mesh(cup,new T.CylinderGeometry(.064,.058,.07,24),'#e9823d',0,-.03,0)
  }
 }
 if(bear){
  const tie=mat('#c31a31')
  const knot=box(body,tie,0,1.536,compact ? .479 : .446,.099,.099,.066,.016)
  knot.rotation.z=PI/4
  const path=new T.Shape()
  path.moveTo(-.036,0);path.lineTo(.036,0);path.lineTo(.081,-.31);path.lineTo(0,-.385);path.lineTo(-.081,-.31);path.closePath()
  const blade=mesh(body,new T.ExtrudeGeometry(path,{depth:.022,bevelThickness:.006,bevelSize:.005}),tie,0,1.493,compact ? .503 : .456)
  blade.name='silkTie'
  f.neckwear=[knot,blade]
 }
 if(turtle){
  // Dark green tie and a shell on the back whose rim peeks out on both sides.
  const tie=mat('#2f5d46')
  const knot=box(body,tie,0,1.536,build.depth+.04,.085,.085,.06,.014)
  knot.rotation.z=PI/4
  const path=new T.Shape()
  path.moveTo(-.032,0);path.lineTo(.032,0);path.lineTo(.072,-.28);path.lineTo(0,-.35);path.lineTo(-.072,-.28);path.closePath()
  const blade=mesh(body,new T.ExtrudeGeometry(path,{depth:.02,bevelThickness:.005,bevelSize:.004}),tie,0,1.5,build.depth+.06)
  f.neckwear=[knot,blade]
  const shellTex=texture(512,512,(g,w,h)=>{
   g.fillStyle='#7a5530';g.fillRect(0,0,w,h)
   g.strokeStyle='#4a321c';g.lineWidth=14
   const hex=(cx,cy,r)=>{g.beginPath();for(let i=0;i<6;i++){const a=PI/3*i+PI/6;g.lineTo(cx+r*cos(a),cy+r*sin(a))}g.closePath();g.fillStyle='#9a6e3d';g.fill();g.stroke()}
   for(let j=0;j<4;j++)for(let i=0;i<5;i++)hex(i*120+(j%2)*60-10,j*104+60,62)
  })
  const shell=mesh(body,new T.SphereGeometry(1,48,32,0,2*PI,0,PI),new T.MeshStandardMaterial({map:shellTex,roughness:.55}),0,1.3,-.12)
  // Preserve the back surface while keeping the shell behind the shoulders.
  const halfDepth=soft?build.depth*.53:build.depth*.95
  shell.scale.set(build.waist*1.3,.52,halfDepth)
  shell.position.z=-.12-build.depth*.95+halfDepth
  const rim=mesh(body,new T.TorusGeometry(1,.06,12,48),'#c9a46a',0,1.3,-.12)
  rim.scale.set(build.waist*1.3,.52,1)
  rim.position.z=shell.position.z
  f.shell=[shell,rim]
 }
 if(otter){
  // Hoodie strings, a mustard crossbody bag and a thick tail.
  const d=build.depth
  for(const s of [-1,1])line(body,'#fffaf0',.009,[[s*.06,1.6,d*.93],[s*.065,1.5,d+.02],[s*.07,1.42,d+.03]])
  line(body,'#c9822f',.022,[[.21,1.66,d*.55],[.12,1.5,d+.03],[-.1,1.26,d+.06],[-.3,1.1,d*.8]])
  line(body,'#c9822f',.022,[[.21,1.66,d*.55],[.22,1.5,-d*.75],[-.05,1.25,-d*1.02],[-.3,1.1,-d*.4]])
  const pouch=box(body,'#f0b445',-.33,1.06,d*.35,.12,.21,.27,.035);pouch.rotation.y=-.35
  box(pouch,'#d99a2e',.062,.04,0,.012,.1,.24,.004)
  box(pouch,brass,.07,.0,0,.012,.04,.04,.006)
  const tail=mesh(body,new T.LatheGeometry([[0,0],[.1,.04],[.125,.14],[.115,.3],[.08,.46],[.035,.56],[0,.6]].map(([x,y])=>new T.Vector2(x,y)),28),orange,0,1.02,-d*.82)
  f.longTail=tail;tail.rotation.x=-PI/2-.75
 }
 if(fox){
  // Suit jacket over a white shirt front, a gold tie and buttons, and a bushy tail with a white tip.
  const d=build.depth,front=new T.Shape()
  front.moveTo(-.12,0);front.lineTo(.12,0);front.lineTo(0,-.27);front.closePath()
  mesh(body,new T.ExtrudeGeometry(front,{depth:.02,bevelThickness:.006,bevelSize:.006}),'#fbfbff',0,1.6,d+.05)
  const tie=mat('#e9b949')
  const knot=box(body,tie,0,1.565,d+.075,.07,.07,.05,.012)
  knot.rotation.z=PI/4
  const path=new T.Shape()
  path.moveTo(-.026,0);path.lineTo(.026,0);path.lineTo(.05,-.16);path.lineTo(0,-.2);path.lineTo(-.05,-.16);path.closePath()
  const blade=mesh(body,new T.ExtrudeGeometry(path,{depth:.016,bevelThickness:.004,bevelSize:.003}),tie,0,1.535,d+.085)
  f.neckwear=[knot,blade]
  for(const y of [1.3,1.2])ball(body,brass,0,y,d+.035,.022,.022,.012)
  mesh(body,new T.BoxGeometry(.075,.045,.01),'#e9b949',.14,1.46,d*.95).rotation.z=.1
  const tail=group(body,0,1.0,-d*.8);f.longTail=tail;tail.rotation.x=-PI/2-.55;tail.rotation.z=.25
  mesh(tail,new T.LatheGeometry([[0,0],[.1,.05],[.17,.2],[.19,.4],[.16,.58],[.09,.72],[0,.78]].map(([x,y])=>new T.Vector2(x,y)),28),orange)
  ball(tail,'#fff5e8',0,.68,0,.1,.12,.1)
 }
 const badge=group(body,0,1.29,compact ? build.depth+.062 : .287);badge.visible=!bear&&!turtle&&!fox
 box(badge,navy,0,-.103,0,.15,.205,.025,.014)
 box(badge,shirt,0,-.102,.016,.125,.168,.009)
 mesh(badge,new T.PlaneGeometry(.125,.168),flat(texture(192,240,g=>portraitBadge(g,bunny))),0,-.102,.022)
 box(badge,brass,0,.004,.008,.043,.056,.028,.008)
 box(badge,navy,0,.013,.024,.027,.018,.008,.003)
 const bag=group(body,.31,1.65,0);bag.visible=species==="mochi"
 line(bag,leather,.039,[[.112,-.717,-.162],[.02,-.2,-.139],[0,.01,0],[.025,-.094,.215],[.043,-.22,.276],[.079,-.68,.227]])
 box(bag,leather,.127,-.813,.052,.272,.4,.506,.056)
 box(bag,'#ad5830',.141,-.75,.064,.294,.242,.503,.056)
 box(bag,leather,.14,-.835,.317,.084,.203,.027,.013)
 box(bag,brass,.141,-.85,.333,.102,.083,.026,.015)
 box(bag,'#673621',.141,-.85,.348,.075,.052,.012,.006)
 box(bag,brass,.141,-.842,.359,.015,.054,.012,.006)
 box(bag,brass,.079,-.575,.238,.108,.061,.084,.01)
 box(bag,leather,.079,-.579,.249,.074,.029,.084,.006)
 line(bag,'#e7a25d',.003,[[.036,-.797,.31],[.159,-.806,.318],[.253,-.8,.31]])
 for(let j=0;j<10;j++)box(bag,'#e0a269',.293,-.821,-.145+.042*j,.005,.004,.025)
 const tail=[];let link=group(body,0,1.02,-.147)
 for(let i=0;i<13;i++){link=group(link,0,0,i?-.099:0);tail.push(link)}
 const papers=fileStack(body);papers.set(3)
 const chair=group(root,0,0,-.11)
 box(chair,navy,0,.434,0,.78,.135,.694,.058)
 box(chair,navy,0,.879,-.32,.8,.934,.137,.06)
 box(chair,ink,0,.215,0,.104,.43,.104)
 box(chair,ink,0,.04,0,.55,.073,.397,.027)
 const pom=bunny?ball(body,cream,.321,1.097,-.342,.183,.182,.166):null
 const drape=soft?softBody(root,body,side,build,shirt,bear,turtle?'#4a4e57':otter?'#56709b':fox?'#3a2f5e':'#303c58'):null
 return {...f,tie:body.getObjectByName('silkTie'),drape,updateTail:!bunny&&species==='mochi'?tailCoat(body,tail):()=>{},root,body,side,badge,bag,tail,papers,chair,pom}
}

function office(scene){

 parquet(scene)
 for(let i=-4;i<=4;i++){
 const x=i*2.31+.71
 box(scene,'#4f4550',x,5,-5,.076,12,.13)
 box(scene,'#d69d61',x+.042,5,-5,.014,12,.136)
 }
 for(let y of [.17,1.13,4.44])box(scene,'#493c49',0,y,-5,20,.057,.094)
 box(scene,'#251c32',0,.08,-4.95,20,.17,.2)
 for(let s of [-1,1]){
 for(let j=0;j<4;j++){
 let z=2-j*1.98,x=s*2.05
 box(scene,'#aa6542',x,.856,z,1.35,.092,1.64,.025)
 box(scene,'#4c4754',x,.43,z,.75,.85,1.3)
 box(scene,'#38475b',x,1.244,z,.74,.49,.087,.035)
 box(scene,'#222938',x,1.019,z,.069,.289,.071)
 box(scene,'#ffd68f',x,1.244,z+.048,.651,.396,.01).name='ceiling'
 if(j%2===1){let pot=group(scene,x-s*.42,.965,z+.46);ball(pot,'#d5845e',0,.056,0,.153,.19,.153)
 for(let i=0;i<7;i++){let ang=i*2.4;let leaf=ball(pot,i%2?'#508976':'#325961',.13*sin(ang),.29+.044*i,.12*cos(ang),.081,.239,.057);leaf.rotation.z=-.77*sin(ang)}}
 line(scene,ink,.012,[[x,5,z],[x,4.6,z],[x,4.16,z]])
 mesh(scene,new T.CylinderGeometry(.135,.42,.278,24),'#af6136',x,4.037,z)
 ball(scene,flat('#fff0b8'),x,3.899,z,.394,.055,.394).name='ceiling'
 }}

 scene.background=new T.Color('#f8b78e')
 scene.fog=new T.FogExp2(0xffc3a3,.043)
}
const clamp=v=>min(1,max(0,v))
export const defaults={duration:5,voice:2,fluff:1.12,warmth:.88,keys:[
 // time, stride position, torso, head, ears, surprise, camera distance, focus, gaze x, smile, gaze y
 [0,0,-15,-6,.07,.02,6.35,1.62,-.18,.63,.04],
 [2.015,2.62,-15,-6,.03,0,5.95,1.65,-.26,.89,.15],
 [2.16,2.79,-15,-5,.77,.09,5.84,1.7,.78,.43,.09],
 [2.4,2.88,-15,12,.38,.34,5.45,1.81,.86,-.31,.21],
 [2.77,2.925,-12,15,.35,.21,5.25,1.88,.77,-.54,.31],
 [3.27,2.925,26,42,.76,.69,4.15,2.08,.39,-.37,.07],
 [3.65,2.925,23,30,.57,.48,3.82,2.18,.52,-.71,.076],
 [4,2.925,23,27,.55,.43,3.75,2.18,.39,-.84,.18],
 [4.28,2.925,25,21,1,1,2.94,2.26,.62,-.81,.24],
 [5,2.925,23,21,.92,.92,2.85,2.27,.55,-.87,.185]]}
export function sample(keys,t){
 const j=keys.findIndex(k=>k[0]>t)
 if(j<=0)return [...keys[j===0?0:keys.length-1]]
 let a=keys[j-1],b=keys[j],u=clamp((t-a[0])/(b[0]-a[0]))
 return a.map((v,i)=>v+(b[i]-v)*(i<2?u:u*u*(3-2*u)))}
export function createStage(canvas,castFactory){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,9/16,.03,60)
 const room=new T.Scene();office(room)
 const shoot=environment(scene,room,camera,renderer)
 const replacement=castFactory?.(scene,renderer,camera)
 const pool=new Map(),props=propPool(scene)
 let commute
 function spawn(who,plush,compact,doll,soft,detail){
 const container=group(scene),m=actorModel(container,who,plush,compact,doll,soft,detail)
 const scale=scales[who]
 m.root.scale.setScalar(scale)
 if(plush&&!compact){
  for(const {hip,arm} of m.side){hip.scale.x*=1.15;hip.scale.z*=1.12;arm.scale.x*=1.12}
  m.body.scale.x=1.045;m.head.scale.x/=1.045
 }
 const shadow=mesh(container,new T.PlaneGeometry(2.1,1.25),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,(g)=>{let gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#351628b0');gr.addColorStop(1,'#27151600');g.fillStyle=gr;g.fillRect(0,0,128,128)})}))
 shadow.rotation.x=-PI/2
 const cast=shadow.clone();cast.scale.set(.84,2.9,1);cast.rotation.z=.36
 container.add(cast)
 const feet=m.side.map(()=>{const o=shadow.clone();container.add(o);o.scale.set(.24,.52,1);return o})
 shadow.scale.multiplyScalar(scale)
 return {container,m,shadow,cast,feet,scale}
 }
 // V9 Beta: hand-offs, eating, looks and tears between the posed actors (engine/interaction). No-op without them.
 const interactions=createInteractions(scene)
 const propCamera=createPropCamera(renderer),story=createStorySet(scene)
 let locationAudit=null
 const draw=(t,sceneData,width,insert=null,selection=null,trial=null)=>{
  interactions.restore()
 if(canvas.width!==width)renderer.setSize(width,width*16/9,false)
 const posed=new Map()
 const winter=commuteSets.includes(sceneData.set)
 const puffer=sceneData.environment?.puffer
 if((winter||puffer)&&!commute)commute=commuteRig(scene)
 if(commute)commute.reset()
 const night=sceneData.set==='office_night'
 // In V14 a reaction insert changes framing, not the ongoing pose of the
 // speaker. Solve the full cast before taking the singles out of the shot.
 const dialogue=replacement&&sceneData.camera?.director?.dialogueCast
 const ensemble=(sceneData.actors||[sceneData]).filter(a=>dialogue||!a.offscreen)
 for(const p of pool.values())p.container.visible=false
 let cx=0,cz=0,cy=1.59,distance=6.8,height=1.62
 const sceneClock=t
 for(const actor of ensemble){
 const t=actor.poseTime??sceneClock
 const who=actor.who||'mochi'
 const detail=sceneData.design==="v4",soft=detail||sceneData.design==="soft",doll=soft||sceneData.design==="doll",shape=doll?dolls:builds
 const compact=doll||sceneData.design==="round",plush=compact||sceneData.design==="plush",id=who+sceneData.design
 if(!pool.has(id))pool.set(id,spawn(who,plush,compact,doll,soft,detail))
 // Pose layers, in the order they are applied each frame (later layers add to or override earlier ones):
 //  1 base pose from keys (head, body, legs, arms: stand, walk, sit, hold papers, laugh, freeze)
 //  2 rest paws (REST_TWIST), then armBeat gestures (performance.js): additive beats; held poses blend toward targets
 //  3 locomotion (animation/rig.js poseLocomotion): run, hop, brake replace the legs
 //  4 soft body: arm looseness, bodyAct emotion (+ V11.7 posture) scaled by free = 1 - (sit, hold, carry, gesture),
 //    bodyBeat body and head beats, then per-episode poses (dinner, remote, manitto, latte, report), drape
 //  5 badge, tie, bag, tail; face (express), ears, faceAct, secondary motion (V11.1)
 //  6 after all actors: interactions.frame (hand contact for give and eat, target gaze) moves arms and head last
 // V11.8 naturalMotion: an arm-owning gesture (armBusy) makes the emotion arm pose yield, so the two never stack.
 const {container,m,shadow,cast,feet,scale}=pool.get(id)
 container.visible=true
 const project={...sceneData,...actor}
 const {sit_desk:sit=0,hold_papers:hold=0,laugh=0,freeze=0,slump=0,walk=0}=actor.weights||{}
 const act=actor.motion
 const tremor=act?.shake??freeze*sin(t*74),chuckle=act?.chuckle??laugh*(.5+.5*sin(t*24))
 const mix=(a,b,k)=>a+(b-a)*k
 const e=actor.emotion
 const film=sceneData.camera?.film
 m.sunPower.rim.value.set(film?.rim??0,film?.side??-1,film?.tint??0)
 const cloth=m.fabric=actor.fabric,secondary=m.secondary=actor.secondary
 const flow=m.coatLength.flow.value
 if(cloth)flow.set(.85*cloth.fur,.73*cloth.fluff,.69*cloth.drag,cloth.phase)
 else flow.set(0,0,0,0)
 let [,dist,yaw,turn,ears,shock,cam,focus,gaze,mood,lookUp]=sample(project.keys,t)
 if(actor.work){
  const {manual,phase:p}=actor.work
  if(!manual.includes('mood'))mood+=.23-.39*p.read-.85*p.droop
  if(!manual.includes('shock'))shock+=.37*p.read
 }
 if(e){
  mood=Math.max(-1,Math.min(1,mood+e.mood));shock=clamp(shock+e.shock)
 }
 if(m.tie)m.tie.rotation.z=secondary?0:e?.swing??0
 for(let i=0;i<m.side.length;i++)if(m.side[i].pad)pawPress(m,i,0)
 const beat=2+(t-project.voice)
 const speed=act?.speed??(1-freeze)*(1-sit)*clamp(walk*(actor.inPlace?1:actor.travel/.24)|| (sample(project.keys,t+.12)[1]-sample(project.keys,t-.12)[1])/.22)
 const phase=act?.phase??(walk&&dist===0?t*1.25:dist)*PI/.65,breath=act?.breathing??(actor.naturalMotion?calmBreath(t,actorSeed(actor.who)):sin(t*4.2)),rad=PI/180
 const legacy=!sceneData.props?.length&&ensemble.length===1&&who==='mochi'&&actor.x==null&&actor.z==null
 const x=(actor.x??(legacy ? .32-.244*dist:0))+.014*tremor,z=actor.z??(legacy?-1.58+dist*.97:dist)
 if(legacy){cx=x;cz=z}
 m.chair.visible=sit>.01;m.chair.scale.setScalar(Math.max(.001,sit))
 m.bag.visible=!compact&&who==='mochi'&&sit+hold<.45
 m.papers.root.visible=hold>.01;m.papers.root.scale.setScalar(Math.max(.001,hold))
 const boss=who==='bear'
 m.papers.root.position.set(0,(boss ? 1.119 : 1.038)-.14*(1-hold),boss ? .704 : .548)
 m.papers.root.rotation.x=-.09
 m.papers.root.rotation.y=boss ? 0 : .075
 m.root.position.set(x,0,z);m.root.rotation.y=rad*yaw*(actor.who?1:.82)
 shadow.position.set(x,.011,z);cast.position.set(x+.43,.008,z+1.1)
 const leg=compact ? shape[who].leg : .883
 const rest=compact ? leg+.13 : .995
 const seat=doll ? .036 : .123
 const bounce=(act ? Math.min(act.height,-.002*speed)-seat*sit-.059*slump : (compact ? .018 : .035)*speed*cos(2*phase)-(compact ? seat : .389)*sit-.068*slump+.045*chuckle)+(!actor.loco&&e?Math.min(0,e.bounce):0)
 const drop=rest-.995
 if(compact){
  // Match the seat to the shortened thigh while keeping the base on the floor.
  m.chair.scale.y*=Math.max(.34,(rest-seat-.16)/.434)
 }
 const spring=act ? Math.max(0,act.height)*sit : doll ? .083*4*sit*(1-sit) : 0
 m.body.position.y=drop+bounce+spring+.009*breath*(1-freeze);m.body.position.z=.051*slump
 if(doll){
  const squash=(act?.squash??.016*breath+.032*chuckle-.015*freeze+.02*speed*cos(phase*2))+(e?.soft??0)*.032
  m.body.scale.set(1-.42*squash,1+.35*squash,1-.32*squash)
 }
 m.body.rotation.x=0
 m.body.rotation.y=.077*speed*cos(phase)
 m.head.rotation.set(.04*breath*(1-freeze)-.049*shock+.254*slump-.078*chuckle,turn*rad*.88+.018*tremor,-.055-.055*sin(phase)*speed+.103*shock)
 m.head.position.y=(boss ? (compact ? 2.251 : 2.32) : 2.25)+.01*breath+.014*shock-.098*slump
 if(act){
  m.head.rotation.y=act.yaw*rad*.88+.012*tremor
  m.head.rotation.x+=act.tilt-.061*act.alert
  m.head.rotation.z+=act.lag*.19-.11*act.lean
  m.head.position.y+=.034*act.alert-.035*chuckle
  m.body.position.y+=Math.max(0,act.height)*(1-sit)
 }
 for(let {s,arm,elbow,wrist,hip,knee,foot} of m.side){
 if(wrist){
  wrist.rotation.set(0,0,0)
  wrist.position.set(0,0,0)
  wrist.scale.setScalar(1)
 }
 const a=phase+(s>0?0:PI)
 const [forward,lift]=act?footCycle(a,act.step,speed):[sin(a)*speed*.309*leg/.883,.145*leg/.883*max(0,cos(a))**2*speed]
 const h=leg-.003+bounce+spring-lift,L=compact ? leg*.48 : .418,M=leg-L
 const k=Math.acos(max(-1,min(1,(h*h+forward*forward-L*L-M*M)/(2*L*M))))
 hip.position.y=rest+bounce+spring;hip.rotation.x=-Math.atan2(forward,h)-Math.atan2(M*sin(k),L+M*cos(k))
 hip.rotation.x=mix(hip.rotation.x,compact ? -1.386 : -1.555,sit)
 knee.rotation.x=mix(k,compact ? 1.29 : 1.52,sit);foot.rotation.x=-hip.rotation.x-knee.rotation.x+.18*lift/.145
 arm.rotation.z=s*(s>0?.39:.174+.24*shock)
 arm.rotation.x=s>0?-.57:-.02+.45*sin(a)*speed
 elbow.rotation.x=s>0?-1.98:-.23-.47*shock
 elbow.rotation.z=s>0?-.217:0
 const free=!compact&&who==='mochi'?Math.max(slump,laugh,freeze):1
 arm.position.y=1.57+.075*chuckle-.113*slump+.009*tremor
 // V12.1 seek fix: z too is set every frame (its built value). Gestures add to it (performance.js 팔짱 +0.05~0.08 m),
 // and without a reset each draw pushed the folded paws further forward, so a frame depended on the frames drawn before.
 arm.position.z=arm.userData.z0??=arm.position.z
 arm.rotation.x=mix(arm.rotation.x,.31*sin(a)*speed-.21-.72*freeze,free)
 elbow.rotation.x=mix(elbow.rotation.x,-.31-.89*freeze-.43*laugh,free)
 elbow.rotation.z*=1-free
 arm.rotation.z=mix(arm.rotation.z,s*(.18+.28*freeze+.24*laugh),free)
 arm.rotation.x=mix(arm.rotation.x,-.94,sit);elbow.rotation.x=mix(elbow.rotation.x,-.81,sit);arm.rotation.z*=1-sit
 arm.rotation.x=mix(arm.rotation.x,boss ? -.68 : -.568,hold);arm.rotation.z=mix(arm.rotation.z,s*.103,hold)
 elbow.rotation.x=mix(elbow.rotation.x,-.881,hold);elbow.rotation.z=mix(elbow.rotation.z,-s*(boss ? .227 : .04),hold)
 if(compact){
  elbow.position.y=-.319
  arm.scale.y=mix(doll ? (boss ? .84 : .684) : boss ? 1 : .81,boss ? 1.16 : 1,Math.max(hold,sit))
  arm.position.x=s*mix(shape[who].arm,boss ? .478 : .294,Math.max(hold,sit))
  arm.rotation.z*=1-.48*freeze
  arm.rotation.x-=(.046+.19*slump)*sit
  arm.position.y+=.073*slump*sit
  if(!boss)elbow.scale.set(doll ? 1.19 : 1.11,1,doll ? 1.17 : 1.1)
  else elbow.scale.set(1,1,1)
 }
 // Rest paws (2026-12-16): the forearm turns so the paw pads face the thigh, not the camera. Sitting and held
 // papers keep the old untwisted pose; gestures and hand contact unwind it (performance.js, interaction/index.js).
 const rested=compact?1-Math.max(hold,sit):0
 elbow.rotation.y=-s*REST_TWIST*rested
 elbow.rotation.x+=REST_STRAIGHT*rested*(1-freeze)
 foot.position.y=compact?-shape[who].leg*.52:-.465
 armBeat({arm,elbow,foot,s},actor.beat,t,hold,soft)
 if(boss)elbow.scale.y=1+.405*hold
 }
 // Procedural run, hop and brake (engine/animation): world foot targets replace the walk cycle.
 const loco=compact?actor.loco:null
 const transition=actor.actionTransition
 if(loco)poseLocomotion(m,loco,{hipY:rest+bounce+spring,leg,scale})
 // A seek can return from a turn to a stationary shot. Reset hip roll and
 // shoe orientation before the trousers sample the legs for this frame.
 else if(m.headBase||m.wasVisiting)resetLocomotion(m,{shadow,cast,feet})
 if(soft){
  const sway=speed*sin(phase)
  m.body.rotation.z=-.039*sway+.023*slump+.016*chuckle
  m.body.position.x=.027*sway
  if(act){
   m.body.rotation.z=-.62*act.shift+.031*slump+.015*chuckle
   m.body.position.x=.51*act.shift
   m.body.rotation.y=-.088*cos(phase)*speed+.058*act.yaw/30
  }
  for(const {s,arm,elbow} of m.side){
   const loose=1-Math.max(hold,sit,freeze)
   arm.rotation.z+=s*loose*(.112+.029*breath)
   elbow.rotation.z-=s*loose*(.16+.035*sin(t*4.2-.45))
   arm.position.y-=.034*loose
   arm.position.x+=s*.026*loose
   if(act){arm.rotation.x+=.23*speed*s*cos(phase-.27)-.18*act.alert;arm.rotation.z+=s*(.18*chuckle+.09*act.alert)}
  }
  const carry=carrying(sceneData.interactions,who,sceneData.clock??t)
  const free=(1-Math.max(sit,hold,freeze,speed,carry))*(1-armBusy(actor.beat))
  // A path drives its own arm swing even when the authored pose is 'stand'.
  // Match locomotion's swing ramp and reserve chest space for backpack straps.
  const gait=actor.naturalMotion&&loco?Math.max(loco.grip,clamp(loco.speed/.8)):0
  const room=actor.naturalMotion&&actor.carry==='backpack'?1/(1+2*(e?.curl??0)**2):1
  bodyAct(m,e,free,carry,free*(1-gait)*room)
  bodyBeat(m,actor.beat,t,sit)
  dinnerPose(m,who,sceneData.gesture,t)
  remotePose(m,who,sceneData.gesture,t)
  manittoPose(m,who,sceneData.gesture,t)
  lattePose(m,who,sceneData.gesture,t)
  reportPose(m,who,sceneData.gesture,t)
  if(transition?.arm){
   const w=transition.arm*(1-armBusy(actor.beat))*(1-Math.max(sit,hold,freeze))
   const {arm,elbow}=m.side.find(side=>side.s===transition.side)
   arm.rotation.x-=.17*w
   elbow.rotation.x-=.34*w
  }
  if(m.shell)for(const part of m.shell)part.position.y=1.3+.032*(actor.work?.path?.seated??0)
  if(m.tumbler)m.tumbler.visible=!actor.work&&!actor.presentation&&!actor.print
  if(actor.work?.path&&!m.wasVisiting){
   for(const {s,foot} of m.side)foot.userData.toe??=s*.136
   m.wasVisiting=true
  }
  if(!actor.work&&hold<=.45){
   if(m.shell)for(const {arm} of m.side)arm.position.z+=.085*(1-clamp(actor.beat?.fold??0))
   foldArms(m,actor.beat,shape[who],!actor.manualTurn&&!loco&&!sit)
  }
  if(actor.work)seatActor(m,actor)
  else m.drape(cloth)
  if(m.longTail)m.longTail.rotation.x=-PI/2-(actor.work?m.body.rotation.x+.025:who==='fox'?.55:.75)
 }
 if(transition&&!actor.manualTurn){
  m.body.rotation.y+=transition.body
  m.head.rotation.y+=transition.head+transition.side*.20*transition.clock
  m.head.rotation.x+=.05*transition.clock
 }
 if(loco?.turnLead&&!actor.manualTurn){
  m.body.rotation.y+=.35*loco.turnLead
  m.head.rotation.y+=.65*loco.turnLead
 }
 if(who==='mochi'&&(winter||puffer||m.dress))commute(m,puffer?'snowstop':sceneData.set,t,sceneData.duration,sceneData.bagMove,sceneData.gesture,actor.beat)
 m.badge.rotation.z=.19*sin(phase-.5)*speed+.04*breath;m.badge.rotation.x=-.14-.21*speed
 if(act)m.badge.rotation.z=act.badge
 if(secondary){
  m.badge.rotation.z=.40*secondary.badge;m.badge.rotation.x=-.14-.47*Math.max(0,secondary.badgePitch)+.23*Math.max(0,-secondary.badgePitch)
  if(m.tie)m.tie.rotation.z=.48*secondary.badge
 }else if(cloth){
  m.badge.rotation.z+=.53*cloth.badge
  m.badge.rotation.x-=.23*Math.abs(cloth.lift)+.13*Math.abs(cloth.drag)
  if(m.tie)m.tie.rotation.z+=.39*cloth.badge
 }
 m.bag.rotation.x=.087*sin(phase-.9)*speed;m.bag.rotation.z=.04+.037*sin(phase)*speed
 if(m.sparkle===undefined)m.sparkle=m.body.getObjectByName('sparkle')||null
 if(m.sparkle){const k=Math.max(0,sin(t*2.3+1))**6;m.sparkle.visible=!m.noSparkle;m.sparkle.scale.setScalar(.02+.06*k);m.sparkle.rotation.z=t*.8}
 m.tail.forEach((link,i)=>{link.rotation.y=i===0?1.15:.08*sin(4*t-i*.35);link.rotation.x=i===0?.09:.135+.039*cos(4*t-i*.5)})
 m.coatLength.value=(project.fluff??1)*(doll?1.52:1); m.sunPower.value=night?0:(project.warmth??.92)*(film?.preset==='moon'||film?.preset==='rain'?.14:film?.rim>0?.61:1);m.updateTail();m.side.forEach(({foot},i)=>{foot.getWorldPosition(feet[i].position);feet[i].position.y=actor.work?.path?.feet?.[i]? .003 :actor.work?actor.work.fit.base+scale*actor.work.fit.rest+.003:.012});const blink=project.rig?.blink??eyelid(t)
 express(m,blink,ears,shock,beat,gaze,mix(mood,1,laugh),lookUp,project.rig?.part??(e?.weight>0?e.part:undefined),e)
 if(sceneData.gesture==='mic_panic')for(const eye of m.eyes)eye.uniforms.size.value*=.68+.2*clamp(t/2)
 const speech=project.rig?.mouth
 if(speech)m.mouth.art.value.set(speech.width,speech.round,speech.teeth,1)
 else m.mouth.art.value.set(0,0,0,0)
 if(detail)animateDetail(m,t,night,mix(mood,1,laugh),shock,secondary?0:speed*sin(phase-.52),freeze)
 if(m.species==='rabbit')for(const {e,s} of m.eyes){
  // naturalMotion: the ears drift unevenly instead of swaying on fixed sines.
  const calm=actor.naturalMotion,seed=actorSeed(who)+3*s
  e.rotation.z=-s*(.141+.445*ears+.22*slump+.07*(secondary?0:speed)*sin(phase+s)+(calm?.056*drift(.55*t,seed):.056*sin(3.6*t+s))+.05*s+.096*chuckle)
  e.rotation.x=-.064+.196*slump+(calm?.035*drift(.7*t,seed+1):.035*sin(4.7*t+s))
 }
 if(act&&detail){
  if(!secondary)m.cheeks.value+=act.cheekLag
  for(const {e,s,flex} of m.eyes){
   if(flex){
    e.rotation.z=-s*((secondary ? .15+.445*ears+.21*slump-.15*act.alert+.33*(actor.beat?.slump??0)-.29*(actor.beat?.recoil??0) : act.base)+.047*s+(actor.naturalMotion?.03*drift(.5*t,actorSeed(who)+5*s):.03*sin(3.4*t+s)))+(secondary?0:.49*act.lag)
    e.rotation.x=-.055+.19*slump+.09*act.alert
    flex.value=secondary ? .042*breath : clamp(.5+1.28*(act.bend-act.base)+.12*act.sway+.042*breath)-.5
   }else e.rotation.z+=s*(.085*act.cheekLag+.063*chuckle)
  }
 }
 for(const {s,brow,e,flex} of m.eyes){
  const g=actor.beat
  if(flex?.curl)flex.curl.value=g?.modern?g.droopEar:0
  brow.position.y=.044*(g?.perk||0)
  if(g&&m.species==='rabbit'){
   const fold=s===g.handSide?g.foldEar:0
   const before=window.inspectEars&&e.quaternion.clone()
   const modern=actor.beat.modern
   e.rotation.z+=s*(.31*g.perk-(modern?1.02:.43)*g.droopEar-.61*fold)
   e.rotation.x+=(modern?.52:.32)*g.droopEar+.41*fold
   if(window.inspectEars)window.inspectEars({s,degrees:before.angleTo(e.quaternion)*180/Math.PI})
   if(flex)flex.value=Math.max(-.5,Math.min(.5,flex.value+.49*fold+(modern?.45:.21)*g.droopEar-.18*g.perk))
  }
 }
 if(loco)settleLocomotion(m,loco,{shadow,cast,feet,scale,secondary})
 faceAct(m,e,actor.speaking||project.rig?.part!=null,secondary)
 if(cloth&&m.cheeks)m.cheeks.wind.value=0
 // Rigs are reused across shots and random seeks, including shots with the option off.
 if(m.cheeks?.sway)m.cheeks.sway.value=0
 for(const {flex} of m.eyes)if(flex?.side)flex.side.value=0
 if(secondary){
  for(const [k,{e,s,flex}] of m.eyes.entries()){
   const q=secondary.ears[k],g=actor.beat
   // Preserve the authored perk, droop and fold, as well as the emotional ear pose.
   const protect=1-.77*Math.max(g?.perk??0,g?.droopEar??0,g?.foldEar??0,Math.min(1,Math.abs(actor.emotion?.droop??0)))
   e.rotation.x+=q.pitch*protect;e.rotation.z+=q.roll*protect
   if(flex)flex.value=Math.max(-.5,Math.min(.5,flex.value+q.tip*protect))
   if(flex?.side)flex.side.value=(q.side??0)*protect
  }
  const eating=sceneData.interactions?.some(it=>it.type==='eat'&&it.who===who&&(sceneData.clock??t)>=it.times.lift-.12&&(sceneData.clock??t)<=(it.chew?.[1]??it.times.away))
  if(m.cheeks&&!actor.speaking&&!(project.rig?.part>0)&&!eating){
   m.cheeks.value+=.13*secondary.cheek
   if(m.cheeks.sway)m.cheeks.sway.value=secondary.cheekSide??0
  }
 }
 const packPose=secondary?{...loco,bag:secondary.bag,grip:secondary.grip}:e?.physics?{...loco,bag:{q:(loco?.bag?.q??0)+e.swing,y:(loco?.bag?.y??0)+.025*e.soft}}:loco
 carryPack(m,compact&&shape[who],compact&&actor.carry==='backpack',packPose)
 posed.set(who,{who,m,actor,soft,scale,repack:()=>carryPack(m,compact&&shape[who],compact&&actor.carry==='backpack',packPose)})
 if(window.inspectRig){scene.updateMatrixWorld();window.inspectRig(who,inspectActor(m))}
 if(window.probeActor)window.probeActor(who,m)
 cy=ensemble.length===1?1.59+.13*shock:1.65
 height=focus;distance=project.rig?.dist??(cam+.46+1.84*shock)
 }
 if(dialogue>2)for(const rec of posed.values())rec.dialogueTurn=true
 interactions.frame(sceneData,posed)
 if(window.inspectArms)for(const [who,{m,actor}] of posed){
  const fold=(actor.beat?.fold??0)>0
  if(!fold&&!m.shell)continue
  m.body.updateWorldMatrix(true,true)
  window.inspectArms(who,armClearance(m,fold,dolls[who]))
 }
 if(dialogue)for(const [who,{actor}] of posed)if(actor.offscreen){
  pool.get(who+sceneData.design).container.visible=false
  posed.delete(who)
 }
 // V11.8 motion review: the final pose, after hand contact (give, eat) has moved the arms.
 if(window.inspectMotion){scene.updateMatrixWorld();for(const [who,{m}] of posed)window.inspectMotion(who,motionOf(m))}
 props(sceneData.props||[],t)
 story.update(sceneData.storySet,t)
 locationAudit=null
 const camData=sceneData.camera
 if(replacement&&camData?.director)replacement.frame(camData)
 const meter=camData?.director?compose(camData,posed,interactions):null
 // Lens (V10.3 group shot); every other shot keeps the 35-degree lens.
 const fov=camData?.fov??35
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 if(camera.userData.opticalShift||meter)camera.updateProjectionMatrix()
 camera.userData.opticalShift=!!meter
 cx=camData?.x??cx;cz=camData?.z??cz
 // orbit (degrees) swings the camera around the look-at point; 0 is the original front view.
 const orbit=(camData?.orbit??0)*PI/180,reach=camData?.dist??distance
 camera.position.set(cx+reach*sin(orbit)+.08*cos(orbit),camData?.eyeY??cy,cz+reach*cos(orbit)-.08*sin(orbit))
 camera.lookAt(cx,camData?.height??height,cz)
 camera.updateMatrixWorld()
 meter?.(camera,scene)
 if(trial){propCamera.test(scene,camera,posed,interactions,insert,trial);return}
 if(selection?.checking)return propCamera.verify(scene,camera,posed,interactions,insert,selection)
 propCamera.apply(scene,camera,posed,camData,selection,insert)
 // V10.3 review only: mesh clearance between actors and from the camera (no cost unless the hook is set).
 if(window.inspectCrowd)window.inspectCrowd(interactions.crowd(posed,window.inspectCrowd.shape,camera.position))
 survey(camera,scene,camData,posed,!!sceneData.cinema)
 if(window.inspectPresentation&&sceneData.conference?.presentation)window.inspectPresentation((p,exclude)=>sightOf(camera,scene,p,exclude))
 if(window.inspectClock)window.inspectClock(props.clocks().map(c=>c.points().map(p=>sightOf(camera,scene,p,c.group))))
 interactions.sight?.(camera,scene)
 propCamera.inspect(scene,camera,interactions,insert,selection)
 if(window.inspectLocation&&sceneData.storySet)locationAudit=story.inspect(sceneData.storySet,camera,posed,setFaceSamples(posed))
 if(winter)sceneData.sign=commute.sign(camera,sceneData.set)
 const restore=replacement?.pose(posed,sceneData,t)
 try{
  shoot(width,t,cx,cz,sceneData.warmth??.92,night,sceneData.props||[],sceneData.cinema?camData:null,sceneData.set,sceneData.conference?{...sceneData.environment,conference:true,presentation:!!sceneData.conference.presentation}:sceneData.environment,()=>{
   furLight(sceneData.furLight)
   replacement?.light()
  })
 }finally{restore?.()}
 if(sceneData.safeCaptions){
  let bottom=0
  for(const {container,m} of pool.values())if(container.visible){
   if(window.inspectMouth){
    const p=m.head.localToWorld(new T.Vector3(0,-.247,.65)).project(camera)
    window.inspectMouth(m.species,540*(1+p.x),960*(1-p.y))
   }
   const chin=m.head.localToWorld(new T.Vector3(0,-.76,.63)).project(camera)
   if(Math.abs(chin.x)<1.2)bottom=Math.max(bottom,960*(1-chin.y))
  }
  return bottom
 }
 }
 // V11.5 furLight: after the room lights are final, give fur, eyes and contact shadows the same lights.
 function furLight(parts){
  const shown=[...pool.values()].filter(p=>p.container.visible)
  let state=null
  if(parts){
   const heads=shown.map(p=>p.m.head.getWorldPosition(new T.Vector3()))
   const at=heads.length?heads.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/heads.length):null
   state=lighting.sample(scene,at)
  }
  lighting.apply(state,parts)
  const blob=parts?.contact?lighting.contact(state):null
  for(const {m,shadow,cast,feet} of shown){
   for(const eye of m.eyes){
    const u=eye.uniforms,cl=parts?.eyes&&eye.optic?lighting.catchlight(state,m.head,m.head.localToWorld(eye.optic.neutral.clone()),camera):null
    u.catchOn.value=cl?1:0
    if(cl){u.catchAt.value.copy(cl.at);u.catchTint.value.copy(cl.tint);u.catchBounce.value.copy(cl.bounce)}
   }
   for(const o of [shadow,cast,...feet])o.material.color.set(blob?blob.tint:0xffffff)
   if(blob?.dir){
    const [dx,dz]=blob.dir,reach=1.18*blob.length
    cast.position.set(shadow.position.x+dx*reach,cast.position.y,shadow.position.z+dz*reach)
    cast.rotation.z=Math.atan2(dx,dz);cast.scale.set(.84,2.9*blob.length,1)
   }else{cast.rotation.z=.36;cast.scale.set(.84,2.9,1)}
  }
 }
 draw.choosePropCamera=propCamera.choose
 draw.inspectLocation=()=>locationAudit
 draw.pending=sceneData=>interactions.pending(sceneData)
 draw.inspectInteraction=()=>interactions.inspect()
 return draw
}

