// V10 integrated direction: deterministic plans, final timing only, explicit settings win, existing scripts unchanged.
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const path=require('node:path')
const {direct}=require('./direct.cjs')
const {compile}=require('../timeline.cjs')
const example=require('../../docs/V10-예시대본.json')
const take=(s,d=2.2)=>s.lines.map((l,i)=>({...l,duration:typeof d==='number'?d:d[i]}))
const run=(s,d,v=8)=>direct(s,take(s,d),[],v)
const withLine0=(k,patch)=>({...example,lines:example.lines.map((l,i)=>i===k?{...l,...patch}:l)})

// Same script and seed: same plan and render JSON.
assert.deepEqual(run(example),run(example))
const ep=run(example)
assert.equal(ep.version,8,'audio/timing version stays 8')
assert.equal(ep.studio.version,10)
assert.equal(ep.shots.length,example.lines.length)
compile(ep)

// Places: two scenes, outdoor wind only outside, light by place.
assert.deepEqual(ep.studio.scenes.map(s=>s.set),['office_day','maple_walk'])
assert.ok(ep.shots.filter(s=>s.set==='maple_walk').every(s=>s.windKeys&&s.film.preset==='sunset'))
assert.ok(ep.shots.filter(s=>s.set==='office_day').every(s=>!s.windKeys&&s.film.preset==='daylight'))

// Inner line: no lips, no listener answer.
const inner=example.lines.findIndex(l=>l.inner)
assert.equal(ep.voices[inner].lip,false)
assert.deepEqual(ep.studio.lines[inner].reaction.who,[])
assert.ok(ep.shots[inner].actors.filter(a=>a.who!=='mochi').every(a=>!a.beats))

// Actions only when asked; the mention of coffee in line 3 is recorded as skipped.
assert.ok(ep.studio.skipped.some(x=>x.line===3&&x.what==='drink'))
const drink=ep.interactions.find(it=>it.type==='drink')
assert.ok(drink&&drink.who==='mochi')
// The drinker gets no automatic gaze in the drink's shots (the turned head would pull the mouth off the cup).
for(const it of ep.interactions.filter(x=>x.type==='look'&&x.who==='mochi'))for(const id of drink.shots)assert.ok(!it.shots.includes(id),'look on '+id)
assert.ok(ep.interactions.some(x=>x.type==='look'&&x.who==='bear'&&drink.shots.every(id=>x.shots.includes(id))))
// It never overlaps mochi's own spoken lines, with the final durations (2.2 s here, 3.1 s below).
for(const d of [2.2,3.1]){
 const e=run(example,d),it=e.interactions.find(x=>x.type==='drink')
 for(const [i,v] of e.voices.entries())if(v.who==='mochi'&&v.lip)assert.ok(it.t1<=v.start||it.t0>=v.start+d,'drink overlaps line '+(i+1))
}
// Beats follow the final voice start, not a provisional 2.5 s line.
const a=run(example,2.2),b=run(example,[2.2,2.2,2.2,2.2,3.4,2.2])
assert.notEqual(a.shots[5].start,b.shots[5].start)
assert.equal(b.shots[5].actors.find(x=>x.who==='mochi').beats[0].at,Math.max(0,Math.round((b.voices[5].start-.12-b.shots[5].start)*1000)/1000))

// Camera: director without keys (so the V9.8 speaker focus runs), no same mode three times in a row.
assert.ok(ep.shots.every(s=>s.director&&!s.camera.keys&&s.director.subject===ep.voices[ep.shots.indexOf(s)].who))
const modes=ep.shots.map(s=>s.director.mode)
assert.ok(modes.every((m,i)=>i<2||!(m===modes[i-1]&&m===modes[i-2])))

// Explicit settings win: camera keys, framing, film:false, fabric:false.
const manual=structuredClone(example)
manual.lines[0].camera={x:0,height:2,dist:8}
manual.lines[1].framing='portrait'
manual.lines[4].film=false;manual.lines[4].fabric=false
const m=run(manual)
assert.ok(m.shots[0].camera.keys&&!m.shots[0].director)
assert.equal(m.shots[1].director.mode,'push')
assert.equal(m.shots[4].film,false);assert.equal(m.shots[4].fabric,false);assert.equal(m.shots[4].windKeys,undefined)

// V11.1: explicit line-level false wins, and no option leaves legacy output untouched.
const secondary=run({...example,secondaryMotion:true,lines:example.lines.map((l,i)=>i===1?{...l,secondaryMotion:false}:l)})
assert.ok(secondary.shots.every((s,i)=>s.secondaryMotion===(i!==1)))
const follow=run({...example,secondaryMotion:'follow',lines:example.lines.map((l,i)=>i===1?{...l,secondaryMotion:true}:l)})
assert.ok(follow.shots.every((s,i)=>s.secondaryMotion===(i===1?true:'follow')))
const timing=run({...example,speechTiming:true,lines:example.lines.map((l,i)=>i===1?{...l,speechTiming:false}:l)})
assert.ok(timing.shots.every((s,i)=>s.speechTiming===(i!==1)))
assert.throws(()=>run({...example,speechTiming:1}),/speechTiming/)
assert.ok(compile(secondary).shots[0].players.every(p=>p.secondary))
assert.ok(compile(secondary).shots[1].players.every(p=>!p.secondary))
assert.ok(ep.shots.every(s=>s.secondaryMotion===undefined))
assert.throws(()=>run({...example,secondaryMotion:'on'}),/secondaryMotion/)

// Unsupported actions are skipped with a reason, never forced.
const odd=structuredClone(example)
odd.lines[1].action={type:'typing'}
odd.lines[2].action={type:'pat',who:'모찌'}
const o=run(odd)
assert.ok(o.studio.skipped.some(x=>x.line===2&&x.what==='typing'))
assert.throws(()=>run(withLine0(1,{action:{type:'handoff'}})),/받는 배우 to/)
assert.ok(o.studio.skipped.some(x=>x.line===3&&x.what==='pat'))
assert.throws(()=>run({...example,lines:[{...example.lines[0],action:'dance'}]}),/unknown action/)
assert.throws(()=>run({...example,direction:'mic'}),/cannot be combined/)
assert.throws(()=>run({...example,studioVersion:9}),/10만 지원/)

// Too long for the target: the video gets longer, lines are not cut.
const long=run({...example,seconds:8},2.6)
assert.ok(long.studio.timing.extended&&long.studio.timing.seconds>8)

// V10.1 · Costume first: the final wardrobe decides whether a hand action can run.
const withLine=(k,patch)=>({...example,lines:example.lines.map((l,i)=>i===k?{...l,...patch}:l)})
const drinkSkip=e=>e.studio.skipped.find(x=>x.what==='drink'&&x.line===4)
{
 const snow=run(withLine(3,{set:'snow_square'}))
 assert.ok(snow.shots[3].environment.puffer)
 assert.ok(!snow.interactions?.some(it=>it.type==='drink'),'drink with puffer arms')
 assert.match(drinkSkip(snow).why,/패딩/)
 // The drink window runs on into the next shot, so every shot of the snow scene goes without the coat.
 const open=run({...example,lines:example.lines.map((l,i)=>i===3?{...l,set:'snow_square',environment:{puffer:false}}:i>3?{...l,environment:{puffer:false}}:l)})
 assert.ok(open.interactions.some(it=>it.type==='drink'&&it.who==='mochi'),'puffer:false keeps the drink')
 const forced=run(withLine(3,{environment:{puffer:true}}))
 assert.ok(!forced.interactions?.some(it=>it.type==='drink'))
 // Only the actor in the padded arms is excluded: the bear can still drink in the snow.
 const bear=run(withLine(3,{set:'snow_square',action:{type:'drink',who:'부장'}}))
 assert.ok(bear.interactions.some(it=>it.type==='drink'&&it.who==='bear'))
}
// V10.1 · Action names: omitted means the speaker, a typo is an error with the line number.
assert.throws(()=>run(withLine(3,{action:{type:'phone',who:'없는 배역'}})),/4번째 줄: action who "없는 배역"/)
assert.equal(run(withLine(3,{action:{type:'phone'}})).interactions.find(it=>it.type==='phone').who,'mochi')
// V10.1 · Focus intent per line: speaker, explicit focus, inner fallback, none for fixed or keyed cameras.
{
 const f=run(withLine(1,{focus:'부장'}))
 assert.equal(f.shots[1].director.focus,'bear')
 assert.deepEqual([f.studio.lines[1].camera.focus.target,f.studio.lines[0].camera.focus.target],['bear','bear'])
 assert.match(f.studio.lines[3].camera.focus.why,/속마음/)
 assert.ok(f.shots.every(s=>!s.director||s.director.face===true),'V10 director shots keep the whole face in frame')
 for(const camera of [false,{dist:8}]){
  const m=run(withLine(0,{camera}))
  assert.equal(m.studio.lines[0].camera.focus.target,null)
  assert.ok(!m.shots[0].director)
 }
}
// V10.1 · Action frames: the renderer's own test t0 <= f/30 < t1, integer and fractional bounds.
{
 const {frames}=require('../interaction/daily.cjs')
 const span=it=>{const f=frames(it);return [f[0],f.at(-1),f.length]}
 assert.deepEqual(span({t0:3.467,t1:5.81}),[105,174,70])
 assert.deepEqual(span({t0:1,t1:2}),[30,59,30])
 assert.deepEqual(span({t0:0,t1:.9}),[0,26,27])
 assert.deepEqual(span({t0:1/3,t1:2/3}),[10,19,10])
 for(const it of [{t0:3.467,t1:5.81},{t0:1/3,t1:2/3},{t0:2.0333,t1:4.1}])for(const f of frames(it))assert.ok(it.t0<=f/30&&f/30<it.t1)
 const two=withLine(0,{action:'phone'})
 const e=direct(two,take(two),[],8),it=e.interactions.find(x=>x.type==='phone')
 assert.deepEqual(frames(it),frames(it).filter(f=>it.t0<=f/30&&f/30<it.t1))
 // daily-review counts missing, extra and repeated frames per action.
 const review=require('../../tools/daily-review.cjs')
 const a={id:'a',type:'drink',t0:1,t1:1.1},b={id:'b',type:'drink',t0:1.05,t1:1.2}
 const act=f=>Object.fromEntries([a,b].filter(x=>x.t0<=f/30&&f/30<x.t1).map(x=>[x.id,{contacts:[{active:true,error:0,shown:true}]}]))
 const rows=[29,30,31,32,33,34,35,36].map(f=>({f,act:act(f)}))
 const ok=review(rows,[{same:true}],{interactions:[a,b]})
 assert.ok(ok.checks.complete&&ok.checks.visibleHands,'overlapping actions, every frame once')
 assert.equal(review(rows.filter(r=>r.f!==31),[{same:true}],{interactions:[a,b]}).summary.a.coverage.missing,1)
 assert.equal(review([...rows,rows[3]],[{same:true}],{interactions:[a,b]}).summary.a.coverage.repeated,1)
 const hidden=rows.map(r=>({f:r.f,act:Object.fromEntries(Object.entries(r.act).map(([k,v])=>[k,{contacts:[{active:true,error:0,shown:false}]}]))}))
 const h=review(hidden,[{same:true}],{interactions:[a,b]})
 assert.equal(h.checks.visibleHands,false);assert.equal(h.checks.contacts,false,'hidden hands are not counted as contacts')
}

// V10.2 · Run in, hand over, take a bite: planned from the script alone.
{
 const ex2=require('../../docs/V10.2-예시대본.json')
 // The eating line is a longer inner line (about 3.4 s spoken), as its dubbed take is.
 const D=ex2.lines.map(l=>l.action==='eat'?3.4:2.2),run2=s=>run(s,D)
 const e=run2(ex2)
 assert.deepEqual(run2(ex2),e,'deterministic')
 compile(e)
 // Run: a track to the staged place, the runner has no x/z/yaw keys in that scene, the camera follows.
 const track=e.locomotion.v10_run_1,place=e.studio.scenes[0].staging.mochi
 assert.deepEqual(track.path.at(-1),[place[0],place[1]])
 assert.ok(track.brake&&track.brake.t>e.shots[0].start)
 for(const shot of e.shots.filter(x=>x.scene==='p1'))for(const a of shot.actors.filter(a=>a.who==='mochi')){
  assert.equal(a.locomotion,'v10_run_1');assert.ok(a.keys.every(([,k])=>k.x==null&&k.z==null&&k.yaw==null))
 }
 assert.equal(e.shots[0].director.mode,'track')
 assert.ok(!e.shots[0].reaction,'no listener cut inside the run-in shot')
 // Handoff: the giver stands on the inner side, the prop is cut in on, the giver steps back, the holder keeps still.
 const give=e.interactions.find(it=>it.type==='handoff')
 assert.equal(give.giver,'bear');assert.equal(give.receiver,'mochi')
 assert.ok(e.studio.scenes[0].staging.bear[0]<place[0]-.75)
 assert.ok(give.times.release-give.times.contact>=.2)
 // While the heads are close (just before the reach until the giver has stepped back) every shot is over the shoulder
 // on its speaker, with no listener reaction cut.
 const step=e.locomotion.v10_step_2,stepEnd=step.keys.at(-1)[0]
 const close=e.shots.filter(x=>x.start<stepEnd+.1&&x.start+x.dur>give.times.present-.15)
 assert.ok(close.length&&close.every(x=>x.director.mode==='shoulder'&&!x.reaction))
 assert.ok(close.every((x,k)=>x.director.subject===e.voices[e.shots.indexOf(x)].who))
 assert.ok(step.keys.at(-2)[0]>give.times.release&&step.keys.at(-1)[1]>0)
 // The handoff starts holding at the cut when the offer follows it closely.
 assert.ok(Math.abs(give.t0-e.shots.find(x=>x.id===give.shots[0]).start)<.001)
 // Eat: lift..away never overlaps the eater's own lip lines.
 const meal=e.interactions.find(it=>it.type==='eat')
 for(const v of e.voices.filter(v=>v.who==='mochi'&&v.lip)){
  const i=e.voices.indexOf(v),end=v.start+D[i]
  assert.ok(meal.times.away<=v.start-.1||meal.times.lift>=end,'eat overlaps line '+(i+1))
 }
 assert.ok(['push','pair'].includes(e.shots[6].director.mode))
 // Skips with reasons: run off the scene's first line, handoff to someone absent, an absent partner. The smaller cast now has measured reach data.
 const odd=structuredClone(ex2)
 odd.lines[2].action='run'
 odd.lines[3].action={type:'handoff',to:'콩이'}
 const o=run2(odd)
 assert.match(o.studio.skipped.find(x=>x.line===3&&x.what==='run').why,/장면 첫 줄/)
 assert.match(o.studio.skipped.find(x=>x.line===4&&x.what==='handoff').why,/받는 배우/)
 const k=structuredClone(ex2);k.lines[6].who='콩이';k.lines[7].who='콩이'
 const small=run2(k)
 assert.ok(small.interactions.some(x=>x.type==='eat'&&x.who==='kongi'))
 assert.ok(!small.studio.skipped.some(x=>x.what==='eat'))
 compile(small)
 assert.throws(()=>run2({...ex2,lines:ex2.lines.map((l,i)=>i===1?{...l,action:{type:'handoff',to:'모찌',prop:'cake'}}:l)}),/전달 소품/)
}

// Every cast member must be able to hold a phone, press a note and take both
// roles at a desk. A skipped action is a planning failure here.
{
 const pairs=[['콩이','단비'],['모찌','박 과장'],['부장','상무']]
 const plan=(who,action,partner)=>{
  const lines=[{who,action,inner:true,text:'준비됐어요.',emotion:'기대'}]
  if(partner)lines.push({who:partner,inner:true,text:'네, 좋아요.',emotion:'행복'})
  const scene=run({studioVersion:10,episode:230,title:'체형 검증',seed:102,seconds:partner?9:5,set:'office_day',lines},3.6)
  assert.deepEqual(scene.studio.skipped,[])
  compile(scene)
  return scene.interactions.find(x=>x.type===action.type)
 }
 for(const pair of pairs)for(const [who,to] of [pair,[...pair].reverse()]){
  assert.ok(plan(who,{type:'phone'}))
  const stick=plan(who,{type:'stick',text:'18:00'})
  assert.ok(stick.slot.p.every(Number.isFinite))
  const give=plan(who,{type:'handoff',to,via:'desk'},to)
  assert.ok(give.desk&&give.times.release<give.times.contact)
 }
 for(const [type,who,to] of [['highfive','모찌','부장'],['highfive','상무','콩이'],['pat','박 과장','단비'],['pat','모찌','콩이'],['hug','콩이','단비'],['hug','상무','박 과장']]){
  const it=plan(who,{type,to},to)
  assert.ok(it.fitPair&&it.partner!==it.who)
 }
}

// V10.3 · Six in one scene: staging clear by measured outlines, gaze to who is spoken to, camera kept out of the crowd.
{
 const ex3=require('../../docs/V10.3-예시대본.json')
 const run3=s=>run(s,s.lines.map(()=>2.2))
 const e=run3(ex3)
 assert.deepEqual(run3(ex3),e,'deterministic')
 compile(e)
 const scene=e.studio.scenes[0],place=scene.staging,who=Object.keys(place)
 assert.equal(who.length,6)
 // Mochi keeps the right end; the arc opens to the camera (ends nearer the lens than the middle).
 const xs=who.map(w=>place[w][0])
 assert.equal(place.mochi[0],Math.max(...xs))
 assert.ok(place.mochi[1]>place.bear[1]&&place.kongi[1]>place.bear[1])
 // Every two actors clear by their measured outlines (each 0.2 m band, along the line between them).
 const out=require('./silhouette.json').actors
 const reach=(w,b,deg,yaw)=>{const r=out[w][b];if(!r)return 0;const a=((deg-yaw)%360+360)%360/5;return Math.max(r[Math.floor(a)%72],r[Math.ceil(a)%72])}
 for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
  const [a,b]=[who[i],who[j]],[p,q]=[place[a],place[b]],dx=q[0]-p[0],dz=q[1]-p[1],deg=Math.atan2(dx,dz)*180/Math.PI
  let need=0;for(let k=0;k<Math.max(out[a].length,out[b].length);k++)need=Math.max(need,reach(a,k,deg,p[2])+reach(b,k,deg+180,q[2]))
  assert.ok(Math.hypot(dx,dz)-need>=.12-1e-9,a+'-'+b+' too close')
 }
 // First line: a group shot of all six from inside the set, lens widened only as needed.
 const g=e.shots[0].director
 assert.equal(g.mode,'group');assert.deepEqual([...g.check].sort(),[...who].sort())
 assert.ok(g.dist<=11.5&&g.fov>35&&g.fov<=90)
 // Gaze: each listener turns to the speaker at each line; the speaker to whom it answers (thoughts are not answered).
 const look=w=>e.interactions.find(it=>it.type==='look'&&it.who===w)
 assert.equal(look('mochi').keys[0][1],'turtle')
 assert.ok(look('bear').keys.some(([,t])=>t==='fox'))
 assert.equal(e.studio.lines[5].addressee,'kongi','상무 answers 콩이, not 모찌\'s thought')
 // Camera: an orbit is kept within 70 degrees of the front, out of every outline.
 for(const [i,shot] of e.shots.entries())if(shot.director?.orbit!=null&&shot.director.mode!=='group')assert.ok(Math.abs(shot.director.orbit)<=70,'line '+(i+1))
 assert.ok(e.studio.lines.some(r=>r.aim?.orbit!=null))
 // Two-actor scenes keep their V10.2 staging (the ensemble rules start at three).
 const two=run(require('../../docs/V10.2-예시대본.json'),require('../../docs/V10.2-예시대본.json').lines.map(l=>l.action==='eat'?3.4:2.2))
 assert.ok(two.studio.scenes.every(s=>s.cast.length<3&&!s.why.some(w=>/호 배치/.test(w))))
}

// Existing scripts: identical output to V9.8 (hashes taken before V10 was added).
const before={ep02:'85b333f7d0f87835',ep03:'06b0d7d69d2ebda9',ep04:'e278a7d1a5c73b4e',ep05:'261503f639375897',ep06:'7aaa79e5cd6a78d5',ep07:'75f51dcc12fb263d',ep08:'dc34cc37fc3c112a',ep09:'29eeb6772beeccfa'}
for(const [id,hash] of Object.entries(before)){
 const s=require(path.join('../../episodes',id+'.json'))
 const out=direct(s,s.lines.map(l=>({...l,duration:2.5})))
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex').slice(0,16),hash,id+' changed')
}
console.log('PASS V10 studio plan')
