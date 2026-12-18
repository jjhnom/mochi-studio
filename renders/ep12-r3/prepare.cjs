// Re-plan the two matching reprimands against the locked takes, retaining the original
// edit, manual choreography, lens overrides, graphic inserts and sound cues.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {direct}=require('../../engine/production/direct.cjs'),{compile}=require('../../engine/timeline.cjs')
const {execFileSync}=require('node:child_process'),{ffmpeg}=require('../../engine/mix.cjs')
const ep=require('../ep12-r2/ep12.json'),script=require('./script.json'),takes=require('./takes.json')
const env=takes.map(t=>{
 const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(__dirname,t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:4e6})
 return require('../../engine/motion.cjs').envelope(new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4),1).map((v,j)=>t.tags.some(q=>j/30<q.end&&(j+1)/30>q.start)?null:v)
})
const planned=direct(script,takes,env,8)
const changes=[]
for(const [i,s] of ep.shots.entries()){
 const p=planned.shots[i]
 assert.equal(s.id,p.id)
 assert.equal(s.start,p.start)
 // Preserve the original 45-frame ending card extension in edit.cjs.
 assert.equal(s.dur,p.dur+(i===ep.shots.length-1?1.5:0))
 if(i===5||i===12){
  assert.deepEqual(s.performance.names,['팔짱'])
  assert.deepEqual(p.performance.names,script.lines[i].gesture)
  changes.push({line:i+1,before:s.performance.names,after:p.performance.names})
  s.performance=p.performance
  // The listener's worried reaction belongs to the previous reverse shot.
  // Start the reprimand with both arms down, matching the line's own mood.
  const actor=s.actors.find(a=>a.who===s.performance.speaker)
  const target=ep.studio.lines[i].emotion
  if(actor.emotion!==target.feeling){
   changes.at(-1).opening={from:actor.emotion,to:target.feeling}
   actor.resetEmotion=true
   actor.emotion=target.feeling
   actor.intensity=target.intensity
   actor.beats=actor.beats.filter(b=>b.emotion!==target.feeling)
   if(!actor.beats.length)delete actor.beats
  }
 }
 const events=[...s.performance.events,...Object.values(s.performance.listeners??{}).flat()]
 assert(!events.some(e=>e.channels.fold||e.name==='팔짱'))
}
assert.equal(changes.length,2)
assert.equal(compile(ep).count,1713)
console.log(changes)
require('../../engine/production/gestures.cjs').verify(ep)
fs.writeFileSync(path.join(__dirname,'ep12.json'),JSON.stringify(ep,null,2))
fs.writeFileSync(path.join(__dirname,'changes.json'),JSON.stringify(changes,null,2))
