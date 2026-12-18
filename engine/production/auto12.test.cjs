// V12.0 director: requested actions and their reasons, manual-camera conflicts, line-level failures and bounded retries.
const assert=require('node:assert/strict')
const {direct}=require('./direct.cjs')
const a=require('./auto12.cjs')
const example=require('../../docs/V10.2-예시대본.json')
const interaction=require('../interaction/plan.cjs')
const plan=(s,d=2.5)=>direct(s,s.lines.map(l=>({...l,duration:d})),[],8)
const edit=(s,k,patch)=>({...s,lines:s.lines.map((l,i)=>i===k?{...l,...patch}:l)})

// Every camera row lists the rules that applied; exactly one is used.
const ep=plan(example)
for(const r of ep.studio.lines)if(r.camera.candidates&&r.camera.mode!==null&&r.camera.mode!=='frame'){
 assert.equal(r.camera.candidates.filter(c=>c.used).length,1)
 assert.equal(r.camera.candidates[0].used,true)
}
assert.equal(ep.studio.lines[0].camera.candidates[0].by,'action','run line: follow camera first')

// Requested actions: all planned in the example, none missing, no conflict.
assert.deepEqual(a.requested(example).map(r=>[r.line,r.type]),[[1,'run'],[2,'handoff'],[7,'eat']])
assert.deepEqual(a.missing(example,ep.studio),[])
assert.deepEqual(a.conflicts(example,ep.studio),[])

// A run moved off the scene's first line is missing, with the reason and a way out.
const late=edit(edit(example,0,{action:undefined}),2,{action:'run'})
const m=a.missing(late,plan(late).studio)
assert.equal(m.length,1);assert.equal(m[0].line,3);assert.match(m[0].why,/장면 첫 줄/);assert.ok(m[0].alternatives.some(x=>/newScene/.test(x)))
// A handoff whose receiver is not in the scene.
const away=edit(example,1,{action:{type:'handoff',to:'콩이',prop:'papers'}})
assert.match(a.missing(away,plan(away).studio)[0].why,/받는 배우/)
// Eating with no free time for the eater.
const busy={...example,lines:[...example.lines.slice(0,6),{who:'모찌',text:'잘 먹겠습니다!',emotion:'행복',set:'pantry',action:'eat'}]}
const eat=a.missing(busy,plan(busy,4).studio)
assert.equal(eat[0].type,'eat');assert.match(eat[0].why,/빈 구간/);assert.ok(eat[0].alternatives.some(x=>/2\.9초/.test(x)))

// Manual framing over a handoff line: the action camera is not used, which is a conflict to report (never undone).
const framed=edit(example,1,{framing:'portrait'})
const c=a.conflicts(framed,plan(framed).studio)
assert.equal(c.length,1);assert.equal(c[0].line,2);assert.equal(c[0].field,'framing');assert.equal(c[0].wanted,'shoulder')
const off=edit(example,0,{camera:false})
assert.equal(a.conflicts(off,plan(off).studio)[0].wanted,'track')

// Direction rows: purpose, time windows, gaze and camera for each line.
const d=a.direction(example,ep.studio,ep)
assert.equal(d.length,example.lines.length)
assert.ok(d[0].purpose.includes('장소 소개')&&d[0].purpose.includes('동작 run'))
assert.equal(d[1].gaze.speaker,'모찌');assert.equal(d[1].gaze.listeners,'부장')
assert.ok(d[6].gaze.inner)
assert.ok(d.every(r=>r.time.shot[1]>r.time.shot[0]&&r.camera))

// Failures are placed on lines; camera failures step direction then distance; manual and action cameras stay.
const fake=(checks,extra={})=>({checks:{faces:true,speakerVisible:true,subject:true,focus:true,...checks},camera:[],faces:[],runs:[],handoffs:[],bites:[],plan:ep.studio,...extra})
const face=line=>({line,f:line*30,insert:false,face:{who:'mochi',state:'cut'},speaker:{onFrame:true,blocked:false,back:false}})
const f6=a.failures(fake({faces:false},{camera:[face(6)]}),ep)
assert.deepEqual(f6.map(x=>[x.check,x.line]),[['faces',6]])
const mode6=ep.studio.lines[5].camera.mode
const r1=a.adjust(example,ep.studio,f6,[])
assert.equal(r1.changes.length,1);assert.equal(r1.changes[0].to,a.LADDER[mode6][0]);assert.match(r1.changes[0].why,/방향/)
assert.equal(example.lines[5].framing,undefined,'the original script is not changed')
const r2=a.adjust(r1.script,ep.studio,f6,[r1.changes])
assert.equal(r2.changes[0].to,a.LADDER[mode6][1]);assert.match(r2.changes[0].why,/거리/)
// Camera shake on an automatic line takes the same ladder; a lone push steps back (no other direction).
const shake=a.failures(fake({cameraSteady:false},{cameraSteady:{metres:.0616,frame:Math.round(ep.shots[7].start*30)+3,frames:120}}),ep)
assert.deepEqual(shake.map(x=>[x.check,x.line]),[['cameraSteady',8]])
const s8=a.adjust(example,ep.studio,shake,[])
assert.equal(s8.changes[0].to,a.LADDER[ep.studio.lines[7].camera.mode][0])
assert.deepEqual(a.LADDER.push,['knee','wide']);assert.match(a.adjust(example,{...ep.studio,lines:ep.studio.lines.map((r,i)=>i===7?{...r,camera:{...r.camera,mode:'push'}}:r)},shake,[]).changes[0].why,/거리/)
const r3=a.adjust(r2.script,ep.studio,f6,[r1.changes,r2.changes])
assert.equal(r3.changes.length,0);assert.match(r3.stops[0].why,/2번 수정|모두 시도/)
// Handoff line uses the action camera: no framing is added.
const f2=a.failures(fake({faces:false},{camera:[face(2)]}),ep)
const r4=a.adjust(example,ep.studio,f2,[])
assert.equal(r4.changes.length,0);assert.match(r4.stops[0].why,/동작용 구도/)
// A framing the script set is not replaced.
const user=edit(example,5,{framing:'bust'})
assert.match(a.adjust(user,plan(user).studio,f6,[]).stops[0].why,/수동 설정/)
// Run slip: body-type braking unless the script set weightShift; handoff failure: no rule, stop.
const slip=a.failures(fake({locomotion:false},{runs:[{who:'mochi',kind:'run',pass:false,footSlip:.008,endMiss:0,slipFrame:20}]}),ep)
assert.equal(slip[0].line,1)
assert.equal(a.adjust(example,ep.studio,slip,[]).changes[0].field,'weightShift')
assert.match(a.adjust({...example,weightShift:false},ep.studio,slip,[]).stops[0].why,/weightShift/)
const hand=a.failures(fake({handoff:false},{handoffs:[{id:ep.studio.lines[1].actions[0].id,pass:false,headShown:3}]}),ep)
assert.deepEqual(hand.map(x=>[x.check,x.line]),[['handoff',2]])
assert.match(a.adjust(example,ep.studio,hand,[]).stops[0].why,/자동 조정 규칙이 없음/)
// A failing check with no place stops the retry for the whole script.
assert.equal(a.adjust(example,ep.studio,a.failures(fake({loudness:false}),ep),[]).stops[0].check,'loudness')
// Regression: a hand action in one scene and a scene of three or more used to crash the planner (people() scope).
const crowd={...example,lines:[...example.lines,{who:'콩이',text:'다들 모였네요!',set:'copy_room'},{who:'단비',text:'네, 모였어요.'},{who:'박 과장',text:'시작하죠.'}]}
assert.ok(plan(crowd).studio.scenes.some(x=>x.cast.length>2))
// V12.0 desk handoff: a short giver lays the papers on a standing table; the tall receiver bows to pick them up.
{
 const give=require('../../docs/V12.0-평가대본/2-결재.json'),e=plan(give)
 const it=e.interactions.find(x=>x.type==='handoff')
 assert.ok(it&&it.desk&&it.giver==='mochi'&&it.receiver==='bear','desk handoff planned')
 assert.ok(e.shots.every(s=>s.props?.some(p=>p.type==='side_table')),'table in every shot of the scene')
 assert.equal(a.missing(give,e.studio).length,0)
 // The papers go over as the navy approval board, held up standing (bow at most 14 degrees) in front of the chest.
 assert.equal(it.prop,'folder');assert.ok(it.deskHold&&it.holdPitch<=-.785&&interaction.receiverLean(it,1)<=14,'standing hold')
 // The receiver's front orbit only on shots whose subject is the receiver; the giver's shots keep the usual camera.
 const mine=e.shots.filter(s=>it.shots.includes(s.id))
 assert.ok(mine.some(s=>s.director?.subject==='bear')&&mine.filter(s=>s.director?.subject==='bear').every(s=>s.director.orbit===30),'front orbit for the receiver')
 assert.ok(mine.some(s=>s.director?.subject==='mochi')&&mine.filter(s=>s.director?.subject==='mochi').every(s=>s.director.orbit==null),'no orbit on mochi')
 // The step back keeps the giver's planned facing (the locomotion yaw is path heading + face).
 // The receiver waits a step back and walks up after the giver has stepped away; it ends at the planned pick place.
 const walk=Object.values(e.locomotion).find(t=>t.who==='bear'),giverStep=Object.values(e.locomotion).find(t=>t.who==='mochi')
 assert.ok(walk.keys[1][0]>=giverStep.keys[2][0]-1e-9&&walk.keys[2][0]<=it.times.reach+1e-9,'walk after the step, before the reach')
 // Standing up with the board it turns in place toward the lens (60 degrees here: yaw 90 to 30), after the settle.
 assert.deepEqual(walk.face.at(-1)[1],-60);assert.ok(walk.face.at(-2)[0]>=it.times.settle-1e-9&&it.turn.degrees===-60)
 const [,step]=Object.entries(e.locomotion).find(([,t])=>t.who==='mochi'),[[x0,z0],[x1,z1]]=step.path
 const yaw=Math.atan2(x1-x0,z1-z0)*180/Math.PI+step.face[0][1],plannedYaw=e.studio.scenes[0].staging.mochi[2]
 assert.ok(Math.abs(((yaw-plannedYaw)%360+540)%360-180)<.01,'facing '+yaw+' vs '+plannedYaw)
 const hand=JSON.parse(JSON.stringify(give));hand.lines.forEach(l=>{if(l.action?.type==='handoff')l.action.via='hand'})
 assert.match(a.missing(hand,plan(hand).studio)[0].why,/via "hand"/)
}
// A camera jump inside a listener reaction cut: switch that line to V11.6 moments (slow push-in), not its framing.
{
 const ep={shots:[{start:0,dur:2},{start:2,dur:3,reaction:{start:3,end:3.5,who:'bear'}}]}
 const f=a.failures({checks:{cameraSteady:false},cameraSteady:{metres:.17,frame:95}},ep)
 assert.equal(f[0].line,2);assert.equal(f[0].reactionCut,true)
 const s=require('../../docs/V12.0-평가대본/2-결재.json'),p=plan(s)
 const r=a.adjust(s,p.studio,[{...f[0],line:5}])
 assert.equal(r.changes[0].field,'moments');assert.equal(r.script.lines[4].moments,true)
 assert.match(a.adjust(edit(s,4,{moments:false}),p.studio,[{...f[0],line:5}]).stops[0].why,/moments/)
 assert.equal(a.failures({checks:{cameraSteady:false},cameraSteady:{metres:.17,frame:70}},ep)[0].reactionCut,undefined)
}
console.log('PASS V12.0 director')
