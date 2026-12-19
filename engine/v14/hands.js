import {T,V,group,coat,blend,dye,smooth,bell} from './surface'

// Local units. The three fingers are ordered from the thumb outward on both hands.
// Finger data: resting radius, root height, hinge, distal length. Thumb has its own saddle.
export const forms={
 turtle:{arm:[.160,.171,.192,.168],spacing:.108,tip:.91,loft:1.15,hair:0,
  fingers:[[.071,.187,.097,.061],[.075,.205,.099,.064],[.067,.181,.088,.052]],
  thumb:[.114,.064,.028,.085,.11,.068],rest:[.29,.28,.32,.38],spread:.54},
 mochi:{arm:[.136,.119,.174,.141],spacing:.098,tip:1,loft:1.12,hair:.023,
  fingers:[[.066,.193,.069,.037],[.071,.209,.072,.041],[.064,.192,.065,.032]],
  thumb:[.132,.11,.042,.065,.073,.031],rest:[.41,.38,.42,.46],spread:.59},
 bear:{arm:[.168,.152,.221,.151],spacing:.131,tip:.96,loft:1.01,hair:.016,
  fingers:[[.077,.19,.087,.046],[.081,.203,.089,.049],[.074,.177,.08,.042]],
  thumb:[.177,.095,.044,.083,.088,.045],rest:[.4,.32,.37,.43],spread:.64},
 fox:{arm:[.117,.097,.154,.099],spacing:.091,tip:.93,loft:1,hair:.009,
  fingers:[[.054,.196,.091,.075],[.052,.209,.103,.074],[.046,.191,.087,.059]],
  thumb:[.121,.106,.028,.051,.085,.051],rest:[.41,.2,.25,.34],spread:1},
 otter:{arm:[.121,.105,.155,.116],spacing:.089,tip:.86,loft:1.03,hair:.012,
  fingers:[[.054,.186,.106,.073],[.056,.21,.11,.083],[.05,.185,.095,.062]],
  thumb:[.124,.083,.049,.056,.094,.059],rest:[.42,.35,.41,.48],spread:.78},
 kongi:{arm:[.119,.094,.135,.101],spacing:.078,tip:.85,loft:1.06,hair:.013,
  fingers:[[.051,.19,.069,.038],[.05,.202,.071,.042],[.044,.19,.061,.035]],
  thumb:[.104,.111,.034,.048,.062,.03],rest:[.38,.26,.3,.37],spread:.54}
}
export function shape(id,y){
 const [near,neck,w,d]=forms[id].arm
 const r=near+(neck-near)*smooth((y+.38)/.335)
 const u=smooth((y+.09)/.21)
 const cap=Math.sqrt(Math.max(.00001,1-(Math.max(0,y-.12)/.18)**2))
 return [r+(w*cap-r)*u,r+(d*cap-r)*u]
}
export function armColor(def,q,rgb){
 const palm=smooth((q.z-.018)*12)*bell((q.y-.147)/.12)*bell(q.x/.161)
 switch(def.id){
  case 'bear':return blend(rgb,dye('#efb679'),palm)
  case 'kongi':return blend(dye('#f8b448'),rgb,smooth((q.y+.061)*8))
  case 'turtle':return blend(rgb,dye('#bfd96e'),.6*palm)
  case 'otter':return blend(dye('#a86c50'),rgb,smooth((q.y+.19)*6))
  default:return rgb
 }
}
// Broader proximal pads taper into rounded, slightly flattened fingertips.
// Each end cap shares a tangent with the shaft at the equator.
function digitMesh(r,L,end,tip,loft){
 const geo=new T.SphereGeometry(1,28,36),a=geo.attributes.position
 const h=L+end
 for(let i=0;i<a.count;i++){
  const t=geo.attributes.uv.getY(i)
  const alpha=(t<.25?t-.25:t>.75?t-.75:0)*2*Math.PI
  const u=Math.max(0,Math.min(1,(t-.25)*2))
  const radius=r*(1.15+(tip-1.15)*smooth(u))
  const y=h*u+radius*Math.sin(alpha)
  const phi=geo.attributes.uv.getX(i)*Math.PI*2
  a.setXYZ(i,-Math.cos(phi)*radius*Math.cos(alpha),y,Math.sin(phi)*radius*Math.cos(alpha)*(loft+(1-loft)*smooth(u)))
 }
 seam(geo,28)
 return geo
}
// Weld the UV seam for lighting only, preserving the sampler's vertex order.
export function seam(geo,n){
 geo.computeVertexNormals()
 const a=geo.attributes.normal,v=V(),u=V()
 for(let i=0;i<a.count;i+=n+1){
  v.fromBufferAttribute(a,i).add(u.fromBufferAttribute(a,i+n)).normalize()
  a.setXYZ(i,v.x,v.y,v.z);a.setXYZ(i+n,v.x,v.y,v.z)
 }
}
// For the bare turtle skin interpolate the proximal normals in the wrist
// frame. Leave the distal pads and the creases between the fingers distinct.
function palmBlend(geo,thumb){
 const P=geo.attributes.position,N=geo.attributes.normal,orig=N.clone()
 const axis=V(),normal=V(),inv=new T.Quaternion()
 return base=>{
  inv.copy(base.quaternion).invert()
  for(let i=0;i<P.count;i++){
   const w=1-smooth((P.getY(i)-(thumb?.016:.003))/(thumb?.112:.082))
   if(w<=0)continue
   axis.fromBufferAttribute(P,i).applyQuaternion(base.quaternion).add(base.position)
   axis.y=Math.max(-.01,axis.y-.13)
   axis.z*=1.18
   axis.normalize().applyQuaternion(inv)
   normal.fromBufferAttribute(orig,i).lerp(axis,w*.96).normalize()
   N.setXYZ(i,normal.x,normal.y,normal.z)
  }
  N.needsUpdate=true
 }
}
export function hand(root,s,def,lod){
 const wrist=group(root),digits=[],id=def.id,F=forms[id],palm=dye(def.palm)
 for(let j=0;j<4;j++){
  const thumb=j===0,slot=j-2
  const [width,height,hinge,length]=F.fingers[j-1]||[]
  const [x,y,z,r,L,end]=thumb?F.thumb:[slot*F.spacing,height,id==='fox'?0:-.01*Math.abs(slot),width,hinge,length]
  const base=group(wrist,thumb?-s*x:s*x,y,z),joint=group(base,0,L,0)
  const skin={hinge:{value:new T.Matrix3()},jointAt:{value:L}}
  const tip=id==='fox'&&j===1?1:F.tip
  const geo=digitMesh(r,L,end,tip,F.loft)
  const soften=id==='turtle'?palmBlend(geo,thumb):null
  coat(base,geo,F.hair?Math.round(2430*lod):0,q=>{
   const tone=id==='turtle'?1-.11*bell((q.y-.091)/.043):.87+.13*smooth((q.y+.019)/.122)
   let c=palm
   if(id==='kongi')c=blend(c,dye('#ffddc1'),.66*smooth(q.y/.148))
   if(id==='bear'||id==='otter')c=blend(c,dye(id==='bear'?'#99542f':'#593327'),.52*smooth(q.y/.157))
   return {rgb:c.map(k=>k*tone),l:F.hair,dir:V(.061,.83,-.09)}
  },337+j,null,skin)
  digits.push({base,joint,thumb,skin,geo,end,soften})
 }
 return {wrist,digits,pose(curl,fan){
  digits.forEach(({base,joint,thumb,skin,soften},j)=>{
   const b=curl[j],spread=(.038+.22*fan)*F.spread
   const pointing=id==='turtle'?smooth((curl[2]-curl[1]-.14)/.6):0
   if(id==='turtle'&&j===1)base.position.y=F.fingers[0][1]+.029*pointing
   const roll=s*(thumb?(.78-.82*b-.68*pointing):-(j-2)*spread)
   base.rotation.set(thumb?(id==='turtle'?.19+.55*b+.14*pointing:.22+b*.76):b*(id==='fox'?1.16:1.09),0,roll,'ZXY')
   if(soften)soften(base)
   joint.rotation.x=b*(id==='fox'?1.46:1.33)
   joint.rotation.z=thumb?-s*(.25+.86*b):0
   joint.updateMatrix();skin.hinge.value.setFromMatrix4(joint.matrix)
  })
 }}
}
export function restHand(arm,s,id,w=0,episode=false){
 const neutral=[.63,.68,.73,.78],free=1-w
 arm.curl=arm.curl.map((x,j)=>x+(forms[id].rest[j]-neutral[j])*free)
 if(id==='turtle'){
  if(episode){arm.elbow.x+=s*.094;arm.wrist.x+=s*.103}
  arm.elbow.x+=s*.039*free
  arm.wrist.x+=s*.021*free
  arm.wrist.z-=.07*free
  arm.wrist.y+=.022*free
  arm.angle[1]-=s*.22*free
  arm.angle[2]-=s*.305*free
  arm.freeWrist=true
 }
}
// Keep bone lengths constant during the reprimand. The forearm rotates up
// through the front, the thumb stays on the camera side of the hand.
export function pointAt(a,k,build=1.16){
 if(k<=0)return
 const origin=V(.461*build,1.356,0),upper=a.elbow.clone().sub(origin),lower=a.wrist.clone().sub(a.elbow)
 const turn=(axis,target)=>axis.applyQuaternion(new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(axis.clone().normalize(),target.normalize()),k))
 a.shoulder=origin.clone().addScaledVector(V(.064,.105,.127),k)
 a.lift=k
 a.elbow.copy(a.shoulder).add(turn(upper,V(.742,-.496,.448)))
 a.wrist.copy(a.elbow).add(turn(lower,V(-.005,.48,.871)))
 const q=new T.Quaternion().setFromEuler(new T.Euler(...a.angle,'ZXY'))
 const target=new T.Quaternion().setFromEuler(new T.Euler(1.27,-1.91,-.28,'ZXY'))
 const angles=new T.Euler().setFromQuaternion(q.slerp(target,k),'ZXY')
 a.angle=[angles.x,angles.y,angles.z]
 a.curl=a.curl.map((v,i)=>v+([.34,.012,.94,.94][i]-v)*k)
}
