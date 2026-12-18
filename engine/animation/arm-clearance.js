// Audit in rig space, after contact IK. The sphere meshes are ellipsoids in world space.
// Map each surface into the other mesh's unit sphere. 1 is touch, below 1 is penetration.
// This is a vertex test, not a distance in metres or a test of fur and cloth.
import {Matrix4,Vector3} from 'three'
const transform=new Matrix4(),point=new Vector3()
export function radius(source,solid){
 const pos=source.geometry.attributes.position
 transform.copy(solid.matrixWorld).invert().multiply(source.matrixWorld)
 let best=Infinity
 for(let i=0;i<pos.count;i++){
  const d=point.fromBufferAttribute(pos,i).applyMatrix4(transform).lengthSq()
  if(d<best)best=d
 }
 return Math.sqrt(best)
}
// Distance from the paw surface to a point on the opposite forearm.
// Project samples radially, then convert the separation back to body units.
// This bounds the nearest gap from above. Penetration is tested independently.
function pawGap(paw,forearm,inverseBody){
 const toBody=new Matrix4().multiplyMatrices(inverseBody,forearm.matrixWorld)
 const delta=new Vector3()
 let best=Infinity
 for(const mesh of paw){
  transform.copy(forearm.matrixWorld).invert().multiply(mesh.matrixWorld)
  const pos=mesh.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(transform)
   delta.copy(point).normalize().applyMatrix4(toBody)
   best=Math.min(best,delta.distanceToSquared(point.applyMatrix4(toBody)))
  }
 }
 return Math.sqrt(best)
}
export function armClearance(m,fold,build){
 const sides=m.side.map(side=>side.armSolids)
 const out={}
 function compare(key,sources,solids){
  let min=Infinity
  for(const source of sources)for(const solid of solids)min=Math.min(min,radius(source,solid))
  if(!Number.isFinite(min))throw Error('Missing arm geometry for '+key)
  out[key]=min
 }
 if(fold){
  compare('crossed',sides[0],sides[1])
  compare('reverse',sides[1],sides[0])
  out.crossed=Math.min(out.crossed,out.reverse)
  delete out.reverse
  const inverse=new Matrix4().copy(m.body.matrixWorld).invert()
  const local=o=>new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse)
  out.paws=[]
  out.elbowWidth=0
  out.inward=Infinity
  for(const {s,elbow,armSolids} of m.side){
   const far=m.side.find(a=>a.s!==s).armSolids[0]
   const p=local(armSolids[1])
   out.paws.push(p.toArray())
   out.elbowWidth=Math.max(out.elbowWidth,Math.abs(local(elbow).x)/build.arm)
   out.inward=Math.min(out.inward,-s*p.x)
   out[s<0?'outerGap':'innerGap']=pawGap(armSolids.slice(1),far,inverse)
  }
  out.heightGap=Math.abs(out.paws[0][1]-out.paws[1][1])
  if(m.neckwear)compare('tie',m.neckwear,sides.flat())
 }
 if(m.shell)compare('shell',sides.flat(),[m.shell[0]])
 return out
}
