const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {gust}=require('./fabric.cjs')
const windKeys=[[0,0],[.5,1],[1,1],[1.35,-1],[1.7,0]]
const shot=(start,dur,actor={},extra={})=>({id:'room'+start,start,dur,set:'office_day',...extra,
 actors:[{who:'mochi',keys:[[0,{x:0,z:0}]],...actor}]})
const script=(shots,options={})=>({fps:30,size:[540,960],seed:96,design:'v4',physics:true,shots,...options})
const sample=(p,f)=>state(p.shots.find(s=>s.end>f),f,[]).project.actors[0]
const get=(p,f)=>sample(p,f).fabric
assert.equal(gust(windKeys,.25,0),.5)
assert.equal(gust(windKeys,1.35,0),-1)
const ep=script([shot(0,4,{windKeys})])
const p=compile(ep),old=compile({...ep,fabric:false})
assert.equal(get(old,30),undefined)
assert.equal(get(compile(script([shot(0,1)])),0),undefined)
assert.ok(get(p,26).fur>.5&&get(p,41).fur<-.4)
assert.ok(Math.abs(get(p,8).fur)>Math.abs(get(p,8).hem))
assert.ok(Math.abs(get(p,53).badge)>Math.abs(get(p,53).fur))
for(const key of ['hem','cuff','lift','badge','drag','fur','fluff']){
 assert.ok(Math.abs(get(p,119)[key])<.01,key+' did not settle')
 for(let i=0;i<120;i++)assert.ok(Math.abs(get(p,i)[key])<=1)
}
const again=compile(ep)
for(let f=119;f>=0;f--){
 const {fabric,...rest}=sample(p,f)
 assert.deepEqual(fabric,get(again,f))
 const {fabric:_,...plain}=sample(old,f)
 assert.deepEqual(rest,plain,'fabric must not change the rig, visemes or primary acting')
}
const make=resetFabric=>compile(script([shot(0,1,{wind:1}),shot(1,1,{resetFabric,keys:[[0,{x:5,z:-4}]]})],{fabric:true}))
assert.ok(get(make(false),30).hem>.3)
assert.equal(get(make(true),30).hem,0)
const move=compile(script([shot(0,3,{keys:[[0,{x:0}],[1,{x:1.5}],[2,{x:1.5}]]})],{fabric:true}))
assert.ok(get(move,23).hem<-.2)
assert.ok(Math.abs(get(move,87).hem)<.01)
for(const k of [[[0,2]],[[1,.5],[1,0]],[[NaN,0]],[[5,0]]])assert.throws(()=>compile(script([shot(0,2,{windKeys:k})])),/windKeys/)
console.log('PASS V9.6 wind direction, lag, damping, inertia, cuts, deterministic seek and legacy pose parity')
