const assert=require('node:assert/strict')
const {compile,pose,state}=require('./timeline.cjs')
const {blinks,eyelid,envelope}=require('./motion.cjs')
const {mix,ffmpeg}=require('./mix.cjs')
const fs=require('fs'),cp=require('child_process')
const ep=require('./fixtures/episode-stage1.json'),plan=compile(ep)
assert.equal(plan.count,240)
const [first,second]=plan.shots
assert.equal(first.end,135);assert.equal(second.at,135);assert.equal(second.transition,'whip')
const hard=structuredClone(ep);delete hard.shots[1].transition
assert.equal(compile(hard).shots[1].transition,'cut')
hard.shots[1].start=4.7;assert.throws(()=>compile(hard),/contiguous/)
assert.equal(pose(first,4.33).closed,1)
assert.equal(state(first,130,[]).project.rig.blink<.1,true)
const a=blinks('mochi',60,112)
assert.deepEqual(a,blinks('mochi',60,112));assert.notDeepEqual(a,blinks('kongi',60,112))
a.forEach((t,i)=>{const d=t-(a[i-1]||0);assert(d>=2&&d<=5);assert.equal(eyelid(t+.039,'mochi',112),0);assert.equal(eyelid(t+.101,'mochi',112),1)})
const pcm=new Float32Array(3200*4)
pcm.fill(.2,3200,6400);pcm.fill(.08,6400,9600)
const levels=envelope(pcm)
assert.equal(levels[0],null);assert.equal(levels[3],null);assert(levels[1]>levels[2])
const source={start:1,first:30,who:'mochi',levels}
const lip=(f,who)=>state(first,f,[{...source,who}]).project.rig.part
assert.equal(lip(30,'mochi'),.02);assert.equal(lip(31,'mochi'),levels[1])
assert.equal(lip(31,'other'),.02);assert.equal(lip(33,'mochi'),.02)
const audio=mix(ep,__dirname+"/fixtures",plan.count)
assert.equal(audio.pcm.length,240*3200*4)
assert.equal(audio.duck[0],0);assert.equal(Math.max(...audio.duck),1)
assert.equal(audio.voices.length,2)
const none=state(second,140,[]).project.rig.part
assert.equal(none,undefined)
console.log('Episode timing, voice gating, RMS, eyelids, ducking passed')
const tmp='test_out'
fs.mkdirSync(tmp,{recursive:true})
const small={...ep,size:[270,480],shots:[{...ep.shots[0],dur:.2,texts:[],actors:[{who:'mochi'}],camera:{}},
 {id:'next',start:.2,dur:.2,set:'office_dusk',actors:[{who:'mochi'}]}],voices:[],music:undefined,sfx:[]}
fs.writeFileSync(tmp+'/hard.json',JSON.stringify(small))
cp.execFileSync(process.execPath,['render.cjs',tmp+'/hard.json',tmp+'/hard.mp4'],{stdio:'inherit'})
const result=cp.spawnSync(ffmpeg,['-i',tmp+'/hard.mp4','-nostats','-f','null','-'],{encoding:'utf8'})
assert.equal(result.status,0)
assert.match(result.stderr,/48000 Hz, stereo/);assert.match(result.stderr,/frame=\s*12\b/)
console.log('CLI hard-cut export passed')
cp.execFileSync(process.execPath,['render.cjs',tmp+'/hard.json',tmp+'/hard-range.mp4','--range','6:11'],{stdio:'inherit'})
const clipped=cp.spawnSync(ffmpeg,['-i',tmp+'/hard-range.mp4','-nostats','-f','null','-'],{encoding:'utf8'})
assert.equal(clipped.status,0)
// AAC may pad the stream by one packet, but it must not retain the full episode audio.
const duration=Number(/Duration: 00:00:(\d+\.\d+)/.exec(clipped.stderr)?.[1])
assert.ok(Math.abs(duration-5/30)<1/30,`range duration: ${duration}s`)
assert.match(clipped.stderr,/48000 Hz, stereo/);assert.match(clipped.stderr,/frame=\s*5\b/)
console.log('CLI range export cuts both video and audio')

