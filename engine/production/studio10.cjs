// V10 integrated direction. A general script with "studioVersion": 10 goes through one planner that decides staging,
// emotion, actions, camera, place, light and wind from the text, the cast, the place and the real voice timing, and
// writes every decision with its reason to ep.studio. Existing scripts never reach this file.
// Times: shot keys, beats and windKeys are shot-local; interactions and voices are episode time.
const {compile}=require('../timeline.cjs')
const cadence=require('./cadence.cjs')
const {direct6,frames}=require('./direct6.cjs')
const interaction=require('../interaction/plan.cjs')
const director=require('../animation/director.cjs')
const attention=require('../animation/attention.cjs')
const profiles=require('../animation/emotions.json')
const places=require('../workplace.json')
const locations=require('../location-staging.cjs')
const moments=require('./moments.cjs')
const clockGeo=require('../clock.cjs')

// Script emotion (dubbing) -> V9 face emotion and strength. The dub keeps the script emotion.
const FEEL={'놀람':['당황',.9],'기대':['설렘',.8],'행복':['행복',.9],'짜증':['분노',.75],'직장인 현타':['체념',.85],
 '부장님 등장':['기쁨',.6],'억지 미소':['불안',.6],'절망':['실망',1],'야근 피로':['체념',1],'폭소':['기쁨',1],'당황':['당황',.85],'서류':['설렘',.55]}
// How the listener answers a spoken (not inner) line, by the speaker's script emotion. null: keep the listener's face.
const REACT={'폭소':['당황',.7],'서류':['체념',.75],'부장님 등장':['당황',.6],'행복':['기쁨',.55],'기대':['설렘',.5],'당황':['불안',.55],
 '놀람':['불안',.55],'짜증':['억울함',.6],'절망':['슬픔',.5],'직장인 현타':['실망',.5],'야근 피로':['실망',.5],'억지 미소':null}
const SCALE={mochi:1,bear:1.27,kongi:.81,turtle:1.1,otter:.88,fox:1.05}
// Outdoor places get wind on fur and clothes; snow brings the puffer coat.
const OUTDOOR={maple_walk:.32,rain_arcade:.26,snow_square:.22,rooftop_night:.34,holiday:.2}
const LIGHT={office_day:'daylight',atrium_day:'daylight',pantry:'daylight',lobby:'daylight',cafe:'daylight',maple_walk:'sunset',
 office_dusk:'sunset',office_night:'moon',rooftop_night:'moon',snow_square:'moon',rain_arcade:'rain',meeting_rain:'rain'}
const MODE_NAME={group:'단체 구도',pair:'두 명 구도',shoulder:'어깨 너머',push:'상반신 밀기',reaction:'리액션 클로즈업',frame:'직접 지정',track:'따라가기',clock:'시계 클로즈업',fixed:'고정 구도'}
// Script framing -> director mode (and a lens hint).
const FRAMING={wide:['pair',{push:.02}],pair:['pair',{}],shoulder:['shoulder',{}],knee:['push',{dist:6.4}],bust:['push',{}],portrait:['push',{dist:4.1}],low:['push',{rise:-.55}],high:['push',{rise:.75}]}
const ACTIONS={drink:{len:2.6,hands:1},phone:{len:2.8,hands:1},pat:{len:2.2,pair:true},highfive:{len:2,pair:true},hug:{len:2.8,pair:true},
 run:{len:2,move:true},handoff:{len:3.3,give:true},eat:{len:2.9,mouth:true},stick:{len:1.9,stick:true},exit:{exit:true}}
// V12.1 stick: seconds from the start of the reach to the paper touching the display, of pressing, of going back.
const STICK={reach:.8,press:.5,back:.6}
// V12.1 exit: walking speed (m/s), seconds to turn from the staged facing into the walk, room kept past the frame.
const EXIT={speed:1.3,turn:.6,margin:.45}
// Portrait lens (35 degrees vertical, 9:16): half angles as tangents.
const TAN_V=Math.tan(17.5*Math.PI/180),TAN_H=TAN_V*9/16
// V10.2 handoff grips: the configurations measured in the V9 Beta demo (tools/beta-demo.cjs), per prop.
const GIVE={
 papers:{grips:{giver:[{hand:'right',at:'far'}],receiver:[{hand:'right',at:'right'},{hand:'left',at:'left'}]},drop:.03},
 chicken_bag:{grips:{giver:[{hand:'left',at:'handle'}],receiver:[{hand:'right',at:'bottomCorner'},{hand:'left',at:'lowerSide'}]},shoulderSweep:19,holdOffset:-.105,drop:.035}}
// Handoff times after the start of the window (offer): the Beta papers rhythm.
// V12.0 desk handoff: papers go over as a navy approval board (interaction/plan.cjs PROPS.folder, 0.5 x 0.6 m: a sheet
// the size of EP.10's papers hides behind a bear's paws), and shots whose subject is the receiver look from its front
// side (its yaw turned up to 60 degrees toward the lens): from behind, its own body hides the table and the board.
// Shots of the giver keep the usual camera (an orbit there showed mochi from behind).
const DESK_PROP={papers:'folder'}
// Seconds the receiver takes to turn toward the lens with the board after standing up.
const DESK_TURN=.8
const deskOrbit=d=>{const y=d.receiver.yaw;return Math.round(y-Math.sign(y)*Math.min(60,Math.abs(y)))}
const GIVE_TIMES={offer:0,present:.9,reach:1.05,contact:1.85,release:2.35,retract:3.05,settle:3.2}
// Run in and skid to a stop: distance keys after the start of the shot (about 2.7 m/s), brake as in the Alpha demo.
const RUN={dist:4.2,keys:[[0,0],[.25,.12],[.6,.75],[1.0,1.85],[1.4,2.95],[1.62,3.55],[1.8,3.97],[1.92,4.15],[2.0,4.2]],
 brake:{t:1.62,skid:.2,slide:.45,dip:.1,pre:.1},lean:[[0,0],[.3,.22],[.7,.18],[1.56,.18],[1.66,-.3],[1.8,-.3],[1.92,0]]}
const locomotion=require('../animation/locomotion.cjs')
// Placements the paired daily actions were measured with (tools/daily-demo.cjs), giver on the left.
const PAIRED={pat:{left:[-.925,0,18],right:[.935,0,-13]},highfive:{left:[-.925,0,18],right:[.935,0,-13]},hug:{left:[-.895,-.24,9],right:[.896,0,-7]}}
// Direction matters: a shorter actor can find the sleeve while the reverse reach
// can fold inside the taller actor's elbow limit. These ordered fits use the v4
// shoulder profiles and the 2 cm contact/head checks. Retain the original pairing.
const PAIR_FITS={
 pat:{mochi:['kongi','otter','fox'],bear:['mochi'],kongi:['mochi','otter','turtle'],otter:['mochi','turtle'],turtle:['fox'],fox:['mochi','bear','kongi','otter','turtle']},
 hug:{mochi:[],bear:['mochi'],kongi:['mochi','otter','fox'],otter:['mochi','kongi','fox'],turtle:['fox'],fox:['mochi','otter','turtle']}
}
function fitsPair(type,who,to){
 if(!to||who===to)return false
 if(type==='highfive')return !(who==='mochi'&&to==='turtle'||who==='fox'&&to==='kongi')
 return PAIR_FITS[type]?.[who]?.includes(to)??false
}
function pairPlace(type,left,right){
 if(left==='bear'&&right==='mochi')return PAIRED[type]
 const a=interaction.BODY[left],b=interaction.BODY[right]
 const hug=type==='hug'
 const half=r3((a.headR+b.headR+(type==='highfive'?.15:hug?-.015:.03))/2)
 return {left:[-half,hug?-.1:0,6],right:[half,0,-6]}
}
const MENTION=[[/커피|라테|라떼|차 한/,'drink'],[/전화|휴대폰|핸드폰|문자/,'phone'],[/토닥/,'pat'],[/하이파이브/,'highfive'],[/안아|포옹/,'hug']]
const r3=x=>Math.round(x*1000)/1000

function check(ok,msg){if(!ok)throw Error('V10: '+msg)}
function validate(s,cast){
 check(s.studioVersion===10,'studioVersion must be 10')
 check(s.direction==null,'studioVersion 10 cannot be combined with direction '+s.direction)
 for(const [i,l] of s.lines.entries()){
  if(l.feeling!=null)check(Object.hasOwn(profiles,l.feeling),'line '+(i+1)+': unknown feeling '+l.feeling)
  for(const a of [].concat(l.action??[]))if(a&&typeof a==='object')for(const k of ['who','partner','to'])
   if(a[k]!=null)check(Object.hasOwn(cast,a[k]),(i+1)+'번째 줄: action '+k+' "'+a[k]+'"은(는) 배역 이름이 아닙니다 ('+Object.keys(cast).join(', ')+')')
  for(const a of actionsOf(l,cast,cast[l.who])){
   check(ACTIONS[a.type]||['typing','mouse'].includes(a.type),'line '+(i+1)+': unknown action '+a.type)
   if(a.type==='handoff')check(a.partner,(i+1)+'번째 줄: handoff는 받는 배우 to가 필요합니다'),check(GIVE[a.prop??'papers'],(i+1)+'번째 줄: 전달 소품은 '+Object.keys(GIVE).join(', ')+' 중 하나')
   if(a.hand!=null)check(['left','right'].includes(a.hand),(i+1)+'번째 줄: hand는 left 또는 right')
   if(a.via!=null)check(a.type==='handoff'&&['hand','desk'].includes(a.via),(i+1)+'번째 줄: via는 handoff의 hand 또는 desk')
   if(a.type==='stick')check(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=8,(i+1)+'번째 줄: stick은 종이에 쓸 글자 text(8자 이하)가 필요합니다. 예: {"type":"stick","text":"10:00"}')
   if(['stick','exit'].includes(a.type)&&a.at!=null)check(Number.isFinite(a.at)&&a.at>=0,(i+1)+'번째 줄: '+a.type+'의 at은 대사 시작부터의 초(0 이상)')
   if(a.type==='exit'){
    if(a.side!=null)check(['left','right'].includes(a.side),(i+1)+'번째 줄: exit의 side는 left 또는 right')
    if(a.bag!=null)check(typeof a.bag==='boolean',(i+1)+'번째 줄: exit의 bag은 true/false')
   }
  }
  if(l.clock!=null)clockGeo.parseTime(typeof l.clock==='object'?l.clock.time:l.clock)
  if(l.framing!=null)check(l.framing==='clock'||FRAMING[l.framing],(i+1)+'번째 줄: framing '+l.framing+'은(는) 없는 구도입니다')
  if(l.choice!=null){
   const c=l.choice,where=(i+1)+'번째 줄: choice '
   check(typeof c==='object'&&Array.isArray(c.options)&&c.options.length>=2&&c.options.length<=4,where+'options는 2~4개')
   for(const o of c.options){
    const text=typeof o==='string'?o:o?.text
    check(typeof text==='string'&&text.length<=14,where+'선택지는 14자 이하 글자(빈칸은 "" 또는 {"text":"18:00 종이","fill":1.2})')
    if(typeof o==='object')check(o.fill==null||Number.isFinite(o.fill)&&o.fill>=0,where+'fill은 대사 시작부터의 초(0 이상)'),check(o.fill==null||text.length>0,where+'fill이 있는 칸은 채울 text가 필요합니다')
   }
   if(c.pick!=null)check(Number.isInteger(c.pick)&&c.pick>=0&&c.pick<c.options.length,where+'pick은 0부터 시작하는 선택지 번호')
   if(c.at!=null)check(c.pick!=null&&Number.isFinite(c.at)&&c.at>=0,where+'at은 pick이 있을 때 대사 시작부터의 초(0 이상)')
  }
 }
}
function actionsOf(l,cast,who){
 if(l.action==null||l.action===false)return []
 return [].concat(l.action).map(a=>typeof a==='string'?{type:a,who}:{...a,who:a.who==null?who:cast[a.who],partner:(a.to??a.partner)&&cast[a.to??a.partner]})
}
// Consecutive lines in the same place are one scene: same staging, same light, continuous emotion.
function scenes(s,lines,cast){
 const out=[]
 let set=s.set??'office_day'
 for(const [i,l] of lines.entries()){
  set=l.set??set
  const last=out.at(-1)
  if(!last||last.set!==set||l.newScene)out.push({set,lines:[],cast:[],explicit:l.set!=null||i===0&&s.set!=null})
  const scene=out.at(-1)
  scene.lines.push(i)
  for(const who of [cast[l.who],l.with&&cast[l.with]])if(who&&!scene.cast.includes(who))scene.cast.push(who)
 }
 return out
}
function staging(scene,lines,cast,why){
 const c=scene.cast,place={}
 if(c.length===1){place[c[0]]=[0,0,-8];why.push('혼자 나오는 장면: 중앙, 카메라 쪽으로 살짝');return place}
 // Mochi keeps the right side of the frame in every scene so cuts never flip her.
 const order=c.includes('mochi')?[...c.filter(x=>x!=='mochi'),'mochi']:c
 const paired=scene.lines.flatMap(i=>actionsOf(lines[i],cast,cast[lines[i].who])).find(a=>ACTIONS[a.type]?.pair)
 if(c.length===2&&paired&&c.includes(paired.who)&&fitsPair(paired.type,paired.who,paired.partner??c.find(x=>x!==paired.who))&&(!paired.partner||c.includes(paired.partner))){
  const left=c.includes('mochi')?order[0]:paired.who,right=c.find(x=>x!==left)
  const p=pairPlace(paired.type,left,right)
  place[left]=p.left;place[right]=p.right
  why.push(paired.type+' 손 접촉 배치(실측 배치값)')
  return place
 }
 if(c.length===2){
  // Far enough that a forward gesture (reach toward the partner) stops short of the partner's face.
  const gap=1.0*(SCALE[order[0]]+SCALE[order[1]])
  place[order[0]]=[-gap/2,0,36];place[order[1]]=[gap/2,0,-34]
  why.push('두 배우 마주 보기 '+r3(gap)+'m, 모찌는 오른쪽 유지')
  // A handoff in the scene: the receiver keeps its place, the giver stands where the planner (placeGiver) finds the
  // giving hand at a comfortable reach with torsos and heads apart.
  const give=scene.lines.flatMap(i=>actionsOf(lines[i],cast,cast[lines[i].who])).find(a=>a.type==='handoff')
  if(give&&c.includes(give.who)&&c.includes(give.partner)&&interaction.BODY[give.who]&&interaction.BODY[give.partner]){
   // V12.0: lay it on a standing table instead, when asked (via "desk") or when no hand-to-hand place exists.
   const viaDesk=reason=>{
    const r=place[give.partner],side=place[give.who][0]>r[0]?1:-1
    const d=give.via==='hand'||!DESK_PROP[give.prop??'papers']?null:interaction.placeDesk(give.who,give.partner,DESK_PROP[give.prop??'papers'],{rx:r[0],rz:r[1],side})
    if(!d){scene.handoff={why:reason+(give.via==='hand'?' (via "hand": 책상 전달을 쓰지 않음)':(give.prop??'papers')!=='papers'?' · 책상 전달은 서류(papers)만 지원':' · 책상 전달 자리도 없음')};return}
    // The receiver waits a step back from the table; it walks up after the giver has stepped away.
    place[give.partner]=[d.approach.from.x,d.approach.from.z,d.approach.from.yaw]
    place[give.who]=[d.giver.x,d.giver.z,d.giver.yaw]
    scene.handoff={desk:d,why:reason}
    return d
   }
   if(give.via==='desk'){const d=viaDesk('대본 via "desk"');if(d)why.push('책상 전달 배치: 높이 '+d.top+'m 탁자, 주는 배우 놓고 '+d.step.metres+'m 물러섬, 받는 배우 '+d.approach.metres+'m 다가와 '+d.deskLean+'° 숙여 집기');return place}
   try{
   const r=place[give.partner],side=r[0]>=0?1:-1
   // Search the receiver's turn toward the giver, the giver's bearing and giving hand: the giver must stand on the
   // inner side of the frame, and both should face the camera as much as possible (no back to the lens).
   // The planner's head gap shrinks while the actors pose (reach, lean, looks), so take the widest gap that still
   // has an inner-side place.
   let best=null
   for(const gap of [.12,.1,.08,.06]){
   for(const turn of [34,50,65,80])for(const bearing of [-30,-15,0,15,30])for(const hand of ['left','right']){
    const recv={x:r[0],z:r[1],yaw:-side*turn},item=handoffItem(give,0)
    if(give.prop==null||give.prop==='papers')item.grips={...item.grips,giver:[{hand,at:'far'}]}
    else if(hand!==item.grips.giver[0].hand)continue
    let g;try{g=interaction.placeGiver(item,recv,{bearing,comfort:.8,gap,spread:0})}catch{continue}
    const gy=((g.place.yaw%360)+540)%360-180
    if(side*(r[0]-g.place.x)<.75)continue
    const score=Math.abs(gy)+.7*turn+Math.abs(g.place.z)*20
    if(!best||score<best.score)best={score,g,gy,recv,hand,gap}
   }
   if(best)break
   }
   if(!best){
    const d=viaDesk('손 전달 자리가 없음: No inner-side place')
    if(d)why.push('손 전달 자리가 없어 책상 전달로 배치: 높이 '+d.top+'m 탁자, 주는 배우 놓고 '+d.step.metres+'m 물러섬, 받는 배우 '+d.approach.metres+'m 다가와 '+d.deskLean+'° 숙여 집기')
    return place
   }
   const g=best.g
   place[give.partner]=[r[0],r[1],best.recv.yaw]
   place[give.who]=[g.place.x,g.place.z,r3(best.gy)]
   scene.handoff={reach:r3(g.reach),apart:r3(g.apart),hand:best.hand,gap:best.gap}
   why.push('전달 배치: 받는 배우가 '+best.recv.yaw+'° 돌아서고, 주는 배우는 화면 안쪽에서 '+(best.hand==='left'?'왼손':'오른손')+'으로(손 도달 '+r3(g.reach)+')')
   }catch(e){scene.handoff={why:'주는 배우가 설 자리를 찾지 못함: '+e.message}}
  }
  return place
 }
 // V12.1: an actor who sticks a paper on the clock stands at the left end of the arc (mochi keeps the right end), so
 // the clock can stand beside it without anyone in between. Only scenes with a stick change.
 const sticker=scene.lines.flatMap(i=>actionsOf(lines[i],cast,cast[lines[i].who])).find(a=>a.type==='stick'&&a.who!=='mochi'&&c.includes(a.who))?.who
 return ensemble(order,place,why,sticker)
}
// Measured horizontal outline of each actor (tools/measure-silhouette.cjs): per 0.2 m height band, how far the body
// reaches from its root axis in each direction of its own frame (5-degree steps, 0 = the way it faces).
const OUTLINE=require('./silhouette.json').actors
// Clearance kept between two outlines: room for gestures, leaning, looks and breathing in the real poses.
const CLEAR=.12
// Furthest reach of actor w in world direction deg (0 = +z) when it faces yaw: the larger of the two nearest steps.
const reachOut=(w,band,deg,yaw)=>{const row=OUTLINE[w]?.[band];if(!row)return 0;const a=((deg-yaw)%360+360)%360/5;return Math.max(row[Math.floor(a)%72],row[Math.ceil(a)%72])}
// Two actors at p and q facing ya and yb clear each other when, in every height band, their reaches toward each other
// along the line between them add up to less than the distance (a separating line per band) minus CLEAR.
function clear(a,p,ya,b,q,yb){
 const dx=q[0]-p[0],dz=q[1]-p[1],d=Math.hypot(dx,dz),deg=Math.atan2(dx,dz)*180/Math.PI
 const bands=Math.max(OUTLINE[a]?.length??0,OUTLINE[b]?.length??0)
 let need=0
 for(let k=0;k<bands;k++)need=Math.max(need,reachOut(a,k,deg,ya)+reachOut(b,k,deg+180,yb))
 return d-need-CLEAR
}
// Camera angle in a scene of three or more (V10.3). The composer puts the camera at the subject plus dist along the
// orbit (cinematography.js); with others standing around, that spot can fall inside an actor, outside the set, or
// behind someone who covers the face. Starting from the composer's own angle, take the nearest orbit (2-degree steps,
// within 70 degrees of the front so the built set stays behind the actors) where the camera, from the end of the push
// to 30% further back (room for the face fit), stays inside the set and out of every outline, and the line to the
// subject's head clears everyone else. Positions are the scene's staging, so the angle holds for the whole shot.
const ROOM=11,TURN=70
const top=w=>(OUTLINE[w]?.length??10)*.2,girth=w=>Math.max(...(OUTLINE[w]??[[.5]]).flat().filter(x=>x!=null))
const DIST={shoulder:5.68,reaction:4.75,push:5.18},PUSH={shoulder:.052,reaction:.135,push:.125,pair:.045}
function aim(place,mode,subject,partner,{dist,rise=0,location}={}){
 const at=who=>place[who].slice(0,2),k=SCALE[subject]??1,A=at(subject),B=partner&&at(partner)
 let nominal=0,offset=0
 // A close-up alone (push) with a partner given: the partner is where the subject looks, so the camera sits on that side
 // like a reaction shot and sees the face, not the back of the head.
 if(B){
  const dx=B[0]-A[0],dz=B[1]-A[1]
  nominal=mode==='pair'?director.bearing(dx,dz,1,90):director.bearing(dx,dz,1,mode==='shoulder'?42:61)
  offset=mode==='shoulder'?.34:mode==='reaction'?.17:0
 }
 const wrap=a=>((a+180)%360+360)%360-180
 const D=dist??(mode==='pair'?(Math.hypot(B[0]-A[0],B[1]-A[1])+1.53*(k+(SCALE[partner]??1))/2)/.35:DIST[mode]*k)
 const eye=.8*top(subject)+rise
 const test=orbit=>{
  const o=orbit*Math.PI/180,right=[Math.cos(o),-Math.sin(o)]
  let c=mode==='pair'?[(A[0]+B[0])/2,(A[1]+B[1])/2]:A.slice()
  if(offset){const side=Math.sign((B[0]-A[0])*right[0]+(B[1]-A[1])*right[1])||1;c=[c[0]+right[0]*side*k*offset,c[1]+right[1]*side*k*offset]}
  const targets=mode==='pair'?[[A,subject],[B,partner]]:[[A,subject]]
  for(const f of [1-(PUSH[mode]??0),1,1.3]){
   const cam=[c[0]+D*f*Math.sin(o),c[1]+D*f*Math.cos(o)]
   if(Math.abs(cam[0])>ROOM||Math.abs(cam[1])>ROOM)return '세트 밖'
   const conflict=locations.cameraProblem(location,[cam[0],eye,cam[1]],targets.map(([p,w])=>[p[0],.8*top(w),p[1]]))
   if(conflict)return conflict
   for(const w of Object.keys(place)){
    const p=at(w),r=girth(w)
    if(Math.hypot(cam[0]-p[0],cam[1]-p[1])<r+.3)return '카메라가 '+w+' 안'
    if(w===subject||mode==='pair'&&w===partner)continue
    // Closest approach of the line camera -> head to this actor's axis, and the line's height there.
    for(const [T,tw] of targets){
     const vx=T[0]-cam[0],vz=T[1]-cam[1],L=vx*vx+vz*vz,u=Math.max(0,Math.min(1,((p[0]-cam[0])*vx+(p[1]-cam[1])*vz)/L))
     const d=Math.hypot(cam[0]+u*vx-p[0],cam[1]+u*vz-p[1]),y=eye+u*(.8*top(tw)-eye)
     if(u<.97&&d<.85*r&&y<top(w))return w+'에 얼굴이 가림'
    }
   }
  }
  return null
 }
 const first=Math.abs(wrap(nominal))>TURN?'정면에서 '+TURN+'° 넘게 돎(세트 뒤가 보임)':test(wrap(nominal))
 if(!first)return mode==='push'&&B?{orbit:Math.round(wrap(nominal)),from:0,why:'혼자 근접: '+partner+' 쪽을 보는 얼굴 정면'}:null
 for(let step=2;step<=180;step+=2)for(const sgn of [1,-1]){
  const orbit=wrap(nominal+sgn*step)
  if(Math.abs(orbit)>TURN)continue
  if(!test(orbit))return {orbit:Math.round(orbit),from:Math.round(wrap(nominal)),why:first}
 }
 return {orbit:null,from:Math.round(wrap(nominal)),why:first}
}
// Group shot (V10.3): everyone's face in one portrait frame from the front, a little above eye height. The camera
// stays inside the set (ROOM); when the group is wider than the 35-degree lens covers from there, the lens widens.
function groupLens(place,cast,location){
 const xs=cast.map(w=>place[w][0]),zs=cast.map(w=>place[w][1])
 // Faces, not fur: half an outline on each side; the composer widens the lens further if a face still falls out.
 const width=Math.max(...xs)-Math.min(...xs)+Math.max(...cast.map(girth))
 const cz=zs.reduce((p,q)=>p+q,0)/zs.length,far=(location?.camera[3]??ROOM)-.5-cz
 const fit=width/.85/2,need=fit/(.354/2)
 const dist=Math.min(need,far),tanH=fit/dist
 const fov=Math.max(35,2*Math.atan(tanH*16/9)*180/Math.PI)
 return {dist:r3(dist),fov:Math.round(fov*10)/10}
}
// Three or more (V10.3): an arc open to the camera (at most 160 degrees), so for every actor the others stand to the
// side or in front and a turn of the head reaches anyone it talks to. Mochi keeps the right end; the tallest stand in
// the middle (furthest back) so faces show over the ones in front; each faces the arc's centre, cheated a little toward
// the lens. Neighbours stand as close as their measured outlines allow (clear()), so the gaps differ; the smallest
// radius whose arc fits in 160 degrees with every two actors (not only neighbours) clear is used.
function ensemble(order,place,why,end){
 const n=order.length,most=Math.min(160,40*(n-1))
 // Slot k=0 is the right end (x>0), k=n-1 the left end; the middle slots are the back of the arc.
 const rest=order.filter(w=>w!=='mochi'&&w!==end).sort((a,b)=>(OUTLINE[b]?.length??0)-(OUTLINE[a]?.length??0))
 const slots=[...Array(n).keys()].sort((a,b)=>Math.abs(a-(n-1)/2)-Math.abs(b-(n-1)/2)||a-b)
 const who=Array(n)
 if(order.includes('mochi'))who[0]='mochi'
 if(end){who[n-1]=end;why.push(end+': 시계 종이 붙이기 때문에 왼쪽 끝')}
 for(const w of rest)who[slots.find(k=>!who[k])]=w
 // Arc centre at the origin, actors on its back side at angle a (degrees, + to the right): (R sin a, -R cos a),
 // shifted toward the camera by half the arc's depth. Each faces the centre, cheated 20% toward the lens.
 const yaw=a=>Math.round(-.8*a)
 const pos=(a,R,span)=>[R*Math.sin(a*Math.PI/180),-R*Math.cos(a*Math.PI/180)+R*(1-Math.cos(span/2*Math.PI/180))/2]
 // From the right end leftward: each actor at the first half-degree step where it clears every actor already placed.
 // Facing depends on the centred angle, so the search runs again with the first pass's centring (shift).
 const fit=(R,shift)=>{
  const a=[0]
  for(let k=1;k<n;k++){
   let x=a[k-1]
   for(;x>a[k-1]-180;x-=.5){if(a.every((y,j)=>clear(who[j],pos(y+shift,R,0),yaw(y+shift),who[k],pos(x+shift,R,0),yaw(x+shift))>=0))break}
   a.push(x)
  }
  const span=-a[n-1]
  return {span,a:a.map(x=>x+shift)}
 }
 // The final angles, facings and positions must clear every pair as placed.
 const fine=(f,R)=>{for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(clear(who[i],pos(f.a[i],R,f.span),yaw(f.a[i]),who[j],pos(f.a[j],R,f.span),yaw(f.a[j]))<0)return false;return true}
 let R=1,f
 for(;R<12;R+=.02){f=fit(R,fit(R,0).span/2);if(f.span<=most&&fine(f,R))break}
 for(let k=0;k<n;k++){const [x,z]=pos(f.a[k],R,f.span);place[who[k]]=[r3(x),r3(z),yaw(f.a[k])]}
 why.push(n+'명 호 배치(카메라 쪽이 열린 '+Math.round(f.span)+'°) 반지름 '+r3(R)+'m · 키 큰 배우가 가운데(뒤) · 실측 윤곽 기준 모든 두 배우 사이 '+CLEAR+'m 이상')
 return place
}
function handoffItem(a,t0,hand){
 const cfg={...GIVE[a.prop??'papers']}
 if(a.shoulderSweep!=null){
  check(Number.isFinite(a.shoulderSweep)&&a.shoulderSweep>=0&&a.shoulderSweep<=24,'shoulderSweep 0..24')
  cfg.shoulderSweep=a.shoulderSweep
 }
 const grips=hand&&(a.prop??'papers')==='papers'?{...cfg.grips,giver:[{hand,at:'far'}]}:cfg.grips
 return {type:'handoff',prop:a.prop??'papers',giver:a.who,receiver:a.partner,grips,drop:cfg.drop,
  ...(cfg.shoulderSweep?{shoulderSweep:cfg.shoulderSweep}:{}),...(cfg.holdOffset?{holdOffset:cfg.holdOffset}:{}),
  times:Object.fromEntries(Object.entries(GIVE_TIMES).filter(([k])=>k!=='retract').map(([k,v])=>[k,r3(t0+v)])),retract:r3(t0+GIVE_TIMES.retract)}
}
// Run-in track: from the actor's outer side to its staged place, then a skid brake and a turn to its staged facing.
function runTrack(who,place,t0,mode){
 const side=place[0]>=0?1:-1,heading=side>0?-90:90
 let face=place[2]-heading;face=((face%360)+540)%360-180
 const at=k=>k.map(([t,v])=>[r3(t0+t),v])
 const track={who,path:[[r3(place[0]+side*RUN.dist),place[1]],[place[0],place[1]]],keys:at(RUN.keys),brake:{...RUN.brake,t:r3(t0+RUN.brake.t)},
  face:[[r3(t0+RUN.brake.t),0],[r3(t0+RUN.brake.t+.26),r3(face)]],lean:at(RUN.lean)}
 if(!mode)return track
 const result=require('../animation/weight.cjs').shape(track,mode,locomotion.BUILD[who][0])
 if(result.weight){
  const dist=locomotion.curve(result.keys)
  result.brake.slide=RUN.dist-dist(result.brake.t)[0]-.18*locomotion.BUILD[who][0]*locomotion.BUILD[who][2]
 }
 return result
}
// Gaps in an actor's own speech inside [from, to].
function freeWindows(voices,who,from,to){
 const busy=voices.filter(v=>v.who===who&&v.lip).map(v=>[v.start-.15,v.start+v.duration+.12]).sort((a,b)=>a[0]-b[0])
 const out=[]
 let at=from
 for(const [a,b] of busy){if(a>at)out.push([at,Math.min(a,to)]);at=Math.max(at,b);if(at>=to)break}
 if(at<to)out.push([at,to])
 return out.filter(([a,b])=>b-a>0)
}
// V12.1 choice card (episode.js choiceCard): from just after the cut to the end of the shot. at and fill are seconds
// after the line's voice starts; the pick defaults to just after the line is said. Sounds: a blip when the card
// opens, a select sound at the pick, a stamp when an empty slot fills.
function choiceCard(shot,ep,l,start,lead,dur){
 const c=l.choice,t0=.1,last=r3(dur-.3),clamp=x=>r3(Math.max(t0+.3,Math.min(last,x)))
 const at=c.pick==null?null:clamp(lead+(c.at??l.duration+.1))
 const options=c.options.map(o=>typeof o==='string'?{text:o}:{text:o.text,...o.fill!=null?{fill:clamp(lead+o.fill)}:{}})
 shot.texts.push({style:'choice',text:options.map(o=>o.text).join('/'),t0,t1:dur,options,...at!=null?{pick:c.pick,at}:{}})
 ep.sfx.push({file:'cursor.wav',t:r3(start+t0+.05),gain:.55})
 if(at!=null)ep.sfx.push({file:'choice.wav',t:r3(start+at),gain:.8})
 for(const o of options)if(o.fill!=null)ep.sfx.push({file:'fill.wav',t:r3(start+o.fill),gain:.78})
}
function layout(s,lines,{caption,emotion,cast}){
 const timing=cadence.schedule(s,lines)
 const ep={design:'v4',fps:30,size:[1080,1920],seed:s.seed??116,motion:'spring',cinema:true,physics:true,safeCaptions:true,
  shots:[],voices:[],sfx:[],music:{file:'score.wav',gain:.55}}
 const list=scenes(s,lines,cast),label='EP.'+String(s.episode).padStart(2,'0')+' '+s.title
 const sceneOf=[],studio={version:10,scenes:[],lines:[],skipped:[],timing:{}}
 for(const [k,scene] of list.entries()){
  const why=[]
  scene.place=staging(scene,lines,cast,why)
  scene.id='p'+(k+1)
  for(const i of scene.lines)sceneOf[i]=scene
  studio.scenes.push({id:scene.id,set:scene.set,name:places[scene.set]?.name??scene.set,cast:scene.cast,staging:scene.place,
   why:[scene.explicit?'대본이 장소를 지정':'앞 장면 장소 유지',...why]})
 }
 for(const [i,l] of lines.entries()){
  const {start,dur,voice}=timing[i],scene=sceneOf[i],last=i===lines.length-1
  const shot={id:'s'+(i+1)+'_'+scene.id,start,dur,set:scene.set,transition:'cut',scene:scene.id,
   // A plain two-shot base: kept for camera:false, merged into a script camera, replaced by the director otherwise.
   camera:{keys:[[0,{x:0,z:0,height:1.9,eyeY:1.75,dist:scene.cast.length>1?10.5:7.6,focusZ:.6,aperture:.6}]]},emotion:emotion(l),texts:[],props:[],fx:[],
   actors:scene.cast.map(who=>({who,keys:[[0,{x:scene.place[who][0],z:scene.place[who][1],yaw:scene.place[who][2],pose:'stand',part:0,mood:0,closed:0}]]}))}
  const add=(style,text,t0,t1)=>shot.texts.push({style,text,t0,t1})
  if(!i)add('title','동물주식회사 EP.'+String(s.episode).padStart(2,'0')+'/{'+s.title+'}',0,Math.min(2,dur))
  if(l.inner)add('clock','(속마음)',i?0:Math.min(2,dur-.1),dur)
  if(l.notify){add('notify',l.notify,.22,Math.min(dur,3.15));shot.texts.at(-1).icon='✉';ep.sfx.push({file:'notify.wav',t:start+.22,gain:.77})}
  if(l.choice)choiceCard(shot,ep,l,start,voice-start,dur)
  if(last){add('title','동물주식회사/{'+label+' · 끝}',Math.max(0,dur-1.4),dur);ep.sfx.push({file:'ding.wav',t:start+dur-1.8,gain:.68})}
  ep.shots.push(shot)
  ep.voices.push({who:cast[l.who],start:voice,caption:caption(l),spoken:l.spoken,file:l.file,lip:!l.inner,inner:!!l.inner,gain:.91})
 }
 ep.studio=studio
 return {ep,list}
}
// Costume first: the final environment (default plus explicit, false included) decides which arms are drawn
// before any hand action is planned. engine/stage.js draws Mochi with the padded commute arms (engine/commute.js
// winterArm hides the normal arm) on the commute sets and whenever environment.puffer is on.
const COMMUTE_SETS=['snowstop','boarding','bus','transfer','metro','platform','depart']
function dress(ep,lines){
 for(const [i,shot] of ep.shots.entries()){
  const l=lines[i]
  if(l.environment!=null)shot.environment=l.environment
  else if(shot.set==='snow_square')shot.environment={puffer:true}
 }
}
function sleeved(who,shot){return who==='mochi'&&(COMMUTE_SETS.includes(shot.set)||shot.environment?.puffer===true)}
// ---------------------------------------------------------------- V12.1 clock, fixed frames, exit
// Clock and panel points (clock.cjs solidPoints) clear of every actor of the scene but `except` (whose body
// clock.cjs beside() checked against its own torso and head) by CLEAR around the measured outlines.
function clockClear(c,scene,except){
 for(const w of scene.cast){
  if(w===except)continue
  const [x,z,yaw]=scene.place[w]
  for(const q of clockGeo.solidPoints(c,c.side)){
   const band=Math.floor(q[1]/.2),deg=Math.atan2(q[0]-x,q[2]-z)*180/Math.PI
   if(Math.hypot(q[0]-x,q[2]-z)<reachOut(w,band,deg,yaw)+CLEAR)return false
  }
 }
 return Math.abs(c.x)<6.4&&c.z>-2.4
}
// A hand of `who` (standing at its staged place) that reaches the clock's first paper slot, or null.
function clockHand(who,p,c){
 const b=interaction.BODY[who],place={x:p[0],z:p[1],yaw:p[2]},slot=interaction.toLocal(place,clockGeo.slot(c,0).p)
 const ok=['left','right'].map(h=>{const sh=interaction.shoulder(who,h);return [h,Math.hypot(slot[0]-sh[0],slot[1]-sh[1],slot[2]-sh[2])]}).filter(([,d])=>d<=.92*b.reach).sort((a,b)=>a[1]-b[1])
 return ok[0]?.[0]??null
}
// Office clocks (V12.1): a scene gets one when a line sets "clock" or someone sticks a paper on it. It stands at the
// outer side of the scene's first paster (else of the outermost actor), at the lowest comfortable height of everyone
// who sticks a paper on that place's clock in the episode, so the same place keeps the same height. The display time
// and the papers carry over to later scenes in the same place.
function placeClocks(lines,list,cast){
 const acts=i=>actionsOf(lines[i],cast,cast[lines[i].who])
 const height=set=>{const ws=list.filter(x=>x.set===set).flatMap(x=>x.lines.flatMap(i=>acts(i).filter(a=>a.type==='stick'&&interaction.BODY[a.who]).map(a=>a.who)));return ws.length?Math.min(...ws.map(clockGeo.heightFor)):clockGeo.heightFor('mochi')}
 const sets={}
 for(const scene of list){
  const reg=sets[scene.set]??={time:null,papers:[]}
  const asked=scene.lines.filter(i=>lines[i].clock!=null)
  const pasters=[...new Set(scene.lines.flatMap(i=>acts(i).filter(a=>a.type==='stick'&&scene.cast.includes(a.who)).map(a=>a.who)))]
  scene.clockSet=reg
  const timeOf=l=>clockGeo.parseTime(typeof l.clock==='object'?l.clock.time:l.clock)
  if(!asked.length&&!pasters.length)continue
  const y=height(scene.set),first=reg.time??(asked.length?timeOf(lines[asked[0]]):'09:00')
  const times=new Map();let now=first
  for(const i of scene.lines){if(lines[i].clock!=null)now=timeOf(lines[i]);times.set(i,now)}
  reg.time=now
  const at=(w,side)=>{const p=scene.place[w];return {x:p[0],z:p[1],yaw:p[2]}}
  let c=null,why=''
  const p0=pasters.find(w=>interaction.BODY[w])
  if(p0){
   const out=scene.place[p0][0]>=0?1:-1
   for(const side of [out,-out]){const d=clockGeo.beside(p0,at(p0),side,y);if(d&&clockClear(d,scene,p0)){c={...d,paster:p0};why=p0+' '+(side>0?'오른쪽':'왼쪽')+' 옆, '+(d.hand==='left'?'왼손':'오른손')+' 팔 '+Math.round(d.reach*100)+'%';break}}
   if(!c){scene.clockWhy='시계 놓을 자리가 없음: '+p0+' 옆(양쪽)에서 손이 닿고 몸·다른 배우와 겹치지 않는 자리 없음(배우 수를 줄이거나 장면을 나누기)';continue}
  }else{
   // Decoration only: beside the outermost actor on the right, else on the left.
   for(const side of [1,-1]){
    const w=[...scene.cast].sort((a,b)=>side*(scene.place[b][0]-scene.place[a][0]))[0],p=scene.place[w]
    const d=interaction.BODY[w]?clockGeo.beside(w,at(w),side,y):{x:r3(p[0]+side*(girth(w)+.55)),z:r3(p[1]+.1),yaw:-side*45,y,side}
    if(d&&clockClear(d,scene,interaction.BODY[w]?w:null)){c={...d,paster:null};why=w+' '+(side>0?'오른쪽':'왼쪽')+' 옆(장식)';break}
   }
   if(!c){scene.clockWhy='시계 놓을 자리가 없음';continue}
  }
  scene.clock={...c,time:first,times,why}
 }
 return sets
}
// A fixed camera that frames these world points ([x,y,z]) from orbit (degrees, 0 = front) in the portrait lens, with
// 14% room on every side, the lens level at the middle of the points; focus on `focus` (a world point).
function fixedFrame(points,orbit,focus){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),zs=points.map(p=>p[2])
 const L=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,(Math.min(...zs)+Math.max(...zs))/2]
 const o=orbit*Math.PI/180,back=[Math.sin(o),Math.cos(o)],right=[Math.cos(o),-Math.sin(o)]
 let dist=1.2
 for(const q of points){
  const dx=q[0]-L[0],dz=q[2]-L[2],along=dx*back[0]+dz*back[1],lat=dx*right[0]+dz*right[1]
  dist=Math.max(dist,along+Math.abs(lat)/(TAN_H*.86),along+Math.abs(q[1]-L[1])/(TAN_V*.86))
 }
 const f=focus??L,depth=dist-((f[0]-L[0])*back[0]+(f[2]-L[2])*back[1])
 return {x:r3(L[0]),z:r3(L[2]),orbit:Math.round(orbit*10)/10,dist:r3(dist),height:r3(L[1]),eyeY:r3(L[1]+.1),focusZ:r3(dist-depth),aperture:.8}
}
// Points that frame an actor from the knees to above the head at its staged place.
// Points a fixed frame keeps on the picture for an actor: its standing width up to the ear tips, and (with reach data)
// its head sphere, which sits ahead of the feet toward where it faces (mochi's face is about 0.4 m off its place).
function body(w,p){
 const k=SCALE[w]??1,h=top(w),half=.78*k,out=[[p[0]-half,h+.06,p[1]],[p[0]+half,h+.06,p[1]],[p[0]-half,.33*h,p[1]],[p[0]+half,.33*h,p[1]]]
 const b=interaction.BODY[w]
 if(b){const c=interaction.toWorld({x:p[0],z:p[1],yaw:p[2]},b.head),R=b.headR;out.push([c[0]-R,c[1],c[2]],[c[0]+R,c[1],c[2]],[c[0],c[1],c[2]-R],[c[0],c[1],c[2]+R])}
 return out
}
const clockFace=c=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>clockGeo.world(c,[u*(clockGeo.FACE.w/2+.04),c.y+v*(clockGeo.FACE.h/2+.06),clockGeo.FRONT]))
const headOf=(w,p)=>[p[0],.82*top(w),p[1]]
// Camera keys for the clock insert: straight at the display, turned 14 degrees toward the lens, from the distance where
// the whole display width fills 86% of the portrait picture (about 1.64 m; at 1.25 m its corners left the frame).
const INSERT_DIST=r3(clockGeo.FACE.w/2/(TAN_H*.86))
function clockInsert(c){
 const f=clockGeo.world(c,[0,c.y,clockGeo.FRONT]),o=c.yaw+14*c.side
 return {x:r3(f[0]),z:r3(f[2]),orbit:o,dist:INSERT_DIST,height:r3(c.y),eyeY:r3(c.y+.04),focusZ:0,aperture:.7}
}
// Is a world point (with radius r) outside the camera's horizontal view (keys as the stage reads them)?
function outOfView(k,q,r){
 const o=k.orbit*Math.PI/180,C=[k.x+k.dist*Math.sin(o)+.08*Math.cos(o),k.z+k.dist*Math.cos(o)-.08*Math.sin(o)]
 const f=[k.x-C[0],k.z-C[1]],n=Math.hypot(...f),fw=[f[0]/n,f[1]/n],rt=[fw[1],-fw[0]]
 const d=[q[0]-C[0],q[1]-C[1]],depth=d[0]*fw[0]+d[1]*fw[1],lat=d[0]*rt[0]+d[1]*rt[1]
 return depth<=0||Math.abs(lat)-r>depth*TAN_H
}
// Runs after the final timing is known (cadence) so nothing keeps the provisional 2.5 s line length.
// Actors a hand plan occupies (also used by decorate() for the crowd gaze).
const people=p=>[p.who,p.partner,p.giver,p.receiver].filter(Boolean)
function actions(ep,s,lines,list,cast){
 const studio=ep.studio,voices=ep.voices.map((v,i)=>({...v,duration:lines[i].duration}))
 const plans=[],quiet=new Set(),runs=[],force={},near=[]
 // Overlap with a tolerance: a scene end and the next shot start are sums of the same durations in another order.
 const clash=(whos,t0,t1)=>plans.some(p=>people(p).some(w=>whos.includes(w))&&p.t0<t1-1e-6&&t0<p.t1-1e-6)
 const sceneEnd=scene=>{const last=ep.shots[scene.lines.at(-1)];return last.start+last.dur}
 const note=(i,it,why)=>{studio.lines[i]??={};(studio.lines[i].actions??=[]).push({...it,why})}
 // V12.1: clocks first (a stick needs its scene's clock; an exit walks around it), fixed frames per line.
 const sets=placeClocks(lines,list,cast),fixed={},exits=[]
 for(const scene of list)if(scene.clock||scene.clockWhy)studio.scenes.find(x=>x.id===scene.id).clock=scene.clock?{x:scene.clock.x,z:scene.clock.z,yaw:scene.clock.yaw,y:scene.clock.y,side:scene.clock.side,paster:scene.clock.paster,time:scene.clock.time,why:scene.clock.why}:{why:scene.clockWhy}
 const sfxGain=g=>r3(g*(ep.pacing==='8.1'?.53:1))
 for(const [i,l] of lines.entries()){
  const scene=list.find(x=>x.lines.includes(i))
  for(const m of MENTION)if(m[0].test(l.text)&&!actionsOf(l,cast,cast[l.who]).some(a=>a.type===m[1]))
   studio.skipped.push({line:i+1,what:m[1],why:'대사에 언급만 있고 action 지시가 없어 기본 연기 유지'})
  for(const a of actionsOf(l,cast,cast[l.who])){
   const skip=why=>studio.skipped.push({line:i+1,what:a.type,who:a.who,why})
   const spec=ACTIONS[a.type]
   if(!spec){skip(a.type==='typing'||a.type==='mouse'?'책상 자리 배치가 필요해 일반 대본 자동 연출에서 제외':'전달·먹기는 손 위치 설계가 필요해 장면 JSON(interactions)으로만 지원');continue}
   if(!scene.cast.includes(a.who)){skip('해당 배우가 이 장면에 없음');continue}
   const covers=(ids,whos)=>ids.filter(id=>whos.some(w=>sleeved(w,ep.shots.find(x=>x.id===id))))
   if(spec.stick){
    // V12.1: press a time paper onto the scene's clock and smooth it; the clock keeps it from the contact on.
    const c=scene.clock
    if(!c){skip(scene.clockWhy??'이 장면에 시계가 없음');continue}
    if(!interaction.BODY[a.who]){skip('손 도달 데이터가 없는 배우(engine/interaction/plan.cjs BODY)');continue}
    const hand=c.paster===a.who?c.hand:clockHand(a.who,scene.place[a.who],c)
    if(!hand){skip('시계가 이 배우의 손에 닿지 않음(시계는 '+(c.paster??'다른 배우')+' 옆): 붙이는 배우를 장면의 첫 붙이는 배우로');continue}
    const shot=ep.shots[i],v=ep.voices[i]
    const contact=r3(a.at!=null?v.start+a.at:shot.start+.25+STICK.reach)
    const t0=r3(contact-STICK.reach),release=r3(contact+STICK.press),t1=r3(release+STICK.back)
    if(t0<shot.start+.05-1e-6){skip('at이 너무 일러 손을 뻗을 시간이 없음(붙는 순간은 컷 시작 '+(STICK.reach+.05)+'초 뒤부터)');continue}
    if(t1>sceneEnd(scene)-.05){skip('장면이 끝나기 전에 붙이고 손을 거둘 시간이 없음(약 '+r3(STICK.reach+STICK.press+STICK.back)+'초 필요)');continue}
    const ids=ep.shots.filter(x=>x.scene===scene.id&&x.start<t1&&x.start+x.dur>t0).map(x=>x.id)
    const hidden=covers(ids,[a.who]);if(hidden.length){skip('패딩·외투 팔로 바뀌는 배우는 손 접촉을 지원하지 않음 · '+hidden.join(', '));continue}
    if(clash([a.who],t0,t1)){skip('같은 배우의 다른 손 동작과 시간이 겹침');continue}
    const reg=scene.clockSet,k=reg.papers.length
    const it={id:'v10_stick_'+(plans.length+1),type:'stick',who:a.who,hand,text:a.text.trim(),layer:k,slot:clockGeo.slot(c,k),times:{contact,release},t0,t1,shots:ids}
    plans.push(it);reg.papers.push({text:it.text,at:contact})
    ep.sfx.push({file:'tape.wav',t:contact,gain:sfxGain(.75)})
    ep.shots.forEach((x,k2)=>{if(ids.includes(x.id)&&ep.voices[k2].who===a.who)quiet.add(k2)})
    fixed[i]??={kind:'stick',who:a.who,orbit:c.yaw*.45,why:'시계 종이 붙이기: 배우와 시계가 함께 보이는 고정 구도'}
    note(i,it,'대본 action stick · 시계('+c.time+') 위 '+(k+1)+'번째 종이 "'+it.text+'" · '+(hand==='left'?'왼손':'오른손')+' · 붙는 순간 컷 '+r3(contact-shot.start)+'초')
    continue
   }
   if(spec.exit){
    // V12.1: walk out of the frame in the middle of a scene (after the actor's own line), the camera stays.
    const shot=ep.shots[i],v=ep.voices[i],who=a.who
    if(!locomotion.BUILD[who]){skip('걷기 자료가 없는 배우(engine/animation/locomotion.cjs BUILD)');continue}
    if(runs.some(r=>r.who===who&&r.scene===scene.id)){skip('이 장면에서 이미 다른 이동 경로(달리기·전달 걸음)를 씀');continue}
    if(scene.exit){skip('한 장면에 걸어 나가기는 하나만');continue}
    const later=scene.lines.filter(k=>k>i&&ep.voices[k].who===who)
    if(later.length){skip('나간 뒤 '+(later[0]+1)+'번째 줄에서 다시 말함(나가는 줄을 그 배우의 이 장면 마지막 줄로)');continue}
    let start=a.at!=null?v.start+a.at:v.who===who?v.start+lines[i].duration+.25:v.start+.3
    for(const it of plans)if(people(it).includes(who)&&it.t1>shot.start&&it.t0<sceneEnd(scene))start=Math.max(start,(it.retract??it.t1)+.15)
    start=r3(Math.max(start,shot.start+.2))
    const [x,z,yaw]=scene.place[who],side=a.side?(a.side==='right'?1:-1):(x>=0?1:-1),g=girth(who)
    // Around the clock: straight back past the panel, then out behind it.
    const c=scene.clock,path=[[x,z]]
    if(c&&c.side===side){const back=r3(Math.min(...clockGeo.solidPoints(c,side).map(q=>q[2]))-g-.3);path.push([r3(x-side*.1),back])}
    const y0=path.at(-1)[1],far=r3(Math.max(-6.6,Math.min(6.6,x+side*4.5)))
    path.push([far,y0])
    // Camera of this line: the walker where it stands (and the scene's clock), from the front; it stays there.
    const keys=fixedFrame([...body(who,scene.place[who]),...c?clockFace(c):[]],c?c.yaw*.3:0,headOf(who,scene.place[who]))
    // Clearance along the path, sampled every 10 cm: the walker's body (torso half width, not the gesture outline:
    // a walker does not gesture) at least 8 cm from the clock, and from every other actor never closer than where the
    // walker stood (or than body plus their measured outline and 5 cm).
    const poly=locomotion.polyline(path),L=poly.length,R=interaction.BODY[who]?Math.max(...interaction.BODY[who].torso.map(([,r])=>r[0])):.5*(SCALE[who]??1)
    let blocked=null
    for(let d=.1;d<=L&&!blocked;d+=.1){
     const [px,pz]=poly.at(d)
     for(const w of scene.cast)if(w!==who){
      const [ox,oz,oy]=scene.place[w],now=Math.hypot(ox-px,oz-pz),deg=Math.atan2(px-ox,pz-oz)*180/Math.PI
      let need=0;for(let band=0;band<(OUTLINE[w]?.length??0);band++)need=Math.max(need,R+reachOut(w,band,deg,oy)+.05)
      if(now<Math.min(need,Math.hypot(ox-x,oz-z)-.01)){blocked=w;break}
     }
     if(!blocked&&c)for(const q of clockGeo.solidPoints(c,c.side))if(Math.hypot(q[0]-px,q[2]-pz)<R+.08){blocked='시계';break}
    }
    if(blocked){skip('나가는 길이 막힘('+blocked+'): side를 반대로 하거나 배우가 줄 끝에 서도록');continue}
    // Walk: ease in over 0.6 s, then EXIT.speed, ease out at the end; the walker turns into the walk as it sets off.
    const cruise=(L-.7)/EXIT.speed,walk=[[0,0],[start,0],[r3(start+.6),.35],[r3(start+.6+cruise),r3(L-.35)],[r3(start+1.2+cruise),r3(L)]]
    const walking=shot.naturalMotion!==false
    const curve=locomotion.curve(walk,walking)
    let out=null
    for(let t=start;t<=walk.at(-1)[0]+1e-6;t=r3(t+1/30))if(outOfView(keys,poly.at(curve(t)[0]),g+EXIT.margin)){out=r3(t);break}
    if(out==null){skip('걸어도 화면 밖으로 나가지 못함(무대 끝 '+far+'m)');continue}
    if(out>sceneEnd(scene)-.05){skip('장면이 끝나기 전에 화면 밖으로 나갈 시간이 없음(나가기 시작부터 약 '+r3(out-start+.05)+'초 필요): 다음 줄을 더하거나 at을 앞당기기');studio.skipped.at(-1).out=out;continue}
    const heading=Math.atan2(path[1][0]-x,path[1][1]-z)*180/Math.PI,face=r3(((yaw-heading)%360+540)%360-180)
    const track={who,path,keys:walk,walk:walking,face:[[0,face],[start,face],[r3(start+EXIT.turn),0]]}
    runs.push({scene:scene.id,who,kind:'exit',name:'v10_exit_'+(runs.length+1),track,shot:shot.id})
    // Gone from every shot of the scene that starts once the walker is out of this frame.
    for(const x2 of ep.shots)if(x2.scene===scene.id&&x2.start>=out-1e-6)x2.actors=x2.actors.filter(q=>q.who!==who)
    // A bag to leave with (mochi's backpack) from this line's cut on.
    const bag=who==='mochi'&&a.bag!==false
    if(bag)for(const x2 of ep.shots)if(x2.scene===scene.id&&x2.start>=shot.start-1e-6)for(const q of x2.actors)if(q.who===who)q.carry='backpack'
    if(v.who===who)quiet.add(i)
    const end=poly.at(L)
    scene.exit={line:i,who,start,out,end:walk.at(-1)[0],point:[end[0],r3(.82*top(who)),end[1]]}
    exits.push(scene.exit)
    fixed[i]={kind:'exit',who,keys,why:'걸어 나가기: 카메라는 자리에 남음(나가는 배우를 따라가지 않음)'}
    note(i,{type:'exit',who,t0:start,t1:out,walkEnd:walk.at(-1)[0],side:side>0?'right':'left',path,bag},'대본 action exit · '+r3(L)+'m 걸어 '+(side>0?'오른쪽':'왼쪽')+' 화면 밖으로'+(path.length>2?'(시계 뒤로 돌아)':'')+(bag?', 가방을 메고':'')+' · 컷 '+r3(out-shot.start)+'초에 화면 밖')
    continue
   }
   if(spec.move){
    // Run in from off frame to the staged place and skid to a stop, on the scene's first line.
    const shot=ep.shots[i]
    if(scene.lines[0]!==i){skip('달려 들어오기는 장면 첫 줄에서만 가능(앞 컷에 이미 서 있음)');continue}
    if(!locomotion.BUILD[a.who]){skip('달리기 자료가 없는 배우(engine/animation/locomotion.cjs BUILD)');continue}
    if(runs.some(r=>r.scene===scene.id)){skip('한 장면에 달려 들어오기는 하나만');continue}
    if(shot.dur<RUN.keys.at(-1)[0]+.3){skip('컷이 짧아 도착 전에 끝남');continue}
    const enabled=s.lines[i].weightShift??s.weightShift
    const track=runTrack(a.who,scene.place[a.who],shot.start,enabled?'weight':undefined)
    runs.push({scene:scene.id,who:a.who,name:'v10_run_'+(runs.length+1),track,shot:shot.id,arrive:r3(shot.start+RUN.keys.at(-1)[0])})
    if(ep.voices[i].who===a.who)quiet.add(i)
    force[i]={mode:'track',subject:a.who,why:'달려 들어오기: 따라가기'}
    note(i,{type:'run',who:a.who,t0:r3(shot.start),t1:runs.at(-1).arrive},'대본 action run · 화면 밖에서 장면 자리까지 '+RUN.dist+'m, 급정거 후 자리 방향으로 돌기')
    continue
   }
   if(spec.give){
    const giver=a.who,receiver=a.partner
    if(!receiver||!scene.cast.includes(receiver)){skip('받는 배우(to)가 이 장면에 없음');continue}
    if(!interaction.BODY[giver]||!interaction.BODY[receiver]){skip('손 도달 데이터가 없는 배우(engine/interaction/plan.cjs BODY)');continue}
    if(!scene.handoff?.reach&&!scene.handoff?.desk){skip(scene.handoff?.why??'두 배우 장면에서만 전달 배치 가능');continue}
    if(scene.gave){skip('한 장면에 전달은 하나만(받은 소품을 장면 끝까지 듦)');continue}
    const t0=r3(Math.max(ep.shots[i].start+.25,runs.find(r=>r.scene===scene.id)?.arrive+.3||0))
    if(scene.handoff.desk){
     // V12.0 desk handoff: lay the papers on a standing table, step back, then the receiver bows and picks them up.
     const d=scene.handoff.desk
     if(runs.some(r=>[giver,receiver].includes(r.who)&&r.scene===scene.id)){skip('두 배우 중 한 명이 이미 달리기 경로를 써서 책상에 놓고 물러서기·다가가기를 넣을 수 없음');continue}
     // The giver lets go, draws its paw back (retract), then steps away; the receiver bows only once the heads are apart.
     const stepAt=r3(t0+2.6),stepLen=r3(.4+.6*d.step.metres),walkAt=r3(stepAt+stepLen),walkLen=r3(.4+.6*d.approach.metres)
     const reach=r3(walkAt+walkLen),contact=r3(reach+1)
     const times={offer:t0,present:r3(t0+.9),place:r3(t0+1.55),release:r3(t0+1.85),reach,contact,settle:r3(contact+1)}
     const it={id:'v10_give_'+(plans.length+1),type:'handoff',prop:DESK_PROP[a.prop??'papers'],giver,receiver,grips:d.grips,drop:.03,
      ...(d.fullLift?{fullLift:true}:{}),...(d.shoulderSweep?{shoulderSweep:d.shoulderSweep}:{}),desk:{p:d.spot,yaw:d.yaw},deskLean:d.deskLean,deskHold:d.deskHold,holdPitch:d.holdPitch,stableGrip:true,times,retract:r3(times.release+.7)}
     if(times.settle+DESK_TURN>sceneEnd(scene)-.1){skip('장면이 끝나기 전에 책상 전달을 마칠 시간이 없음(약 '+r3(times.settle+DESK_TURN-t0+.1)+'초 필요)');continue}
     const ids=ep.shots.filter(x=>x.scene===scene.id&&x.start+x.dur>t0).map(x=>x.id)
     const hidden=covers(ids,[giver,receiver]);if(hidden.length){skip('패딩·외투 팔로 바뀌는 배우는 손 접촉을 지원하지 않음 · '+hidden.join(', '));continue}
     if(clash([giver,receiver],t0,sceneEnd(scene))){skip('같은 배우의 다른 손 동작과 시간이 겹침');continue}
     const cut=ep.shots[i].start
     Object.assign(it,{t0:t0-cut<=.5?r3(cut):t0,t1:sceneEnd(scene),shots:ids});scene.gave=true
     plans.push(it)
     // Steps back away from the table keeping the planned facing (face: offset from the path's heading), so its paw
     // reaches the table as planned before the step.
     // (face from the rounded path end, so the heading plus face is the planned facing exactly)
     const [x,z,yaw]=scene.place[giver],dir=d.step.dir,len=Math.max(.8,d.step.metres+.2),end=[r3(x+len*dir[0]),r3(z+len*dir[1])]
     const face=r3(((yaw-Math.atan2(end[0]-x,end[1]-z)*180/Math.PI)%360+540)%360-180)
     runs.push({scene:scene.id,who:giver,kind:'step',name:'v10_step_'+(runs.length+1),
      track:{who:giver,path:[[x,z],end],keys:[[0,0],[stepAt,0],[r3(stepAt+stepLen),d.step.metres]],face:[[0,face]]}})
     // The receiver walks forward (face 0: along its facing) up to its pick place at the table. Once it stands up
     // with the board it turns in place toward the lens (deskTurn): it faces the table side-on to the camera, and the
     // board held at its chest is only seen from the front.
     const f=d.approach.from,ry=f.yaw*Math.PI/180,more=.2,turn=deskOrbit(d)-d.receiver.yaw
     runs.push({scene:scene.id,who:receiver,kind:'step',name:'v10_step_'+(runs.length+1),
      track:{who:receiver,path:[[f.x,f.z],[r3(d.receiver.x+more*Math.sin(ry)),r3(d.receiver.z+more*Math.cos(ry))]],keys:[[0,0],[walkAt,0],[reach,d.approach.metres]],
       face:[[0,0],[r3(times.settle),0],[r3(times.settle+DESK_TURN),turn]]}})
     it.turn={at:r3(times.settle),end:r3(times.settle+DESK_TURN),degrees:turn}
     // The table stands in every shot of the scene.
     for(const x of ep.shots)if(x.scene===scene.id)(x.props??=[]).push({type:'side_table',x:d.table.x,y:0,z:d.table.z,yaw:0,scale:1,top:d.top})
     ep.shots.forEach((x,k)=>{if(!ids.includes(x.id))return
      const v=ep.voices[k]
      if(v.who===receiver&&x.start+x.dur>reach-.3||v.who===giver&&x.start<it.retract)quiet.add(k)
      if(x.start<times.settle&&x.start+x.dur>t0)force[k]={mode:'pair',subject:v.who,why:'책상 전달: 두 배우와 탁자가 함께 보이는 구도'}})
     note(i,it,'대본 action handoff · '+it.prop+' · '+scene.handoff.why+' → 책상 전달(탁자 '+d.top+'m, 주는 배우 놓고 '+d.step.metres+'m 물러섬, 받는 배우 '+d.approach.metres+'m 다가와 '+d.deskLean+'° 숙여 집기)')
     continue
    }
    const it={id:'v10_give_'+(plans.length+1),...handoffItem(a,t0,scene.handoff.hand)}
    if(it.times.settle>sceneEnd(scene)-.1){skip('장면이 끝나기 전에 전달을 마칠 시간이 없음');continue}
    const ids=ep.shots.filter(x=>x.scene===scene.id&&x.start+x.dur>t0).map(x=>x.id)
    const hidden=covers(ids,[giver,receiver]);if(hidden.length){skip('패딩·외투 팔로 바뀌는 배우는 손 접촉을 지원하지 않음 · '+hidden.join(', '));continue}
    if(clash([giver,receiver],t0,it.retract)){skip('같은 배우의 다른 손 동작과 시간이 겹침');continue}
    // The giver holds the prop still from the cut when the offer comes right after it (no acting swing on a held prop;
    // the stage eases the hold in over the 0.3 s before t0, which then falls before the cut).
    const cut=ep.shots[i].start,hold=t0-cut<=.5?r3(cut):t0
    Object.assign(it,{t0:hold,t1:sceneEnd(scene),shots:ids});scene.gave=true
    plans.push(it)
    // Big heads meet over a hand-sized prop (measured: about 1 mm apart at the contact, at any place the giver's reach
    // allows). From just before the reach the camera looks over one actor's shoulder, so the near head covers the
    // point where the heads meet; once the giver has let go it takes a half step back and the heads part.
    const stepAt=r3(it.times.release+.15),stepLen=.6,stepping=!runs.some(r=>r.who===giver&&r.scene===scene.id)
    const close=[r3(it.times.present-.15),stepping?r3(stepAt+stepLen+.1):sceneEnd(scene)]
    near.push({id:it.id,start:close[0],end:close[1]})
    if(!stepping)studio.skipped.push({line:i+1,what:'step back',who:giver,why:'주는 배우가 이미 달리기 경로를 써서 뒷걸음을 넣지 않음(장면 끝까지 어깨 너머 구도)'})
    else{
     const [x,z,yaw]=scene.place[giver],back=(yaw+180)*Math.PI/180,step=.35,at=stepAt
     runs.push({scene:scene.id,who:giver,kind:'step',name:'v10_step_'+(runs.length+1),
      track:{who:giver,path:[[x,z],[r3(x+.8*Math.sin(back)),r3(z+.8*Math.cos(back))]],keys:[[0,0],[at,0],[r3(at+stepLen),step]],face:[[0,-180]]}})
    }
    // The giver's hands are busy until the retract, the receiver's to the end of the scene (it keeps the prop).
    ep.shots.forEach((x,k)=>{if(!ids.includes(x.id))return
     const v=ep.voices[k]
     if(v.who===receiver||v.who===giver&&x.start<it.retract)quiet.add(k)
     if(x.start<close[1]&&x.start+x.dur>close[0])force[k]={mode:'shoulder',subject:v.who,why:'전달: 머리가 가까워지는 동안 어깨 너머(앞 머리가 맞닿는 지점을 가림), 손과 소품이 보이는 구도'}
     else if(x.start<it.times.settle&&x.start+x.dur>t0)force[k]??={mode:'pair',subject:v.who,why:'전달: 두 배우와 손이 함께 보이는 구도'}})
    note(i,it,'대본 action handoff · '+it.prop+' · 배치 손 도달 '+scene.handoff.reach+' · 함께 잡기 '+r3(it.times.release-it.times.contact)+'초 · 받은 배우가 장면 끝까지 듦')
    continue
   }
   if(spec.mouth){
    if(!interaction.BODY[a.who]){skip('손 도달 데이터가 없는 배우(engine/interaction/plan.cjs BODY)');continue}
    // In a gap of the eater's own speech: lift, bite, lowering and at least 1.7 s of chewing (four cheek changes at the
    // chew rate) fit before its next line, since chewing stops when it speaks.
    const from=ep.shots[i].start+.12,to=sceneEnd(scene)-.1
    const win=freeWindows(voices,a.who,from,to).find(([x,y])=>y-x>=spec.len)
    if(!win){skip('먹는 배우 대사와 겹치지 않는 '+spec.len+'초 빈 구간이 없음');continue}
    const lift=r3(win[0]+.1),bite=r3(lift+.8),away=r3(bite+.6),chew=[r3(bite+.17),r3(Math.min(away+1.6,win[1]-.05,to))]
    const ids=ep.shots.filter(x=>x.scene===scene.id&&x.start<chew[1]&&x.start+x.dur>lift-.4).map(x=>x.id)
    const hidden=covers(ids,[a.who]);if(hidden.length){skip('패딩·외투 팔로 바뀌는 배우는 손 접촉을 지원하지 않음 · '+hidden.join(', '));continue}
    const t0=ep.shots.find(x=>x.id===ids[0]).start,t1=chew[1]
    if(clash([a.who],t0,t1)){skip('같은 배우의 다른 손 동작과 시간이 겹침');continue}
    const it={id:'v10_eat_'+(plans.length+1),type:'eat',who:a.who,food:'drumstick',hand:a.hand??'right',times:{lift,bite,away},chew,shots:ids,t0,t1}
    plans.push(it)
    ep.shots.forEach((x,k)=>{if(!ids.includes(x.id))return
     if(ep.voices[k].who===a.who)quiet.add(k)
     if(x.start<away&&x.start+x.dur>lift)force[k]??={mode:scene.cast.length>1?'pair':'push',subject:scene.cast.length>1?ep.voices[k].who:a.who,why:'한입: 손과 입이 함께 보이는 구도'}})
    note(i,it,'대본 action eat · 본인 대사 사이 빈 구간에서 들기→한입→내리기, 씹기는 대사에 양보')
    continue
   }
   if(!interaction.BODY[a.who]){skip('손 도달 데이터가 없는 배우(engine/interaction/plan.cjs BODY)');continue}
   if(spec.pair){
    a.partner=a.partner??scene.cast.find(x=>x!==a.who)
    if(!a.partner||a.who===a.partner||scene.cast.length!==2||!scene.cast.includes(a.partner)){skip('짝 동작은 상대와 둘이 나오는 장면이 필요함');continue}
    if(!fitsPair(a.type,a.who,a.partner)){skip('이 방향의 짝 동작은 팔 도달 거리 또는 머리 간격이 맞지 않음');continue}
    const at=scene.place,[left,right]=[...scene.cast].sort((u,v)=>at[u][0]-at[v][0])
    const p=pairPlace(a.type,left,right)
    if(at[left][0]!==p.left[0]||at[left][1]!==p.left[1]){skip('이 장면은 다른 짝 동작 배치를 쓰고 있음');continue}
   }
   // Inside this scene, from this line's shot on, in a gap of the actor's own speech (and the partner's).
   const shots=ep.shots.filter((x,k)=>k>=i&&scene.lines.includes(k))
   const from=ep.shots[i].start+.12,to=shots.at(-1).start+shots.at(-1).dur-.08
   let wins=freeWindows(voices,a.who,from,to)
   if(a.partner)wins=wins.flatMap(([x,y])=>freeWindows(voices,a.partner,x,y))
   const win=wins.find(([x,y])=>y-x>=1.4)
   if(!win){skip('대사와 겹치지 않는 1.4초 이상의 빈 구간이 없음');continue}
   const t0=r3(win[0]+.08),t1=r3(Math.min(win[1]-.04,t0+spec.len))
   const ids=ep.shots.filter(x=>x.scene===scene.id&&x.start<t1&&x.start+x.dur>t0).map(x=>x.id)
   const covered=ids.filter(id=>[a.who,a.partner].some(w=>w&&sleeved(w,ep.shots.find(x=>x.id===id))))
   if(covered.length){skip('패딩·외투 팔(engine/commute.js)로 바뀌는 배우는 손 접촉을 지원하지 않음 · '+covered.join(', '));continue}
   if(clash([a.who,a.partner].filter(Boolean),t0,t1)){skip('같은 배우의 다른 손 동작과 시간이 겹침');continue}
   const it={id:'v10_'+a.type+'_'+(plans.length+1),type:a.type,who:a.who,...(a.partner?{partner:a.partner}:{}),t0,t1,shots:ids,
    ...(spec.pair&&!(a.who==='bear'&&a.partner==='mochi')?{fitPair:true}:{}),...(a.type==='phone'?{message:a.message??''}:{}),...(a.hand?{hand:a.hand}:{})}
   plans.push(it)
   // The speaking actor's own hand gestures would fight the prop or the partner's body.
   ep.shots.forEach((x,k)=>{if(ids.includes(x.id)&&[a.who,a.partner].includes(ep.voices[k].who))quiet.add(k)})
   studio.lines[i]??={}
   ;(studio.lines[i].actions??=[]).push({...it,why:'대본 action 지시 · 본인 대사 사이 빈 구간 '+r3(t1-t0)+'초'+(quiet.size?' · 겹치는 컷의 대사 손짓 생략':'')})
  }
 }
 // V12.1: clock props in every shot of their scene, with the papers stuck so far in that place (shot time).
 for(const scene of list){
  const c=scene.clock;if(!c)continue
  for(const i of scene.lines){
   const shot=ep.shots[i],end=shot.start+shot.dur
   ;(shot.props??=[]).push({type:'office_clock',x:c.x,y:0,z:c.z,yaw:c.yaw,scale:1,
    clock:{time:c.times.get(i),y:c.y,side:c.side,papers:scene.clockSet.papers.filter(p=>p.at<end).map(p=>({text:p.text,at:r3(p.at-shot.start)}))}})
  }
 }
 return {plans,quiet,runs,force,near,fixed,exits,sets}
}
function decorate(ep,s,lines,list,cast,{plans,runs,force,near,fixed={},exits=[]}){
 // A listener reaction cut poses only the listener; while heads are close in a handoff both must stay in shot.
 for(const c of near)for(const shot of ep.shots){
  const r=shot.reaction
  if(r&&r.start<c.end&&r.end>c.start){(ep.studio.droppedCuts??=[]).push({shot:shot.id,reaction:r,why:'전달 중에는 두 배우를 함께 둠(반응 컷 생략)'});shot.reaction=null}
 }
 // A run-in shot follows the runner to its stop without cutting away to a listener and back.
 for(const r of runs.filter(r=>r.kind!=='step')){
  const shot=ep.shots.find(x=>x.id===r.shot)
  if(shot?.reaction){(ep.studio.droppedCuts??=[]).push({shot:shot.id,reaction:shot.reaction,why:r.kind==='exit'?'걸어 나가는 컷은 고정 구도로 끝까지 둠(반응 컷 생략)':'달려 들어오는 컷은 끊지 않고 따라감(반응 컷 생략)'});shot.reaction=null}
 }
 // V12.1: fixed frames (stick, exit) and clock inserts are whole-shot cameras: no listener cut inside them.
 for(const [i,shot] of ep.shots.entries())if((fixed[i]||lines[i].framing==='clock')&&shot.reaction){(ep.studio.droppedCuts??=[]).push({shot:shot.id,reaction:shot.reaction,why:'고정 구도·시계 클로즈업 컷(반응 컷 생략)'});shot.reaction=null}
 const studio=ep.studio,state=new Map(),modes=[]
 // Who a line is said to (V10.3, three or more): the last other speaker in the scene, else the next one, else the
 // nearest actor; a thought (inner) is not heard, so nobody answers it. Two-shots and the speaker's gaze use it;
 // listeners look at the speaker.
 // V12.1: an actor who walked out (or is walking out) after its exit line is nobody's partner any more.
 const gone=(scene,i,w)=>!!scene.exit&&scene.exit.who===w&&i>scene.exit.line
 const here=(scene,i,w)=>ep.shots[i].actors.some(a=>a.who===w)&&!gone(scene,i,w)
 const addressee=(scene,i)=>{
  const who=ep.voices[i].who,k=scene.lines.indexOf(i),by=j=>!lines[scene.lines[j]].inner&&here(scene,i,ep.voices[scene.lines[j]].who)&&ep.voices[scene.lines[j]].who
  for(let j=k-1;j>=0;j--)if(by(j)&&by(j)!==who&&scene.cast.includes(by(j)))return by(j)
  for(let j=k+1;j<scene.lines.length;j++)if(by(j)&&by(j)!==who&&scene.cast.includes(by(j)))return by(j)
  const p=scene.place?.[who]??[0,0]
  return scene.cast.filter(w=>w!==who&&here(scene,i,w)).sort((a,b)=>Math.hypot(scene.place[a][0]-p[0],scene.place[a][1]-p[1])-Math.hypot(scene.place[b][0]-p[0],scene.place[b][1]-p[1]))[0]
 }
 // Where an actor is looking at line i (the gaze rules below): at the last spoken line's speaker, or, when that was
 // itself, at whom it spoke to. Thoughts are skipped.
 const gazeAt=(scene,i,who)=>{
  const k=scene.lines.indexOf(i)
  for(let j=k;j>=0;j--){const n=scene.lines[j];if(lines[n].inner)continue;const w=ep.voices[n].who;return w===who?addressee(scene,n):w}
  return addressee(scene,i)
 }
 const attentionPlan=new Map(list.filter(scene=>scene.lines.some(i=>s.lines[i].gazeActing??lines[i].gazeActing??s.gazeActing)).map(scene=>[scene.id,attention.dialogue(scene,lines,ep.voices,cast,addressee)]))
 for(const [i,shot] of ep.shots.entries()){
  const l=lines[i],v=ep.voices[i],scene=list.find(x=>x.lines.includes(i)),local=x=>Math.max(0,r3(x-shot.start))
  const row=studio.lines[i]??={}
  const first=scene.lines[0]===i
  // V11.6 moments: purpose of the cut, and who reacts when (before the camera plan below reads shot.reaction).
  const moment=s.lines[i].moments??s.moments
  if(moment)row.moment=moments.decide({shot,i,scene,lines,voices:ep.voices,names:cast,actions:plans.some(p=>p.shots.includes(shot.id)),addressee:addressee(scene,i),first,reveal:s.lines[i].reveal})
  // Place: weather, wind, light. Explicit values (including false) win.
  const wind=OUTDOOR[shot.set]
  if(l.film!=null||s.film!=null)shot.film=l.film??s.film
  else shot.film={preset:LIGHT[shot.set]??'neutral'}
  const gazeActing=s.lines[i].gazeActing??l.gazeActing??s.gazeActing
  if(gazeActing!=null)shot.gazeActing=gazeActing
  const bodyPosture=s.lines[i].bodyPosture??l.bodyPosture??s.bodyPosture
  if(bodyPosture!=null)shot.bodyPosture=bodyPosture
  const emotionGestures=s.lines[i].emotionGestures??l.emotionGestures??s.emotionGestures
  if(emotionGestures!=null)shot.emotionGestures=emotionGestures
  const naturalMotion=s.lines[i].naturalMotion??l.naturalMotion??s.naturalMotion
  if(naturalMotion!=null)shot.naturalMotion=naturalMotion
  const speechTiming=s.lines[i].speechTiming??l.speechTiming??s.speechTiming
  if(speechTiming!=null)shot.speechTiming=speechTiming
  const secondary=s.lines[i].secondaryMotion??l.secondaryMotion??s.secondaryMotion
  if(secondary!=null)shot.secondaryMotion=secondary
  const fabric=l.fabric??s.fabric
  if(fabric!=null)shot.fabric=fabric
  else shot.fabric=true
  if(l.windKeys!=null)shot.windKeys=l.windKeys
  else if(wind&&shot.fabric!==false){
   const seed=Math.abs(Math.sin((s.seed??10)*31.7+i*7.3)),d=shot.dur
   shot.wind=wind
   shot.windKeys=[[0,r3(wind)],[r3(d*(.35+.2*seed)),r3(Math.min(1,wind+.22+.1*seed))],[Math.floor(d*1000)/1000,r3(wind)]]
  }
  if(first)studio.scenes.find(x=>x.id===scene.id).place={film:shot.film,environment:shot.environment??'장소 기본값',wind:wind??0,
   why:(wind?'야외: 털·옷에 바람':'실내: 바람 없음, 관성만')+' · 빛 '+(shot.film?.preset??(shot.film===false?'끔':'지정'))}
  // Emotion: the speaker's face follows the line; a listener answers spoken lines only.
  const speaker=v.who,script=shot.emotion
  const spokenAddress=gazeActing?attentionPlan.get(scene.id)?.cueByLine.get(i)?.address:null
  // An explicitly addressed actor must also be the partner of the existing
  // automatic camera. Manual camera/framing and focus overrides remain first.
  const addressed=spokenAddress?.explicit?spokenAddress.who:null
  const [feeling,power]=l.feeling?[l.feeling,1]:FEEL[script]??[null,1]
  const react=!l.inner&&REACT[script]
  for(const a of shot.actors){
   const cur=state.get(a.who)
   a.acting=true;a.beats=[]
   if(cur){a.emotion=cur[0];a.intensity=cur[1]}
   if(a.who===speaker&&feeling&&(!cur||cur[0]!==feeling||cur[1]!==power)){
    a.beats.push({at:local(v.start-.12),emotion:feeling,intensity:power,blend:.45})
    state.set(a.who,[feeling,power])
   }
   if(a.who!==speaker&&react){
    const cue=gazeActing?attentionPlan.get(scene.id)?.cueByLine.get(i)?.[a.who]:null
    const at=local(v.start+(cue?attention.reactionDelay(cue,lines[i].duration):Math.min(.9,lines[i].duration*.4)))
    if(at<shot.dur-.1){a.beats.push({at,emotion:react[0],intensity:react[1],blend:.55});state.set(a.who,react)}
   }
   if(!a.beats.length)delete a.beats
  }
  row.emotion={script,feeling,intensity:power,why:l.feeling?'대본 feeling 지정':feeling?'변환표 '+script+'→'+feeling:'변환 없음: 기본 표정'}
  if(gazeActing){const cue=attentionPlan.get(scene.id)?.cueByLine.get(i);if(cue)row.attention={speaker:cue.speaker,address:cue.address,actors:Object.fromEntries(scene.cast.map(w=>[w,cue[w]]))}}
  row.reaction=react?{who:shot.actors.filter(a=>a.who!==speaker&&(!gazeActing||a.beats?.length)).map(a=>a.who),feeling:react[0],why:'상대 대사 '+script+'에 반응'}:
   {who:[],why:l.inner?'속마음: 반응 없음':'반응 규칙 없음'}
  // Camera: explicit camera/framing first; otherwise the V9.3 director without fixed keys, so V9.8 speaker focus runs.
  const manual=l.camera??s.camera
  const propCamera=s.lines[i].propCamera??s.propCamera
  if(propCamera!=null)shot.propCamera=propCamera&&!l.framing&&!s.framing&&l.focus==null&&s.focus==null&&l.rack==null&&s.rack==null
  const furLight=s.lines[i].furLight??s.furLight
  if(furLight!=null)shot.furLight=furLight
  const storySet=s.lines[i].storySet??s.storySet,setMotion=s.lines[i].setMotion??s.setMotion
  if(storySet!=null)shot.storySet=storySet
  if(setMotion!=null)shot.setMotion=setMotion
  const location=storySet&&locations.layouts[shot.set]
  if(location)row.storySet={cue:location.cue,stage:location.stage,aisle:location.aisle,camera:location.camera,solids:location.solids,motion:!!setMotion&&first&&shot.set==='pantry'}
  const noFocus={target:null,why:'고정·수동 카메라: 초점 대상을 정하지 않음(초점 거리와 배우 눈 깊이만 기록)'}
  // V12.0: every camera rule that applies to this line, in priority order (plan10 camera.candidates). The first is used;
  // an action camera (force) under a script camera/framing is a conflict the V12 director reports (auto12.cjs).
  const forced=force[i]?[{mode:force[i].mode,name:MODE_NAME[force[i].mode],by:'action',why:force[i].why}]:fixed[i]?[{mode:'fixed',name:MODE_NAME.fixed,by:'action',why:fixed[i].why}]:[]
  const unused=(list,by)=>list.map(c=>({...c,used:false,not:'대본 '+by+' 지정이 우선'}))
  // V12.1 clock insert (script framing "clock"): straight at the display, the whole shot.
  if(l.framing==='clock'&&!(manual&&typeof manual==='object')&&manual!==false){
   if(!scene.clock)throw Error('V10: '+(i+1)+'번째 줄: framing "clock"인데 이 장면에 시계가 없음('+(scene.clockWhy??'clock이나 stick이 있는 줄이 장면에 필요')+')')
   shot.camera={keys:[[0,clockInsert(scene.clock)]]};shot.framing=MODE_NAME.clock
   row.camera={mode:'clock',name:MODE_NAME.clock,why:'대본 framing clock: 시계 화면 정면 '+INSERT_DIST+'m(화면 폭이 화면의 86%)',focus:{target:null,why:'시계 클로즈업: 배우 초점 없음(초점은 시계 화면)'},candidates:[{mode:'clock',name:MODE_NAME.clock,by:'framing',why:'대본 framing clock',used:true},...unused(forced,'framing')]}
   modes.push('clock');continue
  }
  const fix=fixed[i]
  if(fix&&!manual&&manual!==false&&!(l.framing??s.framing)){
   // V12.1 stick and exit: one fixed camera for the whole shot (the walker leaves it; the paster and the clock fit).
   const keys=fix.keys??fixedFrame([...body(fix.who,scene.place[fix.who]),...clockFace(scene.clock)],fix.orbit,headOf(fix.who,scene.place[fix.who]))
   shot.camera={keys:[[0,keys]]};shot.framing=MODE_NAME.fixed
   row.camera={mode:'fixed',name:MODE_NAME.fixed,why:fix.why,focus:{target:null,why:'고정 구도: 초점은 '+fix.who+' 선 자리'},keys,
    candidates:[{mode:'fixed',name:MODE_NAME.fixed,by:'action',why:fix.why,used:true},...(force[i]?forced:[]).map(c=>({...c,used:false,not:'동작용 고정 구도가 우선'}))]}
   modes.push('fixed');continue
  }
  if(manual&&typeof manual==='object'){row.camera={mode:'frame',name:'직접 지정',why:'대본 camera 지정',focus:noFocus,candidates:[{mode:'frame',name:'직접 지정',by:'camera',why:'대본 camera 지정',used:true},...unused(forced,'camera')]};modes.push('frame');continue}
  if(manual===false){row.camera={mode:null,name:'기본',why:'대본 camera:false',focus:noFocus,candidates:[{mode:null,name:'기본',by:'camera',why:'대본 camera:false',used:true},...unused(forced,'camera')]};modes.push('none');continue}
  const onCam=shot.actors.filter(a=>!gone(scene,i,a.who)),two=onCam.length>1,want=l.framing??s.framing
  const rules=[]
  if(want){let [m,x]=FRAMING[want];if(!two&&['pair','shoulder'].includes(m))m='push';rules.push({mode:m,extra:x,by:'framing',why:'대본 framing '+want+' ('+frames[want]+')'})}
  rules.push(...forced)
  if(!two)rules.push({mode:modes.at(-1)==='push'?'reaction':'push',by:'auto',why:'혼자: 밀기와 근접을 번갈아'})
  else{
   if(first&&shot.actors.length>2)rules.push({mode:'group',by:'auto',why:'장면 첫 컷: '+shot.actors.length+'명 전원과 공간 소개'})
   if(first)rules.push({mode:'pair',by:'auto',why:'장면 첫 컷: 두 배우와 공간 소개'})
   if(l.inner)rules.push({mode:'push',by:'auto',why:'속마음: 화자만 조용히 밀기'})
   if(['당황','분노','불안'].includes(feeling))rules.push({mode:'reaction',by:'auto',why:feeling+': 빠른 근접'})
   rules.push({mode:modes.at(-1)==='shoulder'?'pair':'shoulder',by:'auto',why:'대화: 어깨 너머와 두 명 구도를 번갈아'})
  }
  let {mode,why,extra={}}=rules[0]
  if(modes.length>=2&&modes.slice(-2).every(x=>x===mode)&&!want&&!force[i]){
   const swap={pair:'shoulder',shoulder:'pair',push:'reaction',reaction:'push'}[mode]
   if(two||!['pair','shoulder'].includes(swap)){why+=' · 같은 구도 3연속 방지 '+mode+'→'+swap;mode=swap}
  }
  const candidates=rules.map((c,k)=>({mode:c.mode,name:MODE_NAME[c.mode],by:c.by,why:c.why,used:!k,
   ...(k?{not:{framing:'대본 framing 지정이 우선',action:'동작용 구도가 우선',auto:'앞선 자동 규칙이 우선'}[rules[0].by]}:mode!==c.mode?{changed:mode}:{})}))
  modes.push(mode)
  const subject=!want&&force[i]?.subject||speaker
  const d={mode,subject,face:true,...extra}
  // Desk handoff: shots whose subject is the receiver look from its front side (not the giver's: mochi from behind).
  const deskGive=plans.find(it=>it.desk&&it.shots.includes(shot.id)),deskPlace=deskGive&&scene.handoff?.desk
  if(deskPlace&&subject===deskGive.receiver)d.orbit=deskOrbit(deskPlace)
  if(two&&['pair','shoulder','reaction'].includes(mode))d.partner=onCam.length>2?(subject===speaker?(addressed??addressee(scene,i)):speaker):onCam.find(a=>a.who!==subject).who
  if(mode==='group'){
   d.check=shot.actors.map(a=>a.who)
   const lens=groupLens(scene.place,d.check,location);d.dist=lens.dist;d.fov=lens.fov;d.rise=.25
   row.lens=lens
  }
  if(shot.actors.length>2&&d.partner)row.addressee=d.partner
  // Three or more: the camera angle that keeps the lens out of the others and the face clear (aim()).
  if((shot.actors.length>2||location&&!want)&&['shoulder','reaction','push','pair'].includes(mode)&&d.orbit==null){
   const a=aim(scene.place,mode,subject,mode==='push'?(subject===speaker&&addressed?addressed:gazeAt(scene,i,subject)):d.partner,{dist:d.dist,location:want?null:location})
   if(a?.orbit!=null){d.orbit=a.orbit;row.aim={orbit:a.orbit,from:a.from,why:a.why+' → '+a.orbit+'°'}}
   else if(a)row.aim={orbit:null,from:a.from,why:a.why+': 70° 안에서 비는 각도가 없어 기본 각도 유지'}
  }
  if(shot.actors.length>2&&shot.reaction&&d.face){
   const a=aim(scene.place,'reaction',shot.reaction.who,subject,{location:want?null:location})
   if(a?.orbit!=null){shot.reaction.orbit=a.orbit;row.reactionAim={orbit:a.orbit,from:a.from,why:a.why}}
  }
  for(const k of ['focus','rack'])if(l[k]!=null)d[k]=k==='focus'?cast[l[k]]??l[k]:{...l[k],from:cast[l[k].from]??l[k].from,to:cast[l[k].to]??l[k].to}
  shot.director=d;shot.camera={}
  shot.framing=MODE_NAME[mode]
  const focus=d.focus?{target:d.focus,why:'대본 focus 지정'}:d.rack?{target:d.rack.to,from:d.rack.from,why:'대본 rack 지정'}:
   l.inner?{target:speaker,why:'속마음: 발화가 없어 화자 자동 초점 대신 감독 피사체(속마음 화자)'}:{target:speaker,why:'자동: 말하는 배우'}
  row.camera={mode,name:MODE_NAME[mode],subject,why,focus,candidates,reactionCut:shot.reaction?{who:shot.reaction.who,start:r3(shot.reaction.start),end:r3(shot.reaction.end)}:null}
 }
 // Run-in: the runner's place comes from its track in every shot of the scene (no x, z, yaw keys).
 for(const r of runs){
  (ep.locomotion??={})[r.name]=r.track
  for(const shot of ep.shots)if(shot.scene===r.scene)for(const a of shot.actors)if(a.who===r.who){
   a.locomotion=r.name;a.keys=a.keys.map(([t,k])=>{const {x,z,yaw,...rest}=k;return [t,rest]})
  }
 }
 // Mutual gaze in two-actor scenes, scene by scene (episode time).
 const looks=[]
 // With gaze acting, phone and dialogue share the shot. Other hand actions
 // keep their dedicated head pose for the full cut.
 const blockedShots=it=>{
  if(it.type!=='phone')return it.shots
  return it.shots.filter(id=>{
   const shot=ep.shots.find(s=>s.id===id)
   return !shot.gazeActing||shot.actors.length<2
  })
 }
 for(const scene of list){
  // Three or more (V10.3): at each line the listeners turn to the speaker and the speaker to whom it addresses.
  if(scene.cast.length>2){
   const ids=scene.lines.map(i=>ep.shots[i].id)
   for(const who of scene.cast){
    const busy=new Set([...plans.filter(it=>people(it).includes(who)).flatMap(blockedShots),
     ...runs.filter(r=>r.who===who&&r.scene===scene.id).map(r=>r.shot)])
    const own=ids.filter(id=>!busy.has(id))
    const keys=[]
    for(const i of scene.lines){
     // A thought is not heard and not said to anyone: nobody turns, the thinker included.
     if(lines[i].inner)continue
     const v=ep.voices[i],to=v.who===who?addressee(scene,i):v.who
     const at=keys.length?r3(Math.max(0,v.start-.25)):0
     if(to&&to!==who&&keys.at(-1)?.[1]!==to&&(!keys.length||at>keys.at(-1)[0]))keys.push([at,to])
    }
    if(own.length&&keys.length){const cues=attentionPlan.get(scene.id)?.byActor.get(who);looks.push({id:'v10_look_'+scene.id+'_'+who,type:'look',who,keys,shots:own,...(cues?.length?{attention:cues,automatic:true}:{})})}
    if(busy.size)(ep.studio.gaze??=[]).push({who,scene:scene.id,skippedShots:ids.filter(id=>busy.has(id)),why:'손·입·이동 동작 중에는 시선 자동 연출을 넣지 않음'})
   }
   continue
  }
  // Adding reach profiles must not turn on automatic gaze in older dialogue scenes.
  const legacyPair=scene.cast.every(w=>['mochi','bear','fox'].includes(w))
  const contact=plans.some(it=>it.shots?.some(id=>scene.lines.some(i=>ep.shots[i].id===id))&&(it.partner||it.type==='handoff'))
  if(scene.cast.length!==2||(!attentionPlan.has(scene.id)&&!legacyPair&&!contact))continue
  const ids=scene.lines.map(i=>ep.shots[i].id)
  for(const [who,other] of [scene.cast,[...scene.cast].reverse()]){
   const busy=new Set([...plans.filter(it=>it.who===who&&!it.partner&&it.type!=='handoff').flatMap(blockedShots),
    ...runs.filter(r=>r.who===who&&r.scene===scene.id&&r.kind!=='step').map(r=>r.shot)])
   const own=ids.filter(id=>!busy.has(id)&&(legacyPair||contact||ep.shots.find(s=>s.id===id)?.gazeActing))
   // A handoff: both look at the prop from the offer until just after the release, then back at each other.
   const give=plans.find(it=>it.type==='handoff'&&it.shots.some(id=>ids.includes(id))&&[it.giver,it.receiver].includes(who))
   const keys=give?[[0,other],[r3(give.times.offer+.1),give.id],[r3((give.desk&&who===give.receiver?give.times.contact:give.times.release)+.35),other]]:[[0,other]]
   if(own.length){const cues=attentionPlan.has(scene.id)?attention.handoff(keys,who,give,other):null;looks.push({id:'v10_look_'+scene.id+'_'+who,type:'look',who,keys,shots:own,...(cues?{attention:cues,automatic:true}:{})})}
   if(busy.size)(ep.studio.gaze??=[]).push({who,scene:scene.id,skippedShots:ids.filter(id=>busy.has(id)),why:'손·입 동작 중에는 시선 자동 연출을 넣지 않음'})
  }
 }
 // V12.1 exit: the others watch the walker go; once it is out of the frame they look at where it left (a point at
 // head height), and the walker's own look only covers shots it is still in.
 for(const g of exits)for(const it of looks){
  if(it.who===g.who){it.shots=it.shots.filter(id=>ep.shots.find(x=>x.id===id).actors.some(a=>a.who===g.who));continue}
  const now=it.keys.filter(k=>k[0]<=g.out).at(-1)
  for(const k of it.keys)if(k[0]>g.out&&k[1]===g.who)k[1]=g.point
  if(now?.[1]===g.who&&!it.keys.some(k=>Math.abs(k[0]-g.out)<1e-6)){it.keys.push([g.out,g.point]);it.keys.sort((a,b)=>a[0]-b[0])}
 }
 ep.interactions=[...looks.filter(it=>it.shots.length),...plans]
 if(!ep.interactions.length)delete ep.interactions
}
function direct10(s,lines,envelopes,version,tools){
 const {cast}=tools
 validate(s,cast)
 for(const spec of [s,...s.lines]){
  if(spec.weightShift!==undefined&&typeof spec.weightShift!=='boolean')throw Error('weightShift must be boolean')
  if(spec.secondaryMotion!==undefined&&typeof spec.secondaryMotion!=='boolean'&&spec.secondaryMotion!=='follow')throw Error('secondaryMotion must be boolean or "follow"')
  if(spec.gazeActing!==undefined&&typeof spec.gazeActing!=='boolean')throw Error('gazeActing must be boolean')
  if(spec.bodyPosture!==undefined&&typeof spec.bodyPosture!=='boolean')throw Error('bodyPosture must be boolean')
  if(spec.emotionGestures!==undefined&&typeof spec.emotionGestures!=='boolean')throw Error('emotionGestures must be boolean')
  if(spec.naturalMotion!==undefined&&typeof spec.naturalMotion!=='boolean')throw Error('naturalMotion must be boolean')
  if(spec.speechTiming!==undefined&&typeof spec.speechTiming!=='boolean')throw Error('speechTiming must be boolean')
  if(spec.handGestures!==undefined&&typeof spec.handGestures!=='boolean')throw Error('handGestures must be boolean')
  if(spec.propCamera!==undefined&&typeof spec.propCamera!=='boolean')throw Error('propCamera must be boolean')
  for(const key of ['storySet','setMotion'])if(spec[key]!==undefined&&typeof spec[key]!=='boolean')throw Error(key+' must be boolean')
  for(const key of ['moments','reveal'])if(spec[key]!==undefined&&typeof spec[key]!=='boolean')throw Error(key+' must be boolean')
  if(spec.furLight!==undefined)require('../timeline.cjs').furLight(spec.furLight)
 }
 let ep=plan10(s,lines,envelopes,version,tools)
 // V12.1 exit: the camera stays on the walk, so the next cut waits until the walker is off the picture (0.2 s after).
 // Plan once, then give the next line a pause (gap, cut 0.3 s before its voice) or, after the last line, a longer
 // video, and plan again. A script's own gap, lead or overlap on that line is kept (the walk is then cut short).
 const room=exitRoom(ep,lines)
 if(room.changed)ep=plan10({...s,...room.seconds?{seconds:Math.max(s.seconds,room.seconds),exitHold:room.seconds}:{}},room.lines,envelopes,version,tools)
 if(room.why.length)ep.studio.exitRoom=room.why
 return ep
}
function exitRoom(ep,lines){
 const next=lines.slice(),why=[];let seconds=null
 const want=[...ep.studio.lines.flatMap((row,i)=>(row.actions??[]).filter(a=>a.type==='exit').map(a=>({i,out:a.t1}))),
  ...ep.studio.skipped.filter(x=>x.what==='exit'&&x.out!=null).map(x=>({i:x.line-1,out:x.out}))]
 for(const {i,out} of want){
  const k=i+1
  if(k===lines.length){
   const total=ep.shots.at(-1).start+ep.shots.at(-1).dur
   if(total<out+1.6){seconds=Math.ceil((out+1.6)*30)/30;why.push((i+1)+'번째 줄 나가기: 마지막 줄이라 영상을 '+r3(seconds)+'초로 늘림(화면 밖으로 나간 뒤 엔딩 1.4초)')}
   continue
  }
  if(ep.shots[k].start>=out+.2-1e-6)continue
  const l=lines[k]
  if(l.gap!=null||l.lead!=null||l.overlap!=null){why.push((k+1)+'번째 줄: 대본의 gap·lead·overlap을 지켜 나가는 걸음이 다음 컷에 이어짐');continue}
  const end=ep.voices[i].start+lines[i].duration,gap=r3(Math.max(0,Math.ceil((out+.5-end)*30+1)/30))
  next[k]={...l,gap,lead:.3}
  why.push((k+1)+'번째 줄: '+(i+1)+'번째 줄의 배우가 화면 밖으로 나간 뒤에 컷하도록 대사 앞 간격 '+gap+'초(컷은 대사 0.3초 전)')
 }
 return {lines:next,seconds,why,changed:next.some((l,k)=>l!==lines[k])||seconds!=null}
}
function plan10(s,lines,envelopes,version,tools){
 const {cast}=tools
 // Over-long dialogue extends the video; lines are never cut.
 let script=s,extended=null
 try{cadence.schedule(s,lines)}catch(e){
  const m=/need ([\d.]+) seconds/.exec(e.message)
  if(!m)throw e
  extended={target:s.seconds,seconds:Math.ceil(+m[1]*30+1)/30,why:'대사·간격·엔딩이 목표 길이를 넘어 영상 길이를 늘림(대사는 자르지 않음)'}
  script={...s,seconds:extended.seconds}
 }
 const {ep,list}=layout(script,lines,tools)
 if(version===8)cadence.retime(ep,script,lines)
 dress(ep,lines)
 const acts=actions(ep,script,lines,list,cast),{quiet}=acts
 // Lines go to direct6 with the camera left to the director (unless the script set one) and quiet hands where needed.
 const staged=lines.map((l,i)=>({...l,camera:l.camera??s.camera??false,...(l.framing==='clock'?{framing:undefined}:{}),...(quiet.has(i)?{gesture:'none'}:{})}))
 direct6(ep,script,staged,envelopes,version)
 decorate(ep,script,lines,list,cast,acts)
 if(script.score==='mission')require('./mission.cjs')(ep,script,lines)
 const total=ep.shots.at(-1).start+ep.shots.at(-1).dur
 ep.studio.timing={target:s.seconds,seconds:r3(total),extended,lines:lines.map((l,i)=>({line:i+1,voice:r3(ep.voices[i].start),duration:r3(l.duration)}))}
 compile(ep)
 return ep
}
module.exports={runTrack,direct10,FEEL,REACT,LIGHT,OUTDOOR,ACTIONS,COMMUTE_SETS,scenes,freeWindows,sleeved}
