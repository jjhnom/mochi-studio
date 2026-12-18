// Applies a baked locomotion frame (engine/animation/locomotion.cjs) to a compact actor model in stage.js:
// root placement, torso lean and squash with the head kept round, two-bone leg IK to world foot targets,
// arm swing with an optional strap grip, and inertia on the ears, badge, tail pom and backpack.
import * as T from 'three'
import {satchel} from '../commute'
const {sin,cos,atan2,acos,max,min,PI,abs}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const target=new T.Vector3(),v=new T.Vector3()
const PIVOT=1.04 // torso lean pivot (waist) in body coordinates
const wrap=a=>a-2*PI*Math.round(a/(2*PI))
const yawQ=new T.Quaternion(),upAxis=new T.Vector3(0,1,0)
const hipQ=new T.Quaternion(),kneeQ=new T.Quaternion(),footQ=new T.Quaternion(),footE=new T.Euler()

// Lowest point of the shoe below the ankle pivot for a foot pitch, from the real shoe vertices.
function soleTable(foot){
 foot.updateMatrixWorld(true)
 const inv=foot.matrixWorld.clone().invert(),pts=[]
 const yaw=new T.Matrix4().makeRotationY(foot.rotation.y)
 foot.traverse(o=>{
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position
  const step=Math.max(1,Math.floor(pos.count/600))
  for(let i=0;i<pos.count;i+=step){
   v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv).applyMatrix4(yaw)
   pts.push(v.y,v.z)
  }
 })
 const low=pitch=>{let m=Infinity;const c=cos(pitch),s=sin(pitch);for(let i=0;i<pts.length;i+=2)m=min(m,pts[i]*c-pts[i+1]*s);return m}
 const table=[]
 for(let i=0;i<=40;i++)table.push(low(-1+i*.05))
 return p=>{const x=clamp((p+1)/.05,0,40),i=min(39,Math.floor(x));return table[i]+(table[i+1]-table[i])*(x-i)}
}

// Ankle goal in actor-local space. delta is the shoe heading relative to the root.
export function solveLeg({hip,knee,foot},target,upper,lower,pitch,toe,delta){
  // Two-bone IK in 3D: the knee bend comes from the full hip-to-ankle distance, the hip rolls sideways (z)
  // toward a target off the hip line, then swings (x) in the rolled plane. The foot undoes the roll.
  const forward=target.z-hip.position.z,h=hip.position.y-target.y,side=target.x-hip.position.x
  const bend=acos(clamp((h*h+forward*forward+side*side-upper*upper-lower*lower)/(2*upper*lower),-1,1))
  const span=upper+lower*cos(bend),roll=Math.asin(clamp(side/span,-1,1))
  hip.rotation.x=wrap(atan2(forward,-h)-atan2(-lower*sin(bend),-span*cos(roll)))
  hip.rotation.z=roll
  knee.rotation.x=bend
  // The shoe keeps exactly the pitch (and toe-out) the sole table was made for: undo hip roll and swing.
  hipQ.setFromEuler(hip.rotation).multiply(kneeQ.setFromEuler(knee.rotation)).invert()
  footQ.setFromEuler(footE.set(pitch,toe,0))
  // Yaw about world up before applying the shoe pitch. A planted shoe never pivots with the hips.
  if(delta!=null)footQ.premultiply(yawQ.setFromAxisAngle(upAxis,delta*PI/180))
  foot.quaternion.copy(hipQ.multiply(footQ))
}

export function poseLocomotion(m,L,{hipY,leg,scale}){
 m.root.position.y=L.lift
 m.root.rotation.y=L.yaw*PI/180
 const lean=L.lean,dip=L.dip/scale
 m.body.position.y+=dip+PIVOT*(1-cos(lean))
 m.body.position.z-=PIVOT*sin(lean)
 m.body.rotation.x+=lean
 // Keep the gaze level while the torso pitches.
 m.head.rotation.x-=.55*lean
 const q=L.squash
 m.body.scale.x*=1-.42*q;m.body.scale.y*=1+.35*q;m.body.scale.z*=1-.32*q
 m.headBase??=m.head.scale.clone()
 m.head.scale.set(m.headBase.x/m.body.scale.x,m.headBase.y/m.body.scale.y,m.headBase.z/m.body.scale.z)
 m.root.updateMatrixWorld(true)
 const upper=leg*.48,lower=leg-upper
 m.soles??=m.side.map(({foot})=>{foot.userData.toe=foot.rotation.y;const r=foot.rotation.x;foot.rotation.x=0;const f=soleTable(foot);foot.rotation.x=r;return f})
 m.side.forEach(({s,hip,knee,foot,arm,elbow},k)=>{
  const f=L.feet[k]
  hip.position.y=hipY+dip
  // Height above the floor of the lowest shoe point, turned into an ankle height for this pitch.
  target.set(f.x,f.y-L.ground-m.soles[k](f.pitch)*scale+.002*scale,f.z);m.root.worldToLocal(target)
  solveLeg(m.side[k],target,upper,lower,f.pitch,foot.userData.toe,f.yaw==null?null:f.yaw-L.yaw)
  const a=L.arms[k]
  arm.rotation.x=a.swing;arm.rotation.y=0;arm.rotation.z=s*(.2+a.out)
  elbow.rotation.set(a.bend,0,0)
  if(s<0&&L.grip>0){
   // Near hand on the chest strap of the backpack.
   const g=L.grip
   arm.rotation.x+=(-1.0-arm.rotation.x)*g
   arm.rotation.z+=(s*-.42-arm.rotation.z)*g
   elbow.rotation.x+=(-1.0-elbow.rotation.x)*g
   elbow.rotation.z+=(0-elbow.rotation.z)*g
  }
 })
}

// Ears, badge and tail pom react after the expression pass; shadows fade with height.
export function settleLocomotion(m,L,{shadow,cast,feet,scale,secondary}){
 if(!secondary)for(const {e,s,flex} of m.eyes){
  const ear=L.ears[s<0?0:1]
  e.rotation.x=clamp(e.rotation.x+ear.pitch,-.6,.85)
  if(flex)flex.value=clamp(flex.value+ear.tip,-.5,.5)
 }
 if(!secondary)m.badge.rotation.x=min(m.badge.rotation.x-L.badge,.05)
 if(m.pom){m.pomBase??=m.pom.position.y;m.pom.position.y=m.pomBase+L.pom/scale}
 const air=L.lift/scale
 shadow.scale.setScalar(scale*(1-.45*clamp(air/.5,0,1)))
 if(!shadow.userData.own){shadow.material=shadow.material.clone();shadow.userData.own=true}
 shadow.material.opacity=1-.6*clamp(air/.45,0,1)
 cast.visible=air<.02
 m.side.forEach((side,k)=>{
  const h=(L.feet[k].y-L.ground)/scale
  const fade=1-clamp(h/.32,0,.85)
  feet[k].scale.set(.24*(.55+.45*fade),.52*(.55+.45*fade),1)
  if(!feet[k].userData.own){feet[k].material=feet[k].material.clone();feet[k].userData.own=true}
  feet[k].material.opacity=fade
 })
}

// EP.03's yellow satchel worn as a backpack. q < 0 lags (bottom swings back about the top edge); q > 0 lurches
// (the top tips forward over the shoulders about the middle of the back panel and rides up). y is a bounce.
export function carryPack(m,build,on,L){
 if(!on){if(m.pack)m.pack.root.visible=false;return}
 m.pack??=makePack(m,build)
 m.pack.root.visible=true
 m.pack.grip=L?.grip??0
 m.pack.update(L?.bag??{q:0,y:0})
}
function makePack(m,build){
 const root=new T.Group();m.body.add(root)
 const bag=new T.Group();root.add(bag)
 const body=satchel(bag);body.scale.setScalar(.6);body.rotation.y=PI
 const d=build.depth,back=-(d+.07),half=.111,top=1.56,height=.492
 const center=new T.Vector3(0,top-height/2,back-half)
 const hinge={lag:new T.Vector3(0,top,back),lurch:new T.Vector3(0,top-height/2,back)}
 const ink=new T.MeshStandardMaterial({color:'#2a3150',roughness:.7})
 const buckle=new T.MeshStandardMaterial({color:'#ffcf5a',roughness:.4,metalness:.3})
 const straps=[-1,1].map(()=>{const mesh=new T.Mesh(new T.BufferGeometry(),ink);root.add(mesh);return mesh})
 // Chest strap joining the two shoulder straps, with a buckle the near hand can hold.
 const chest=new T.Mesh(new T.CapsuleGeometry(.022,.2,4,10),ink);chest.rotation.z=PI/2;root.add(chest)
 const clip=new T.Mesh(new T.BoxGeometry(.07,.05,.03),buckle);root.add(clip)
 const axis=new T.Vector3(1,0,0),offset=new T.Vector3()
 const strapPivot=new T.Vector3(0,top-.02,back+.01).sub(center)
 const local=(x,y,z)=>new T.Vector3(x,y,z).sub(center).applyMatrix4(bag.matrix)
 // Points on the bag (bag-local, the face against the back at +z) used to keep it out of the head and torso.
 const probes=[]
 for(const x of [-.2,-.1,0,.1,.2]){
  for(const y of [-.2,-.1,0,.1,.2])probes.push(new T.Vector3(x,y,half-.005))
  probes.push(new T.Vector3(x,height/2-.01,half-.04),new T.Vector3(x,height/2-.005,0),new T.Vector3(x,height/2-.01,-half+.04))
 }
 for(const x of [-.09,0,.09])probes.push(new T.Vector3(x,height/2+.03,0))
 const head=headSurface(m.head)
 const torso=[[new T.Vector3(0,1.262,.018),new T.Vector3(build.waist*.968,.425,d)],[new T.Vector3(0,1.508,0),new T.Vector3(build.waist*.8,.282,d*.81)]]
 const p=new T.Vector3(),inv=new T.Matrix4()
 function clearance(){
  m.head.updateMatrix();inv.copy(m.head.matrix).invert()
  let h=Infinity,t=Infinity
  for(const q of probes){
   p.copy(q).applyMatrix4(bag.matrix)
   for(const [c,r] of torso){
    const u=p.clone().sub(c),len=u.length(),k=Math.hypot(u.x/r.x,u.y/r.y,u.z/r.z)
    t=min(t,len*(1-1/k)-.03)
   }
   if(head)h=min(h,head(p.applyMatrix4(inv)))
  }
  return {head:h,torso:t}
 }
 function place(angle,lurch,y){
  const pivot=lurch?hinge.lurch:hinge.lag
  offset.copy(center).sub(pivot).applyAxisAngle(axis,angle)
  bag.position.copy(pivot).add(offset)
  bag.position.y+=y+(lurch?.21*angle:0)
  bag.rotation.set(angle,0,0)
  bag.updateMatrix()
 }
 const paths=[]
 const pack={root,bag,clearance,straps:()=>strapCheck(m,paths,torso,head,bag,center,{back,top,height,half},pack.grip),update({q,y,roll=0}){
  const lurch=q>0
  let angle=abs(q)
  place(angle,lurch,y)
  // Forward lurch stops short of the head and the upper back (2 cm margin), found by bisection each frame.
  if(lurch){
   const ok=()=>{const c=clearance();return c.head>=.02&&c.torso>=.02}
   if(!ok()){
    let lo=0,hi=angle
    for(let i=0;i<14;i++){const mid=(lo+hi)/2;place(mid,lurch,y);if(ok())lo=mid;else hi=mid}
    angle=lo;place(angle,lurch,y)
   }
  }
  pack.angle=lurch?angle:-angle
  // Swing around the upper strap anchors in the pitched pack's own plane.
  // Preserve the forward clearance solution when the head tilts into the bag.
  if(roll){
   const anchor=strapPivot.clone().applyMatrix4(bag.matrix)
   const swing=r=>{
    bag.rotation.z=r
    bag.position.copy(anchor).sub(offset.copy(strapPivot).applyQuaternion(bag.quaternion))
    bag.updateMatrix()
   }
   swing(roll)
   for(let i=0;i<6;i++){
    const c=clearance()
    if(c.head>=.02&&c.torso>=.02)break
    swing(i===5?0:bag.rotation.z*.5)
   }
  }
  straps.forEach((mesh,k)=>{
   const s=k?1:-1
   // Over the shoulder, down the chest, then through the shirt inside the arm root (hidden) back to the bag bottom,
   // so the visible strap never meets the sleeve or the forearm.
   const path=new T.CatmullRomCurve3([local(s*.13,top-.02,back+.01),new T.Vector3(s*.19,1.78,back*.62),new T.Vector3(s*.2,1.82,0),
    new T.Vector3(s*.19,1.7,d*.78),new T.Vector3(s*.22,1.52,d*.98),new T.Vector3(s*.27,1.43,d*.72),new T.Vector3(s*.29,1.4,0),
    new T.Vector3(s*.27,1.35,back*.72),local(s*.17,top-height+.06,back+.01)])
   mesh.geometry.dispose()
   mesh.geometry=new T.TubeGeometry(path,56,.024,8,false)
   paths[k]=path
  })
  chest.position.set(0,1.5,d*1.0+.012);clip.position.set(0,1.5,d*1.0+.03)
 }}
 return pack
}
// Strap review in body coordinates. A strap point is hidden inside the shirt (its two ellipsoids) or the head; visible
// points must stay outside the arms (capsules around the sleeve, forearm and paw) and off the throat. The ends must
// touch the bag: the gap from each end to the bag's back face, less the strap radius.
const STRAP=.024
function strapCheck(m,paths,torso,head,bag,center,{back,top,height,half},grip=0){
 m.head.updateMatrix();const inv=new T.Matrix4().copy(m.head.matrix).invert()
 const caps=[]
 // The near hand (s<0) holds the strap on purpose while grip is on: its forearm and paw are left out then.
 for(const {s,arm,elbow} of m.side){
  arm.updateMatrix();elbow.updateMatrix()
  const holding=s<0&&grip>.05
  const fore=arm.matrix.clone().multiply(elbow.matrix),at=(mx,y)=>new T.Vector3(0,y,0).applyMatrix4(mx)
  caps.push([at(arm.matrix,-.03),at(arm.matrix,-.183),.16])
  if(!holding)caps.push([at(fore,-.02),at(fore,-.3),.13],[at(fore,-.33),at(fore,-.33),.11])
 }
 const seg=(p,a,b)=>{const ab=b.clone().sub(a),t=ab.lengthSq()?clamp(p.clone().sub(a).dot(ab)/ab.lengthSq(),0,1):0;return p.distanceTo(a.clone().addScaledVector(ab,t))}
 let arm=Infinity,throat=0,visible=0,total=0,attach=-Infinity
 const bagInv=new T.Matrix4().copy(bag.matrix).invert()
 for(const path of paths){
  for(let i=0;i<=80;i++){
   const p=path.getPoint(i/80);total++
   const inTorso=torso.some(([c,r])=>Math.hypot((p.x-c.x)/r.x,(p.y-c.y)/r.y,(p.z-c.z)/r.z)<1)
   const inHead=head?head(p.clone().applyMatrix4(inv))<0:false
   if(inTorso||inHead)continue
   visible++
   for(const [a,b,r] of caps)arm=min(arm,seg(p,a,b)-r-STRAP)
   if(Math.abs(p.x)<.14&&p.y>1.56&&p.z>0)throat++
  }
  for(const end of [path.getPoint(0),path.getPoint(1)]){
   // Back face of the bag in its own frame: z = back at rest, i.e. center.z + half.
   const q=end.clone().applyMatrix4(bagInv).add(center)
   attach=max(attach,Math.abs(q.z-back)-STRAP)
  }
 }
 return {arm,throat,visible,total,attach,grip:grip>.05}
}
// Distance outside the head surface for a point in head coordinates, from the head's fur patch (star-shaped
// around the head centre), sampled on a 72 x 36 direction grid.
function headSurface(head){
 const mesh=head.children.find(o=>o.isMesh&&o.geometry.attributes.position.count===197*117)
 if(!mesh)return null
 const G=72,H=36,grid=new Float32Array(G*H),pos=mesh.geometry.attributes.position,q=new T.Vector3()
 const cell=v=>{const r=v.length();const i=Math.floor((Math.atan2(v.x,v.z)+PI)/(2*PI)*G)%G,j=min(H-1,Math.floor(Math.acos(clamp(v.y/r,-1,1))/PI*H));return j*G+i}
 for(let i=0;i<pos.count;i++){q.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix);const c=cell(q);grid[c]=max(grid[c],q.length())}
 for(let pass=0;pass<3;pass++)for(let j=0;j<H;j++)for(let i=0;i<G;i++)if(!grid[j*G+i]){
  let best=0;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const jj=j+dj;if(jj>=0&&jj<H)best=max(best,grid[jj*G+(i+di+G)%G])}
  grid[j*G+i]=best
 }
 return v=>v.length()-grid[cell(v)]
}

// Measurements for review tools: real sole heights, ankle positions, ear tips with the tip bend applied, bag.
// V11.8 motion review: world orientation of head and torso, and where each paw is (centre of the forearm and paw).
export function motionOf(m){
 const box=new T.Box3(),quat=o=>o.getWorldQuaternion(new T.Quaternion()).toArray()
 const paws=m.side.map(({elbow})=>{box.makeEmpty().expandByObject(elbow,false);return box.getCenter(new T.Vector3()).toArray()})
 return {head:quat(m.head),body:quat(m.body),paws}
}
export function inspectActor(m){
 m.root.updateMatrixWorld(true)
 const box=new T.Box3()
 const feet=m.side.map(({s,foot})=>{
  box.makeEmpty().expandByObject(foot,true)
  const p=foot.getWorldPosition(new T.Vector3())
  return {s,ankle:[p.x,p.y,p.z],sole:box.min.y,box:[box.min.x,box.min.z,box.max.x,box.max.z]}
 })
 const ears=m.eyes.map(({e,s,flex})=>{
  let best=null
  e.traverse(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   let top=-Infinity
   const at=new T.Vector3()
   for(let i=0;i<pos.count;i++)if(pos.getY(i)>top){top=pos.getY(i);at.fromBufferAttribute(pos,i)}
   if(flex){
    const p=smooth(.14,.91,at.y),side=flex.side?.value??0
    at.z+=flex.value*p*p;at.x+=side*p*p
    at.y-=(.28*abs(flex.value)+.55*side*side)*p
   }
   o.localToWorld(at)
   if(!best||at.y>best.y)best=at.clone()
  })
  // The tip in head coordinates (+z toward the face) is the ear's own swing, without the head's motion.
  const own=best&&m.head.worldToLocal(best.clone())
  return {s,tip:best&&[best.x,best.y,best.z],local:own&&[own.x,own.y,own.z],pitch:e.rotation.x,flex:flex?.value??0}
 })
 const head=m.head.getWorldPosition(new T.Vector3())
 let bag=null
 if(m.pack?.root.visible){
  box.makeEmpty().expandByObject(m.pack.bag,true)
  const c=m.pack.bag.getWorldPosition(new T.Vector3())
  const clear=m.pack.clearance()
  bag={center:[c.x,c.y,c.z],min:box.min.toArray(),max:box.max.toArray(),q:m.pack.angle,clearHead:clear.head,clearTorso:clear.torso,straps:m.pack.straps()}
 }
 const r=m.root.position
 const hips=m.side.map(({hip})=>hip.getWorldPosition(new T.Vector3()))
 const pelvis=hips[0].lerp(hips[1],.5).toArray()
 const chest=m.body.localToWorld(new T.Vector3(0,PIVOT+.28,0)).toArray()
 const motion=motionOf(m)
 return {pelvis,chest,root:[r.x,r.y,r.z],yaw:m.root.rotation.y*180/PI,head:[head.x,head.y,head.z],feet,ears,bag,lean:m.body.rotation.x,motion,...(m.secondary?{secondary:{badge:m.badge.visible?{pitch:m.badge.rotation.x,roll:m.badge.rotation.z}:null,headYaw:m.head.rotation.y,cloth:m.fabric??null,cheek:m.cheeks?.value??null,ears:m.eyes.map(({e,flex})=>({pitch:e.rotation.x,roll:e.rotation.z,tip:flex?.value??0}))}}:{})}
}
function smooth(a,b,x){const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
// Undo per-frame changes on a pooled model when a later shot has no locomotion.
export function resetLocomotion(m,{shadow,cast,feet}){
 for(const {hip,foot} of m.side){hip.rotation.z=0;if(foot.userData.toe!=null)foot.rotation.set(foot.rotation.x,foot.userData.toe,0)}
 if(m.headBase)m.head.scale.copy(m.headBase)
 if(m.pomBase!=null)m.pom.position.y=m.pomBase
 if(shadow.userData.own)shadow.material.opacity=1
 cast.visible=true
 for(const o of feet){o.scale.set(.24,.52,1);if(o.userData.own)o.material.opacity=1}
 // The stage positions both foot shadows after the reset, from the current pose.
}
