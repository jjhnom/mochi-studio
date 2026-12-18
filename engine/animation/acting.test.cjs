const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const beats=[{at:0,emotion:'행복'},{at:1.6,emotion:'불안',blend:.82}]
const shot=(start,dur,a)=>({id:'cut'+start,start,dur,set:'office_dusk',actors:[
 {who:'mochi',keys:[[0,{x:.9,z:0}]],...a},{who:'bear',keys:[[0,{x:-.9,z:0}]]}]})
const episode=(a,extra={})=>({fps:30,size:[540,960],seed:95,acting:true,shots:[shot(0,4,a)],...extra})
const frame=(p,f,voices=[])=>state(p.shots.find(s=>s.end>f),f,voices).project
const actor=(...args)=>frame(...args).actors[0]
const face=(...args)=>actor(...args).emotion
const p=compile(episode({beats}))
const split=compile(episode({}, {shots:[shot(0,2,{beats}),shot(2,2,{})]}))
for(let f=0;f<120;f++)assert.deepEqual(face(p,f),face(split,f),'cut changed expression at '+f)
assert.ok(face(p,46).mood>.5&&face(p,82).mood<0)
assert.ok(Math.abs(face(p,47).mood-face(p,48).mood)<.04)
assert.ok(face(p,72).fidget>.2&&face(p,72).squeeze>0)
const voice={first:16,start:16/30,levels:Array(40).fill(.41),caption:'축하해요!',who:'bear'}
const before=face(p,31)
const heard=face(p,31,[voice])
assert.ok(heard.earSide<0&&heard.listen>0&&heard.blush>before.blush)
assert.ok(face(p,63,[voice]).listen>0&&face(p,86,[voice]).listen===0)
assert.deepEqual(face(p,31,[{...voice,lip:false}]),before)
assert.equal(actor(p,31,[{...voice,who:'mochi'}]).rig.part,.41)
assert.equal(actor(p,31,[{...voice,who:'mochi',lip:false}]).rig.part,0)
assert.deepEqual(face(p,31,[voice]),heard)
assert.ok(face(compile(episode({beats},{sfx:[{t:1,pan:.9}]})),38).earSide>.5)
const tears=compile(episode({emotion:'감동'}))
assert.ok(face(tears,12).wet<face(tears,40).wet)
assert.ok(face(tears,40).drop===0&&face(tears,71).drop>.5)
assert.equal(frame(tears,71).interactions[0].type,'well')
assert.equal(frame(compile(episode({emotion:'슬픔',tears:false})),71).interactions,undefined)
const legacy=compile(episode({emotion:'슬픔'},{acting:false}))
assert.equal(face(legacy,71).wet,undefined)
const fade=compile(episode({beats:[beats[0],{at:2,emotion:null,blend:1}]}))
assert.ok(face(fade,74).weight>.2&&face(fade,100).weight===0)
for(const b of [{at:4,emotion:'기쁨'},{at:1,emotion:'???'},{at:0,emotion:'감동',intensity:2},{at:0,emotion:'감동',blend:-1}])
 assert.throws(()=>compile(episode({beats:[b]})),/Invalid acting/)
// Standing listeners follow actual speech, with one uninterrupted idle clock per actor.
const performance={enabled:true,speaker:'bear',seed:17,events:[]}
const dialogue=compile(episode({}, {motion:'spring',shots:[shot(0,2,{}),shot(2,2,{})].map((s,i)=>({
 ...s,performance:{...performance,seed:17+i},
 actors:[...s.actors,{who:'kongi',keys:[[0,{x:1.7}]]},{who:'otter',keys:[[0,{x:2.5}]]}]
}))}))
const padded={...voice,levels:[...Array(9).fill(null),...Array(48).fill(.4)]}
const listeners=f=>frame(dialogue,f,[padded]).actors.filter(a=>a.who!=='bear')
assert.ok(listeners(24).every(a=>a.emotion.listen===0),'ignore leading silence')
const onset=listeners(25).map((_,i)=>Array.from({length:30},(_,k)=>25+k).find(f=>listeners(f)[i].emotion.listen>.25))
assert.equal(new Set(onset).size,3,'stagger the crowd')
assert.ok(onset.every(f=>f>25))
assert.deepEqual(face(dialogue,46,[{...padded,levels:Array(55).fill(null)}]),face(dialogue,46))
assert.deepEqual(face(dialogue,46,[{...padded,lip:false}]),face(dialogue,46))
assert.deepEqual(face(dialogue,46,[{...padded,inner:true}]),face(dialogue,46))
assert.deepEqual(face(dialogue,60,[{...padded,sceneEnd:60}]),face(dialogue,60))
assert.equal(face(dialogue,46,[padded,{...padded,who:'mochi'}]).listen,0,'yield while speaking')
const atCut=listeners(60)
for(const [i,a] of listeners(59).entries()){
 const b=atCut[i]
 assert.ok(Math.abs(a.beat.shift-b.beat.shift)<.003)
 assert.ok(Math.abs(a.beat.breath-b.beat.breath)<.003)
 assert.ok(Math.abs(a.motion.breathing-b.motion.breathing)<.14)
 assert.ok(Math.abs(a.emotion.roll-b.emotion.roll)<.02)
}
assert.deepEqual(listeners(60),atCut,'seek across cut')
const reaction=(text,f)=>face(dialogue,f,[{...padded,caption:text}])
assert.ok(Math.abs(reaction('정말?',49).roll)>Math.abs(reaction('그래.',49).roll))
assert.ok(reaction('고마워!',49).blush>reaction('그래.',49).blush)
for(const manual of [{naturalMotion:false},{acting:false},{keys:[[0,{turn:12,gaze:.3}]]},{keys:[[0,{pose:'freeze'}]]}]){
 assert.equal(actor(compile(episode(manual)),32,[voice]).idleSeed,undefined)
}
const authored=shot(0,4,{})
authored.performance={...performance,listeners:{mochi:[]}}
assert.equal(actor(compile(episode({},{shots:[authored]})),32,[voice]).idleSeed,undefined)
const phone={type:'phone',who:'mochi',t0:0,t1:2}
assert.equal(actor(compile(episode({},{interactions:[phone]})),32,[voice]).idleSeed,undefined)
// Standing emotion gestures must survive a cut, but yield before a change of ownership.
const gestures=(a,extra)=>compile(episode(a,{emotionGestures:true,...extra})).shots.flatMap(s=>s.players[0].expression.map(e=>e.gesture))
const joy={emotion:'기쁨'},full=gestures(joy)
assert.deepEqual(compile(episode(joy)),compile(episode(joy,{emotionGestures:false})))
assert.ok(!gestures({...joy,emotionGestures:false}).some(Boolean))
assert.throws(()=>gestures({emotionGestures:'on'}),/emotionGestures/)
const through=gestures({}, {shots:[shot(0,.4,joy),shot(.4,3.6,{})]})
assert.deepEqual(through,full)
assert.ok(full[5].lift<0&&full[14].lift>full[27].lift&&full[27].lift>full[20].lift)
assert.ok(full[14].right[1]>1.8&&full[14].weight>.9)
assert.equal(full[70],undefined)
const startle=gestures({emotion:'당황'}),plead=gestures({emotion:'억울함'})
assert.ok(startle[6].lean<-.1&&startle[6].lift>.1)
assert.deepEqual(startle[12].left,startle[12].right)
assert.ok(plead[25].lean>.1&&Math.abs(plead[25].left[1]-plead[25].right[1])>.8)
assert.equal(gestures({...joy,intensity:.5})[15].weight,full[15].weight*.5)
const interrupted=gestures({beats:[{at:0,...joy},{at:.6,emotion:'당황'}]})
assert.equal(interrupted[17].weight,0)
assert.equal(interrupted[18],undefined)
assert.ok(interrupted[25].lift>0)
for(const override of [{naturalMotion:false},{acting:false},{intensity:0},{keys:[[0,{pose:'freeze'}]]},{keys:[[0,{turn:20}]]}]){
 assert.ok(!gestures({...joy,...override}).some(Boolean))
}
assert.ok(!gestures(joy,{interactions:[phone]}).some(Boolean))
for(const opts of [{speaker:'mochi',auto:false},{listeners:{mochi:[]}},{speaker:'mochi',rest:true}]){
 const s=shot(0,.5,joy)
 s.performance={...performance,...opts}
 assert.ok(!gestures({}, {shots:[s,shot(.5,3.5,{})]}).some(Boolean),'no belated gesture after manual shot')
}
console.log('PASS beat continuity, listening, direction, emotion gestures, manual poses, tears, speech and seek')

// Speech timing reads the final mix without changing its levels or mouth.
const speech=require('./speech.cjs')
const rest=n=>Array(n).fill(null),say=n=>Array(n).fill(.42)
const spoken={who:'bear',first:6,start:.2,lip:true,caption:'네. 정말요?',
 levels:[...rest(4),...say(7),1,...say(4),...rest(3),...say(5),...rest(10),...say(7),.8,.94,.82,...say(15),...rest(6)]}
const clauses=speech.phrases(spoken)
assert.deepEqual(clauses,[{first:10,last:29,peak:17},{first:40,last:64,peak:48}])
assert.deepEqual(speech.phrases({...spoken,levels:[null,.87,null,null]}),[])
assert.equal(speech.reply({groups:clauses},34,.1).cue,34)
assert.ok(speech.reply({groups:clauses},36,.1).rest>.9)
assert.ok(speech.reply({groups:clauses},45,.1).resume>.9)
const accent={name:'강세',channels:{beatHand:.9},peakFrame:40,start:46/30-.18,length:.36}
const ask={name:'질문',channels:{tilt:1},start:1.1,length:1.12}
function timed(enabled,opts={},actorKeys={},extra={}){
 const s=shot(0,4,{})
 Object.assign(s.actors[1],actorKeys)
 s.performance={...performance,auto:true,level:'normal',events:[accent,ask],...opts}
 return compile(episode({}, {shots:[s],speechTiming:enabled,...extra}))
}
const timedPlan=timed(true),plainPlan=timed(false)
assert.deepEqual(timed(),plainPlan)
assert.throws(()=>timed('yes'),/speechTiming/)
const run=(p,f,v=spoken)=>frame(p,f,[v]).actors
const timedFrames=Array.from({length:120},(_,f)=>run(timedPlan,f))
const series=k=>timedFrames.map(a=>a[1].beat[k])
assert.equal(series('beatHand').indexOf(.9),48)
assert.equal(series('tilt').indexOf(1),62)
assert.ok(series('nod')[43]<0&&series('nod')[48]>.4)
assert.equal(series('beatHand')[35],0)
assert.ok(timedFrames[34][0].emotion.pitch>run(plainPlan,34)[0].emotion.pitch)
assert.ok(timedFrames[45][0].emotion.lean>run(plainPlan,45)[0].emotion.lean)
for(let i=119;i>=0;i--){
 assert.deepEqual(run(timedPlan,i),timedFrames[i])
 assert.deepEqual(timedFrames[i].map(x=>x.rig),run(plainPlan,i).map(x=>x.rig))
}
for(const v of [{...spoken,levels:rest(72)},{...spoken,lip:false},{...spoken,inner:true}]){
 for(const f of [34,43,48,62])assert.deepEqual(run(timedPlan,f,v),run(plainPlan,f,v))
}
for(const args of [[{auto:false}],[{rest:true}],[{inner:true}],[{}, {naturalMotion:false}],[{}, {keys:[[0,{turn:10}]]}],
 [{},{},{interactions:[{type:'phone',who:'bear',t0:0,t1:2}]}]]){
 assert.deepEqual(timed(true,...args),timed(false,...args))
}
const pinned={listeners:{mochi:[]}}
assert.deepEqual(run(timed(true,pinned),34)[0],run(timed(false,pinned),34)[0])
assert.equal(speech.question({at:0,end:120,reaction:{}},{groups:clauses},ask,62),undefined)
console.log('PASS speech timing: accents, pause, answer, question, lips, manual control, contact and seek')
