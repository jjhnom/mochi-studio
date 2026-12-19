const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const {compile}=require('../timeline.cjs')
const {mix}=require('../mix.cjs')

// Check the actual rendered rig, independent of the legacy interaction planning probes.
function inspect(record,voices,total){
 const {start,end,frames}=record
 assert.equal(start,0);assert.equal(end,total);assert.equal(frames.length,total)
 const seen=new Set(),speak=voices.map(()=>0)
 let maxJoin=0,maxFlex=0,maxContact=0,contacts=0,phone=0
 for(const [index,{f,cast}] of frames.entries()){
  assert.equal(f,index);assert.ok(Array.isArray(cast),'No V14 record at '+f)
  for(const row of cast){
   const {who,part,face,wrist,join}=row
   seen.add(who)
   assert.ok([part,...face,...wrist,join].every(Number.isFinite),'Invalid transform at '+f)
   assert.ok(join<1e-5,'Disconnected palm at '+f)
   maxJoin=Math.max(join,maxJoin);maxFlex=Math.max(maxFlex,...wrist)
   if(row.phone)phone++
   for(const d of row.contact??[]){
    assert.ok(Number.isFinite(d)&&d<.001,'Desk contact at '+f)
    contacts++;maxContact=Math.max(d,maxContact)
   }
   for(const [i,v] of voices.entries()){
    if(who!==v.who||f<v.first||f>=v.first+v.levels.length)continue
    if(!v.lip)assert.equal(part,0,'Inner line at '+f)
    else if(part>.01)speak[i]++
   }
  }
 }
 return {frames:frames.length,characters:[...seen],maxJoin,maxFlex,phoneFrames:phone,deskSamples:contacts,maxContact:contacts?maxContact:null,speakingFrames:speak}
}
function check(input,base){
 const ep=read(input),plan=compile(ep),{voices}=mix({voices:ep.voices,shots:ep.shots},path.dirname(input),plan.count)
 const report=inspect(read(base+'.v14.json'),voices,plan.count)
 fs.writeFileSync(base+'.v14-check.json',JSON.stringify(report,null,2))
 return report
}
module.exports={inspect,check}
if(require.main===module)console.log(check(process.argv[2],process.argv[3].replace(/\.mp4$/i,'')))
