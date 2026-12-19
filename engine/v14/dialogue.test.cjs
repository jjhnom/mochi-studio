const assert=require('node:assert/strict')
const {prepare}=require('./dialogue.cjs')
const {direct}=require('../production/direct.cjs')
const {compile}=require('../timeline.cjs')
const {sample}=require('../animation/director.cjs')
function plan(n){
 const names=['상무','박 과장','단비','콩이','모찌','부장'].slice(0,n)
 const lines=names.map((who,i)=>({who,text:'회의 시작할까요?',duration:3,...i===0?{set:'office_day'}:{}}))
 return direct({title:'회의',episode:156,seconds:30,studioVersion:10,seed:321,gazeActing:true,lines},lines)
}
for(let n=2;n<=6;n++){
 const raw=plan(n),copy=structuredClone(raw),ep=prepare(copy),scene=ep.studio.scenes[0]
 const old=raw.studio.scenes[0].staging
 assert.deepEqual(scene.dialogue145.original,old)
 for(const a of scene.cast)for(const b of scene.cast)if(a!==b){
  const dist=x=>Math.hypot(x[a][0]-x[b][0],x[a][1]-x[b][1])
  assert.ok(dist(scene.staging)>dist(old)*1.2)
 }
 const fresh=structuredClone(ep)
 assert.deepEqual(prepare(ep),fresh)
 const shot=compile(ep).shots[0]
 assert.equal(shot.director.dialogueCast,n)
 if(shot.reaction){
  const cut=sample(shot.director,.5,shot.reaction.start)
  assert.equal(cut.subject,shot.reaction.who)
  assert.equal(cut.dialogueCast,n)
 }
 assert.deepEqual(ep.voices,raw.voices)
 for(const change of [
  e=>e.shots[0].camera={keys:[[0,{x:1}]]},
  e=>e.shots[0].actors[1].keys[0][1].x+=.1,
  e=>e.shots[0].actors[0].manualTurn=true,
  e=>e.shots[0].props=[{type:'desk'}],
  e=>e.interactions=[{type:'hug'}],
  e=>e.interactions=[{type:'look',automatic:false}],
  e=>delete e.shots[0].director
 ]){
  const blocked=structuredClone(raw)
  change(blocked)
  const snapshot=structuredClone(blocked)
  assert.deepEqual(prepare(blocked),snapshot)
 }
}
console.log('V14.5 spacing, reaction cuts, authored blocking and dialogue preservation OK')
