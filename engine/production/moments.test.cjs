// V11.6 moments: opt-in, same voices and timing, the right listener, and a reveal never pre-empted by a reaction.
const assert=require('node:assert/strict')
const {direct}=require('./direct.cjs')
const m=require('./moments.cjs')
const example=require('../../docs/V10.3-예시대본.json')
const takes=example.lines.map((l,i)=>({...l,duration:[3.27,.81,1.05,1.86,.95,3.23,.62,1.77][i]}))
const run=s=>direct(s,takes,[],8)
const base=run(example),off=run({...example,moments:false}),on=run({...example,moments:true})
assert.deepEqual(off.shots,base.shots,'moments:false is the old plan');assert.deepEqual(off.voices,base.voices)
assert.ok(base.studio.lines.every(r=>!r.moment),'no moment rows unless asked')
// Same audio and edit timing: only who and when the reaction cut shows changes.
assert.deepEqual(on.voices,base.voices)
assert.deepEqual(on.shots.map(s=>[s.id,s.start,s.dur]),base.shots.map(s=>[s.id,s.start,s.dur]))
const rows=on.studio.lines.map(r=>r.moment)
assert.equal(rows[0].purpose,'place')
assert.ok(rows[4].why.includes('속마음'))
// "그럼 공평하게 모찌 씨가 골라요.": the named actor reacts, not the first listener in the shot list.
assert.equal(base.shots[5].reaction.who,'fox');assert.equal(on.shots[5].reaction.who,'mochi')
// The reveal: no reaction while the words are said; the one who asked for chicken reacts right after.
const k=7,v=on.voices[k],r=on.shots[k].reaction
assert.equal(rows[k].purpose,'reveal');assert.equal(r.who,'mochi');assert.equal(r.ease,m.CUT.ease,'gentle push-in')
assert.equal(base.shots[5].reaction.ease,undefined,'old cuts keep the 0.24 s push')
assert.ok(r.start>=v.start+takes[k].duration+.19,'reaction after the reveal is spoken')
assert.ok(r.end-r.start>=m.CUT.min-1e-9&&r.end<=on.shots[k].start+on.shots[k].dur+1e-9)
// No reaction cut inside any spoken reveal, and no flash back to the speaker shorter than CUT.flash.
for(const [i,s] of on.shots.entries()){
 if(!s.reaction)continue
 const end=s.start+s.dur
 assert.ok(end-s.reaction.end<1e-9||end-s.reaction.end>=m.CUT.flash-1e-9,'flash cut in '+s.id)
 if(rows[i].purpose==='reveal')assert.ok(s.reaction.start>=on.voices[i].start+takes[i].duration)
}
// A line can say it is not a reveal, or turn moments off.
const plain=run({...example,moments:true,lines:example.lines.map((l,i)=>i===7?{...l,reveal:false}:l)})
assert.notEqual(plain.studio.lines[7].moment.purpose,'reveal')
const lineOff=run({...example,moments:true,lines:example.lines.map((l,i)=>i===5?{...l,moments:false}:l)})
assert.equal(lineOff.shots[5].reaction.who,'fox');assert.ok(!lineOff.studio.lines[5].moment)
assert.throws(()=>run({...example,moments:'yes'}));assert.throws(()=>run({...example,lines:example.lines.map(l=>({...l,reveal:1}))}))
// Pieces.
assert.ok(m.isReveal({text:'사실 이미/치킨 시켰어요.'})&&!m.isReveal({text:'치킨이요!'})&&!m.isReveal({text:'(사실…)',inner:true}))
assert.ok(m.words('(제발… 치킨…)').has('치킨')&&m.words('치, 치킨이요!').has('치킨'))
assert.deepEqual(m.named('모찌 씨가 골라요',"turtle",{'모찌':'mochi','상무':'turtle'}),{who:'mochi',name:'모찌'})
assert.equal(m.hold(9.8,10),10);assert.equal(m.hold(9,10),9)
// A reveal with no time after the words: the speaker holds and the plan says why.
const tight={id:'x',start:0,dur:2,actors:[{who:'bear'},{who:'mochi'}]}
const row=m.decide({shot:tight,i:1,scene:{lines:[0,1]},lines:[{text:'치킨!'},{text:'사실 치킨 시켰어요',duration:1.7}],voices:[{who:'mochi',start:0},{who:'bear',start:.1}],names:{},actions:false,addressee:'mochi',first:false})
assert.equal(row.purpose,'reveal');assert.equal(tight.reaction,null);assert.ok(row.why.includes('생략'))
console.log('PASS V11.6 moments: opt-in parity, line opt-out, named listener, reveal after the words, no flash cut')
