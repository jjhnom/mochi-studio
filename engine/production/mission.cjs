// Story-specific edit cues, after the dialogue has been placed. No frame numbers in the renderer.
module.exports=(ep,script,lines)=>{
 const shots=ep.shots,voices=ep.voices
 const runs=script.lines.flatMap((l,i)=>l.action==='run'?[i]:[])
 const message=script.lines.findIndex(l=>l.notify)
 const gift=script.lines.findIndex(l=>l.action?.prop==='chicken_bag')
 if(runs.length!==2||gift<1||message<=gift)throw Error('mission needs two runs, a chicken bag and a message')
 const sound=(file,t,gain)=>ep.sfx.push({file:file+'.wav',t,gain})
 const first=shots[0]
 first.texts=first.texts.filter(t=>t.style!=='title'&&t.style!=='clock')
 first.texts.push({style:'title',design:'countdown',text:script.title,episode:script.episode,t0:0,t1:1.9})
 sound('tick',.01,.65);sound('ding',1,.4)
 for(const i of runs)sound('whoosh',shots[i].start,.24)
 sound('stinger',shots[runs[1]].start+1.72,.24)
 for(const it of ep.interactions)if(it.type==='handoff')it.stableGrip=true
 const ping=shots[message],phone=ep.interactions.find(x=>x.type==='phone')
 if(ping.director&&script.lines[message].camera==null)Object.assign(ping.director,{dist:6,push:.035})
 ping.texts=ping.texts.filter(x=>x.style!=='clock')
 const card=ping.texts.find(x=>x.style==='notify')
 card.t0=Math.max(.04,(phone?.t0??ping.start)-ping.start-.12)
 card.t1=ping.dur
 const notification=ep.sfx.find(x=>x.file==='notify.wav')
 notification.t=ping.start+card.t0
 const meal=ep.interactions.find(x=>x.type==='eat')
 if(meal)sound('boing',meal.times.bite,.13)
 // Keep the grips in frame while preserving the speaker's face and eye focus.
 for(const [i,l] of script.lines.entries()){
  const d=shots[i].director
  if(!d||l.camera!=null||l.framing!=null||script.camera!=null||script.framing!=null)continue
  // Papers: from the fox's side, a little higher, so both faces and the sheet read above the caption.
  // Chicken bag: further back and higher, so the bag shows between them above the caption while the giver
  // still faces the lens (speakerVisible); the next line turns to Mochi's front so the giver's head stays out of the way.
  const prev=script.lines[i-1]?.action
  if(l.action?.type==='handoff')Object.assign(d,l.action.prop==='papers'?{orbit:40,dist:10,rise:.4}:{orbit:15,dist:11,rise:.75})
  else if(prev?.prop==='papers')Object.assign(d,{orbit:40,dist:10,rise:.4})
  else if(prev?.prop==='chicken_bag')Object.assign(d,{orbit:-35,dist:8})
  // Over-the-shoulder lines whose near actor was cut to a fragment at the frame edge.
  else if(d.mode==='shoulder'&&l.who==='단비')Object.assign(d,{orbit:-25,dist:7.2})
  else if(d.mode==='shoulder'&&l.who==='상무')Object.assign(d,{orbit:-20,dist:7})
 }
 if(script.thanks){
  const last=shots.at(-1),v=voices.at(-1)
  const from=Math.max(last.dur-2.7,v.start-last.start+lines.at(-1).duration+.25)
  if(from>=last.dur)throw Error('No room for the thank-you card')
  last.texts=last.texts.filter(x=>x.style!=='title')
  last.texts.push({style:'title',design:'thanks',text:script.thanks,t0:from,t1:last.dur})
 }
 ep.score='mission'
 ep.mission={start:shots[1].start,chase:shots[runs[0]].start,reveal:shots[gift].start,hush:ping.start+ping.dur-.48,cookie:voices.at(-1).start}
}
