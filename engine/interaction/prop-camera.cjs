// V11.3 works in frame time and does not move a prop or either participant.
const FPS=30
const PARTS={
 papers:{page:'identity',clip:'grip'},
 folder:{page:'identity',clip:'grip'},
 chicken_bag:{front:'identity',handle:'grip'},
 drumstick:{meat:'identity',bone:'grip'}
}
function windowFor(shot,voices){
 if(!shot.propCamera||!shot.director||shot.director.mode==='frame'||shot.director.manual.length||shot.director.focus||shot.director.rack)return null
 const options=[]
 for(const action of shot.interactions??[]){
  if(!['handoff','eat'].includes(action.type))continue
  const t=action.times
  const [from,to]=action.type==='handoff'?[t.contact-.18,t.release+.25]:[t.lift+.13,t.away+.24]
  const end=Math.min(shot.end,Math.ceil(to*FPS))
  const start=Math.max(shot.at,Math.ceil(from*FPS))
  const actionStart=Math.ceil((t.contact??t.lift)*FPS),actionEnd=Math.ceil((t.release??t.away)*FPS)
  const main=(a,b)=>Math.max(0,Math.min(b,actionEnd)-Math.max(a,actionStart))
  const speaking=voices.filter(c=>c.lip!==false&&c.first-2<end&&c.first+c.levels.length+2>start)
  const cut=shot.reaction
  const reaction=f=>cut&&f>=Math.round(cut.start*FPS)&&f<Math.round(cut.end*FPS)
  const ranges=blocked=>{
   const result=[]
   let first=start
   for(let f=start;f<=end;f++)if(f===end||blocked(f)){
    if(f-first>=9)result.push([first,f])
    first=f+1
   }
   return result.sort((a,b)=>main(...b)-main(...a)||(b[1]-b[0])-(a[1]-a[0]))
  }
  const quiet=ranges(f=>reaction(f)||speaking.some(c=>f>=c.first-2&&f<c.first+c.levels.length+2))[0]
  const full=ranges(reaction)[0]
  if(!full)continue
  const useQuiet=quiet&&main(...quiet)>=.8*main(...full)
  const [a,b]=useQuiet?quiet:full
  const speakers=useQuiet?[]:[...new Set(speaking.filter(c=>c.first-2<b&&c.first+c.levels.length+2>a).map(c=>c.who))]
  options.push({id:action.id??action.type,type:action.type,start:a,end:b,...speakers.length?{speakers}:{}})
 }
 return options.sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start)[0]??null
}

function summarize(rows){
 const frames=rows.filter(x=>x.parts)
 const parts={}
 for(const key of Object.keys(frames[0]?.parts??{})){
  const data=frames.map(x=>({f:x.f,...x.parts[key]}))
  const sum=k=>data.reduce((n,x)=>n+x[k],0)
  const longest=predicate=>{
   let count=0,best=0,end=null,previous=-2
   for(const x of data){
    count=predicate(x)?(previous===x.f-1?count+1:1):0
    if(count>best){best=count;end=x.f}
    previous=x.f
   }
   return {frames:best,seconds:rounded(best/FPS),from:end==null?null:end-best+1,to:end}
  }
  const worst=data.filter(x=>x.projected>0).reduce((a,b)=>!a||b.visible/b.projected<a.visible/a.projected?b:a,null)
  parts[key]={samples:data.length,visibleFraction:sum('projected')?rounded(sum('visible')/sum('projected')):null,
   croppedFraction:sum('projected')?rounded(1-sum('inFrame')/sum('projected')):null,
   occludedFraction:sum('inFrame')?rounded(1-sum('visible')/sum('inFrame')):null,
   fullyOccluded:longest(x=>x.inFrame>0&&x.visible===0),
   mostlyHidden:longest(x=>x.projected>0&&x.visible/x.projected<.5),worst}
 }
 return {frames:frames.length,parts}
}
const rounded=n=>Math.round(n*1000)/1000
module.exports={PARTS,windowFor,summarize}
