import * as T from 'three'
const v=(...a)=>new T.Vector3(...a)
const q=(...a)=>new T.Quaternion().setFromEuler(new T.Euler(...a))
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const face=q(.31,-1.31,.21,'YXZ')
const normal=v(0,0,1).applyQuaternion(face)
const along=v(0,1,0).applyQuaternion(face)
const cheeks=new WeakMap()

// Supporting plane of this actor's right cheek. Keep the screen tangent to
// the skin, including the softCheeks vertex offset in detail.js.
function cheek(m){
 const head=m.head
 if(!cheeks.has(head)){
  const pos=m.skin.geometry.attributes.position
  const candidates=[]
  for(let i=0;i<pos.count;i++){
   const p=v().fromBufferAttribute(pos,i)
   if(p.x>-.45||p.y>.06||p.z<-.1)continue
   const zone=smooth(-p.x,.23,.52)*(1-smooth(Math.abs(p.y+.185),.055,.405))*smooth(p.z,-.16,.21)
   p.multiply(head.scale)
   candidates.push([p.dot(normal),zone])
  }
  cheeks.set(head,candidates)
 }
 const lift=m.cheeks?.value??0
 const d=m.cheeks?v(-.015-.03*lift,.029*lift,.016+.016*lift).multiply(head.scale).dot(normal):0
 let depth=0
 for(const [base,zone] of cheeks.get(head))depth=Math.max(depth,base+d*zone)
 return depth
}

// All positions are in desk units until the last transform. One phone stays
// parented to the desk. Its held pose is evaluated from the current head.
export function answerPhone(m,item,p,fit){
 const {root,handset}=item,phone=handset.root
 const {lift:u,ring,vibration}=p
 m.head.updateWorldMatrix(true,false)
 const rot=root.getWorldQuaternion(new T.Quaternion()).invert().multiply(m.head.getWorldQuaternion(new T.Quaternion()))
 const centre=root.worldToLocal(m.head.getWorldPosition(v()))
 const hold=centre.add(normal.clone().multiplyScalar(cheek(m)+.029).addScaledVector(along,-.118).applyQuaternion(rot))
 const home=v(-.882+vibration,fit.desk+.05,fit.front+.258)
 const flat=q(Math.PI/2,0,0),held=rot.multiply(face)

 // Approach the near short edge with the pad angled toward the rim.
 // Follow its rounded corner to the back instead of crossing the screen.
 const startAngle=.78,corner=.012
 const a=T.MathUtils.lerp(startAngle,Math.PI,smooth(u,0,.70))
 const angle=Math.PI/2*smooth(u,0,.5)
 const n=v(-Math.sin(a)*Math.sin(angle),-Math.sin(a)*Math.cos(angle),-Math.cos(a))
 const anchor=v(
  -.02-.103*smooth(u,0,.22)+.178*smooth(u,.68,.97),
  -.2355+.0555*smooth(u,.30,.79),
  .005+.016*Math.tanh(n.z*9)
 ).addScaledVector(n,corner)

 // Tip the far end first, then fold the screen toward the cheek. Blend
 // the moving head in late so looking down doesn't steer the pickup.
 const tangent=q(.32,-1.36,.25,'YXZ').slerp(held,smooth(u,.4,1))
 const arc=Math.sin(Math.PI*u)
 phone.quaternion.copy(flat).slerp(tangent,u)
 phone.quaternion.premultiply(q(-.23*Math.sin(Math.PI*smooth(u,0,.47)),0,0))
 phone.position.lerpVectors(home,hold,u)
 if(u>0&&u<1){
  phone.position.x+=.015*arc
  phone.position.z+=.095*arc+.081*Math.sin(Math.PI*smooth(u,0,.49))
  // Drive height at the palm. Subtract the rotating lever arm to get the
  // phone centre; grip() then solves the exact pad extent on the real rig.
  const radius=fit.arm>.45?.169:.15
  const offset=anchor.clone().addScaledVector(n,radius).applyQuaternion(phone.quaternion)
  const first=home.y+.011+(corner+radius)*Math.cos(startAngle)
  const last=hold.y+v(.055,-.18,.033+radius).applyQuaternion(held).y
  const tucked=T.MathUtils.lerp(fit.desk+.296,last,smooth(u,.79,1))
  phone.position.y=T.MathUtils.lerp(first,tucked,u+.025*arc)-offset.y
 }
 handset.set(ring)
 phone.updateMatrixWorld(true)
 n.transformDirection(phone.matrixWorld)
 return {point:phone.localToWorld(anchor),n}
}
