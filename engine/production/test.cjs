const assert=require('node:assert/strict')
const fs=require('fs')
const {direct,emotion,caption,moods}=require('./direct.cjs')
const {parse,draft}=require('./script.cjs')
const {compile}=require('../timeline.cjs')
const read=f=>fs.readFileSync(__dirname+'/../../docs/'+f,'utf8')
for(const s of [require('../../episodes/ep02.json'),parse(read('대본예시.txt')),draft(parse(read('3화.txt')))]){
 const poses=s.lines.map(l=>({...l,duration:2}))
 const e=direct(s,poses)
 assert.equal(compile(e).count,1050)
 assert.equal(e.sfx.filter(x=>x.file==='stack-hit.wav').length,3)
 for(const [i,l] of poses.entries()){
  assert.equal(e.voices[i].lip,!l.inner)
  assert(e.voices[i].start+2<e.shots[i].start+e.shots[i].dur)
 }
}
for(const topic of ['회의','회식','야근','보고서','재택근무','출장','점심','청소','연차']){
 const s=draft({episode:4,seconds:35,title:'제목',topic})
 direct(s,s.lines.map(l=>({...l,duration:2.5})))
}
assert.equal(emotion({text:'또 야근이야?',emotion:'행복'}),'직장인 현타')
assert.throws(()=>caption({text:'a/b/c'}))
assert.throws(()=>parse('2화 35초 제목\n강아지: 안녕'))
for(const e of Object.keys(moods)){
 const who=['서류','부장님 등장','폭소'].includes(e)?'부장':'모찌'
 for(const duration of [.31,2,8]){
  const l={who,duration,text:'테스트',emotion:e}
  const ep=direct({episode:3,seconds:1,title:'가',lines:[l]},[l])
  assert(ep.voices[0].start+duration<=ep.shots[0].dur-1.5)
 }
}
console.log('PASS V5 script, timing, acting and captions')

const cafe=require('../fixtures/cafe.json')
const recut=direct(cafe,cafe.lines.map(l=>({...l,duration:2.2})))
assert.deepEqual([...new Set(recut.shots.map(s=>s.set))],['cafe','holiday','lobby'])
assert.equal(recut.sfx.filter(c=>c.file==='thud.wav').length,2)
assert(!recut.shots.some(s=>s.props.length))
const alt=structuredClone(require('../../episodes/ep02.json'))
Object.assign(alt.lines[4],{set:'cafe',framing:'pair',with:'콩이'})
const shot=direct(alt,alt.lines.map(l=>({...l,duration:2}))).shots[4]
assert.deepEqual(shot.actors.map(a=>a.who),['bear','kongi'])
assert.equal(shot.set,'cafe')
assert.equal(shot.props.length,0)
console.log('PASS location and camera overrides')

const rush=require('../../episodes/ep03.json')
const winter=direct(rush,rush.lines.map(l=>({...l,duration:2})))
assert.equal(compile(winter).count,960)
assert.equal(winter.voices[2].caption,'아, 죄송해요!/{가방} 앞으로 멜게요.')
assert.equal(winter.voices[2].spoken ?? winter.voices[2].caption.replace('/',' ').replace(/[{}]/g,''),'아, 죄송해요! 가방 앞으로 멜게요.')
assert.equal(winter.voices[2].lip,true)
assert.equal(winter.voices[3].caption,'영하 15도라며…/나 왜 땀나지?')
assert.equal(winter.voices[3].spoken,'영하 십오 도라며... 나 왜 땀나지?')
assert.equal(winter.voices[3].lip,false)
assert.deepEqual(winter.shots.map(s=>s.set),['snowstop','boarding','bus','transfer','metro','metro','platform','depart'])
for(const [i,v] of winter.voices.entries()){
 const s=winter.shots[i]
 assert(v.start>=s.start&&v.start+2<=s.start+s.dur)
 assert.equal(v.lip,!rush.lines[i].inner)
}
assert.throws(()=>direct(rush,rush.lines.slice(1)))
assert.equal(winter.shots.filter(s=>s.props.length).length,0)
console.log('PASS EP03, transit scenes, timing and inner dialogue')

const latest=require('../fixtures/winter.json')
const voiceSeconds=[2.86,1.91,3.10,2.87,1.80,2.95,.58,2.45]
const cut=direct(latest,latest.lines.map((l,i)=>({...l,duration:voiceSeconds[i]})))
// Slower recordings must extend the cut rather than truncate a line.
const longCut=direct(latest,latest.lines.map(l=>({...l,duration:2.8})))
assert(compile(longCut).count>960)
const {state}=require('../timeline.cjs')
const timeline=compile(cut)
assert.equal(timeline.count,960)
assert.deepEqual(cut.shots.map(s=>s.gesture),['shiver','wave','adjust','sweat','crush','reach','hop','droop'])
for(const [i,shot] of cut.shots.entries()){
 assert.ok(shot.framing && shot.preview>0 && shot.preview<1)
 if(i>=2)assert(!cut.shots.slice(i-2,i).every(a=>a.framing===shot.framing),'Repeated framing '+shot.framing)
 const plan=timeline.shots[i],f=plan.at+Math.round(shot.preview*shot.dur*30)
 const projected=state(plan,f,[]).project
 assert.equal(projected.gesture,shot.gesture)
 assert.equal(projected.bagMove,shot.bagMove)
 assert(Number.isFinite(projected.camera.eyeY))
 assert(shot.camera.keys.length>=2)
}
assert(timeline.shots[1].camera.eyeY[0][1]<.5)
assert(cut.shots[7].camera.keys.some(([,cam])=>cam.x>.6))
assert.equal(cut.shots[2].bagMove[0],1.53)
assert.match(cut.voices[2].caption,/앞으로 멜게요/)
assert.match(cut.voices[3].caption,/땀나지/)
console.log('PASS EP03 v5 framing, gestures, lens height, dialogue and bag timing')

const {syllables,articulate,decode}=require('../korean.cjs')
const hello=syllables('안녕하세요')
assert.deepEqual(hello.map(s=>s.vowel),[...'ㅏㅕㅏㅔㅛ'])
assert.deepEqual(hello.map(s=>s.final),['ㄴ','ㅇ','','',''])
assert.deepEqual(hello.map(s=>s.vowel),[...'아여아세요'].map(ch=>decode(ch).vowel))
assert.deepEqual([...'아이우에오'].map(c=>decode(c).name),[...'아이우에오'])
const phonemes=articulate({spoken:'마바파'},Array(18).fill(.77))
for(const ch of '마바파'){
 assert.equal(phonemes.find(p=>p.ch===ch).part,0)
 assert(phonemes.some(p=>p.ch===ch&&p.part>.4))
}
const muted=articulate({spoken:'안녕',inner:true},[1,1,1,1])
assert.equal(muted,null)
const demo=(lines,options={})=>{
 const s={episode:8,seconds:lines.length*5,title:'연기 테스트',lines,...options}
 return direct(s,lines.map(l=>({...l,duration:l.duration??3})))
}
const say={who:'모찌',text:'정말요?!',emotion:'당황',with:'부장'}
const run=demo(Array(8).fill(say)),compiled=compile(run)
const plain=demo(Array(8).fill({...say,reaction:false}))
assert.equal(compiled.count,40*30)
assert.equal(compile(plain).count,compiled.count)
assert.deepEqual(run.voices,plain.voices)
assert(plain.shots.every(s=>!s.reaction))
for(const [i,s] of run.shots.entries()){
 assert(i<2||![i-1,i-2].every(j=>run.shots[j].framing===s.framing))
 const r=s.reaction,v=run.voices[i]
 assert(r.start>=v.start&&r.end<=v.start+3&&r.end<=40)
 assert(r.end-r.start>=.5&&r.end-r.start<=1)
 const frame=Math.round(15*(r.start+r.end))
 const clip={...v,first:Math.round(v.start*30),levels:Array(90).fill(.67)}
 const view=state(compiled.shots[i],frame,[clip])
 assert(view.layers.some(l=>l.text===v.caption))
 assert.deepEqual(view.project.actors.filter(a=>!a.offscreen).map(a=>a.who),['bear'])
 assert.equal(view.project.actors.find(a=>a.who==='bear').rig.part,0)
}
const solo=demo([{...say,with:undefined}])
assert(!solo.shots[0].reaction)
const short=demo([{...say,text:'서류입니다.',duration:1.7}])
assert(short.shots[0].reaction)
const inner=demo([{...say,inner:true}]),ip=compile(inner)
for(let f=0;f<ip.count;f++)assert.equal(state(ip.shots[0],f,[{...inner.voices[0],levels:Array(90).fill(1),first:15}]).project.actors[0].rig.part,0)
const manual=demo([{...say,gesture:'팔짱',camera:{dist:9,eyeY:2},reaction:false}])
assert.deepEqual(manual.shots[0].performance.names,['팔짱'])
assert.equal(manual.shots[0].camera.keys[0][1].dist,9)
const off=demo([say],{gesture:false,camera:false,reaction:false})
assert.deepEqual(off.shots[0].performance.names,[])
assert(!off.shots[0].reaction)
const same=demo(Array(8).fill({...say,with:undefined,emotion:'절망',text:'아…'}))
for(let i=2;i<8;i++)assert(new Set(same.shots.slice(i-2,i+1).map(x=>x.framing)).size>1)
console.log('PASS V6 Hangul, visemes, gestures, framing, reaction overlays, duration and inner voice')
const pop=demo([{...say,reaction:{sfx:'sweat'}}])
assert(pop.sfx.some(f=>f.file==='sweat.wav'&&f.t===pop.shots[0].reaction.start))
const handheld=demo([{...say,handheld:true}])
const handheldPlan=compile(handheld)
assert.equal(handheldPlan.shots[0].handheld,true)
const inspect=frame=>state(handheldPlan.shots[0],frame,[]).project
const first=inspect(31)
inspect(12)
assert.deepEqual(first,inspect(31))
const eFrames=demo(['wide','knee','bust','portrait','shoulder','pair','low','high'].map(framing=>({...say,framing})),{reaction:false})
assert.equal(new Set(eFrames.shots.map(s=>s.framing)).size,8)
console.log('PASS V6 eight framings, optional SFX and deterministic seek')

const {peaks,verify,summarize}=require('./gestures.cjs')
const envelope=Array(90).fill(.13)
for(const [idx,val] of [[4,.72],[17,.98],[24,.83],[52,.95],[61,.91],[80,.73]])envelope[idx]=val
assert.deepEqual(peaks(envelope,3),[17,61])
assert.deepEqual(peaks(envelope,.99),[])
const questions=Array.from({length:5},()=>({who:'모찌',text:'괜찮아요?',emotion:'기대',duration:2.3}))
function v7(lines,options={}) {
 return require('./direct.cjs').direct7({episode:9,seconds:lines.length*3.6,title:'V7',seed:401,lines,...options},lines,lines.map(()=>envelope))
}
const q7=v7(questions)
assert.deepEqual(q7,v7(questions))
const qs=q7.shots.flatMap(s=>s.performance.events.filter(e=>e.name==='질문').map(e=>e.variant))
assert.equal(qs.length,4)
assert.equal(new Set(qs).size,qs.length)
assert.equal(verify(q7).consecutiveRepeats,0)
assert(q7.shots.every(s=>s.performance.names.length<=2))
const fixed=v7(questions,{gesture:'질문'})
assert(fixed.shots.every(s=>s.performance.names.join()==='질문'&&!s.performance.auto))
assert.equal(verify(fixed).consecutiveRepeats,0)
assert(v7(questions,{gesture:'none'}).shots.every(s=>!s.performance.names.length))
assert(v7(questions,{gestureLevel:'low'}).shots.every(s=>s.performance.names.length<=1))
assert.throws(()=>v7(questions,{gestureLevel:'loud'}))
const neutral={who:'부장',emotion:'부장님 등장',text:'그러게.',duration:3}
assert.equal(v7([neutral],{gestureLevel:'high'}).shots[0].performance.accentCount,1) // second peak is off camera
const accents=v7([neutral],{gestureLevel:'high',reaction:false}).shots[0].performance.events
assert.equal(accents.length,2)
assert(Math.abs(accents[0].peakFrame-accents[1].peakFrame)>=36)
assert(accents.every(a=>a.strength>=.8&&a.strength<=1.2&&a.label.startsWith('강세:')))
assert.notEqual(accents[0].strength,accents[1].strength)
assert.equal(v7([{...neutral,duration:.93}]).shots[0].performance.accentCount,0)
assert.equal(v7([{...neutral,gestureLevel:'low'}],{gestureLevel:'high'}).shots[0].performance.accentCount,1)
const rapid=Array.from({length:5},()=>({who:'모찌',text:'아직?',emotion:'기대',duration:.41}))
const rapidCut=v7(rapid,{seconds:10})
assert.equal(summarize(rapidCut).cooldownViolations,0)
const breakRules=structuredClone(q7)
breakRules.shots[1].performance=structuredClone(q7.shots[0].performance)
assert.throws(()=>verify(breakRules))
const tooMany=structuredClone(q7)
tooMany.shots[0].performance.accentCount=3
assert.throws(()=>verify(tooMany))
const frequent=structuredClone(q7)
frequent.shots=frequent.shots.slice(0,1)
assert.throws(()=>verify(frequent))
console.log('PASS V7 deterministic selection, variants, explicit overrides, level, accents, diversity checks')

 // V7.1 uses the current director. Keep the incompatible V7 question sequence above
 // on the historical selector so that its four-variant regression still runs.
const {arrange,audit,peak:beatPeak}=require('./beats.cjs')
const v71=()=>direct(rush,latest.lines.map((l,i)=>({...l,duration:voiceSeconds[i]})),latest.lines.map(()=>envelope))
const newCut=v71()
assert.deepEqual(newCut,v71())
const stats71=verify(newCut)
for(const field of ['familyRepeats','familyWindow','variantReuse','missingAccents','timingErrors'])assert.equal(stats71[field],0)
assert.equal(stats71.restLines,2)
const acts=newCut.shots.map(s=>s.performance)
assert.deepEqual(acts.map(p=>p.accentCount),[0,1,0,0,0,1,0,0])
for(const p of acts){
 const beat=p.events.find(e=>e.name==='강세')
 if(beat){
  assert.equal(beat.peakFrame,17)
  for(const e of p.events)if(e!==beat)assert(Math.abs(beatPeak(e)-beatPeak(beat))>=.4-1e-6)
 }
}
assert(acts[7].events.some(e=>e.channels.farewell))
assert(acts[6].events.some(e=>e.channels.still))
const cold=compile(newCut).shots[6]
const still=acts[6].events[0]
const frozen=Array.from({length:24},(_,n)=>state(cold,cold.at+Math.ceil((still.start+.25)*30)+n,[]).project.actors[0])
assert(frozen.every(a=>Math.abs(a.poseTime-frozen[0].poseTime)<1e-6))
assert(Math.min(...frozen.map(a=>a.rig.blink))<.3)
const pair=[{start:.1,length:1,channels:{perk:1}},{start:.1,length:1.32,channels:{droopEar:1}}]
arrange(pair,{start:0,dur:4},false)
assert.equal(pair.length,2)
assert(pair[1].start>=pair[0].start+pair[0].length-1e-6)
assert.equal(pair[1].attack,.25)
assert.equal(pair[1].release,.35)
assert(pair[1].length-pair[1].attack-pair[1].release>=.6)
const missing=structuredClone(newCut)
missing.shots[1].performance.events=missing.shots[1].performance.events.filter(e=>e.name!=='강세')
assert.equal(audit(missing).missingAccents,1)
assert.throws(()=>verify(missing))
const invalid=structuredClone(newCut)
for(const i of [0,1,3])invalid.shots[i].performance.events=[{name:'한숨',variant:'같은 동작',start:.2,length:1,channels:{slump:1}}]
assert(audit(invalid).familyRepeats>0)
assert(audit(invalid).familyWindow>0)
assert(audit(invalid).variantReuse>0)
assert.throws(()=>verify(invalid))
const fatigue=demo(Array.from({length:7},(_,i)=>({...say,with:undefined,inner:true,emotion:'절망',text:'지쳤어.',sceneFirst:true})))
assert.equal(audit(fatigue).familyRepeats,0)
assert.equal(audit(fatigue).variantReuse,0)
require('./ears.cjs')().then(([base,perk,droop,fold])=>{
 for(const a of [base,perk,droop,fold])assert.equal(a.length,2)
 assert(Math.max(...base)<.01)
 assert(Math.min(...perk)>=15)
 assert(Math.min(...droop)>=45&&Math.max(...droop)<=60)
 assert(Math.max(...fold)>=30&&Math.min(...fold)<.01)
 console.log('PASS V7.1 gesture families, timing, mandatory accents, freeze and ear rotations', [perk,droop,fold].map(a=>Math.max(...a).toFixed(1)))
}).catch(err=>{console.error(err);process.exitCode=1})

const {gap:pause8,schedule}=require('./cadence.cjs')
const reply8={text:'네.',duration:1.45,who:'모찌',emotion:'기대'}
const quick8=pause8({text:'정말?'},reply8)
const plain8=pause8({text:'다시요.'},reply8)
const slow8=pause8({text:'다시요.'},{...reply8,punchline:true})
assert(quick8<plain8&&plain8<slow8)
// V8.1: an ellipsis alone no longer forces a long pause; long pauses are capped at two.
assert(pause8({text:'그게…'},reply8)<.6)
const {beats}=require('./cadence.cjs')
const rush81=['기대','당황','당황','직장인 현타','절망','당황','직장인 현타','직장인 현타'].map((emotion,i)=>({who:'모찌',emotion,text:i===5?'아직 남았…':'네.',inner:i!==1&&i!==2&&i!==5}))
const beat81=[...beats(rush81)]
assert(beat81.length<=2&&!beat81.some(i=>beat81.includes(i+1)))
assert(beat81.includes(6))
const {verify:pace81}=require('./pacing.cjs')
const flat81=[0,1,2].map(()=>({emotion:'절망',gapBefore:.4,voiceMood:{speed:.82,pitch:-.4,db:-3}}))
assert.throws(()=>pace81(flat81))
assert.throws(()=>pace81([{gapBefore:null},{gapBefore:.7},{gapBefore:.7}]))
assert.throws(()=>pace81([{gapBefore:null},{gapBefore:.7},{gapBefore:.3},{gapBefore:.7},{gapBefore:.3},{gapBefore:.65}]))
pace81(flat81.map((t,i)=>({...t,voiceMood:{...t.voiceMood,speed:.82*(1-.035*i),db:-3-.7*i}})))
console.log('PASS V8.1 long-pause budget and voice drift checks')
assert.equal(pause8(reply8,{...reply8,gap:.8}),.8)
assert.equal(pause8(reply8,{...reply8,overlap:.15}),-.15)
const timing8=schedule({seconds:9},[reply8,{...reply8,overlap:.15},{...reply8,gap:.8}])
assert(Math.abs(timing8[1].gap+.15)<.018)
assert(timing8.at(-1).start+timing8.at(-1).dur<=9)
assert.throws(()=>schedule({seconds:1},[reply8,reply8]))
const acts8=latest.lines.map((l,i)=>({...l,duration:voiceSeconds[i]}))
const ep8=direct(rush,acts8,acts8.map(()=>envelope),8)
assert(compile(ep8).count<=rush.seconds*30)
console.log('PASS V8 gap order, overrides, overlap and duration')
const local8=require('path').resolve(__dirname,'../../.venv/Scripts/python.exe')
require('child_process').execFileSync(process.env.MOCHI_PYTHON||(fs.existsSync(local8)?local8:'python'),[require('path').join(__dirname,'test8.py')],{stdio:'inherit'})

for(const tag of Object.keys(require('./voice-tags.json').tags)){
 const tagged={who:'모찌',text:'저기… '+tag+' 저 말고요.'}
 assert.equal(caption(tagged),'저기… 저 말고요.')
 const levels=Array(60).fill(.8)
 const mouth=articulate({spoken:'저기… 저 말고요.',tags:[{tag,start:.51,end:.88}]},levels)
 assert(mouth.slice(15,27).every(m=>m.name==='닫힘'&&m.part===0))
 assert(mouth.slice(0,15).some(m=>m.part>.1)&&mouth.slice(27).some(m=>m.part>.1))
}
assert.equal(caption({who:'모찌',text:'<부장님> <sigh> 네?'}),'<부장님> 네?')
console.log('PASS expression captions, color markup and nonverbal mouth ranges')

// 라떼 상무 (turtle): cast, caption colour and voice
assert.equal(caption({who:'상무',text:'라떼는 말이야…'}),'《라떼는 말이야…》')
assert.equal(caption({who:'상무',text:'라떼는 말이야/이 정도는 다 했어.'}),'《라떼는 말이야》/《이 정도는 다 했어.》')
require('./direct.cjs').validate({title:'상무',episode:9,seconds:9,lines:[{who:'상무',text:'검토… 해 볼게.',emotion:'기대'}]})
assert.throws(()=>require('./direct.cjs').validate({title:'상무',episode:9,seconds:9,lines:[{who:'상무',text:'자.',emotion:'부장님 등장'}]}))
// 단비 (otter): orange caption markup
assert.equal(caption({who:'단비',text:'이거 제 업무인가요?'}),'『이거 제 업무인가요?』')
assert.equal(caption({who:'단비',text:'먼저 들어가/보겠습니다~'}),'『먼저 들어가』/『보겠습니다~』')
require('./direct.cjs').validate({title:'단비',episode:9,seconds:9,lines:[{who:'단비',text:'넵.',emotion:'기대'}]})
// 박 과장 (fox): violet caption markup
assert.equal(caption({who:'박 과장',text:'부장님~/멋지세요!'}),'【부장님~】/【멋지세요!】')
require('./direct.cjs').validate({title:'과장',episode:9,seconds:9,lines:[{who:'박 과장',text:'제가 했죠.',emotion:'억지 미소'}]})
console.log('PASS 라떼 상무 cast, caption colour and validation')
