const assert=require('node:assert/strict')
const {blend,dialogue,reactionDelay,DEFAULT}=require('./attention.cjs')
const {compile,state}=require('../timeline.cjs')
const {direct,cast}=require('../production/direct.cjs')
const example=require('../../docs/V10.3-예시대본.json')
const sum=q=>q.weights.reduce((n,x)=>n+x.w,0)
const cue=(at,target,lead=DEFAULT.lead,span=DEFAULT.span)=>({at,target,lead,span,role:'test'})
const it={keys:[[0,'a'],[1,'b'],[1.08,'c']],attention:[cue(0,'a'),cue(1,'b'),cue(1.08,'c')]}
const a=blend(it,1.0799999).eyes,b=blend(it,1.08).eyes
assert.equal(a.target,'b');assert.equal(b.target,'c')
assert.deepEqual(a.weights.map(x=>x.target),b.weights.map(x=>x.target))
assert.ok(a.weights.every((x,i)=>Math.abs(x.w-b.weights[i].w)<.00001),'rapid changes must start from the previous interpolated state')
assert.ok(blend(it,1.09).head.target==='a')
assert.ok(blend(it,1.25).head.target==='c')
for(let i=0;i<200;i++)for(const q of Object.values(blend(it,i/60)))assert.ok(Math.abs(sum(q)-1)<1e-8)
const custom={keys:[[0,'a'],[1,'b']],lead:{eyes:.02,head:.3,torso:.5},span:{eyes:.1,head:.4,torso:.6}}
assert.equal(blend(custom,1.05).eyes.target,'b');assert.equal(blend(custom,1.05).head.target,'a')
const repeat={keys:[[0,'a'],[1,'a']],attention:[cue(0,'a'),cue(1,'a')]}
assert.equal(blend(repeat,1.05).eyes.progress,1,'same target is not a transition')
const s={...example,gazeActing:true,secondaryMotion:true},takes=s.lines.map(l=>({...l,duration:2.2}))
const e=direct(s,takes,[],8),p=compile(e),base=direct({...s,gazeActing:false},takes,[],8)
assert.deepEqual(e.voices,base.voices,'voice timing and words held')
assert.deepEqual(e.shots.map(s=>s.camera),base.shots.map(s=>s.camera),'manual and existing camera plans held')
for(const [i,shot] of e.shots.entries())if(i!==5)assert.deepEqual(shot.director,base.shots[i].director)
assert.equal(e.shots[5].director.partner,'mochi','automatic camera follows the explicitly addressed person')
const manualCamera={...s,lines:s.lines.map((l,i)=>i===5?{...l,camera:{x:0,height:2,dist:9}}:l)}
const manualEp=direct(manualCamera,manualCamera.lines.map(l=>({...l,duration:2.2})),[],8)
assert.equal(manualEp.shots[5].director,undefined,'explicit camera still wins')
const mochi=e.interactions.find(i=>i.type==='look'&&i.who==='mochi')
assert.equal(e.studio.lines[5].attention.address.who,'mochi')
assert.equal(mochi.attention.find(c=>c.line===6).role,'addressee')
assert.ok(mochi.attention.find(c=>c.line===6).delay>.25)
assert.ok(e.interactions.filter(i=>i.type==='look').every(i=>i.attention.every(c=>c.line!==5)),'thought is not an audible cue')
const turns=e.interactions.filter(i=>i.type==='look').map(i=>i.attention.find(c=>c.line===6)).filter(Boolean)
assert.ok(new Set(turns.map(c=>c.at+c.lead.head)).size>=4,'listeners must not turn together')
assert.ok(turns.every(c=>c.lead.eyes<c.lead.head&&c.lead.head<c.lead.torso))
assert.ok(reactionDelay(turns.find(c=>c.role==='observer'),2)>turns.find(c=>c.role==='observer').delay)
assert.ok(e.shots[4].actors.filter(a=>a.who!=='mochi').every(a=>!a.beats),'no new emotion response to a thought')
const manual=structuredClone(s);manual.lines[4].gazeActing=false
const m=compile(direct(manual,takes,[],8))
assert.ok(m.shots[4].players.every(a=>!a.gazeActing))
assert.ok(m.shots[5].players.every(a=>a.gazeActing))
assert.throws(()=>direct({...s,gazeActing:'yes'},takes,[],8),/gazeActing/)
assert.deepEqual(direct(example,takes,[],8),direct(example,takes,[],8),'legacy remains deterministic')
// The reader can still be holding the phone when the next speaker's shot begins.
function phoneScene({group=false,gazeActing=true,action='phone',second=gazeActing}={}){
 const lines=[
  {who:'모찌',text:'(확인하자.)',inner:true,action,set:'office_day'},
  {who:'부장',text:'모찌 씨?',gazeActing:second},
  {who:'모찌',text:'네.'}
 ]
 if(group)lines.push({who:'콩이',text:'저도 왔어요.'})
 const ep=direct({title:'시선',episode:1,seconds:10,studioVersion:10,gazeActing,lines},lines.map(l=>({...l,duration:1.4})),[],8)
 const prop=ep.interactions.find(x=>x.type===action)
 const look=ep.interactions.find(x=>x.type==='look'&&x.who==='mochi')
 assert.deepEqual(prop.shots,ep.shots.slice(0,2).map(s=>s.id))
 return prop.shots.map(id=>look.shots.includes(id))
}
for(const group of [false,true]){
 assert.deepEqual(phoneScene({group}),[true,true])
 assert.deepEqual(phoneScene({group,second:false}),[true,false])
 assert.deepEqual(phoneScene({group,gazeActing:false}),[false,false])
 assert.deepEqual(phoneScene({group,action:'drink'}),[false,false])
}
const raw={fps:30,size:[360,640],design:'v4',gazeActing:true,shots:[{id:'s',start:0,dur:2,set:'office_day',actors:[{who:'mochi',keys:[[0,{gaze:.5,turn:10}]]},{who:'bear',gazeActing:false,keys:[[0,{x:-1}]]}]}],interactions:[{type:'look',who:'mochi',keys:[[0,'bear']]}]}
const q=compile(raw),actor=state(q.shots[0],0,[]).project.actors[0]
assert.ok(actor.gazeActing&&actor.manualGaze&&actor.manualTurn)
assert.equal(state(q.shots[0],0,[]).project.actors[1].gazeActing,undefined)
assert.throws(()=>compile({...raw,interactions:[{...raw.interactions[0],lead:{eyes:0,head:-.2,torso:.3}}]}),/lead/)
console.log('PASS V11.2 attention roles, name cue, thought exclusion, rapid transitions, manual priority, voice and camera parity')
