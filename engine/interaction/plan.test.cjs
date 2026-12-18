// Tests for engine/interaction/plan.cjs (V9 Beta): validation, ownership phases, continuity of the prop path,
// release dip, reach planning for different bodies, look order and chewing. Plain Node, no browser.
const assert=require('node:assert/strict')
const P=require('./plan.cjs')
const shots=[{id:'s1',players:[{who:'mochi'},{who:'bear'},{who:'fox'}]}]
const bag={id:'bag',type:'handoff',prop:'chicken_bag',giver:'bear',receiver:'mochi',
 grips:{giver:[{hand:'left',at:'handle'}],receiver:[{hand:'right',at:'bottom'},{hand:'left',at:'left'}]},
 times:{offer:1,present:2,reach:2.2,contact:3,release:3.5,settle:4.5}}
let n=0
const test=(name,fn)=>{fn();n++;console.log('ok',name)}

test('valid handoff passes and gets defaults',()=>{
 const [it]=P.validate([bag],shots)
 assert.equal(it.retract,4.2);assert.equal(it.drop,.05)
})
test('shared hold under 0.2 s is refused',()=>{
 assert.throws(()=>P.validate([{...bag,times:{...bag.times,release:3.15}}],shots),/0.2 s/)
})
test('two hands on one attach point are refused',()=>{
 assert.throws(()=>P.validate([{...bag,grips:{...bag.grips,receiver:[{hand:'right',at:'handle'},{hand:'left',at:'left'}]}}],shots),/own attach point/)
})
test('unknown actor, prop, hand and order are refused',()=>{
 assert.throws(()=>P.validate([{...bag,giver:'otter'}],shots),/unknown actor|no reach/)
 assert.throws(()=>P.validate([{...bag,prop:'sofa'}],shots),/unknown prop/)
 assert.throws(()=>P.validate([{...bag,grips:{...bag.grips,giver:[{hand:'middle',at:'handle'}]}}],shots),/left or right/)
 assert.throws(()=>P.validate([{...bag,times:{...bag.times,contact:1.5}}],shots),/times must run/)
})
test('owner goes giver -> shared -> receiver at contact and release',()=>{
 const [it]=P.validate([bag],shots)
 assert.equal(P.phase(it,2.99).owner,'giver');assert.equal(P.phase(it,3).owner,'shared')
 assert.equal(P.phase(it,3.49).owner,'shared');assert.equal(P.phase(it,3.5).owner,'receiver')
 assert.equal(P.phase(it,3).receiver,1);assert.equal(P.phase(it,2.2).receiver,0)
 assert.equal(P.phase(it,3.55).giver,1);assert.equal(P.phase(it,4.3).giver,0)
})
test('prop path is continuous (no jump at either change of owner)',()=>{
 const [it]=P.validate([bag],shots)
 // Carried at the giver's side, as the stage does (the resting palm of the giving hand).
 const rec={x:0,z:0,yaw:30},giv={...P.placeGiver(it,rec,{gap:-.15}).place},carry={p:P.toWorld(giv,[.75,.95,.15]),yaw:giv.yaw,pitch:0}
 let prev=P.propPose(it,0,giv,rec,carry),worst=0,worstAt=0
 for(let f=1;f<=180;f++){
  const t=f/30,q=P.propPose(it,t,giv,rec,carry)
  const d=Math.hypot(...q.p.map((v,i)=>v-prev.p[i]))
  if(d>worst){worst=d;worstAt=t}
  prev=q
 }
 // The largest step per frame anywhere stays below 6 cm (the release dip is the fastest part).
 assert.ok(worst<.06,'largest step '+worst+' at '+worstAt)
 for(const t of [3,3.5]){
  const a=P.propPose(it,t-1/30,giv,rec,carry),b=P.propPose(it,t,giv,rec,carry),c=P.propPose(it,t+1/30,giv,rec,carry)
  const d1=Math.hypot(...b.p.map((v,i)=>v-a.p[i])),d2=Math.hypot(...c.p.map((v,i)=>v-b.p[i]))
  assert.ok(d1<.05&&d2<.05,'switch at '+t+': '+d1+' '+d2)
  assert.ok(Math.abs(b.yaw-a.yaw)<1e-9&&Math.abs(b.pitch-a.pitch)<.02)
 }
})
test('release dip goes down then comes back',()=>{
 const [it]=P.validate([bag],shots)
 assert.equal(P.sag(it,0),0)
 const low=Math.min(...Array.from({length:30},(_,i)=>P.sag(it,i/60)))
 assert.ok(low<-.03&&low>-.1,'dip '+low)
 assert.ok(Math.abs(P.sag(it,1.5))<.002)
})
test('planner keeps every hand within reach and the bodies apart (mochi, fox)',()=>{
 for(const receiver of ['mochi','fox']){
  const [it]=P.validate([{...bag,receiver,grips:{...bag.grips,receiver:[{hand:'right',at:'right'},{hand:'left',at:'left'}]}}],shots)
  const place={x:2,z:-1,yaw:-40},g=P.placeGiver(it,place,{comfort:.85,gap:-.15})
  assert.ok(g.reach<=1.001,'giver reach '+g.reach)
  assert.ok(g.apart>=.06)
  const lean=P.receiverLean(it,0)
  assert.ok(lean>=0&&lean<14,receiver+' lean '+lean)
 }
})
test('planner turns the giver side-on only when allowed (maxTurn)',()=>{
 const [it]=P.validate([bag],shots),place={x:0,z:0,yaw:0}
 const turn=g=>Math.abs(((g.place.yaw-place.yaw-180-g.bearing)%360+540)%360-180)
 const square=P.placeGiver(it,place,{comfort:.85,gap:-.15}),side=P.placeGiver(it,place,{comfort:.85,gap:0,maxTurn:90})
 assert.ok(turn(square)<=60+1e-9,'square '+turn(square))
 assert.ok(turn(side)>60&&turn(side)<=90+1e-9,'side '+turn(side))
 assert.ok(side.reach<=1.001)
 assert.throws(()=>P.placeGiver(it,place,{comfort:.85,gap:0}),/No place/)
})
test('hold point clears the torso of the receiver',()=>{
 const [it]=P.validate([bag],shots)
 const c=P.holdPoint(it,0),d=P.PROPS.chicken_bag.size[2]
 for(const fx of [-.5,0,.5])for(const fy of [-.5,0,.5])assert.ok(c[2]-d/2>P.torsoFront('mochi',fx*.26,c[1]+fy*.23))
})
test('shoulder sweep preserves shoulder radius and reduces the required lean',()=>{
 const [it]=P.validate([{...bag,shoulderSweep:19,holdOffset:-.105,
  grips:{...bag.grips,receiver:[{hand:'right',at:'bottomCorner'},{hand:'left',at:'lowerSide'}]}}],shots)
 for(const hand of ['left','right']){
  const [x,y,z]=P.shoulder(it.receiver,hand,0,it.shoulderSweep)
  assert.ok(Math.abs(Math.hypot(x,z)-P.BODY[it.receiver].shoulder[0])<1e-9)
  assert.ok(z>0&&y===P.BODY[it.receiver].shoulder[1])
 }
 assert.ok(P.receiverLean(it)<P.receiverLean({...it,shoulderSweep:0}))
 assert.ok(Math.abs(P.holdPoint(it)[1]-P.holdPoint(bag)[1]-it.holdOffset)<1e-9)
 assert.throws(()=>P.validate([{...it,shoulderSweep:90}],shots),/sweep/)
 assert.throws(()=>P.validate([{...it,holdOffset:NaN}],shots),/height/)
})
test('look: eyes start before head, head before torso',()=>{
 const [it]=P.validate([{type:'look',who:'mochi',keys:[[0,'bear'],[1,'bag']]},bag],shots)
 const at=t=>P.lookBlend(it,t)
 // A layer moves toward the new target once its 'to' is the new target and its weight is above 0.
 const moving=(l,t)=>at(t)[l].to==='bag'&&at(t)[l].w>0
 assert.ok(moving('eyes',1.05)&&!moving('head',1.05)&&!moving('torso',1.05))
 assert.ok(moving('head',1.15)&&!moving('torso',1.15))
 assert.ok(moving('torso',1.25))
 assert.equal(at(2).eyes.to,'bag');assert.equal(at(2).head.from,'bear')
})
test('chew alternates cheeks and stays still outside its window',()=>{
 const [it]=P.validate([{type:'eat',who:'mochi',food:'drumstick',hand:'right',times:{lift:0,bite:1,away:1.5},chew:[1.2,3]}],shots)
 assert.deepEqual(P.chew(it,1.1),{jaw:0,side:0,on:0})
 let flips=0,prev=0
 for(let f=36;f<90;f++){const s=P.chew(it,f/30).side;if(Math.abs(s)>.05&&Math.sign(s)!==Math.sign(prev)&&prev!==0)flips++;if(Math.abs(s)>.05)prev=s}
 assert.ok(flips>=3,'flips '+flips)
})
test('look targets must be actors or handoff ids',()=>{
 assert.throws(()=>P.validate([{type:'look',who:'mochi',keys:[[0,'meal']]}],shots),/handoff id/)
})
test('desk handoff: layout for a short giver, rest on the table, bow then stand',()=>{
 const d=P.placeDesk('mochi','bear','folder',{rx:0,rz:0,side:1})
 assert.ok(d&&d.deskLean>14&&d.deskLean<=P.DESK.maxLean,'lean '+d?.deskLean)
 assert.ok(d.giver.x>d.table.x&&d.table.x>0,'giver right of the table, table right of the receiver')
 // Only the approval board goes over a table: EP.10's papers and the bag do not.
 assert.equal(P.placeDesk('mochi','bear','chicken_bag'),null);assert.equal(P.placeDesk('mochi','bear','papers'),null)
 assert.deepEqual(P.PROPS.papers.size,[.32,.03,.4])
 // The board (about 0.5 x 0.6 m) lies within the table top.
 const [bw,,bd]=P.PROPS.folder.size;assert.ok(bw>=.48&&bd>=.58,'board size')
 for(const fx of [-1,1])for(const fz of [-1,1]){const q=P.toWorld({x:d.spot[0],z:d.spot[2],yaw:d.yaw},[fx*bw/2,0,fz*bd/2])
  assert.ok(Math.abs(q[0]-d.table.x)<=P.DESK.half&&Math.abs(q[2]-d.table.z)<=P.DESK.half,'corner on the table')}
 const times={offer:0,present:.9,place:1.55,release:1.85,reach:3.1,contact:3.9,settle:4.9}
 const [it]=P.validate([{id:'d',type:'handoff',prop:'folder',giver:'mochi',receiver:'bear',grips:d.grips,desk:{p:d.spot,yaw:d.yaw},deskLean:d.deskLean,deskHold:d.deskHold,holdPitch:d.holdPitch,times}],shots)
 assert.equal(P.phase(it,1).owner,'giver');assert.equal(P.phase(it,2.5).owner,'desk');assert.equal(P.phase(it,4).owner,'receiver')
 // Held up standing: at most 14 degrees of bow, tilted up (more than 45 degrees), 6 cm off belly and fur, clear of the head.
 assert.equal(P.receiverLean(it,0),d.deskLean);assert.ok(P.receiverLean(it,1)<=14,'hold lean '+P.receiverLean(it,1))
 assert.ok(d.holdPitch<=-.785,'tilt '+d.holdPitch);assert.ok(d.hold.clear>=.06&&d.hold.head>=.03,JSON.stringify(d.hold))
 const hold=P.holdDesk('bear','folder');assert.deepEqual(hold.p,d.deskHold)
 // The planned clearance is the real one: back face points of the tilted board, in the bowed body.
 const a=P.receiverLean(it,1)*Math.PI/180,b=P.BODY.bear,[,h]=P.PROPS.folder.size
 for(const fx of [-1,0,1])for(const fz of [-1,0,1]){const e=fz*bd/2,y=d.deskHold[1]+h/2*Math.cos(d.holdPitch)-e*Math.sin(d.holdPitch),z=d.deskHold[2]+h/2*Math.sin(d.holdPitch)+e*Math.cos(d.holdPitch)
  const yy=b.hip+(y-b.hip)*Math.cos(a)+z*Math.sin(a),zz=-(y-b.hip)*Math.sin(a)+z*Math.cos(a)
  assert.ok(zz-P.torsoFront('bear',fx*bw/2,yy)>=.06-1e-9,'belly gap at '+fx+','+fz)}
 // Every giver and receiver pair of mochi, fox and bear has a desk layout, both sides.
 for(const [g,r] of [['mochi','bear'],['fox','bear'],['mochi','fox'],['bear','fox'],['fox','mochi'],['bear','mochi']])for(const side of [-1,1]){
  const x=P.placeDesk(g,r,'folder',{side});assert.ok(x&&x.hold.lean<=14&&x.holdPitch<=-.785,g+'->'+r+' '+side)}
 const carry={p:[d.giver.x,.6,d.giver.z],yaw:d.yaw,pitch:0}
 // The giver already holds the board flat over the table edge at the start (not lifted up from the hip through the top).
 const first=P.propPose(it,0,d.giver,d.receiver,carry).p;assert.ok(first[1]>d.spot[1]&&first[1]-d.spot[1]<.05,'over the top '+first)
 assert.deepEqual(P.propPose(it,.5,d.giver,d.receiver,carry).p,first)
 for(const t of [1.6,2,2.5,3.5])assert.deepEqual(P.propPose(it,t,d.giver,d.receiver,carry).p.map(v=>+v.toFixed(6)),d.spot.map(v=>+v.toFixed(6)))
 const ready=P.phase(it,3.6)
 assert.ok(ready.ready===1&&ready.grasp<.6,'raise paws before grasping')
 assert.equal(P.phase(it,times.contact).grasp,1)
 for(let i=0;i<=60;i++){
  const t=times.place+(times.contact+.14-times.place)*i/60
  assert.deepEqual(P.propPose(it,t,d.giver,d.receiver,carry).p,d.spot)
 }
 const lift=P.propPose(it,times.contact+.32,d.giver,d.receiver,carry)
 assert.ok(lift.p[1]>d.spot[1]&&Math.abs(lift.pitch)<.03,'lift clear before tilting')
 const end=P.propPose(it,5,d.giver,d.receiver,carry).p
 assert.ok(Math.hypot(...end.map((v,i)=>v-P.toWorld(d.receiver,P.holdPoint(it,1))[i]))<1e-9)
 assert.throws(()=>P.validate([{...it,id:'e',times:{...times,reach:1.7}}],shots),/desk times/)
})
console.log(n+' interaction plan tests passed')
