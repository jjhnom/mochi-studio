const fs=require('fs')
const pi=Math.PI
function wav(file,len,fn){
 const n=Math.round(len*48000),b=Buffer.alloc(44+n*4)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22)
 b.writeUInt32LE(48000,24);b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40)
 for(let j=0;j<n;j++)for(let c=0;c<2;c++)b.writeInt16LE(Math.round(32767*Math.max(-1,Math.min(1,fn(j/48000,c)))),44+4*j+c*2)
 fs.writeFileSync(file,b)
}
const {sin,exp,min,max}=Math, tau=2*pi
let seed=106
const noise=()=>2*(seed=seed*16807%2147483647)/2147483647-1
const note=n=>440*2**((n-69)/12)
const wave=(hz,t)=>sin(tau*hz*t)
module.exports=(ep,file)=>{
seed=106
const sections=[
// start, seconds per beat, chord voicings, top line
 [0,.55,[[45,60,64,67,71],[38,60,64,66,69],[43,59,62,66,69],[40,59,62,67,71]],[76,0,79,83,81,0,76,0,74,0,71,74,76,0,0,0]],
 [ep.shots.find(s=>/shadow|freeze|papers/.test(s.id))?.start??ep.shots.at(-1).start,.396,[[40,52,55,59,65],[36,51,55,59,63],[35,50,54,57,60],[35,51,54,59,63]],[64,0,0,65,0,0,71,0,67,0,0,0,66,0,63,0]],
 [ep.shots.find(s=>s.id.endsWith("_smile"))?.start??ep.shots.at(-1).start,.45,[[41,57,60,64,67],[42,57,60,63,66],[43,59,62,65,69]],[72,0,0,71,0,0,0,0,69,0,0,68,0,0,0,0]],
 [ep.shots.find(s=>s.set==="office_night")?.start??Infinity,.825,[[45,57,60,64,71],[38,53,57,60,64]],[76,0,71,0,72,0,67,0,65,0,64,0,0,0,0,0]]
]
if(ep.score==='dinner'){
 sections[1][0]=ep.shots[4].start
 sections[2][0]=ep.shots[7].start
 sections[3][0]=ep.shots[9].start
}
if(ep.score==='coffee'){
 const jazz=[[48,59,62,64,67],[45,55,60,64,71],[38,57,60,65,69],[43,53,59,62,69]]
 sections.splice(0,4,[0,.41,jazz,[79,0,0,76,74,0,0,72,0,0,76,0,79,81,0,0]],
 [ep.shots[2].start,.57,jazz,[0,0,0,0,67,0,0,64,0,0,0,0,0,0,62,0]],
 [ep.shots[4].start,.32,jazz,[72,0,0,79,0,0,76,0,74,0,0,72,0,0,0,0]],
 [ep.shots[7].start,.88,jazz,[72,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]])
}
if(ep.score==='winter'){
 const bells=[[50,57,61,66,69],[47,57,59,62,66],[43,54,57,59,62],[45,55,59,61,64]]
 sections.splice(0,4,[0,.36,bells,[86,0,81,0,78,0,0,81,83,0,78,0,76,0,0,0]],
 [ep.shots[1].start,.31,bells,[66,0,0,64,0,62,0,0,59,0,0,61,0,62,0,0]],
 [ep.shots[4].start,.264,bells,[74,0,0,78,0,81,0,0,76,0,0,78,0,71,0,0]],
 [ep.shots[6].start,.77,bells,[0,0,0,0,0,0,0,0,74,0,69,0,66,0,0,0]])
}
if(ep.score==='manitto'){
 // Jingle-bell office party, a sour turn at the slip, tension at Kongi's slip, slow tag at the reveal.
 const bells=[[48,60,64,67,72],[45,57,60,64,69],[41,57,60,65,69],[43,55,59,62,67]]
 const sour=[[40,52,55,59,64],[36,51,55,60,63]]
 sections.splice(0,4,[0,.33,bells,[79,0,79,0,79,0,0,0,79,0,79,0,79,0,0,0]],
 [ep.shots[1].start,.5,sour,[64,0,0,63,0,0,59,0,0,0,0,0,0,0,0,0]],
 [ep.shots[4].start,.27,sour,[71,0,72,0,71,0,72,0,74,0,72,0,71,0,0,0]],
 [ep.shots[7].start+1.1,.8,bells,[0,0,0,0,72,0,67,0,64,0,60,0,0,0,0,0]])
}
if(ep.score==='latte'){
 // Hurried march at 17:50, a slow pompous walk for the entrance, bright bells for mochi, a homeward tag at 18:00.
 const rush=[[45,57,60,64,69],[41,57,60,65,69],[43,55,59,62,67],[40,56,59,64,68]]
 const pomp=[[36,48,55,60,64],[41,48,53,57,60],[43,50,55,59,62],[36,48,55,60,64]]
 const bright=[[48,60,64,67,72],[45,57,60,64,69],[41,57,60,65,69],[43,55,59,62,67]]
 sections.splice(0,4,[0,.24,rush,[76,0,76,0,79,0,76,0,74,0,72,0,71,0,69,0]],
 [ep.shots[3].start+.3,.62,pomp,[60,0,0,0,64,0,0,0,67,0,0,0,72,0,0,0]],
 [ep.shots[6].start,.27,bright,[84,0,79,0,76,0,79,0,84,0,0,0,86,0,0,0]],
 [ep.leave.home,.42,bright,[72,0,76,0,79,0,84,0,79,0,76,0,72,0,0,0]])
}
if(ep.score==='onboard'){
 // Light office tune for the introductions, a ticking minor vamp at 17:59, a breezy skip as 단비 leaves, slow night tag.
 const office=[[48,60,64,67,71],[45,57,60,64,69],[41,57,60,65,69],[43,55,59,62,67]]
 const tick=[[45,57,60,64,69],[41,56,60,65,68],[40,55,59,64,67],[40,56,59,62,68]]
 const breeze=[[50,62,66,69,74],[47,59,62,66,71],[43,59,62,67,71],[45,57,61,64,69]]
 const night=[[45,57,60,64,71],[38,53,57,60,64]]
 sections.splice(0,4,[0,.3,office,[72,0,76,0,79,0,76,0,74,0,77,0,76,0,72,0]],
 [ep.shots[3].start,.5,tick,[0,0,69,0,0,0,68,0,0,0,69,0,0,0,71,0]],
 [ep.onboard.breeze,.26,breeze,[78,0,81,0,83,0,86,0,83,0,81,0,78,0,0,0]],
 [ep.shots[8].start,.825,night,[76,0,71,0,72,0,67,0,65,0,64,0,0,0,0,0]])
}
if(ep.score==='report'){
 // Sly jazz for the presentation, a tense vamp from the typo, a bright lift when mochi speaks up, a tag after the verdict.
 const sly=[[43,55,58,62,65],[41,53,57,60,64],[39,51,55,58,63],[38,50,54,57,62]]
 const tense=[[40,52,55,59,64],[41,53,56,60,65]]
 const bright=[[48,60,64,67,72],[45,57,60,64,69],[41,57,60,65,69],[43,55,59,62,67]]
 const tag=[[45,57,60,64,71],[38,53,57,60,64]]
 sections.splice(0,4,[ep.shots[1].start,.28,sly,[67,0,70,0,72,0,74,0,72,0,70,0,67,0,0,0]],
 [ep.shots[5].start,.42,tense,[64,0,0,63,0,0,59,0,0,0,0,0,0,0,0,0]],
 [ep.shots[7].start,.3,bright,[72,0,76,0,79,0,0,0,76,0,79,0,84,0,0,0]],
 [ep.report.tag,.6,tag,[76,0,72,0,79,0,0,0,84,0,0,0,0,0,0,0]])
}
if(ep.score==='mic'){
 sections[1][0]=ep.shots[2].start
 sections[1][1]=.73
 sections[2][0]=ep.shots[6].start+1.45
 sections[3][0]=ep.shots[7].start
}
if(ep.score==='mission'){
 const {start,chase,reveal,cookie}=ep.mission
 const warm=[[48,55,60,64,71],[45,52,60,64,67],[41,53,57,60,64],[43,55,59,62,69]]
 sections.splice(0,sections.length,
  [0,.5,warm,Array(16).fill(0)],
  [start,.34,[[40,52,55,59,66],[36,48,55,59,64],[38,50,57,60,65],[35,47,54,57,63]],[64,0,0,67,0,71,0,0,66,0,62,0,0,0,59,0]],
  [chase,.265,[[40,52,55,59,66],[38,50,57,60,65]],[64,67,71,0,64,67,72,0,66,69,74,0,71,67,64,0]],
  [reveal,.62,warm,[76,0,79,0,83,0,0,0,81,0,79,0,76,0,74,0]],
  [cookie,.49,warm,[72,0,0,0,67,0,64,0,0,0,0,0,60,0,0,0]])
}
const duration=ep.shots.at(-1).start+ep.shots.at(-1).dur
wav(file,duration,(time,c)=>{
 if(ep.score==='mission'&&(time<1.9||time>=ep.mission.hush&&time<ep.mission.cookie))return 0
 if(ep.score==='mic'){
  const u=time-ep.shots[4].start
  if(u>=0&&u<3.5){
   const p=u%.68,thud=v=>v<0?0:wave(79,v)*min(1,v*190)*exp(-18*v)
   return (.48*thud(p)+.29*thud(p-.19)+.034*wave(2150,u)*exp(-1.7*u))*min(1,9*(3.5-u))
  }
  if(time>=ep.shots[3].start+4.15&&time<sections[2][0])return 0
  if(time>ep.shots[7].start+2.88)return 0
 }
 if(ep.score==='winter'&&time>=ep.shots[6].start&&time<ep.shots[7].start)return 0
 if(ep.score==='manitto'&&time>=ep.shots[7].start&&time<ep.shots[7].start+1.1)return 0
 if(ep.score==='report'){
  if(time<ep.shots[1].start){
   // 2 a.m. keyboard clicks over a low hum
   const u=time%.13,hit=Math.abs(Math.sin(Math.floor(time/.13)*12.9898))
   return (hit>.35?noise()*.09*exp(-260*u):0)+.012*wave(55,time)*min(1,(ep.shots[1].start-time)*6)
  }
  if(time>=ep.shots[5].start&&time<ep.voices[4].start)return 0
  if(time>=ep.shots[8].start&&time<ep.report.tag)return 0
 }
 if(ep.score==='onboard'){
  const v=ep.voices
  if(time>=ep.shots[4].start&&time<sections[2][0]){
   // 18:00 alarm before 단비 speaks, then silence under her line
   const u=time-ep.shots[4].start-.3,b=u%.5,on=u>0&&time<v[4].start&&b<.3&&(b%.1)<.06
   return on?.11*Math.sign(wave(2600,u))*min(1,(v[4].start-time)*8):0
  }
  if(time>=ep.shots[7].start&&time<ep.shots[8].start)return 0
 }
 if(ep.score==='latte'){
  const v=ep.voices,end=ep.shots.at(-1).start+ep.shots.at(-1).dur
  if(time>=ep.shots[3].start&&time<ep.shots[3].start+.3)return 0
  if(time>=ep.shots[5].start&&time<v[5].start)return 0
  if(time>=ep.shots[7].start&&time<ep.leave.home){
   // digital alarm: beep-beep-beep bursts while the clock rings
   const u=time-ep.shots[7].start,b=u%.5,on=b<.3&&(b%.1)<.06
   return on?.11*Math.sign(wave(2600,u))*min(1,(v[7].start-time)*8):0
  }
  if(time>ep.leave.stay&&time<end)return 0
 }
 if(ep.score==='coffee'&&time>duration-2.6)return 0
 if(ep.score==='dinner'){
  if(time>=ep.shots[1].start&&time<ep.shots[2].start)return 0
  if(time>=ep.shots[4].start&&time<ep.shots[6].start){
   const pulse=u=>u<0?0:wave(78,u)*min(1,u*110)*exp(-18*u)
   const u=(time-ep.shots[4].start)%.77
   return .52*pulse(u)+.29*pulse(u-.19)
  }
 }
 let ambience=0
 if(ep.score==='winter'){
  const u=time-ep.shots[1].start,r=time-ep.shots[4].start,d=time-ep.shots[7].start
  const hum=(t,end,base)=>t<0||t>end?0:min(1,t*4,(end-t)*4)*(.038*wave(base,t)+.02*wave(base*1.51,t)+.009*noise())*(.84+.16*sin(t*12))
  ambience=hum(u,ep.shots[3].start-ep.shots[1].start,63)+hum(r,ep.shots[6].start-ep.shots[4].start,83)
  if(time<ep.shots[1].start)ambience+=.014*noise()*(.6+.4*sin(time*4))
  if(d>1.52&&d<4.12){
   const p=d-1.52
   ambience+=sin(pi*p/2.6)*(.036*wave(153,p+p*p*.224)+.026*noise()+.04*wave(64,p))
  }
 }
 const i=sections.findLastIndex(a=>a[0]<=time)
 const [start,b,chords,mel]=sections[i],t=time-start,stop=sections[i+1]?.[0]??duration
 const step=Math.floor(t/b),u=t%b,h=b/2,j=Math.floor(t/h)
 const chord=chords[Math.floor(step/4)%chords.length]
 const pluck=(m,v,d)=>v<0||!m?0:min(1,v*150)*exp(-d*v)*(wave(note(m),v)+.21*wave(note(m)*2.002,v))
 let a=.117*pluck(chord[0],u,i===1?9:5)
 for(let k=1;k<=4;k++)a+=.041*pluck(chord[k],t%(4*b)-.023*k-.009*c,i===3?1.35:2.5)
 for(let k=0;k<5&&k<=j;k++)a+=.098*pluck(mel[(j-k)%16],t%h+h*k-.013*c,i===3?3.8:7)
 if(i===0)a+=.086*wave(58+54*exp(-35*u),u)*exp(-19*u)+noise()*(.03*exp(-60*(t%h))+(step%2?.056:0)*exp(-28*u))
 if(i===1)a+=.046*wave(48,u)*exp(-8*u)
 return ambience+a*(ep.score==='coffee'?min(1,(duration-2.6-time)*3):1)*min(1,(stop-time)*4,t*19,(duration-time)*.83)*(i===3?.78:1)
})

}

module.exports.sweat=file=>wav(file,.47,t=>{
 const attack=min(1,t*260)
 return attack*exp(-12*t)*(.38*sin(tau*(1220*t-490*t*t+.9*exp(-110*t)))+.09*wave(2270,t))
})
