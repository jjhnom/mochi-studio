// Original plucked tune and foley. All cue times follow the interaction clock.
module.exports=function score(ep,frames){
 const rate=48000,samples=new Float32Array(frames*rate/30)
 let seed=ep.seed
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 function sound(at,hz,len,gain,noise=0,bend=0){
  const start=Math.round(at*rate)
  let low=0
  for(let i=0;i<len*rate&&start+i<samples.length;i++){
   const t=i/rate,u=t/len,x=2*Math.PI*hz*t*(1+bend*u)
   low+=.37*(random()-low)
   samples[start+i]+=gain*Math.min(1,t*650)*(1-u)**3*((1-noise)*(Math.sin(x)+.23*Math.sin(2*x)) + noise*low*2)
  }
 }
 const chords=[[48,64,67,71],[45,60,64,67],[41,60,64,69],[43,59,62,69]]
 const note=n=>440*2**((n-69)/12)
 for(let k=0;k<36;k++){
  const t=k*.5,c=chords[(k>>2)%4]
  if(t>8&&t<10.5)continue
  if(k%2===0)sound(t,note(c[0]),.93,.16)
  for(const n of c.slice(1))sound(t+(k%2?.06:0),note(n),.65,.072)
  if(k%4!==3)sound(t+.28,note(c[1+k%3]+12),.46,.07)
 }
 for(const n of [48,60,64,67,74])sound(18+.02*(n-48),note(n),.98,.1)
 for(const it of ep.interactions){
  const at=u=>it.t0+u*(it.t1-it.t0)
  if(it.type==='drink')for(let k=0;k<5;k++)sound(at(.39+k*.053),340+random()*75,.12,.115,.12,.6)
  if(it.type==='phone'){sound(at(.25),880,.56,.21);sound(at(.30),1318,.71,.185)}
  if(it.type==='highfive'){sound(at(.42),331,.14,.55,.8);sound(at(.46),1568,.49,.11)}
  if(it.type==='hug')for(let i=0;i<3;i++)sound(at(.26+i*.038),[659,784,988][i],1,.13)
  if(['mouse','pat','typing'].includes(it.type)){
   const {count}=require('../engine/interaction/daily.cjs').phase(it,it.t0)
   for(let i=0;i<count;i++){
    const t=at(.19+.64*(i+.5)/count),pat=it.type==='pat'
    sound(t,pat?148:it.type==='mouse'?1700:740+random()*90,pat?.21:.064,.31,.63,-.18)
    if(!pat)sound(t+.046,1040,.039,.14,.66)
   }
  }
 }
 const b=Buffer.alloc(44+samples.length*2)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28)
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40)
 samples.forEach((v,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2))
 return b
}