// V9 Beta: actors handing one prop to each other, eating, looking, tears (engine/interaction).
// This file is plain math shared by the timeline (validation), the browser (poses) and Node tests. It never touches the
// rig: hands reach their targets in the browser by solving the real arm (reach.js), and the review measures the result.
//
// Units: metres, seconds of episode time, degrees for config angles. Actor frame: +z is where the actor faces, +x its
// left. A prop frame: +z its front, +x its left seen from behind (the carrier's left), +y up. A handed prop turns with
// the receiver: its frame matches the receiver's, so the receiver's left hand takes the prop's left. papers: far is the
// edge toward the giver.
const daily=require('./daily.cjs')
const attention=require('../animation/attention.cjs')
const {sin,cos,atan2,hypot,PI,max,min,abs,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const smoother=x=>{x=clamp(x);return x*x*x*(x*(6*x-15)+10)}
const rad=PI/180
const r3=x=>Math.round(x*1000)/1000

// Planning model of each body on the v4 doll rig (world metres with the root scale, actor at the origin facing +z):
// shoulder centre (left side) and reach to the paw centre, measured by solving the real arm; paw half size; hip height
// (lean pivot); the torso as the two ellipsoids the shirt is drawn from ([centre],[radii], from the doll build table);
// mouth, head centre and head radius (round head plus what sticks out of it: the fox's snout). The browser solves the real arm: this only chooses where things go and checks they can.
const BODY={
 kongi:{shoulder:[.342,.839,0],reach:.365,paw:.08,hip:.391,torso:[[[0,.604,.014],[.390,.340,.330]],[[0,.801,0],[.322,.226,.268]]],mouth:[0,1.192,.552],head:[0,1.41,.028],headR:.58},
 otter:{shoulder:[.364,.936,0],reach:.402,paw:.088,hip:.461,torso:[[[0,.688,.016],[.405,.374,.330]],[[0,.905,0],[.334,.248,.267]]],mouth:[0,1.35,.621],head:[0,1.55,.031],headR:.64},
 turtle:{shoulder:[.556,1.164,0],reach:.512,paw:.112,hip:.555,torso:[[[0,.847,.02],[.623,.476,.526]],[[0,1.123,0],[.515,.316,.426]]],mouth:[0,1.683,.788],head:[0,1.947,.039],headR:.81},
 mochi:{shoulder:[.411,1.099,0],reach:.475,paw:.1,hip:.544,torso:[[[0,.811,.018],[.455,.425,.37]],[[0,1.057,0],[.376,.282,.3]]],mouth:[0,1.545,.686],head:[0,1.823,.035],headR:.72},
 fox:{shoulder:[.432,1.182,0],reach:.49,paw:.105,hip:.6,torso:[[[0,.879,.019],[.478,.446,.389]],[[0,1.137,0],[.395,.296,.315]]],mouth:[0,1.649,.721],head:[0,1.942,.037],headR:.8},
 bear:{shoulder:[.691,1.512,0],reach:.72,paw:.14,hip:.802,torso:[[[0,1.149,.023],[.773,.553,.627]],[[0,1.469,0],[.639,.367,.508]]],mouth:[0,2.13,.845],head:[0,2.445,.046],headR:.9}
}
// Front of the torso (z) at a point (x, y) of the actor frame; -Infinity outside.
function torsoFront(who,x,y){
 let z=-Infinity
 for(const [[cx,cy,cz],[rx,ry,rz]] of BODY[who].torso){const k=1-((x-cx)/rx)**2-((y-cy)/ry)**2;if(k>0)z=max(z,cz+rz*sqrt(k))}
 return z
}
const halfWidth=who=>max(...BODY[who].torso.map(([,r])=>r[0]))
// Props: size [w,h,d] and attach points: p (prop frame), n (outward normal), grip. A grasp closes the paw around the
// point (the paw centre sits .35 of its size past it), a support rests the paw on the surface (8 mm press) and a pinch
// takes an edge half way into the paw.
const PROPS={
 chicken_bag:{size:[.26,.23,.13],attach:{
  handle:{p:[0,.27,0],n:[0,1,0],grip:'grasp'},
  bottom:{p:[-.095,-.115,-.015],n:[-.5,-.866,0],grip:'support'},
  left:{p:[.13,.005,-.02],n:[1,0,0],grip:'support'},
  bottomCorner:{p:[-.125,-.115,-.055],n:[-.707,-.707,0],grip:'support'},
  lowerSide:{p:[.13,-.045,-.05],n:[1,0,0],grip:'support'},
  right:{p:[-.13,.005,-.02],n:[-1,0,0],grip:'support'}}},
 papers:{size:[.32,.03,.4],attach:{
  far:{p:[0,0,.2],n:[0,0,1],grip:'pinch'},
  left:{p:[.16,0,-.06],n:[1,0,0],grip:'pinch'},
  right:{p:[-.16,0,-.06],n:[-1,0,0],grip:'pinch'}}},
 // V12.0 desk handoff: a navy approval board (결재판) with the report clipped on, big enough to show past a bear's
 // paws. The receiver takes it by the two side edges 3 cm from the near corners (left/right) and holds it up tilted; the
 // giver carries it by the far edge.
 folder:{size:[.5,.02,.6],attach:{
  far:{p:[0,0,.3],n:[0,0,1],grip:'pinch'},
  left:{p:[.25,0,-.27],n:[1,0,0],grip:'pinch'},
  right:{p:[-.25,0,-.27],n:[-1,0,0],grip:'pinch'}}},
 drumstick:{size:[.23,.65,.21],attach:{
  bone:{p:[0,.33,0],n:[0,1,0],grip:'grasp'},
  bite:{p:[0,-.07,.094],n:[0,-.6,.8],grip:'mouth'}}}
}
const GRIP={grasp:.35,support:1,pinch:.55}
const PRESS=.008
const HANDS={right:-1,left:1}
// Palm target: where the paw centre goes for an attach point, given the paw size along the normal.
function palmOffset(grip,extent){return grip==='support'?extent-PRESS:GRIP[grip]*extent}

// ---------------------------------------------------------------- validation (timeline)
function check(ok,msg){if(!ok)throw Error(msg)}
const num=x=>typeof x==='number'&&Number.isFinite(x)
function validate(list,shots){
 check(Array.isArray(list),'Expected interactions list')
 const ids=new Set(),out=[]
 const cast=new Set(shots.flatMap(s=>s.players.map(p=>p.who)))
 const actor=(who,what)=>{check(cast.has(who),what+': unknown actor '+who);check(BODY[who],what+': no reach data for '+who+' (engine/interaction/plan.cjs BODY)');return who}
 for(const [i,raw] of list.entries()){
  const it={...raw},what='Interaction '+(it.id??i)
  check(['handoff','look','eat','tear','pant','twitch',...daily.actions].includes(it.type),what+': unknown type '+it.type)
  if(it.id!=null){check(typeof it.id==='string'&&!ids.has(it.id),what+': duplicate id');ids.add(it.id)}
  if(it.shots!=null)check(Array.isArray(it.shots)&&it.shots.every(id=>shots.some(s=>s.id===id)),what+': unknown shot')
  if(daily.actions.includes(it.type))daily.validate(it,what,actor,shots)
  if(it.type==='handoff'){
   check(PROPS[it.prop]&&it.prop!=='drumstick',what+': unknown prop '+it.prop)
   actor(it.giver,what);actor(it.receiver,what);check(it.giver!==it.receiver,what+': giver and receiver are the same')
   const g=it.grips||{}
   check(Array.isArray(g.giver)&&g.giver.length>=1&&Array.isArray(g.receiver)&&g.receiver.length>=1,what+': grips need giver and receiver hands')
   for(const side of ['giver','receiver']){
    const used=new Set()
    for(const h of g[side]){
     check(HANDS[h.hand]&&!used.has(h.hand),what+': '+side+' hand must be left or right, once');used.add(h.hand)
     check(PROPS[it.prop].attach[h.at],what+': no attach point '+h.at+' on '+it.prop)
    }
   }
   const all=[...g.giver,...g.receiver].map(h=>h.at)
   check(new Set(all).size===all.length,what+': each hand needs its own attach point')
   const t=it.times||{}
   if(it.desk!=null){
    // V12.0 desk handoff: the giver lays the prop on a table and lets go, the receiver picks it up afterwards.
    for(const k of ['offer','present','place','release','reach','contact','settle'])check(num(t[k]),what+': times.'+k+' missing')
    check(t.offer<t.present&&t.present<t.place&&t.place<t.release&&t.release<t.reach&&t.reach<t.contact&&t.contact<t.settle,what+': desk times must run offer < present < place < release < reach < contact < settle')
    check(Array.isArray(it.desk.p)&&it.desk.p.length===3&&it.desk.p.every(num)&&num(it.desk.yaw),what+': desk needs p [x,y,z] and yaw')
    check(num(it.deskLean??0)&&(it.deskLean??0)>=0&&(it.deskLean??0)<=35,what+': deskLean is the receiver bow in degrees (0 to 35)')
    check(it.deskHold==null||Array.isArray(it.deskHold)&&it.deskHold.length===3&&it.deskHold.every(num),what+': deskHold is [x,y,z] in the receiver frame')
   }else{
   for(const k of ['offer','present','reach','contact','release','settle'])check(num(t[k]),what+': times.'+k+' missing')
   check(t.offer<t.present&&t.present<=t.contact&&t.reach<t.contact&&t.contact<t.release&&t.release<t.settle,what+': times must run offer < present <= contact, reach < contact < release < settle')
   check(t.reach>=t.offer+.3-1e-9,what+': times.reach must be at least 0.3 s after offer (the giver\'s reach fades in first)')
   check(t.release-t.contact>=.2-1e-9,what+': both actors must hold the prop for at least 0.2 s (contact to release)')
   }
   it.retract=t.retract??t.release+.7
   check(num(it.retract)&&it.retract>t.release+.15,what+': times.retract must follow release by more than 0.15 s')
   check(num(it.shoulderSweep??0)&&Math.abs(it.shoulderSweep??0)<=35,what+': invalid shoulder sweep')
   check(num(it.holdOffset??0),what+': invalid hold height')
   it.drop=it.drop??.05
   check(num(it.drop)&&it.drop>=0&&it.drop<=.15,what+': drop is the release dip in metres (0 to 0.15)')
  }
  if(it.type==='look'){
   // A look turns the eyes, head and torso only: any actor of the shot (no reach data needed).
   check(cast.has(it.who),what+': unknown actor '+it.who)
   check(Array.isArray(it.keys)&&it.keys.length&&it.keys.every(k=>Array.isArray(k)&&num(k[0])&&(typeof k[1]==='string'||Array.isArray(k[1])&&k[1].length===3&&k[1].every(num))),what+': keys are [time, target]')
   for(let j=1;j<it.keys.length;j++)check(it.keys[j][0]>it.keys[j-1][0],what+': key times must increase')
   it.lead=it.lead??{eyes:0,head:.08,torso:.2}
   it.span=it.span??{eyes:.12,head:.36,torso:.55}
   for(const k of attention.layers){check(num(it.lead[k])&&it.lead[k]>=0,what+': invalid look lead');check(num(it.span[k])&&it.span[k]>0,what+': invalid look span')}
   if(it.attention!=null){
    check(Array.isArray(it.attention)&&it.attention.length,what+': invalid attention events')
    for(const [j,e] of it.attention.entries()){
     check(e&&num(e.at)&&e.at>=0&&(!j||e.at>it.attention[j-1].at)&&(typeof e.target==='string'||Array.isArray(e.target)&&e.target.length===3&&e.target.every(num)),what+': invalid attention event')
     for(const k of attention.layers){check(num(e.lead?.[k])&&e.lead[k]>=0,what+': invalid attention lead');check(num(e.span?.[k])&&e.span[k]>0,what+': invalid attention span')}
    }
   }
  }
  if(it.type==='eat'){
   actor(it.who,what);check(it.food==='drumstick',what+': food must be drumstick')
   check(HANDS[it.hand],what+': hand must be left or right')
   const t=it.times||{}
   for(const k of ['lift','bite','away'])check(num(t[k]),what+': times.'+k+' missing')
   check(t.lift<t.bite&&t.bite<t.away,what+': times must run lift < bite < away')
   it.chew=it.chew??[t.bite+.15,t.away+1.6]
   check(it.chew.length===2&&it.chew.every(num)&&it.chew[0]<it.chew[1],what+': chew is [start, end]')
   it.rate=it.rate??2.6
   it.tolerance=it.tolerance??.015
  }
  if(it.type==='tear'||it.type==='pant'){actor(it.who,what);check(num(it.t0)&&num(it.t1)&&it.t0<it.t1,what+': t0 < t1')}
  if(it.type==='twitch'){actor(it.who,what);check(Array.isArray(it.times)&&it.times.every(num),what+': times list')}
  out.push(it)
 }
 for(const it of out)if(it.type==='look')for(const target of [...it.keys.map(k=>k[1]),...(it.attention??[]).map(e=>e.target)])if(typeof target==='string')check(cast.has(target)||out.some(o=>o.id===target&&o.type==='handoff'),'Look target '+target+' is neither an actor nor a handoff id (an eater looks at its food by itself)')
 return out
}

// ---------------------------------------------------------------- frames
// A placement {x,z,yaw (degrees)} maps actor-frame points to the world.
function toWorld(place,[x,y,z]){const a=place.yaw*rad,c=cos(a),s=sin(a);return [place.x+c*x+s*z,y,place.z-s*x+c*z]}
function toLocal(place,[x,y,z]){const a=place.yaw*rad,c=cos(a),s=sin(a),dx=x-place.x,dz=z-place.z;return [c*dx-s*dz,y,s*dx+c*dz]}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),scale=(a,k)=>a.map(v=>v*k),len=a=>hypot(...a)
const lerp=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
const norm=a=>{const l=len(a)||1;return a.map(v=>v/l)}
// Shoulder of a hand in the actor frame, moved by a forward lean (degrees, about the hip height).
function shoulder(who,hand,lean=0,sweep=0){
 const b=BODY[who],[sx,sy]=b.shoulder,a=lean*rad,h=sy-b.hip
 const z=sx*sin(sweep*rad)
 return [HANDS[hand]*sx*cos(sweep*rad),b.hip+h*cos(a)-z*sin(a),h*sin(a)+z*cos(a)]
}
// Attach point and its palm target in the world for a prop pose {p:[x,y,z], yaw (degrees), pitch (rad)}.
function attachWorld(prop,pose,name,extent=0){
 const a=PROPS[prop].attach[name],rot=v=>{
  // pitch about the prop x axis, then yaw about y
  const cp=cos(pose.pitch??0),sp=sin(pose.pitch??0)
  const y1=v[1]*cp-v[2]*sp,z1=v[1]*sp+v[2]*cp
  const c=cos(pose.yaw*rad),s=sin(pose.yaw*rad)
  return [c*v[0]+s*z1,y1,-s*v[0]+c*z1]
 }
 const p=add(pose.p,rot(a.p)),n=norm(rot(a.n))
 return {p,n,target:add(p,scale(n,palmOffset(a.grip,extent))),grip:a.grip}
}

// ---------------------------------------------------------------- handoff plan
// Where the receiver holds the prop: centred on the chest, back face just off the torso, at the height its hands reach
// comfortably. hug (0..1) pulls it in. Returned in the receiver frame.
function holdPoint(it,hug=0){
 // Desk handoff: held up in front of the chest (placeDesk deskHold, receiver frame, with holdPitch).
 if(it.deskHold)return it.deskHold.slice()
 const b=BODY[it.receiver],[w,h,d]=PROPS[it.prop].size,flat=it.prop==='papers'
 const y=(flat?b.shoulder[1]-.14:b.shoulder[1]+.03)+.02*hug+(it.holdOffset??0)
 // Back face clear of the torso over the whole back of the prop (a flat prop: its near half), plus a gap.
 let front=-Infinity
 for(const fx of [-.5,0,.5])for(const fy of flat?[0]:[-.5,0,.5])front=max(front,torsoFront(it.receiver,fx*w,y+fy*h))
 const z=front+(flat?.12:d/2)+.025-.015*hug
 return [0,y,z]
}
// Forward lean the receiver needs so every receiving palm target is within 96% of reach (planning model).
function receiverLean(it,hug=0){
 // Desk handoff: the bow the planner found for picking the prop up from the table (placeDesk).
 if(it.desk&&hug===0)return it.deskLean??0
 // A desk hold is planned with its tilt (holdPitch): the grips of a big board move a lot with it.
 const b=BODY[it.receiver],c=holdPoint(it,hug),pose={p:c,yaw:0,pitch:it.deskHold&&hug?it.holdPitch??0:0}
 const need=l=>max(...it.grips.receiver.map(g=>len(sub(attachWorld(it.prop,pose,g.at,b.paw).target,shoulder(it.receiver,g.hand,l,it.shoulderSweep)))/b.reach))
 // 4% margin: the planning model of the arm is a little optimistic next to the rig.
 if(need(0)<=.96)return 0
 let lo=0,hi=it.desk?DESK.maxLean:14
 for(let i=0;i<20;i++){const m=(lo+hi)/2;if(need(m)<=.96)hi=m;else lo=m}
 return hi
}
// The giver's place for a receiver place: the giver stands on a bearing (degrees, 0 = straight in front of the
// receiver, positive to the receiver's left) and faces so that the giving hand's palm target sits at `comfort` of its
// reach, in front of that shoulder, with the two torsos apart. Used by scene generators.
// bearing is the preferred direction (degrees off straight in front of the receiver); with big heads the giver may
// have to stand off to one side, so bearings up to `spread` away are tried at a cost.
function placeGiver(it,receiver,{bearing=0,comfort=.82,gap=.06,spread=40,maxTurn=60}={}){
 const pose=propPose0(it,receiver),g=it.grips.giver[0],gb=BODY[it.giver],rb=BODY[it.receiver]
 const target=attachWorld(it.prop,pose,g.at,gb.paw).target
 // The receiver leans forward to take the prop (receiverLean, about the hip): its head comes forward with it.
 const lean=receiverLean(it,0)*rad,[hx,hy,hz]=rb.head,hip=rb.hip
 const headLeaned=[hx,hip+(hy-hip)*cos(lean)-hz*sin(lean),hz*cos(lean)+(hy-hip)*sin(lean)]
 let best=null
 for(let off=-spread;off<=spread;off+=5)for(let turn=-maxTurn;turn<=maxTurn;turn+=2)for(let dist=.3;dist<=2.4;dist+=.01){
  const bear=bearing+off,dir=(receiver.yaw+180+bear)*rad
  const place={x:target[0]+dist*sin(dir+PI),z:target[2]+dist*cos(dir+PI),yaw:receiver.yaw+180+bear+turn}
  const sh=toWorld(place,shoulder(it.giver,g.hand))
  const r=len(sub(target,sh))/gb.reach
  const local=toLocal(place,target)
  if(local[2]<torsoFront(it.giver,local[0],local[1])+.04)continue
  const apart=hypot(place.x-receiver.x,place.z-receiver.z)-(halfWidth(it.giver)*.82+halfWidth(it.receiver)*.82)
  if(apart<gap)continue
  // Heads are big: keep them apart too (spheres around the head centres).
  const ha=toWorld(place,gb.head),hb=toWorld(receiver,headLeaned)
  if(len(sub(ha,hb))<gb.headR+rb.headR+gap)continue
  if(r>1)continue
  const score=abs(r-comfort)*4+abs(turn)/180+abs(off)/90
  if(!best||score<best.score)best={score,place:{x:+place.x.toFixed(3),z:+place.z.toFixed(3),yaw:+place.yaw.toFixed(1)},reach:r,apart,bearing:bear}
 }
 check(best,'No place for the giver')
 return best
}
// V12.0 desk handoff layout: when a short giver cannot reach a tall receiver with the big heads apart, the giver lays
// the prop on a standing table at its side, steps back, and the receiver bows to pick it up. Canonical frame: receiver
// at the origin, giver on the -x side, camera toward +z; side=+1 mirrors it (giver on the receiver's right). Returns
// world places for a receiver standing at (rx, rz), or null. Every check uses the planning bodies (BODY): torsos
// clear of the table and each other, reach within 95-96%, head spheres apart while placing and while picking up.
// gap: extra head clearance while placing and while the receiver bows (looks at the prop, ears and the reaching lean
// are not in the spheres; measured on EP.122: 1 mm with a 12 cm margin). So the two are never close: the receiver
// waits a step (approach) back from its pick place while the giver lays the prop down, the giver steps back (steps),
// and only then the receiver walks up to the table and bows.
// half: half the table top (side_table, 0.74 m square: the 0.5 x 0.6 m board lies on it with a margin).
// hold: the standing hold after the pick (holdDesk): board tilts (radians, more negative is more upright), centre
// heights and distances in front of the receiver, the most bow allowed (degrees), the gap to belly and fur and to the
// head sphere (metres).
const DESK={half:.37,tops:[.85,1,1.1,1.15],turns:[-90,-60,-30,0],maxLean:30,gap:.25,steps:[.5,.8,1.1,1.4],approach:[.4,.6,.8,1],
 hold:{pitches:[-1.2,-1.15,-1.1,-1.05,-1,-.95,-.9,-.85,-.8],ys:[1.2,1.92,.02],zs:[.5,1.1,.02],maxLean:14,clear:.06,head:.03}}
// Standing hold of the board after the pick (receiver frame): upright as the body allows, no more than DESK.hold.maxLean
// of bow, the whole back face DESK.hold.clear off the torso (belly and fur; checked in the bowed body) and the whole
// board clear of the head sphere. The most upright tilt wins, then the least bow, then the most room.
function holdDesk(receiver,prop){
 const rb=BODY[receiver],H=DESK.hold,[w,h,d]=PROPS[prop].size,grips=[{hand:'right',at:'right'},{hand:'left',at:'left'}]
 let best=null
 const sweep=deskSweep(receiver)
 const low=sweep?rb.shoulder[1]-.16:H.ys[0]
 for(const pitch of H.pitches){
  for(let y=low;y<=H.ys[1]+1e-9;y+=H.ys[2])for(let z=H.zs[0];z<=H.zs[1]+1e-9;z+=H.zs[2]){
   const p=[0,r3(y),r3(z)],lean=receiverLean({type:'handoff',prop,receiver,desk:{},deskHold:p,holdPitch:pitch,shoulderSweep:sweep,grips:{receiver:grips}},1)
   if(lean>H.maxLean-.1)continue
   const a=lean*rad,sp=sin(pitch),cp=cos(pitch)
   let clear=Infinity,head=Infinity
   for(const fx of [-1,-.5,0,.5,1])for(const fz of [-1,-.5,0,.5,1])for(const fy of [-1,1]){
    const ey=fy*h/2,ez=fz*d/2,py=p[1]+ey*cp-ez*sp,pz=p[2]+ey*sp+ez*cp,px=fx*w/2
    // into the bowed body frame (the torso and head turn forward about the hip)
    const yy=rb.hip+(py-rb.hip)*cos(a)+pz*sin(a),zz=-(py-rb.hip)*sin(a)+pz*cos(a)
    clear=min(clear,zz-torsoFront(receiver,px,yy));head=min(head,hypot(px-rb.head[0],yy-rb.head[1],zz-rb.head[2])-rb.headR)
   }
   if(clear<H.clear||head<H.head)continue
   const score=lean+min(clear,head)*-10
   if(!best||score<best.score)best={score,p,pitch,lean:r3(lean),clear:r3(clear),head:r3(head)}
  }
  if(best)break
 }
 return best
}
// Roll the shoulders forward on short arms or broad chests. Keep the clavicle length fixed.
function deskSweep(who){
 const b=BODY[who]
 return b.reach<.55&&b.torso[0][1][2]/b.reach>.8?20:0
}
function placeDesk(giver,receiver,prop,{rx=0,rz=0,side=-1}={}){
 if(prop!=='folder')return null
 const gb=BODY[giver],rb=BODY[receiver],thick=PROPS[prop].size[1]/2,hw=w=>max(...BODY[w].torso.map(([,r])=>r[0]))*.82
 const rect=(c,x,z)=>hypot(max(abs(x-c[0])-DESK.half,0),max(abs(z-c[1])-DESK.half,0))
 const headAt=(w,place,lean)=>{const b=BODY[w],[hx,hy,hz]=b.head,a=lean*rad;return toWorld(place,[hx,b.hip+(hy-b.hip)*cos(a)-hz*sin(a),hz*cos(a)+(hy-b.hip)*sin(a)])}
 const heads=gb.headR+rb.headR+.06,recvGrips=[{hand:'right',at:'right'},{hand:'left',at:'left'}]
 // Held up in front of the chest afterwards, standing (holdDesk).
 const hold=holdDesk(receiver,prop),sweep=deskSweep(receiver)
 const fullLift=rb.reach<.55||deskSweep(giver)>0
 if(!hold)return null
 let best=null
 const compact=Math.min(gb.shoulder[1],rb.shoulder[1])<1
 const tops=compact?[.72,.78,...DESK.tops].filter(y=>y<=rb.shoulder[1]-.06):DESK.tops
 for(const top of tops)for(const ry of DESK.turns){
  const recv={x:0,z:0,yaw:ry}
  for(const cx of [-.6,-.7,-.8,-.9,-1,-1.1,-1.2])for(const cz of [-.2,0,.2,.4]){
   const C=[cx,cz];if(rect(C,0,0)<hw(receiver)+.04)continue
   for(const sx of [-.2,-.1,-.05,0,.05,.1,.2])for(const sz of [-.2,-.1,-.05,0,.05,.1,.2]){
    const S=[cx+sx,top+thick,cz+sz],pose={p:S,yaw:ry,pitch:0}
    // The board lies on the top: its four corners within the table (2 cm margin).
    const [bw,,bd]=PROPS[prop].size
    if(![-1,1].every(fx=>[-1,1].every(fz=>{const q=toWorld({x:S[0],z:S[2],yaw:ry},[fx*bw/2,0,fz*bd/2]);return abs(q[0]-cx)<=DESK.half-.02&&abs(q[2]-cz)<=DESK.half-.02})))continue
    let L=null
    for(let l=0;l<=DESK.maxLean;l+=2.5)if(recvGrips.every(g=>len(sub(toLocal(recv,attachWorld(prop,pose,g.at,rb.paw).target),shoulder(receiver,g.hand,l,sweep)))<=rb.reach*.96)){L=l;break}
    if(L==null||!compact&&best&&L+top*20>=best.score)continue
    const t=attachWorld(prop,pose,'far',gb.paw).target
    for(const gx of compact?[-1.4,-1.5,-1.55,-1.6,-1.65,-1.7,-1.75,-1.8,-1.85,-1.9,-2,-2.2,-2.4]:[-1.2,-1.4,-1.6,-1.8,-2,-2.2,-2.4])for(const gz of compact?[-.3,-.2,-.1,0,.1,.2,.3]:[-.4,-.2,0,.2,.4,.6])for(const gy of compact?[25,30,35,40,45,60,90]:[30,60,90,120]){
     const gp={x:gx,z:gz,yaw:gy}
     if(rect(C,gx,gz)<hw(giver)+.04||hypot(gx,gz)<hw(giver)+hw(receiver)+.06)continue
     const tl=toLocal(gp,t),hand=['left','right'].find(h=>len(sub(tl,shoulder(giver,h)))<=gb.reach*.95)
     if(!hand||abs(tl[0])<hw(giver)/.82+.04&&tl[2]<torsoFront(giver,tl[0],tl[1])+.04)continue
     if(compact&&(tl[2]<gb.reach*.48||len(sub(tl,shoulder(giver,hand)))<gb.reach*.69))continue
     const fwd=[sin(ry*rad),cos(ry*rad)]
     const approach=DESK.approach.find(a=>{const w={x:-a*fwd[0],z:-a*fwd[1],yaw:ry}
      return rect(C,w.x,w.z)>=hw(receiver)+.04&&hypot(gx-w.x,gz-w.z)>=hw(giver)+hw(receiver)+.06&&len(sub(headAt(giver,gp,0),headAt(receiver,w,0)))>=heads+DESK.gap})
     if(approach==null)continue
     const dir=[gx-cx,gz-cz],n=hypot(...dir)
     const step=DESK.steps.find(d=>len(sub(headAt(giver,{x:gx+d*dir[0]/n,z:gz+d*dir[1]/n,yaw:gy},0),headAt(receiver,recv,L)))>=heads+DESK.gap)
     if(step==null)continue
     // At the start the clip is 8 cm closer to the giver. Leave room to fold the elbow.
     const arm=shoulder(giver,hand)
     const horizontal=hypot(tl[0]-arm[0],tl[2])
     const foldCost=compact?max(0,.10+.57*gb.reach-horizontal)*160+max(0,.7*gb.reach-tl[2])*100:0
     const score=L+step*20+approach*20+(compact?abs(top-min(gb.shoulder[1],rb.shoulder[1]-.13))*40:top*20)+abs(gz)*5+abs(ry+45)/10+foldCost
     if(!best||score<best.score)best={score,top,ry,L,step,approach,dir:[dir[0]/n,dir[1]/n],C,S,gp,hand}
    }
   }
  }
 }
 if(!best)return null
 // Mirror for a giver on the right and move to the receiver's place.
 const m=side>0?-1:1,X=x=>r3(rx+m*x),Z=z=>r3(rz+z),Y=y=>m*y
 const flip=h=>side>0?{left:'right',right:'left'}[h]:h
 return {...(fullLift?{fullLift:true}:{}),...(sweep?{shoulderSweep:sweep}:{}),top:best.top,table:{x:X(best.C[0]),z:Z(best.C[1])},spot:[X(best.S[0]),r3(best.S[1]),Z(best.S[2])],yaw:Y(best.ry),
  receiver:{x:r3(rx),z:r3(rz),yaw:Y(best.ry)},approach:{metres:best.approach,from:{x:r3(rx-best.approach*sin(Y(best.ry)*rad)),z:r3(rz-best.approach*cos(Y(best.ry)*rad)),yaw:Y(best.ry)}},giver:{x:X(best.gp.x),z:Z(best.gp.z),yaw:Y(best.gp.yaw)},hand:flip(best.hand),
  deskLean:min(DESK.maxLean,best.L+(sweep?10:fullLift?4:0)),step:{metres:best.step,dir:[r3(m*best.dir[0]),r3(best.dir[1])]},deskHold:hold.p.slice(),holdPitch:hold.pitch,hold:{lean:hold.lean,clear:hold.clear,head:hold.head},grips:{giver:[{hand:flip(best.hand),at:'far'}],receiver:recvGrips}}
}
// Prop pose at contact, in the world.
function propPose0(it,receiver){
 if(it.desk)return {p:it.desk.p.slice(),yaw:it.desk.yaw,pitch:0}
 const c=holdPoint(it,0)
 return {p:toWorld(receiver,c),yaw:receiver.yaw,pitch:it.prop==='papers'?-.42:0}
}
// Phase of the handoff at time t: owner and hand weights (0..1).
function phase(it,t){
 const T=it.times
 // Desk handoff: the giver carries and lays the prop down (owner giver), it rests on the table (desk), then the
 // receiver bows, takes it and stands up with it (hug: from the table to the chest).
 if(it.desk)return {owner:t<T.release?'giver':t<T.contact?'desk':'receiver',
  giver:t<T.release+.12?1:1-smoother((t-T.release-.12)/(it.retract-T.release-.12)),
  receiver:smoother((t-T.reach)/(T.contact-T.reach)),
  travel:smoother((t-T.offer)/(T.present-T.offer)),
  meet:smoother((t-T.present)/(T.place-T.present)),
  // Raise the paws before moving over the rim. Let them close around the sides only once clear of the table.
  ready:smoother((t-T.reach)/(.59*(T.contact-T.reach))),
  grasp:t>=T.contact?1:smoother((t-T.reach-.32*(T.contact-T.reach))/(.68*(T.contact-T.reach))),
  // Begin lifting as the pads close, spreading the wrist roll over the full pickup.
  hug:it.fullLift?ease((t-T.contact)/(T.settle-T.contact)):smoother((t-T.contact-.15)/(T.settle-T.contact-.15)),
  since:t-T.contact}
 const owner=t<T.contact?'giver':t<T.release?'shared':'receiver'
 return {owner,
  giver:t<T.release+.12?1:1-smoother((t-T.release-.12)/(it.retract-T.release-.12)),
  receiver:smoother((t-T.reach)/(T.contact-T.reach)),
  travel:smoother((t-T.offer)/(T.present-T.offer)),
  meet:smoother((t-T.present)/(T.contact-T.present)),
  hug:smoother((t-T.release-.3)/(T.settle-T.release-.3)),
  since:t-T.release}
}
// Vertical dip of the prop after release: it starts at rest, drops, swings back and settles (metres, negative down).
// Release dip: the receiver's arms take the weight, give a little and come back. Starts at zero speed (no jump),
// lowest at 0.18 s, back within about 0.8 s.
function sag(it,dt){
 if(dt<=0)return 0
 const u=dt/.18
 return -it.drop*u*u*Math.exp(2-2*u)
}
// Full prop pose at time t from the two places and the giver's carry pose (prop pose with the handle in the resting
// hand, worked out by the browser from the real arm). Continuous in t by construction.
function propPose(it,t,giver,receiver,carry){
 const ph=phase(it,t),T=it.times
 const at=propPose0(it,receiver)
 if(it.desk){
  // The giver already holds the board out over its edge of the table, flat and just above the top, when the video
  // starts (offer comes 0.25 s in), then slides it on and lets go; later the receiver lifts it off and brings it in.
  // A 0.6 m board carried at the hip cannot be lifted onto a table above the giver's shoulder without passing through
  // the top (measured on EP.122: under the top, and the paw 3.5 cm off where the lift folded the arm).
  // The paw only ever comes closer to where it lets go (no backswing).
  const toward=norm(sub([giver.x,0,giver.z],at.p.map((v,i)=>i===1?0:v)))
  // Slide in first, lower last. Keep the board level until both paws lift it clear.
  const flat=smoother((t-T.present)/(.84*(T.place-T.present)))
  const lower=smoother((t-T.present-.15*(T.place-T.present))/(.85*(T.place-T.present)))
  let yaw=at.yaw,pitch=0,p=add(at.p,add(scale(toward,.08*(1-flat)),[0,.04*(1-lower),0]))
  // holdPitch: how upright the receiver holds it at the chest (radians; more negative stands the far edge up).
  const hold=toWorld(receiver,holdPoint(it,1)),end=it.holdPitch??(it.prop==='papers'?-.62:-.1)
  const draw=ph.hug*ph.hug*(2-ph.hug)
  p=lerp(p,hold,draw)
  if(ph.hug>0)p[1]=at.p[1]+(hold[1]-at.p[1])*ph.hug+.09*sin(PI*ph.hug)
  yaw+=angleDiff(yaw,receiver.yaw)*draw;pitch=end*draw
  return {p,yaw,pitch,phase:ph}
 }
 // Presenting point: the contact pose moved toward the giver and a little higher.
 const toward=norm(sub([giver.x,0,giver.z],[receiver.x,0,receiver.z]))
 const present={p:add(at.p,add(scale(toward,.13),[0,.04,0])),yaw:at.yaw,pitch:at.pitch*.6}
 let p=lerp(carry.p,present.p,ph.travel),yaw=carry.yaw+angleDiff(carry.yaw,present.yaw)*ph.travel,pitch=carry.pitch+(present.pitch-carry.pitch)*ph.travel
 p=add(p,[0,.06*sin(PI*ph.travel),0])
 p=lerp(p,at.p,ph.meet);pitch+=(at.pitch-pitch)*ph.meet
 // After release: dip, then pull into the hug.
 const hold=toWorld(receiver,holdPoint(it,1))
 p=add(lerp(p,hold,ph.hug),[0,sag(it,ph.since),0])
 pitch+=(it.prop==='papers'?-.2:-.1)*ph.hug
 return {p,yaw,pitch,phase:ph}
}
function angleDiff(a,b){let d=(b-a)%360;if(d>180)d-=360;if(d<-180)d+=360;return d}

// ---------------------------------------------------------------- look
// Direction weights for a look change: each layer (eyes, head, torso) eases from the old target to the new one in its
// own window, eyes first. Returns the blend factor of key j for each layer.
function lookBlend(it,t){
 const k=it.keys
 let j=-1;for(let i=0;i<k.length;i++)if(t>=k[i][0]-1e-9)j=i
 const out={}
 for(const layer of ['eyes','head','torso']){
  if(j<0){out[layer]={from:null,to:null,w:0};continue}
  // The newest key whose window has started for this layer.
  let i=j;while(i>0&&t<k[i][0]+it.lead[layer])i--
  const start=k[i][0]+it.lead[layer]
  // A key at time 0 is where the look already is when the video starts.
  const w=i===0&&k[0][0]<=0?1:t<start?0:smoother((t-start)/it.span[layer])
  out[layer]={from:i>0?k[i-1][1]:null,to:k[i][1],w}
 }
 return out
}

// ---------------------------------------------------------------- eat, chew, tear
// Food path weights: lift from the hand's rest to the mouth (contact at bite), hold, then away.
function eatPhase(it,t){
 const T=it.times
 return {lift:smoother((t-T.lift)/(T.bite-T.lift)),press:clamp(1-abs(t-T.bite)/.12),away:smoother((t-T.bite-.18)/(T.away-T.bite-.18)),
  open:clamp(1-abs(t-(T.bite-.12))/.2)*(t<T.bite?1:0)}
}
// Chewing: jaw opening and which cheek is full (-1 right .. 1 left). Zero outside the chew window.
function chew(it,t){
 const [a,b]=it.chew
 if(t<=a||t>=b)return {jaw:0,side:0,on:0}
 const env=ease((t-a)/.15)*ease((b-t)/.3),ph=2*PI*it.rate*(t-a)
 return {jaw:env*(.5-.5*cos(ph)),side:env*sin(ph/2),on:env}
}
function tear(it,t){return ease((t-it.t0)/.6)*(1-ease((t-it.t1+.3)/.3))}
function pant(it,t){const env=ease((t-it.t0)/.25)*(1-ease((t-it.t1+.6)/.6));return {env,beat:sin(2*PI*2.3*(t-it.t0))}}
function twitch(it,t){let v=0;for(const s of it.times){const d=t-s;if(d>-.05&&d<.4)v+=Math.exp(-d*9)*sin(2*PI*7*max(0,d))*clamp(d/.03+1)}return v}

// V12.1: the vertices a geometry draws, [from, to). A non-indexed geometry draws its draw range (a marching cubes
// surface rebuilt every frame keeps an earlier frame's vertices past it); an indexed one, every vertex.
function drawnRange(g){const n=g.attributes.position.count;if(g.index||!g.drawRange)return [0,n];const from=Math.max(0,Math.min(n,g.drawRange.start));return [from,Math.min(n,from+g.drawRange.count)]}
module.exports={drawnRange,placeDesk,holdDesk,DESK,daily,torsoFront,BODY,PROPS,HANDS,GRIP,PRESS,palmOffset,validate,toWorld,toLocal,shoulder,attachWorld,holdPoint,receiverLean,placeGiver,propPose0,phase,sag,propPose,angleDiff,lookBlend,eatPhase,chew,tear,pant,twitch,ease,smoother}
