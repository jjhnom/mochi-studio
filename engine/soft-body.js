import * as T from 'three'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'

// A positive distance inside the cloth. The smooth union rounds a seam without
// changing parts further than k from it. All coordinates are actor-local.
function cloth(parent,color,center,span){
 const n=46, count=n*n*n
 const material=new T.MeshStandardMaterial({color,roughness:.94})
 const mesh=new MarchingCubes(n,material,false,false,30000)
 mesh.position.copy(center);mesh.scale.copy(span)
 mesh.isolation=0
 parent.add(mesh)
 const step=span.clone().multiplyScalar(2/n),origin=center.clone().sub(span)
 const {field}=mesh
 function clear(extra=0){
  mesh.scale.z=span.z+extra
  step.z=2*mesh.scale.z/n
  origin.z=center.z-mesh.scale.z
  field.fill(-1);mesh.normal_cache.fill(0)
 }
 function shape(a,b,r,endRadius,k,sy=1,sz=1){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const len2=dx*dx+dy*dy+dz*dz
  const pad=(Math.max(r,endRadius)+k)*Math.max(1,sy,sz)+.09
  const lo=i=>Math.max(0,Math.floor((Math.min(a[i],b[i])-pad-origin[i])/step[i]))
  const hi=i=>Math.min(n,Math.ceil((Math.max(a[i],b[i])+pad-origin[i])/step[i]))
  const x0=lo('x'),x1=hi('x'),y0=lo('y'),y1=hi('y'),z0=lo('z'),z1=hi('z')
  for(let z=z0;z<z1;z++){
   const pz=origin.z+step.z*z-a.z
   for(let y=y0;y<y1;y++){
    const py=origin.y+step.y*y-a.y
    let index=(z*n+y)*n+x0
    for(let x=x0;x<x1;x++,index++){
     const px=origin.x+step.x*x-a.x
     const t=len2?Math.max(0,Math.min(1,(dx*px+dy*py+dz*pz)/len2)):0
     const X=px-t*dx,Y=(py-t*dy)/sy,Z=(pz-t*dz)/sz
     const f=r+(endRadius-r)*t-Math.sqrt(X*X+Y*Y+Z*Z)
     const old=field[index],h=Math.max(0,k-Math.abs(old-f))
     field[index]=Math.max(old,f)+h*h/(4*k)
    }
   }
  }
 }
 function oval(x,y,z,w,h,d,k){
  const c=new T.Vector3(x,y,z)
  shape(c,c,w,w,k,h/w,d/w)
 }
 return {clear,shape,oval,finish(){mesh.update();if(mesh.count>90000)throw Error('Cloth surface overflow')}}
}
const v=(...args)=>new T.Vector3(...args)
export function softBody(root,body,side,build,shirt,bear,trousers='#303c58'){
 const top=cloth(body,shirt,v(0,1.34,.1),v(.95,.69,.78))
 const pants=cloth(root,trousers,v(0,.56,.12),v(.84,.725,.83))
 const {waist:w,depth:d,hip:r}=build
 const local=(obj,y,space)=>space.worldToLocal(obj.localToWorld(v(0,y,0)))
 return flow=>{
  // Give projecting sleeves room inside the marching-cubes volume.
  const reach=Math.max(0,...side.map(({elbow})=>-elbow.position.y-.319))
  top.clear(reach*1.58);pants.clear()
  // Gather the shirt at the collar and drape it over a round belly.
  const belly=flow?.belly??0
  top.oval(0,1.262,.018+.009*belly,w*.968,bear?.446:.425,d*(1+.021*belly),.09)
  top.oval(0,1.508,0,w*.8,.282,d*.81,.125)
  if(flow){
   // The lower layer overlaps the waist. Give the downwind edge more lift.
   for(const s of [-1,1]){
    const billow=Math.max(0,s*flow.hem)
    top.oval(s*w*.36+.043*flow.hem,1.054+.044*flow.lift+.04*billow,
     .018+.036*flow.drag,w*(.53+.035*billow),.168,d*.81,.055)
   }
  }
  const seat=local(body,1.005,root)
  pants.oval(0,seat.y,seat.z,w*.905,.237,d*.942,.095)
  for(const {arm,elbow,knee,hip,s} of side){
   // A sliding cuff follows the elbow pivot as the forearm turns across
   // the chest. Keep the original hem for every non-folded gesture.
   const flex=Math.min(1,Math.max(0,(-elbow.position.y-.319)*10))
   const bendAmount=flex*flex*(3-2*flex)
   const shoulder=local(arm,-.03,body),hem=local(arm,-.183+(elbow.position.y+.319)-.121*bendAmount,body)
   shoulder.x*=.923
   hem.x+=s*(.019-.008*bendAmount);hem.z+=.045-.03*bendAmount
   if(flow){
    hem.x+=.041*flow.cuff;hem.z+=.025*flow.drag
    hem.y+=.026*flow.lift
   }
   top.shape(shoulder,hem,bear ? .189 : .16,(bear ? .168 : .14)+.022*bendAmount,.077)
   const upper=local(hip,.041,root),bend=local(knee,0,root),ankle=local(knee,-build.leg*.305,root)
   // Round the knee across both links, including seated and high-step poses.
   upper.x*=.93
   bend.x+=s*.012
   pants.shape(upper,bend,r*.997,r*.878,.088)
   pants.shape(bend,ankle,r*.877,r*.775,.046)
  }
  top.finish();pants.finish()
 }
}
