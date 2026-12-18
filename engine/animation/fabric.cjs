// Actor-local secondary motion, integrated at 120 Hz and baked once for random access.
const loco=require('./locomotion.cjs')
const {sin,cos,PI}=Math
const limit=x=>Math.min(1,Math.max(-1,x))
function spring(bank,key,goal,hz,damping){
 const q=bank[key]??={x:0,v:0},w=2*PI*hz
 for(let i=0;i<4;i++){
  q.v+=(w*w*(limit(goal)-q.x)-2*w*damping*q.v)/120
  q.x+=q.v/120
 }
 return limit(q.x)
}
function gust(keys,time,base){
 if(!keys?.length)return base
 let i=0
 while(i<keys.length&&keys[i][0]<=time)i++
 if(!i)return base
 if(i===keys.length)return keys.at(-1)[1]
 const [t,x]=keys[i-1],[end,y]=keys[i],u=(time-t)/(end-t)
 return x+(y-x)*u*u*(3-2*u)
}
function prepare(ep,shots,sample,posesAt){
 require('./secondary.cjs').prepare(ep,shots,sample,posesAt,gust)
 const memory=new Map()
 for(const [i,shot] of shots.entries())for(const [j,p] of shot.players.entries()){
  const scene=ep.shots[i],a=scene.actors[j]
  const keys=a.windKeys??scene.windKeys,enabled=a.fabric??scene.fabric??ep.fabric??(keys!=null)
  if(typeof enabled!=='boolean')throw Error('Expected boolean fabric')
  if(!enabled)continue
  if(keys!=null&&(!Array.isArray(keys)||!keys.every((q,k)=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&q[0]>=0&&q[0]<=(shot.end-shot.at)/30&&(!k||q[0]>keys[k-1][0])&&Math.abs(q[1])<=1)))throw Error('Invalid windKeys')
  const wind=a.wind??scene.wind??ep.wind??0
  if(a.resetFabric!=null&&typeof a.resetFabric!=='boolean')throw Error('Invalid resetFabric')
  if(p.secondary){p.fabric=p.secondary.map(q=>q.flow);continue}
  const old=memory.get(p.who)
  const bank=old?.end===shot.at&&!a.resetFabric?old.bank:{}
  const phase=(p.seed%127)*.17
  p.fabric=[]
  let prev
  for(let f=shot.at;f<shot.end;f++){
   const t=(f-shot.at)/30,clock=f/30
   const q=sample(p.tracks,t),m=p.loco?loco.sample(p.loco,f):null
   const x=m?.x??q.x??0,z=m?.z??q.z??q.move??0,yaw=m?.yaw??q.yaw??0
   const turn=yaw+(q.turn??0),y=(m?.lift??0)+(m?.dip??0)+(q.lift??0)
   // Camera cuts can restage actors. Never interpret the jump as an acceleration.
   const vx=prev?(x-prev.x)*30:0,vz=prev?(z-prev.z)*30:0,vy=prev?(y-prev.y)*30:0
   const spin=prev?limit(((turn-prev.turn+540)%360-180)/8):0
   const air=gust(keys,t,wind)*(.85+.1*sin(7*clock+phase)+.05*sin(15*clock))
   const theta=yaw*PI/180,side=(air-vx*.3)*cos(theta)+vz*.3*sin(theta)
   const front=(air-vx*.3)*sin(theta)-vz*.3*cos(theta)
   const inertia=prev?.ready?limit(((prev.vx-vx)*cos(theta)-(prev.vz-vz)*sin(theta))*1.65):0
   const impact=prev?.ready?limit((prev.vy-vy)*1.25):0
   const lean=side-.49*spin+.54*inertia
   const hem=spring(bank,'hem',lean,2.2,.46)
   const cuff=spring(bank,'cuff',.65*lean+.37*spin,3.45,.54)
   const lift=spring(bank,'lift',.58*impact-.43*vy+.17*Math.abs(lean),3.1,.49)
   const badge=spring(bank,'badge',.83*lean+.58*inertia+.3*impact+.2*vy,1.65,.34)
   const drag=spring(bank,'drag',front,2.7,.52)
   const fur=spring(bank,'fur',side-.78*spin,5.1,.61)
   const fluff=spring(bank,'fluff',-.48*vy+.45*impact+.22*Math.abs(air)*sin(clock*17+phase),6,.53)
   p.fabric.push({hem,cuff,lift,badge,drag,fur,fluff,phase:clock*9+phase})
   prev={x,y,z,turn,vx,vy,vz,ready:!!prev}
  }
  memory.set(p.who,{bank,end:shot.end})
 }
}
module.exports={prepare,gust,spring}