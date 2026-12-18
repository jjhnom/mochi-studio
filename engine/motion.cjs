// Time is absolute episode time. No mutable random state when seeking or rendering.
const clamp=x=>Math.max(0,Math.min(1,x))
function blinks(who,duration,seed=0){
 let s=(2166136261^seed)>>>0
 for(const c of who)s=Math.imul(s^c.charCodeAt(0),16777619)>>>0
 const times=[]
 for(let t=0;t<duration;){
  s=(Math.imul(1664525,s)+1013904223)>>>0
  t+=2+3*s/4294967296
  if(t<duration)times.push(t)
 }
 return times
}
const cache=new Map()
function eyelid(time,who='mochi',seed=0,closed=0){
 const key=JSON.stringify([who,seed])
 if(!cache.has(key))cache.set(key,blinks(who,3600,seed))
 const t=cache.get(key).find(k=>k+.1>time)
 const x=t===undefined?0:clamp((time-t)/.1)
 const q=clamp(Math.min(x/.39,(1-x)/.61))
 return 1-Math.max(clamp(closed),q*q*(3-2*q))
}
function envelope(samples,channels=2,sampleRate=48000){
 const stride=channels*sampleRate/30, rms=[]
 for(let i=0;i<samples.length;i+=stride){
  const end=Math.min(i+stride,samples.length)
  let sum=0
  for(let j=i;j<end;j++)sum+=samples[j]*samples[j]
  rms.push(Math.sqrt(sum/stride))
 }
 const voiced=rms.filter(x=>x>.002).sort((a,b)=>a-b)
 const ref=Math.max(.008,voiced[Math.floor(voiced.length*.93)]||0)
 const levels=rms.map(x=>Math.sqrt(clamp((x-.002)/ref)))
 return levels.map((x,i)=>x===0?null:.10+.86*(.22*(levels[i-1]||0)+.62*x+.16*(levels[i+1]||0)))
}
module.exports={blinks,eyelid,envelope}
