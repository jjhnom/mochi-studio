// V11.7 bodyPosture: emotion-held body pose is opt-in, smooth, and leaves the old curves untouched when off.
const assert=require('node:assert/strict')
const {compile}=require('../timeline.cjs')
const {direct}=require('../production/direct.cjs')
const postures=require('./postures.json'),profiles=require('./emotions.json')
const example=require('../../docs/V10.3-예시대본.json')
const POSE=['hang','raise','cover','shrug','slump','open','shift']
for(const [k,v] of Object.entries(postures))if(!k.startsWith('_')){
 assert.ok(Object.hasOwn(profiles,k),'posture for a known face emotion: '+k)
 for(const [c,x] of Object.entries(v))assert.ok(Number.isFinite(x)&&x>=0&&x<=1.5,k+'.'+c)
}
const takes=example.lines.map(l=>({...l,duration:2.2}))
const run=s=>compile(direct(s,takes,[],8))
const frames=p=>p.shots.flatMap(s=>s.players.flatMap(a=>a.expression??[]))
const base=run(example),off=run({...example,bodyPosture:false}),on=run({...example,bodyPosture:true})
assert.deepEqual(frames(off),frames(base),'bodyPosture:false is the old behaviour')
assert.ok(frames(base).every(e=>POSE.every(k=>!(k in e))),'no posture channels unless asked')
const all=frames(on).filter(e=>'hang' in e)
assert.ok(all.length>0,'posture channels are baked when on')
assert.ok(POSE.some(k=>all.some(e=>e[k]>.2)),'some emotion produces a visible pose')
// Held pose changes smoothly: no channel jumps more than 0.12 between consecutive frames of one actor in one shot.
for(const s of on.shots)for(const a of s.players){
 const q=a.expression??[]
 for(let f=1;f<q.length;f++)for(const k of [...POSE,'curl','spread'])if(k in q[f]&&k in q[f-1])
  assert.ok(Math.abs(q[f][k]-q[f-1][k])<.12,`${a.who} ${s.id} ${k} jump at ${f}`)
}
// Same voices, timing and cameras: posture never moves the edit.
const dOn=direct({...example,bodyPosture:true},takes,[],8),dOff=direct(example,takes,[],8)
assert.deepEqual(dOn.voices,dOff.voices);assert.deepEqual(dOn.shots.map(s=>s.camera),dOff.shots.map(s=>s.camera))
// A line can opt out.
const mixed=structuredClone({...example,bodyPosture:true});mixed.lines[0].bodyPosture=false
const m=direct(mixed,takes,[],8)
assert.equal(m.shots[0].bodyPosture,false);assert.equal(m.shots[1].bodyPosture,true)
assert.throws(()=>direct({...example,bodyPosture:'yes'},takes,[],8),/bodyPosture/)
assert.throws(()=>compile({fps:30,size:[90,160],design:'v4',bodyPosture:1,shots:[{id:'s',start:0,dur:1,set:'office_day',actors:[{who:'mochi',emotion:'실망',keys:[[0,{pose:'stand'}]]}]}]}),/bodyPosture/)
// Body type gain: the bear's hold is smaller than Mochi's for the same emotion.
const one=(who,emotion)=>compile({fps:30,size:[90,160],design:'v4',bodyPosture:true,shots:[{id:'s',start:0,dur:2,set:'office_day',actors:[{who,emotion,keys:[[0,{pose:'stand'}]]}]}]}).shots[0].players[0].expression.at(-1)
assert.ok(one('bear','실망').slump<one('mochi','실망').slump)
assert.ok(one('mochi','실망').hang>.8&&one('mochi','기쁨').raise>.5&&one('mochi','설렘').cover>.4)
const expressive=structuredClone({...example,emotionGestures:true})
expressive.lines[0].emotionGestures=false
const staged=direct(expressive,takes,[],8)
assert.equal(staged.shots[0].emotionGestures,false)
assert.equal(staged.shots[1].emotionGestures,true)
assert.throws(()=>direct({...example,emotionGestures:1},takes,[],8),/emotionGestures/)
console.log('posture ok')
