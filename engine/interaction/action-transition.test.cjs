const assert=require('node:assert/strict')
const {compile,state}=require('../timeline.cjs')
const {sample}=require('../animation/action-transition.cjs')

const actors=[
 {who:'mochi',locomotion:'walk',keys:[[0,{pose:'stand'}]]},
 {who:'bear',keys:[[0,{x:-2,z:0,yaw:25,pose:'stand'}]]}
]
const shot={id:'office',set:'office_day',start:0,dur:8,actors}
const track={who:'mochi',walk:true,path:[[0,0],[4,0]],keys:[[0,0],[4,0],[4.6,.35],[7.8,4]],face:[[0,-90],[4,-90],[4.6,0]]}
const stick={who:'mochi',type:'stick',hand:'left',text:'18:00',t0:1,t1:2.9,times:{contact:1.8,release:2.3},
 slot:{p:[.6,1.2,.4],n:[0,0,1],rot:0,yaw:0}}
const phone={who:'mochi',type:'phone',t0:.4,t1:2.9}
const compileShot=(interactions,overrides={},walking=track,scene=shot)=>compile({
 fps:30,size:[360,640],design:'v4',gazeActing:true,shots:[scene],locomotion:{walk:walking},interactions,...overrides
}).shots[0]

const scene=compileShot([stick]),link=scene.players[0].actionTransition
assert.equal(link.type,'stick')
assert.equal(link.start,4)
assert.equal(sample(link,stick.times.release),null)
assert.ok(sample(link,stick.t1).clock>.9)
assert.ok(sample(link,3.45).eyes>0)
assert.equal(sample(link,3.45).head,0)
assert.ok(sample(link,3.55).head>0)
assert.equal(sample(link,3.55).body,0)
assert.ok(sample(link,4).arm>0)
for(const key of ['arm','clock','eyes','head','body'])assert.equal(sample(link,4.49)[key],0)
for(const t of [stick.t1,4,4.48]){
 const a=sample(link,t-1e-6),b=sample(link,t+1e-6)
 for(const key of ['arm','clock','eyes','head','body'])assert.ok(Math.abs(a[key]-b[key])<1e-4)
}
assert.ok(!scene.players[1].actionTransition)
const withPartner=compileShot([phone])
assert.equal(withPartner.players[0].actionTransition.partner,'bear')
assert.ok(withPartner.interactions.some(a=>a.type==='look'&&a.keys[0][1]==='bear'))
assert.equal(sample(withPartner.players[0].actionTransition,3.05).lookEyes,1)
assert.equal(sample(withPartner.players[0].actionTransition,4).lookEyes,0)

const manual={type:'look',who:'mochi',keys:[[0,'bear']]}
const staged={...shot,actors:[{...actors[0],keys:[[0,{turn:15,gaze:.2,pose:'stand'}]]},actors[1]]}
const authored=compileShot([phone,manual],{},track,staged)
assert.deepEqual(authored.interactions.filter(i=>i.type==='look').map(i=>i.keys),[manual.keys])
assert.equal(authored.players[0].actionTransition.autoLook,false)
const rendered=state(authored,118,[]).project.actors[0]
assert.equal(rendered.manualTurn,true)
assert.equal(rendered.manualGaze,true)
assert.equal(rendered.actionTransition.head,0)
assert.equal(rendered.actionTransition.eyes,0)

assert.equal(compileShot([phone],{naturalMotion:false}).players[0].actionTransition,undefined)
assert.equal(compileShot([phone],{},{...track,walk:false}).players[0].actionTransition,undefined)
assert.equal(compileShot([{...phone,t0:0,t1:1.6}]).players[0].actionTransition,undefined)
assert.equal(compileShot([phone,{...phone,type:'drink',t0:3,t1:4}]).players[0].actionTransition,undefined)
console.log('PASS hand-to-walk continuity, delayed layers, conflicting action and manual priority')
