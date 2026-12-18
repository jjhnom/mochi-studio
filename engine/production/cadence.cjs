// All dialogue boundaries are calculated in integer frames before gesture and reaction planning.
// V8.1 pacing: long pauses (>=0.6 s) are a budget of two per episode, kept for reversals and the punchline.
const TIRED=['직장인 현타','절망','야근 피로'],BRIGHT=['기대','행복','폭소','당황','놀람']
const LONG=.6,BUDGET=2
function reversal(lines,i){
 const l=lines[i],p=lines[i-1]
 if(!p)return 0
 let score=0
 if(l.punchline)score+=4
 if(l.emotion==='부장님 등장')score+=3
 if(/…\s*$|\.\.\.\s*$/.test(p.text)&&TIRED.includes(l.emotion))score+=3
 if(i===lines.length-1)score+=2.5
 if(BRIGHT.includes(p.emotion)&&TIRED.includes(l.emotion))score+=2
 if(l.inner&&!p.inner&&TIRED.includes(l.emotion))score+=.5
 return score
}
// Returns the set of line indices that receive a long pause before them.
function beats(lines){
 const fixed=new Set(),chosen=new Set()
 lines.forEach((l,i)=>{if(i&&l.gap!=null&&l.gap>=LONG)fixed.add(i)})
 for(const i of fixed)chosen.add(i)
 const ranked=lines.map((_,i)=>i).filter(i=>i&&!fixed.has(i)&&lines[i].gap==null&&lines[i].overlap==null&&!lines[i].quick)
  .map(i=>[i,reversal(lines,i)]).filter(([,v])=>v>=2).sort((a,b)=>b[1]-a[1]||b[0]-a[0])
 for(const [i] of ranked){
  if(chosen.size>=BUDGET)break
  if(chosen.has(i-1)||chosen.has(i+1))continue
  chosen.add(i)
 }
 return chosen
}
function gap(prev,line,last=false,seed=1,long){
 if(line.gap!=null&&line.overlap!=null)throw Error('Specify gap or overlap')
 for(const x of [line.gap,line.overlap])if(x!=null&&(!Number.isFinite(x)||x<0))throw Error('Invalid gap/overlap')
 if(line.gap!=null)return line.gap
 if(line.overlap!=null)return -line.overlap
 const u=Math.abs(Math.sin(seed*89.123))
 if(long??(line.punchline||(last&&TIRED.includes(line.emotion))))return .7+.22*u
 // An ellipsis is a pause inside the line, not a reason to wait before the next one.
 const same=prev.who!=null&&prev.who===line.who
 if(line.quick||!same&&(/[?？]\s*$/.test(prev.text)||['당황','놀람'].includes(line.emotion)))return .075+.11*u
 if(same&&['당황','놀람'].includes(line.emotion)&&['당황','놀람'].includes(prev.emotion))return .16+.08*u
 if(same)return .3+.2*u
 return .27+.18*u
}
function kind(g){return g==null?null:g<.25?'빠른 대꾸':g<LONG?'보통':'뜸'}
function schedule(s,lines){
 const target=Math.floor(s.seconds*30+.0001),last=lines.length-1
 const starts=[Math.round(30*(lines[0].gap??1.06))],cuts=[0],long=beats(lines)
 for(let i=1;i<lines.length;i++){
  const prev=lines[i-1],line=lines[i]
  const pause=gap(prev,line,i===last,(s.seed??71)+i,long.has(i))
  const end=starts[i-1]+30*prev.duration
  const start=Math.round(end+30*pause)
  if(start<=starts[i-1]||end>start+line.duration*30)throw Error('Overlap too long at line '+(i+1))
  starts.push(start)
  if(line.lead!=null&&(!Number.isFinite(line.lead)||line.lead<0))throw Error('Invalid cut lead '+(i+1))
  const lead=line.lead==null?Math.max(0,Math.round((start-Math.ceil(end))*(line.inhale?.76:prev.who===line.who?.3:.53))):Math.min(Math.max(0,start-Math.ceil(end)),Math.round(line.lead*30))
  cuts.push(start-lead)
 }
 let finish=starts[last]+Math.ceil(30*lines[last].duration)
 const room=target-finish-84
 if(room>0&&long.size){
  const per=[...long].map(i=>Math.max(0,Math.round(30*1.15)-(starts[i]-Math.ceil(starts[i-1]+30*lines[i-1].duration))))
  let left=room
  for(const [k,i] of [...long].entries()){
   const add=Math.min(per[k],Math.floor(left/(long.size-k)))
   left-=add
   for(let j=i;j<lines.length;j++){starts[j]+=add;cuts[j]+=add}
  }
  finish=starts[last]+Math.ceil(30*lines[last].duration)
 }
 // exitHold (seconds, set by studio10 for a V12.1 exit on the last line): the ending may hold longer than 2.8 s.
const tail=Math.min(s.score==='mission'&&s.thanks?174:Math.max(84,Math.round(30*(s.exitHold??0))),target-finish)
 if(tail<45)throw Error('Dialogue, pauses and ending need '+((finish+45)/30).toFixed(2)+' seconds. Shorten lines or increase speed.')
 cuts.push(finish+tail)
 return lines.map((l,i)=>({start:cuts[i]/30,dur:(cuts[i+1]-cuts[i])/30,voice:starts[i]/30,
  gap:i?+(starts[i]/30-starts[i-1]/30-lines[i-1].duration).toFixed(4):null,beat:long.has(i)}))
}
function retime(ep,s,lines){
 const timing=schedule(s,lines)
 const map=ep.shots.map((shot,i)=>({...timing[i],old:shot.start,length:shot.dur}))
 for(const cue of ep.sfx){
  const m=map.findLast(r=>r.old<=cue.t+1e-6)
  cue.t=m.start+(cue.t-m.old)*m.dur/m.length
  cue.gain=(cue.gain??1)*.53
 }
 for(const [i,shot] of ep.shots.entries()){
  const {start,dur,voice,gap,beat,length}=map[i],l=lines[i]
  const time=t=>Math.min(dur,Math.max(0,t*dur/length))
  for(const obj of [shot.camera,...shot.props,...shot.actors,...shot.fx]){
   for(const key of obj.keys||[])key[0]=time(key[0])
   for(const k of ['t0','t1'])if(obj[k]!=null)obj[k]=time(obj[k])
  }
  for(const text of shot.texts){
   text.t0=time(text.t0);text.t1=time(text.t1)
   if(text.delays)text.delays=text.delays.map(time)
   if(text.style==='title'&&i===lines.length-1&&text.t0>0)text.t0=Math.max(0,dur-1.4)
  }
  if(shot.bagMove){
   const end=voice-start+l.duration
   shot.bagMove=[Math.min(l.bagStart,end*.67),end]
  }
  Object.assign(shot,{start,dur})
  Object.assign(ep.voices[i],{start:voice,tags:l.tags||[],spoken:l.mouthText||l.spoken,gain:1})
  l.gapBefore=gap
  l.gapKind=kind(gap)
 }
 ep.pacing='8.1'
 ep.music.gain*=.56
 return ep
}
module.exports={gap,schedule,retime,beats,kind,LONG}
