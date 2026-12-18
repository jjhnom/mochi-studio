// A table-supported pass, measured in metres along the row. Each sheet has
// one permanent identity and its own height in the original stack.
const stride=162,edge=.38
function configure(cfg,room,players){
 const {order,at=0}=cfg,ids=room.seats.map(s=>s.who)
 if(room.presentation||!Array.isArray(order)||order.length<2||order.length>3||
   new Set(order).size!==order.length||!order.every(w=>ids.includes(w))||
   !Number.isFinite(at)||at<0||room.notes.some(n=>order.includes(n.who)))
  throw Error('Handouts require two or three neighbours with free hands')
 const row=room.seats.filter(s=>order.includes(s.who))
 const others=room.seats.filter(s=>!order.includes(s.who))
 const direction=row[0].who===order[0]?1:-1
 if(others.length>3||order.some((w,i)=>w!==row[direction===1?i:row.length-1-i].who))
  throw Error('Handouts must follow adjacent seats')
 const a=room.yaw*Math.PI/180
 let length=0
 const place=(line,side)=>{
  const distances=line.map(s=>edge+.72*s.fit.scale)
  const half=distances.reduce((x,y)=>x+y,0)
  length=Math.max(length,2*half+.3)
  let z=-half
  line.forEach((seat,i)=>{
   const x=-side*(room.half+seat.fit.scale*seat.fit.front)
   z+=distances[i]
   seat.x=room.x+x*Math.cos(a)+z*Math.sin(a)
   seat.z=room.z-x*Math.sin(a)+z*Math.cos(a)
   seat.yaw=room.yaw+90*side
   seat.along=z
   const opposite=side===1?others:row
   seat.opposite=opposite[Math.min(i,opposite.length-1)]?.who??line[i?i-1:1].who
   const tracks=players.find(p=>p.who===seat.who).tracks
   Object.assign(tracks,{x:[[0,seat.x]],z:[[0,seat.z]],yaw:[[0,seat.yaw]]})
   z+=distances[i]
  })
 }
 place(row,1);place(others,-1)
 room.length=length
 const stops=order.map(w=>row.find(s=>s.who===w))
 return {order:order.slice(),at,direction,centres:stops.map(s=>direction*s.along),scales:stops.map(s=>s.fit.scale)}
}
function sample(cfg,frame){
 const {order,centres,scales,direction}=cfg
 const f=frame-Math.round(cfg.at*30),n=order.length
 const pages=centres.map(()=>centres[0])
 const hands=order.map((who,i)=>[-1,1].map(s=>({x:-direction*s*.36*scales[i],up:0,hold:false})))
 let shared=null,active=0
 for(let i=0;i<n-1;i++){
  const u=f-stride*i
  if(u<0)break
  active=i
  const r=(a,b)=>{const t=Math.max(0,Math.min(1,(u-a)/(b-a)));return t*t*(3-2*t)}
  const left=centres[i],right=centres[i+1],meet=left+edge+.72*scales[i]
  const one=.46*r(18,38),two=(meet-left-.46)*r(58,84)
  const three=(right-meet-.46)*r(96,122),four=.46*r(142,162)
  const z=left+one+two+three+four
  for(let j=i+1;j<n;j++)pages[j]=z
  const a=scales[i],b=scales[i+1]
  const forward=direction===1?0:1,reverse=1-forward
  const arc=t=>4*t*(1-t)
  const reset=r(38,58),release=r(96,119),reach=r(62,84),back=r(122,142)
  const giver=hands[i][forward],receiver=hands[i+1][reverse]
  // Lift the paw to change grip, leaving the paper supported on the desk.
  // Both actors keep opposite edges pinned for the pause at the midpoint.
  const first=.21*a
  const push=first+one-(first+edge)*reset+two
  giver.x=push+(.36*a-push)*release+(.36*a-first)*(1-r(0,18))
  giver.up=.077*arc(r(0,18))+.112*arc(reset)+.1*arc(release)
  giver.hold=u>=18&&u<=38||u>=58&&u<=96
  const final=.21*b
  receiver.x=-.36*b+(-.72*b+.36*b)*reach+three-(edge+final)*back+four
  receiver.up=.093*arc(reach)+.112*arc(back)
  receiver.hold=u>=84&&u<=122||u>=142&&u<=162
  // Free the trailing paw while the top sheets slide away, then pin
  // only this seat's copy. The other paw continues to guide the stack.
  const keep=hands[i][reverse]
  keep.up=.048*arc(r(17,39))
  keep.pinned=u>=39
  if(u>=84&&u<=96)shared=[order[i],order[i+1]]
  if(u>=162){
   pages.fill(right,i+1)
   receiver.x=-final
   if(i+2===n)receiver.pinned=true
  }
 }
 return {pages,hands,shared,active,direction,frame:f}
}
module.exports={configure,sample,stride}
