const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {bearing,sample}=require('./director.cjs')
const pair=[{who:'mochi',keys:[[0,{x:1,z:0}]]},{who:'bear',keys:[[0,{x:-1,z:0}]]}]
function make(actors=pair,camera,extra={}){
 return compile({fps:30,size:[540,960],director:true,shots:[{id:'a',set:'office_day',start:0,dur:2,actors,camera}],...extra}).shots[0]
}
const frame=(s,f)=>state(s,f,[]).project.camera
assert.equal(make().director.mode,'pair')
assert.equal(make([pair[0]]).director.mode,'push')
assert.equal(make([{...pair[0],emotion:'당황'}]).director.mode,'reaction')
assert.equal(make([{who:'mochi',keys:[[0,{x:1}],[1,{x:2}]]}]).director.mode,'track')
assert.equal(make(pair,undefined,{director:false}).director,undefined)
const locked=make(pair,{keys:[[0,{orbit:33,dist:4}]]})
assert.equal(frame(locked,30).director,undefined)
assert.equal(frame(locked,30).orbit,33)
const shot=make(pair,{director:{mode:'shoulder',subject:'mochi',rack:{from:'bear',to:'mochi',start:.2,end:1.2}}})
assert.equal(frame(shot,0).director.pull,0)
assert.ok(Math.abs(frame(shot,21).director.pull-.5)<1e-9)
assert.equal(frame(shot,58).director.pull,1)
assert.deepEqual(frame(shot,12),frame(make(pair,{director:{mode:'shoulder',subject:'mochi',rack:{from:'bear',to:'mochi',start:.2,end:1.2}}}),12))
assert.throws(()=>make(pair,{director:{subject:'missing'}}),/unknown subject/)
assert.throws(()=>make(pair,{director:{rack:{from:'bear',to:'mochi',start:1,end:3}}}),/invalid rack/)
assert.throws(()=>make([pair[0]],{director:{mode:'pair'}}),/two distinct/)
assert.throws(()=>make(pair,{director:{margin:.6}}),/invalid lens/)
const cut={...shot.director,cut:{who:'bear',start:.5,end:1}}
assert.equal(sample(cut,.5,.5).subject,'bear')
assert.equal(sample(cut,1,1).subject,'mochi')
for(const side of [-1,1]){
 for(const [dx,dz] of [[2,0],[0,2],[-.3,2],[3,-2]]){
  const half=angle=>Math.sign(dx*Math.cos(angle*Math.PI/180)-dz*Math.sin(angle*Math.PI/180))
  assert.equal(half(bearing(dx,dz,side)),half(bearing(-dx,-dz,side)))
 }
}
const prop=make(pair,{director:{mode:'insert',subject:'meal'}},{interactions:[{type:'eat',who:'mochi',food:'drumstick',id:'meal',hand:'right',times:{lift:.1,bite:.8,away:1.3},chew:[1,1.9]}]})
assert.equal(prop.director.subject,'meal')
console.log('PASS V9.3 framing, manual priority, 180-degree rule, reaction cut, focus pull and seek')
