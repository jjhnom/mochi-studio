// A shared dining table. Position and yaw are the table's world transform.
// The two chairs and place settings use the same top, in metres.
const desk=require('./workstation.cjs')
const {chew}=require('./plan.cjs')
const half=1.01
function configure(config,ep,players,at){
 const {who,partner,start=at/30,x=0,z=0,yaw=0,top=1.12,swap=false}=config
 if(who===partner||typeof swap!=='boolean'||![start,x,z,yaw,top].every(Number.isFinite)||start<0)
  throw Error('A meal needs two distinct diners and a valid table')
 const seats=[who,partner].map((id,i)=>{
  const dir=(i?-1:1)*(swap?-1:1),a=yaw*Math.PI/180
  if(!Object.hasOwn(desk.scales,id))throw Error('Unknown diner')
  const offset=-dir*(half+desk.scales[id]*desk.layout(id,top).front)
  const seat=desk.configure({who:id,x:x+offset*Math.cos(a),z:z-offset*Math.sin(a),yaw:yaw+90*dir,top,start},ep,players,at)
  return {...seat,diner:true,eating:i===0}
 })
 return {who,partner,start,x,z,yaw,top,half,seats}
}
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
// Fit whole chew cycles between the bite and swallow. Keep the first part
// of the other diner's question free for a listening pause.
function chewing(f,clips){
 const quiet={on:0,jaw:0,side:0}
 if(f<109||f>=191)return quiet
 let cycles=0
 for(let start=109;start+15<=191&&cycles<3;){
  if(start<149&&start+15>126||clips.some(([a,b])=>start<b&&start+15>a)){start++;continue}
  if(f>=start&&f<start+15){
   const c=chew({chew:[0,.5],rate:2},(f-start)/30)
   if(cycles%2)c.side*=-1
   return c
  }
  start+=15;cycles++
 }
 return quiet
}
function sample(f,eating,clips=[]){
 const r=(a,b)=>ease((f-a)/(b-a))
 const span=(a,b,c,d)=>r(a,b)-r(c,d)
 const nod=(a,b,c)=>span(a,b,b,c)
 const other={pitch:.035+.095*nod(122,132,145)+.09*nod(209,219,231),turn:0,tilt:.075*span(93,116,164,190),
  gaze:.03,look:-.025,chew:{on:0,jaw:0,side:0},swallow:0}
 if(!eating)return other
 const swallow=nod(188,196,204),listen=span(116,137,223,248)
 const drink=span(288,328,348,388),sip=span(328,339,342,348)
 const down=span(-10,29,55,95)+span(224,250,289,320)+span(350,388,400,420)
 const bite=span(55,99,105,143)
 return {
  pitch:.05+.185*down+.073*bite-.042*listen+.075*swallow-.023*drink-.076*sip,
  turn:-.115*down-.125*bite+.155*span(248,269,289,322)+.205*drink,
  tilt:.065*listen-.044*swallow,gaze:-.09*down+.16*span(242,264,295,314),
  look:-.025-.245*down-.195*span(31,51,78,91)+.09*listen,
  scoop:r(30,51),dip:span(25,45,51,66),ready:r(5,26),bite,
  loaded:f>=49&&f<101,transfer:r(49,56),open:span(82,97,101,109),
  pause:span(105,143,206,249),release:r(251,274),settle:r(222,249),
  take:span(259,285,391,416),drink,sip,swallow,chew:chewing(f,clips)
 }
}
function apply(shot,actors,voices,f){
 const {seats,start,who}=shot.meal,origin=Math.round(start*30)
 const clips=voices.filter(c=>c.who===who).map(c=>[c.first-origin,c.first-origin+c.levels.length])
 for(const seat of seats){
  const i=shot.players.findIndex(p=>p.who===seat.who),actor=actors[i],tracks=shot.players[i].tracks
  const meal=sample(f-origin,seat.eating,clips)
  const inner=voices.some(c=>c.who===seat.who&&c.lip===false&&c.first<=f&&f<c.first+c.levels.length)
  meal.mouthFree=!inner&&!actor.speaking&&!tracks.part
  if(!actor.speaking&&(!tracks.part||inner))actor.rig.part=0
  actor.manualGaze=!!(tracks.gaze||tracks.lookUp)
  actor.manualTurn=!!tracks.turn
  actor.work={...seat,phase:{meal,read:0,droop:0,glance:0},manual:Object.keys(tracks)}
 }
}
module.exports={configure,sample,apply}
