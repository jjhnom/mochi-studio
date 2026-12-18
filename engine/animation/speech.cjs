// Read the same frame-aligned amplitude envelope as the mouth. Never advance
// a clock while drawing: a seek must produce the same cue as normal playback.
const cache=new WeakMap()
function phrases(v){
 if(cache.has(v))return cache.get(v)
 const a=v.levels,groups=[]
 let current
 for(let i=0;i<a.length;i++){
  if(!(a[i]>0))continue
  // Bridge short consonant closures, but keep a pause of five frames or more.
  if(!current||i-current.last>5){
   current={first:i,last:i,count:0}
   groups.push(current)
  }
  current.last=i
  current.count++
 }
 const out=groups.filter(g=>g.count>=3).map(({first,last})=>{
  // A sustained vowel is a better landmark than a one-frame spike.
  let best=-1,peak=first
  for(let i=first;i<=last;i++)if(a[i]>0){
   const energy=3*a[i]+2*((a[i-1]||0)+(a[i+1]||0))+(a[i-2]||0)+(a[i+2]||0)
   if(energy>best){best=energy;peak=i}
  }
  return {first:first+v.first,last:last+v.first,peak:peak+v.first}
 })
 cache.set(v,out)
 return out
}

function line(shot,voices){
 const p=shot.performance
 if(!shot.speechTiming||!p?.enabled||!p.auto||p.inner||p.rest)return
 const clips=voices.filter(v=>v.who===p.speaker&&v.lip!==false&&!v.inner&&v.first>=shot.at&&v.first<shot.end)
 if(clips.length!==1)return
 const v=clips[0]
 const groups=phrases(v)
 if(groups.length)return {voice:v,groups}
}
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
const pulse=(dt,rise,fall)=>ease(1+dt/rise)*ease(1-dt/fall)

// Retain the chosen accent and its phrase. Refine the peak only locally,
// never moving it behind a reaction cut or outside the speaker's shot.
function accent(shot,line,event,f){
 const at=line.voice.first+event.peakFrame
 const phrase=line.groups.find(g=>g.first<=at+1&&g.last>=at-1)
 if(!phrase)return
 const peak=Math.abs(phrase.peak-at)<=5?phrase.peak:Math.max(phrase.first,Math.min(at,phrase.last))
 const r=shot.reaction
 if(peak<shot.at+3||peak>=shot.end-3||r&&peak>=Math.round(r.start*30)&&peak<Math.round(r.end*30))return
 const dt=f-peak
 const gate=ease((f-shot.at)/4)*ease((shot.end-1-f)/5)
 const rise=Math.min(7,peak-phrase.first+4)
 const fall=Math.min(11,phrase.last-peak+6)
 const alpha=gate*pulse(dt,rise,fall)
 // A small counter-movement sets up the stroke. Keep the head quieter
 // when the stroke itself is already a nod.
 const prepare=gate*pulse(dt+rise-1,4,rise-1)
 return {peak,alpha,nod:(event.channels.nod?0:.52)*alpha-.19*prepare,
  lean:(event.channels.lean?0:.30)*alpha-.11*prepare}
}

// A solo questioning tilt lands on the last voiced syllable. Coordinated
// ear and hand poses, and shots with a reaction edit, retain their timing.
function question(shot,line,event,f){
 if(shot.reaction||event.name!=='질문'||!event.channels.tilt||Object.keys(event.channels).length!==1)return
 const last=line.groups.at(-1)
 const peak=last.last-2
 if(peak<shot.at+10||peak>shot.end-6||peak<last.first)return
 const rise=Math.min(13,peak-shot.at),fall=Math.min(16,shot.end-1-peak)
 return pulse(f-peak,rise,fall)
}

// An acknowledgement lands just after a clause, or after a strong syllable
// for an unbroken sentence. Avoid bobbing in time with every syllable.
function reply(line,f,delay){
 const [first,second]=line.groups
 const lag=Math.max(3,Math.round(delay*30)+2)
 const cue=second?first.last+lag:Math.min(first.last+lag,Math.max(first.first+12,first.peak+lag+3))
 const nod=pulse(f-cue,7,8)-.24*pulse(f-cue-8,6,7)
 let rest=0,resume=0
 for(let i=1;i<line.groups.length;i++){
  const end=line.groups[i-1].last,start=line.groups[i].first
  rest=Math.max(rest,ease((f-end)/6)*ease((start+4-f)/6))
  resume=Math.max(resume,pulse(f-start-lag,6,9))
 }
 return {cue,nod,rest,resume}
}
module.exports={phrases,line,accent,reply,question}
