// Re-plan automatic poses against the locked takes, retaining the original
// edit, manual choreography, lens overrides, graphic inserts and sound cues.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {direct}=require('../../engine/production/direct.cjs'),{compile}=require('../../engine/timeline.cjs')
const {execFileSync}=require('node:child_process'),{ffmpeg}=require('../../engine/mix.cjs')
const ep=require('../ep12/ep12.json'),script=require('./script.json'),takes=require('./takes.json')
const env=takes.map(t=>{
 const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(__dirname,t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:4e6})
 return require('../../engine/motion.cjs').envelope(new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4),1).map((v,j)=>t.tags.some(q=>j/30<q.end&&(j+1)/30>q.start)?null:v)
})
const planned=direct(script,takes,env,8)
const changes=[]
for(const [i,s] of ep.shots.entries()){
 const p=planned.shots[i]
 assert.equal(p.id,s.id);assert.equal(p.start,s.start)
 if(!s.performance.auto)continue
 const before=s.performance.names,after=p.performance.names
 if(!before.includes('팔짱')||after.includes('팔짱'))continue
 changes.push({line:i+1,before,after})
 s.performance=p.performance
}
assert.deepEqual(changes.map(c=>c.line),[5])
// Keep the same endpoints. The old 2.34s pullback travelled over 9cm/frame.
const shot=ep.shots.find(s=>s.actors.some(a=>a.locomotion==='approach'))
const [start,,finish]=shot.camera.keys
shot.camera.keys=[start,[5.12,finish[1]]]
changes.push({shot:shot.id,camera:shot.camera.keys})
assert.equal(compile(ep).count,1713)
console.log(changes,require('../../engine/production/gestures.cjs').verify(ep))
fs.writeFileSync(path.join(__dirname,'ep12.json'),JSON.stringify(ep,null,2))
fs.writeFileSync(path.join(__dirname,'changes.json'),JSON.stringify(changes,null,2))
