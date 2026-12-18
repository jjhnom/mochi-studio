// Presentation cues use seconds relative to conference.start, shared by all camera cuts.
const desk=require('./workstation.cjs')
const rad=Math.PI/180
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const slides=[
 {title:'3분기 매출',value:'12%',bars:[.24,.39,.54,.76]},
 {title:'4분기 목표',value:'15%',bars:[.25,.53,.59,.88]}
]
function configure(config,room,players){
 const {who,questioner,pages=slides,change=5,question=8,answer=question+2}=config
 const player=players.find(p=>p.who===who)
 if(!player||room.seats.some(s=>s.who===who)||player.loco||player.carry||
    ['x','z','yaw','move'].some(k=>player.tracks[k])||player.tracks.pose?.some(([,v])=>v!=='stand'))
  throw Error('Presentation needs a separate standing presenter')
 if(!room.seats.some(s=>s.who===questioner)||![change,question,answer].every(Number.isFinite)||
    change<2.7||question-change<1.9||answer-question<1)
  throw Error('Invalid presentation question or cue timing')
 if(!Array.isArray(pages)||pages.length!==2||pages.some(p=>!p||!['title','value'].every(k=>typeof p[k]==='string'&&p[k].trim())||
    !Array.isArray(p.bars)||p.bars.length!==4||p.bars.some(v=>!Number.isFinite(v)||v<=0||v>1)))
  throw Error('Presentation needs two slides with four normalized bars')
 const scale=desk.scales[who],a=room.yaw*rad
 const world=(x,z)=>({x:room.x+x*Math.cos(a)+z*Math.sin(a),z:room.z+z*Math.cos(a)-x*Math.sin(a)})
 const host={...world(1.31*scale,-3.7),yaw:room.yaw-54,who,scale}
 const assign=(p,pos)=>Object.assign(p.tracks,{x:[[0,pos.x]],z:[[0,pos.z]],yaw:[[0,pos.yaw]]})
 assign(player,host)
 player.tracks.pose=[[0,'stand']]
 // Stagger rows so the audience can see between the people ahead.
 const count=room.seats.length,front=Math.floor(count/2)
 const tables=[front,count-front].map((n,i)=>({...world(0,i*3),yaw:room.yaw+90,length:n*2.46,half:.6,top:room.top}))
 for(const seat of room.seats){
  const i=seat.index,row=Number(i>=front),col=i-row*front
  const x=(col+.5)*2.46-tables[row].length/2
  Object.assign(seat,world(x,row*3+.6+seat.fit.front*seat.fit.scale),{yaw:room.yaw+180})
  assign(players.find(p=>p.who===seat.who),seat)
 }
 return {host,questioner,change,question,answer,pages,tables}
}
function sample(pt,t){
 const {change,question,answer}=pt
 const r=(a,b)=>ease((t-a)/(b-a))
 const span=(a,b,c,d)=>r(a,b)-r(c,d)
 const first=span(.62,1.57,change-.92,change-.22)
 const second=span(change+.34,change+1.12,question+.04,question+.94)
 const slide=r(change,change+.33),respond=r(question+.13,question+.87)
 return {first,second,point:first+second,slide,page:Number(slide>=.5),
  click:span(change-.13,change,change+.045,change+.21),
  remote:span(change-.83,change-.19,change+.21,change+.87),
  look:span(.29,1.06,change-.65,change-.16)+span(change+.14,change+.86,question+.09,question+.74),
  respond,reply:span(answer-.11,answer+.21,answer+.65,answer+1.49),
  nod:span(question+.85,question+1.07,question+1.09,question+1.41)}
}
function presenter(pt,shot,actors,t){
 const i=shot.players.findIndex(p=>p.who===pt.host.who),tracks=shot.players[i].tracks,a=actors[i]
 a.presentation=sample(pt,t)
 a.manualTurn=!!tracks.turn
 a.manualGaze=!!(tracks.lookUp||tracks.gaze)
 if(!tracks.part&&!a.speaking)a.rig.part=0
}
function listen(pt,seat,p,t){
 const {host,question,questioner,answer}=pt
 const delay=[.08,.04,.17,.11,.22][seat.index],r=(at,d)=>ease((t-at-delay)/d)
 const ask=seat.who===questioner
 const chart=r(.8,.54)-r(pt.change-.72,.51)+r(pt.change+.24,.66)-r(question-.04,.57)
 const speaker=ask?0:r(question,.53)-r(answer,.55)
 const read=p.ink.read,free=1-read
 p.weights={chart:chart*free,[questioner]:speaker*free,[host.who]:(1-chart-speaker)*free,page:read}
 p.question=ask?(r(question-.36,.43)-r(answer-.4,.49))*free:0
 p.gesture=p.question*(.78+.2*Math.cos((t-question)*5))
 p.speaker=t<question||t>=answer?host.who:questioner
 p.nod*=1-p.question
}
module.exports={configure,sample,presenter,listen,slides}
