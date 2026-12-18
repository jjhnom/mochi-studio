// V12.1: choice card, office clock with stacked time papers, walking out mid-scene. Scripts without them are planned
// exactly as before (hashes from the V12.0 engine, cache/backup/before-v121), the new options plan deterministically,
// and the exit walk passes the same foot checks as a run (review10 runs: planted feet 5 mm per frame, end 3 cm).
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const path=require('node:path')
const {direct}=require('./direct.cjs')
const {compile}=require('../timeline.cjs')
const locomotion=require('../animation/locomotion.cjs')
const plan=require('../interaction/plan.cjs')
const clock=require('../clock.cjs')
const docs=path.join(__dirname,'../../docs')
const load=f=>JSON.parse(require('fs').readFileSync(path.join(docs,f),'utf8').replace(/^﻿/,''))
const run=(s,d=2.2)=>direct(s,s.lines.map(l=>({...l,duration:typeof d==='number'?d:d(l)})),[],8)
const md5=x=>crypto.createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0,10)

// 1. Unchanged without the options: plan JSON and compiled timeline as with the V12.0 engine.
const BEFORE={'V10.2-예시대본.json':['83cd9095b8','74c1438d1b'],'V11.2-다인-예시대본.json':['1ad5821fc4','fa7bba2a33'],
 'V12.0-평가대본/3-생일.json':['4a7ba49d90','0baff1d657'],'V12.0-평가대본/2-결재.json':['c13e3eaae3','bfd7822dce'],'V10.3-예시대본.json':['8d0f43b618','2e63cf2f50']}
for(const [f,[a,b]] of Object.entries(BEFORE)){
 const ep=run(load(f)),compiled=compile(ep)
 assert.equal(md5(ep),a,f+': plan changed');assert.equal(md5(compiled),b,f+': timeline changed')
}
const ep10=JSON.parse(require('fs').readFileSync(path.join(__dirname,'../../episodes/ep10.json'),'utf8'))
assert.equal(md5(run(ep10)),'9119671f34','EP.10 plan changed')

// 2. Choice card.
const one=load('V12.1-예시대본/1-선택지.json'),e1=run(one)
assert.deepEqual(run(one),e1,'deterministic')
compile(e1)
const cards=e1.shots.map(s=>s.texts.find(t=>t.style==='choice'))
assert.ok(!cards[0]&&cards[1]&&cards[2])
for(const [i,c] of cards.entries())if(c){
 const shot=e1.shots[i],lead=e1.voices[i].start-shot.start
 assert.ok(c.t0>0&&c.t1===shot.dur&&c.at>c.t0&&c.at<c.t1)
 assert.ok(e1.sfx.some(x=>x.file==='choice.wav'&&Math.abs(x.t-(shot.start+c.at))<1e-3))
 assert.ok(e1.sfx.some(x=>x.file==='cursor.wav'&&x.t>shot.start&&x.t<shot.start+.3))
 if(i===2){
  // at and fill count from the voice start; the empty slot fills before the pick.
  assert.equal(c.at,Math.round((lead+1.3)*1000)/1000)
  assert.equal(c.options[1].fill,Math.round((lead+.5)*1000)/1000)
  assert.ok(e1.sfx.some(x=>x.file==='fill.wav'&&Math.abs(x.t-(shot.start+c.options[1].fill))<1e-3))
 }else assert.equal(c.at,Math.round((lead+2.2+.1)*1000)/1000,'pick just after the line by default')
}
const bad=patch=>()=>run({...one,lines:one.lines.map((l,i)=>i===1?{...l,...patch}:l)})
for(const choice of [{options:['하나']},{options:['a','b','c','d','e']},{options:['a','b'],pick:2},{options:['a','b'],at:1},{options:['a',{text:'',fill:1}]},{options:['a',{text:'b',fill:-1}]}])
 assert.throws(bad({choice}),/choice/)

// 3. Clock: placed beside the first paster, papers stacked in order and carried into the next scene of the place,
// every slot within reach of the paster's shoulder, display shown full-frame in the clock inserts.
const two=load('V12.1-예시대본/2-시계.json'),e2=run(two),t2=compile(e2)
assert.deepEqual(run(two),e2,'deterministic')
assert.deepEqual(e2.studio.skipped,[])
const sticks=e2.interactions.filter(it=>it.type==='stick')
assert.deepEqual(sticks.map(it=>[it.who,it.text,it.layer]),[['bear','10:00',0],['mochi','18:00',1]])
for(const it of sticks){
 const scene=e2.studio.scenes.find(s=>s.cast.includes(it.who)&&e2.shots.find(x=>x.id===it.shots[0]).scene===s.id)
 const [x,z,yaw]=scene.staging[it.who],local=plan.toLocal({x,z,yaw},it.slot.p),sh=plan.shoulder(it.who,it.hand)
 assert.ok(Math.hypot(...local.map((v,k)=>v-sh[k]))<=.92*plan.BODY[it.who].reach,it.who+' reaches its slot')
 assert.ok(it.t0<it.times.contact&&it.times.contact<it.times.release&&it.times.release<it.t1)
 assert.ok(e2.sfx.some(s=>s.file==='tape.wav'&&s.t===it.times.contact))
}
for(const [i,shot] of e2.shots.entries()){
 const c=shot.props.find(p=>p.type==='office_clock')
 assert.ok(c,'clock in every shot of a clock scene')
 const stuck=c.clock.papers.filter(p=>p.at<=0).map(p=>p.text)
 // Scene 2 opens with the 10:00 paper already on the display; 18:00 goes on top during its line.
 if(i===2)assert.deepEqual(stuck,['10:00'])
 if(i===3)assert.deepEqual(stuck,['10:00','18:00'])
 assert.equal(c.clock.time,'07:00')
}
assert.deepEqual(e2.shots.at(-1).props.find(p=>p.type==='office_clock').clock.papers.map(p=>p.text),['10:00','18:00'])
for(const i of [1,3]){
 assert.equal(e2.studio.lines[i].camera.mode,'clock')
 const k=e2.shots[i].camera.keys[0][1],c=e2.studio.scenes.find(s=>s.id===e2.shots[i].scene).clock,f=clock.world(c,[0,c.y,clock.FRONT])
 assert.ok(Math.hypot(k.x-f[0],k.z-f[2])<1e-3&&Math.abs(k.dist*Math.tan(17.5*Math.PI/180)*9/16*2*.86-clock.FACE.w)<.01&&!e2.shots[i].director,'insert aims at the display')
}
assert.equal(e2.studio.lines[0].camera.mode,'fixed')
assert.ok(t2.shots.length===4)
// Clock and partition clear of the paster's torso and head (planner bodies), for every placement found.
for(const who of ['mochi','bear','fox'])for(const [p,side] of [[{x:1.135,z:0,yaw:-34},1],[{x:-1.135,z:0,yaw:36},-1]]){
 const c=clock.beside(who,p,side,clock.heightFor('mochi'));if(!c)continue
 const b=plan.BODY[who]
 for(const q of clock.solidPoints(c,side).map(q=>plan.toLocal(p,q)))assert.ok(Math.hypot(q[0]-b.head[0],q[1]-b.head[1],q[2]-b.head[2])>=b.headR+.04)
}
// A paster in a crowd stands at the left end of the arc (mochi keeps the right end); without a stick, no change.
const crowd={title:'t',episode:299,seconds:10,studioVersion:10,lines:[{who:'콩이',text:'좋아요!',set:'meeting_rain'},{who:'단비',text:'네.'},{who:'모찌',text:'네?'},
 {who:'부장',text:'열 시예요.',clock:'07:00',action:{type:'stick',text:'10:00'}}]}
const ec=run(crowd),st=ec.studio.scenes[0].staging
assert.equal(Object.entries(st).sort((a,b)=>a[1][0]-b[1][0])[0][0],'bear')
assert.equal(Object.entries(st).sort((a,b)=>b[1][0]-a[1][0])[0][0],'mochi')
assert.deepEqual(ec.studio.skipped,[])
const plain=run({...crowd,lines:crowd.lines.map(({action,clock,...l})=>l)})
assert.notEqual(Object.entries(plain.studio.scenes[0].staging).sort((a,b)=>a[1][0]-b[1][0])[0][0],'bear')
assert.ok(!plain.shots.some(s=>s.props.length))
// framing "clock" without a clock in the scene is a script error.
assert.throws(()=>run({...one,lines:one.lines.map((l,i)=>i===1?{...l,framing:'clock'}:l)}),/framing "clock"/)
assert.throws(()=>run({...crowd,lines:crowd.lines.map((l,i)=>i===3?{...l,clock:'25:00'}:l)}),/HH:MM/)

// 4. Exit: a walk from the staged place out of the line's fixed frame (behind the clock on that side), the bag on,
// gone from later shots, others look where it left; the walk passes the run foot checks.
const three=load('V12.1-예시대본/3-나가기.json')
for(const d of [2.2,3.1]){
 const e3=run(three,d),t3=compile(e3)
 assert.deepEqual(e3.studio.skipped,[])
 const exit=e3.studio.lines[1].actions.find(a=>a.type==='exit'),stick=e3.interactions.find(it=>it.type==='stick')
 assert.ok(exit.t0>=stick.t1,'walks after the paper is on')
 const name=Object.keys(e3.locomotion).find(k=>k.startsWith('v10_exit_')),tr=e3.locomotion[name]
 assert.equal(tr.walk,true)
 assert.equal(tr.who,'mochi');assert.equal(tr.path.length,3,'around the clock')
 assert.ok(e3.shots[1].camera.keys&&!e3.shots[1].director,'camera stays')
 for(const [i,shot] of e3.shots.entries()){
  const m=shot.actors.find(a=>a.who==='mochi')
  if(i>=1&&m)assert.equal(m.carry,'backpack')
  if(shot.start>=exit.t1)assert.ok(!m,'gone after the walk')
  if(i>=2)assert.notEqual(shot.director?.partner,'mochi')
 }
 const look=e3.interactions.find(it=>it.type==='look'&&it.who==='bear')
 assert.ok(look.keys.some(k=>Array.isArray(k[1])&&k[0]>=exit.t1-1e-6),'bear looks where mochi left')
 const fr=locomotion.plan({...tr,frames:t3.count}).frames
 let slip=0
 for(let f=1;f<fr.length;f++)for(const k of [0,1]){const a=fr[f-1].feet[k],c=fr[f].feet[k];if(a.planted&&c.planted&&!a.skid&&!c.skid&&a.kind===c.kind)slip=Math.max(slip,Math.hypot(c.x-a.x,c.z-a.z))}
 assert.ok(slip<=.005,'foot slip '+slip)
 const end=tr.path.at(-1),last=fr.at(-1)
 assert.ok(Math.hypot(last.x-end[0],last.z-end[1])<=.03)
}
// Refusals with reasons: speaking again after leaving, no time to get out, unknown side.
const again=run({...three,lines:[...three.lines.slice(0,2),{who:'모찌',text:'아 참!'}]})
assert.match(again.studio.skipped.find(x=>x.what==='exit').why,/다시 말함/)
// Leaving on the last line: the video is made longer so the walk ends off the picture before the ending card.
const short=run({...three,lines:three.lines.slice(0,2)}),sx=short.studio.lines[1].actions.find(a=>a.type==='exit')
assert.ok(sx&&!short.studio.skipped.length&&short.studio.timing.seconds>=sx.t1+1.4,'last-line exit: longer video')
// The next line waits for the walk: its cut comes after the walker is off the picture.
{const e=run(three),x=e.studio.lines[1].actions.find(a=>a.type==='exit');assert.ok(e.shots[2].start>=x.t1+.2-1e-6&&e.studio.exitRoom.length===1)
 const own=run({...three,lines:three.lines.map((l,i)=>i===2?{...l,gap:.3}:l)});assert.match(own.studio.exitRoom[0],/gap·lead·overlap/)}
assert.throws(()=>run({...three,lines:three.lines.map((l,i)=>i===1?{...l,action:{type:'exit',side:'up'}}:l)}),/side/)
assert.throws(()=>run({...three,lines:three.lines.map((l,i)=>i===1?{...l,action:'stick'}:l)}),/text/)
// auto12: the stick and exit lines use the planner's fixed frame, listed once; no script setting there, so no conflict.
for(const sc of [two,three]){const e=run(sc),auto=require('./auto12.cjs')
 for(const row of e.studio.lines)if(row.camera?.mode==='fixed')assert.equal(row.camera.candidates.length,1,'one fixed candidate')
 assert.deepEqual(auto.conflicts(sc,e.studio),[],'no false conflict on stick/exit lines')}
console.log('PASS V12.1 choice card, office clock papers, exit walk; unchanged without them')
