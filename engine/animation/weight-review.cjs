// Rendered ankle XZ displacement in metres. Sum inside each stance, never across a swing.
function measure(plan,log,tr,first=0){
 const arrival=Math.round(plan.brake.rootStop*30)-first
 if(!log.length||!log[arrival]||log.some(r=>!r))return {pass:false,missing:true}
 const contact=plan.frames.slice(first,first+log.length)
 let slip=0,worst=null,drift=0,steps=0,skid=0
 const sums=[0,0]
 for(let i=1;i<log.length;i++)for(let k=0;k<2;k++){
  const a=contact[i-1].feet[k],b=contact[i].feet[k]
  if(b.skid)skid++
  if(!a.planted||!b.planted||a.skid||b.skid||a.kind!==b.kind){sums[k]=0;continue}
  const p=log[i-1].feet[k].ankle,q=log[i].feet[k].ankle,d=Math.hypot(p[0]-q[0],p[2]-q[2])
  if(d>slip){slip=d;worst=i+first}
  steps++;sums[k]+=d;drift=Math.max(drift,sums[k])
 }
 const [x,z]=tr.path.at(-1),r=log[arrival].root
 const endMiss=Math.hypot(r[0]-x,r[2]-z),minSole=Math.min(...log.flatMap(r=>r.feet.map(f=>f.sole)))
 const brake=log.slice(Math.ceil(plan.brake.start*30)-first)
 const drop=log.at(-1).pelvis[1]-Math.min(...brake.map(r=>r.pelvis[1]))
 const peak=Math.max(...brake.map(r=>r.lean))
 const pass=steps>0&&slip<.005&&endMiss<=.03&&minSole>=-.005&&Number.isFinite(drop+peak)
 return {first,frames:log.length,steps,skid,slip,worst,drift,endMiss,minSole,drop,peak,pass}
}
module.exports=measure
