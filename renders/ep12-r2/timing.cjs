const {compile,state}=require('../../engine/timeline.cjs'),{mix}=require('../../engine/mix.cjs')
const fs=require('fs'),path=require('path'),assert=require('assert')
const e=require('./ep12.json'),p=compile(e),t=require('./takes.json'),{voices}=mix(e,__dirname,p.count)
const data=[],tasks=[],problems=[]
for(const [i,s] of p.shots.entries()){
 const v=voices[i],row={line:i+1,actor:v.who,frames:[s.at,s.end-1],firstCaption:null,lastCaption:null,mouthActive:0,peak:0,listeners:0}
 const strike=[],click=[],intensity=[],peaks=[]
 for(let f=s.at;f<s.end;f++){
  const {project,layers}=state(s,f,voices)
  const c=layers.filter(l=>l.style==='caption')
  if(c.length){row.firstCaption??=f;row.lastCaption=f}
  if(c.length>1||c[0]&&c[0].text!==v.caption)problems.push(['subtitle',f])
  for(const a of project.actors){
   if(a.work){
    const {phase}=a.work
    intensity.push([f,phase.strike]); if(phase.strike>.99)strike.push(f)
    if(phase.click>.99)click.push(f)
   }
   const open=a.rig.part??0
   if(a.who!==v.who){if(open>.01)row.listeners++;continue}
   if(open>.01)row.mouthActive++
   row.peak=Math.max(open,row.peak)
   if(t[i].tags?.some(q=>(f+1)/30-v.start>q.start&&f/30-v.start<q.end)&&open>=.08)problems.push(['tag',f,open])
  }
 }
 if(row.firstCaption!==v.first||!row.peak||row.listeners)problems.push(['line',i+1,row])
  for(let j=1;j<intensity.length-1;j++)if(intensity[j][1]>intensity[j-1][1]&&intensity[j][1]>=intensity[j+1][1])peaks.push(intensity[j])
 if(intensity.length)tasks.push({line:i+1,fullPressureFrames:strike,localPeaks:peaks,click})
 data.push(row)
}
console.log(problems.slice(0,8),tasks)
fs.writeFileSync(path.join(__dirname,'timing.json'),JSON.stringify({frames:p.count,rows:data,workstation:tasks,problems},null,2))
assert(!problems.length)


