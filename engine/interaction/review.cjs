// Contact measures from the per-frame interaction logs (window.inspectInteraction, real transforms): handoff palm
// error, shared hold, prop motion at each change of owner, paw clearance, head gap and whether a head contact is in
// sight; bite contact and chewing. Shared by tools/beta-demo.cjs and the V10 review. Times are episode seconds.
const FPS=30
const r3=x=>Math.round(x*1000)/1000
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
function quatAngle(a,b){const d=Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]);return 2*Math.acos(Math.min(1,d))*180/Math.PI}
// Handoff measures from the per-frame logs (real transforms).
// Largest change of the prop's per-frame motion around an owner switch (mm per frame, about 9 m/s²).
const SWITCH_MM=10
// Heads (sampled mesh points, 1-2 cm apart) must stay this far from the other actor's head and body.
const HEAD_MIN=.02
// Desk handoff: the laid prop may sit at most this far from its planned place on the table (metres).
const DESK_REST=.002
function handoffMetrics(logs,it,id){
 const T=it.times,frames=logs.map((l,f)=>({f,h:l?.handoff?.[id]})).filter(x=>x.h)
 const at=f=>frames.find(x=>x.f===f)?.h
 const tol=.02
 // Palm target vs attach point while each hand is supposed to hold the prop.
 const holds=[]
 for(const {f,h} of frames)for(const hand of h.hands){
  const holding=hand.role==='giver'?f/FPS<T.release-1e-6:f/FPS>=T.contact-1e-6
  if(holding)holds.push({f,role:hand.role,hand:hand.hand,at:hand.at,error:hand.error,gap:hand.gap})
 }
 const worst=holds.reduce((a,b)=>b.error>a.error?b:a,{error:0})
 const byHand={}
 for(const h of holds){const k=h.role+':'+h.hand+':'+h.at;byHand[k]=Math.max(byHand[k]??0,h.error)}
 // Two-hand support: frames where both receiver hands are on (error within tolerance) and the prop is the receiver's
 // or shared; and frames where all three hands are on during the shared phase.
 let both=0,shared=0,sharedAll=0
 for(const {f,h} of frames){
  const rec=h.hands.filter(x=>x.role==='receiver'),giv=h.hands.filter(x=>x.role==='giver')
  const recOn=f/FPS>=T.contact-1e-6&&rec.every(x=>x.error<=tol&&x.weight>=.999)
  if(recOn)both++
  if(h.owner==='shared'){shared++;if(recOn&&giv.every(x=>x.error<=tol))sharedAll++}
 }
 // Prop motion across each change of owner: per-frame translation (mm), rotation (deg) and scale change.
 // speedChange: how much the per-frame motion changes from one frame to the next (mm, second difference). A jump of
 // the prop at the switch shows up as a large value; a smooth start (zero speed growing) stays small.
 const step=f=>{const a=at(f-1),b=at(f),z=at(f-2);if(!a||!b||!z)return null
  const acc=Math.hypot(...b.prop.p.map((v,i)=>v-2*a.prop.p[i]+z.prop.p[i]))
  return {frame:f,move:r3(dist(a.prop.p,b.prop.p)*1000),speedChange:r3(acc*1000),turn:r3(quatAngle(a.prop.q,b.prop.q)),scale:r3(Math.abs(b.prop.s[0]-a.prop.s[0]))}}
 const first=o=>frames.find(x=>x.h.owner===o)?.f
 const switches=(it.desk?[['giver->desk',first('desk')],['desk->receiver',first('receiver')]]:[['giver->shared',first('shared')],['shared->receiver',first('receiver')]]).map(([label,f])=>({label,frame:f,steps:[f-2,f-1,f,f+1,f+2].map(step).filter(Boolean)}))
 for(const s of switches){
  const before=s.steps.filter(x=>x.frame<s.frame),after=s.steps.filter(x=>x.frame>=s.frame)
  s.maxMoveMm=Math.max(...s.steps.map(x=>x.move));s.maxTurnDeg=Math.max(...s.steps.map(x=>x.turn));s.maxScale=Math.max(...s.steps.map(x=>x.scale))
  s.maxSpeedChangeMm=Math.max(...s.steps.map(x=>x.speedChange))
 }
 const clear=Math.min(...frames.map(x=>x.h.pawClearance).filter(v=>v!=null))
 // Closest the giver's and receiver's heads come to the other actor (head or body), on sampled mesh points.
 const head=frames.filter(x=>x.h.headGap).reduce((a,b)=>b.h.headGap.metres<a.h.headGap.metres?b:a)
 // Release dip of the receiver's hands: lowest prop height after release vs height at release.
 const rel=at(Math.round(T.release*FPS)),low=frames.filter(x=>x.f>=T.release*FPS&&x.f<=T.release*FPS+15).reduce((a,b)=>b.h.prop.p[1]<a.h.prop.p[1]?b:a)
 return {tolerance:tol,palmTargetMaxError:{metres:r3(worst.error),frame:worst.f,hand:worst.role+' '+worst.hand+' @ '+worst.at},maxErrorByHand:Object.fromEntries(Object.entries(byHand).map(([k,v])=>[k,r3(v)])),
  supportGapRange:(()=>{const g=holds.filter(h=>h.role==='receiver').map(h=>h.gap);return [r3(Math.min(...g)),r3(Math.max(...g))]})(),
  twoHandSupportSeconds:r3(both/FPS),sharedHoldSeconds:r3(shared/FPS),sharedAllHandsOnSeconds:r3(sharedAll/FPS),
  switches,minPawClearanceMetres:r3(clear),releaseDipMetres:r3(rel.prop.p[1]-low.h.prop.p[1]),releaseDipFrame:low.f,
  minHeadGap:{metres:r3(head.h.headGap.metres),frame:head.f,at:head.h.headGap.at,limit:HEAD_MIN},
  // Frames where the heads are closer than HEAD_MIN, and those where any spot closer than that (interaction TOUCH, the
  // same 2 cm) is in frame and in sight of the camera (stage.js -> interactions.sight: a ray from the camera; anything
  // drawn 15 cm or more before the spot hides it). A frame with no camera result counts as shown.
  headContact:(()=>{const c=frames.filter(x=>x.h.headGap&&x.h.headGap.metres<HEAD_MIN),v=x=>x.h.headGap.view
   const shown=c.filter(x=>!v(x)||v(x).touchShown>0||v(x).inFrame&&!v(x).hidden)
   return {frames:c.length,first:c[0]?.f??null,last:c.at(-1)?.f??null,inFrameFrames:c.filter(x=>v(x)?.touchInFrame>0||v(x)?.inFrame).length,
    shownFrames:shown.map(x=>x.f),mostShown:shown.reduce((m,x)=>(v(x)?.touchShown??0)>(m?.n??-1)?{frame:x.f,n:v(x)?.touchShown??null,of:v(x)?.tested??null}:m,null)}})(),
  // Desk handoff (V12.0): no shared hold; instead the prop lies still where it was laid from the release to the pick.
  ...(it.desk?{deskRest:deskRest()}:{}),
  pass:worst.error<=tol&&(it.desk?deskRest().pass:sharedAll/FPS>=.2-1e-9)&&clear>=0&&switches.every(s=>s.frame!=null&&s.maxScale===0&&s.maxSpeedChangeMm<=SWITCH_MM&&s.maxTurnDeg<=2)}
 function deskRest(){
  const rest=frames.filter(x=>x.f/FPS>=T.release-1e-6&&x.f/FPS<T.contact-1e-6)
  const off=rest.map(x=>({f:x.f,d:dist(x.h.prop.p,it.desk.p)}))
  const worst=off.reduce((a,b)=>b.d>a.d?b:a,{d:0,f:null})
  return {frames:rest.length,maxOffMetres:r3(worst.d),frame:worst.f,limit:DESK_REST,pass:rest.length>0&&worst.d<=DESK_REST}
 }
}
function eatMetrics(logs,it){
 const frames=logs.map((l,f)=>({f,e:l?.eat?.[it.id]})).filter(x=>x.e)
 const firstBitten=frames.find(x=>x.e.bitten)
 const before=frames.filter(x=>x.f<firstBitten?.f)
 const near=frames.reduce((a,b)=>b.e.contact<a.e.contact?b:a)
 const chew=frames.filter(x=>x.f/FPS>=it.chew[0]&&x.f/FPS<=it.chew[1]&&logs[x.f].eat.face)
 // Jaw closes: the chin comes back up below a quarter of its largest drop after going past 60% of it (hysteresis,
 // so a smooth curve sampled at 30 fps counts once per bite cycle).
 let flips=0,closes=0,open=false;const top=Math.max(...chew.map(x=>logs[x.f].eat.face.jaw??0))
 for(let i=1;i<chew.length;i++){const a=logs[chew[i-1].f].eat.face,b=logs[chew[i].f].eat.face;if(Math.sign(a.side)!==Math.sign(b.side)&&Math.abs(b.side)>.02)flips++}
 for(const x of chew){const j=logs[x.f].eat.face.jaw??0;if(!open&&j>.6*top)open=true;else if(open&&j<.25*top){open=false;closes++}}
 return {tolerance:it.tolerance,biteFrame:Math.round(it.times.bite*FPS),firstBittenFrame:firstBitten?.f??null,contactAtFirstBitten:firstBitten?r3(firstBitten.e.contact):null,
  bittenBeforeContact:before.some(x=>x.e.bitten),closestContact:{metres:r3(near.e.contact),frame:near.f},cheekSideChanges:flips,jawCloses:closes,
  pass:!!firstBitten&&firstBitten.e.contact<=it.tolerance&&!before.some(x=>x.e.bitten)&&flips>=4&&closes>=3}
}
module.exports={handoffMetrics,eatMetrics,SWITCH_MM,HEAD_MIN,FPS}
