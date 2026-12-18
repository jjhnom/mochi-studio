// Arm reach on the real rig (browser). The palm is a fixed point of the paw in elbow space; the solver turns the
// shoulder (x swing, y twist, z raise outward) and bends the elbow until that point, in world space, sits on a target.
// Each joint stays inside its range, so an arm never stretches: an out-of-reach target leaves a measured gap.
// Every call starts from the same seeds, so the result depends only on the pose of this frame (seek-safe).
import * as T from 'three'
const {max,min,abs}=Math
// Centre of the paw, and its front surface toward which a held object is pressed.
export const PAW=new T.Vector3(0,-.318,.006)
// Joint ranges in radians. z is outward for either side (multiplied by s on the rig).
export const LIMITS={x:[-2.9,.9],y:[-1.3,1.3],z:[-.35,1.9],bend:[-2.4,0]}
const SEEDS=[[-1.1,0,.25,-1.1],[-.5,0,.1,-1.6],[-1.6,.4,.5,-.6],[-.2,-.3,.6,-.3]]
const clamp=(v,[a,b])=>max(a,min(b,v))
const tmp=new T.Vector3()
function apply(side,q){
 const {s,arm,elbow}=side
 arm.rotation.set(q[0],q[1],s*q[2]);elbow.rotation.set(q[3],0,0)
 arm.updateMatrixWorld(true)
 return elbow.localToWorld(tmp.copy(PAW))
}
function limit(q){return [clamp(q[0],LIMITS.x),clamp(q[1],LIMITS.y),clamp(q[2],LIMITS.z),clamp(q[3],LIMITS.bend)]}
// Solves one arm; returns {error (m), q}. The arm is left in the solved pose. rest: the pose to prefer when a target
// can be reached in several ways (small pull toward it).
export function reach(m,k,target,rest=null,stable=false){
 const side=m.side[k]
 m.root.updateMatrixWorld(true)
 let best=null
 const found=[]
 // With rest, start from rest alone: the solved pose then follows a moving target continuously. Other seeds only
 // when that start cannot reach (1 cm).
 for(const seed of stable&&rest?[rest]:rest?[rest,...SEEDS]:SEEDS){
  if(rest&&seed!==rest&&found[0].error<=.01)break
  let q=limit(seed),lambda=.02
  let p=apply(side,q).clone(),err=p.distanceTo(target)
  // From rest: short steps (and more of them) so the pose slides to the nearest reaching pose instead of jumping.
  const fromRest=seed===rest,stepMax=fromRest?.1:.4
  for(let it=0;it<(fromRest?120:40)&&err>1e-4;it++){
   // Numeric Jacobian (3 x 4) and a damped least-squares step.
   const J=[]
   for(let j=0;j<4;j++){const d=q.slice();d[j]+=1e-4;const pj=apply(side,d);J.push([(pj.x-p.x)/1e-4,(pj.y-p.y)/1e-4,(pj.z-p.z)/1e-4])}
   const e=[target.x-p.x,target.y-p.y,target.z-p.z]
   // (J^T J + lambda I) dq = J^T e, solved as 4x4.
   const A=[0,1,2,3].map(a=>[0,1,2,3].map(b=>J[a][0]*J[b][0]+J[a][1]*J[b][1]+J[a][2]*J[b][2]+(a===b?lambda:0)))
   const g=[0,1,2,3].map(a=>J[a][0]*e[0]+J[a][1]*e[1]+J[a][2]*e[2])
   const bias=stable?.00035:.002
   if(rest)for(let a=0;a<4;a++){A[a][a]+=bias;g[a]+=bias*(rest[a]-q[a])}
   let dq=solve4(A,g)
   if(stable){
    // Once a joint reaches its limit, redistribute the remaining motion among free axes.
    const bounds=[LIMITS.x,LIMITS.y,LIMITS.z,LIMITS.bend],fixed=new Set()
    for(let n=0;n<4;n++){
     const j=dq.findIndex((v,k)=>!fixed.has(k)&&((q[k]<=bounds[k][0]+1e-7&&v<0)||(q[k]>=bounds[k][1]-1e-7&&v>0)))
     if(j<0)break
     fixed.add(j)
     for(let k=0;k<4;k++)A[j][k]=A[k][j]=Number(k===j)
     g[j]=0
     dq=solve4(A,g)
    }
   }
   const next=limit(q.map((v,j)=>v+clamp(dq[j],[-stepMax,stepMax])))
   const pn=apply(side,next).clone(),en=pn.distanceTo(target)
   if(en<err){q=next;p=pn;err=en;lambda=max(1e-5,lambda*.5)}else lambda*=4
  }
  found.push({error:err,q})
  if(!best||err<best.error-1e-6)best={error:err,q}
 }
 // With rest: of the poses that reach as well as the best (within 2 mm), the one nearest rest. The seeds converge to
 // equally good poses that differ by a wrist flip; picking by a hair of error flips the wrist from frame to frame.
 if(rest){
  // Nearest to where the start from rest ended up (found[0]), which moves continuously with the target.
  const ref=found[0].q,near=q=>q.reduce((a,v,i)=>a+(v-ref[i])**2,0)
  best=found.filter(x=>x.error<=best.error+.002).reduce((a,b)=>near(b.q)<near(a.q)?b:a)
 }
 apply(side,best.q)
 return best
}
function solve4(A,b){
 const M=A.map((r,i)=>[...r,b[i]])
 for(let c=0;c<4;c++){
  let p=c;for(let r=c+1;r<4;r++)if(abs(M[r][c])>abs(M[p][c]))p=r
  ;[M[c],M[p]]=[M[p],M[c]]
  const d=M[c][c]||1e-12
  for(let r=0;r<4;r++)if(r!==c){const f=M[r][c]/d;for(let k=c;k<5;k++)M[r][k]-=f*M[c][k]}
 }
 return M.map((r,i)=>r[4]/(r[i]||1e-12))
}
// World position of the palm (paw centre) of arm k for the current pose.
export function palm(m,k){
 const {elbow}=m.side[k]
 elbow.updateMatrixWorld(true)
 return elbow.localToWorld(PAW.clone())
}
