// One uninterrupted desk visit. Metres in the unscaled chair frame, degrees,
// 30 fps. The walk and turn have fixed footprints. The last five pairs of
// steps clear the side of the chair and end on the two seated heel marks.
const locomotion=require('../animation/locomotion.cjs')
const {sin,cos,PI,sqrt,min,max}=Math
const rad=PI/180
const ease=u=>{u=min(1,max(0,u));return u*u*(3-2*u)}
const ramp=(x,a,b)=>ease((x-a)/(b-a))
const aisle=1.84,pairs=5,step=aisle/pairs,turn=112,shuffle=90,settle=38
const lead=turn+shuffle+settle,work=300,total=lead*2+work
const cache=new Map()
function walk(who,exit){
 const id=who+exit
 if(!cache.has(id)){
  const scale=locomotion.BUILD[who][2],start=exit?aisle:-aisle-1.52
  const tr={who,walk:true,path:[[start*scale,0],[(start+1.52)*scale,0]],
   keys:(exit?[[.45,0],[1.35,.13],[1.72,.34],[3.42,1.41],[3.72,1.52]]:[[.01,0],[.31,.11],[2.01,1.18],[2.38,1.39],[3.28,1.52]]).map(([t,x])=>[t,x*scale]),
   face:exit?[[.4,-90],[1.37,0]]:[[2.36,0],[3.33,-90]]}
  cache.set(id,locomotion.bake(tr,turn+1).frames)
 }
 return cache.get(id)
}
function pose(who,frame){
 const [leg,hip,scale]=locomotion.BUILD[who]
 const exit=frame>total/2
 const f=max(0,exit?total-frame:frame),dir=exit?1:-1
 const seated=ramp(f,turn+shuffle+5,lead-6)
 const reach=exit?ramp(f,lead-19,lead+3):ramp(f,lead-9,lead+13)
 const brace=ramp(f,turn+shuffle-5,lead-(exit?19:9))
 const seatZ=leg*.48
 let x=0,z=.033*(1-seated),yaw=0,lean=.015,rock=0,dip=0,look=0
 let feet,arms,ears
 if(f<=turn){
  const l=walk(who,exit)[exit?turn-f:f]
  x=l.x/scale;z=l.z/scale;yaw=l.yaw
  lean=l.lean;dip=l.dip/scale
  look=l.turnLead
  feet=l.feet.map(p=>({x:p.x/scale,y:(p.y-l.ground)/scale*.42,z:p.z/scale,yaw:p.yaw,pitch:p.pitch*.5,planted:p.planted}))
  arms=l.arms;ears=l.ears
 }else{
  // Lead with the foot nearer the seat. Shift the pelvis between the two
  // support points before bringing the trailing shoe across.
  const u=min(pairs,(f-turn)*pairs/shuffle),j=min(pairs-1,Math.floor(u)),v=u-j
  feet=[-1,1].map(s=>{
   const w=v*2-(s===-dir?0:1),a=ease(w/.88),lift=w>0&&w<.88?sin(PI*w/.88)**2:0
   return {x:dir*(aisle-step*(j+a))+s*hip,z:seatZ*min(1,j+a),y:.042*lift,yaw:0,pitch:0,planted:!lift}
  })
  x=u===pairs?0:(feet[0].x+feet[1].x)/2+dir*.028*sin(2*PI*v)
  z*=ramp(u,0,.76)
  rock=dir*.058*sin(2*PI*v)
  dip=-.035*sin(PI*v)**2
  look=.23*sin(PI*u/pairs)
 }
 // Both feet stay planted while the pelvis arcs down and back. Keep each
 // ankle reachable even during wide steps on the shortest rig.
 let height=leg+.126+dip
 for(const [k,p] of feet.entries()){
  const a=yaw*rad,dx=p.x-x,dz=p.z-z
  const across=dx*cos(a)-dz*sin(a)-(k?hip:-hip),along=dx*sin(a)+dz*cos(a)
  const span=sqrt(max(0,(leg*.963)**2-across**2-along**2))
  height=min(height,.135+p.y+span)
 }
 const bend=ramp(f,turn+shuffle,lead-20)-ramp(f,lead-20,lead+1)
 height+=(.135+leg*.52-height)*seated
 return {x,z,yaw,feet,arms,ears,look,lean,rock,height,reach,brace,bend,seated,exit,
  stage:f<=turn?(yaw>75?'walk':'turn'):f<turn+shuffle?'step':f<lead?(exit?'rise':'sit'):'work'}
}
// Ease into the height limit before a wide landing, without ever raising
// a support hip beyond reach. Never filter foot positions or the seated pose.
const routes=new Map()
function approach(who,frame){
 if(!routes.has(who)){
  const poses=Array.from({length:total+1},(_,i)=>pose(who,i))
  const ceiling=poses.map((p,i)=>{
   let y=p.height
   for(let j=max(0,i-7);j<=min(total,i+7);j++)y=min(y,poses[j].height+.001*(i-j)**2)
   return y
  })
  for(const [i,p] of poses.entries())if(!p.seated){
   let sum=0
   for(let j=-2;j<=2;j++)sum+=ceiling[max(0,min(total,i+j))]
   p.height=min(p.height,sum/5)
  }
  routes.set(who,poses)
 }
 return routes.get(who)[max(0,min(total,frame))]
}
module.exports={approach,lead,work,total}
