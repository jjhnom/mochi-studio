const {sin,cos}=Math
export function bodyBeat(m,g,t,sit){
 if(!g)return
 const rhythm=sin(g.seed+t*18),sigh=g.sigh*sin(4.2*t+g.seed)
 m.head.rotation.x-=.19*g.exhale
 m.body.rotation.z+=.107*g.sway
 m.body.position.x+=.069*g.sway
 m.head.rotation.x+=.103*g.nod+.084*g.down+.094*g.slump-.078*g.recoil
 m.head.rotation.z+=.17*g.tilt+.035*g.belly*rhythm
 m.body.position.x+=g.shift||0
 m.body.position.y+=(g.breath||0)+.038*sigh-.044*g.slump
 m.body.rotation.x+=.089*g.lean-.123*g.recoil+.083*g.slump
 // Quiet reprimands keep the hands in their resting pose.
 if(g.chinUp)m.head.rotation.x-=.115*g.chinUp
 if(g.leanIn){
  m.body.rotation.x+=.082*g.leanIn
  m.head.rotation.x+=.045*g.leanIn
 }
 m.body.rotation.z+=.086*g.belly*rhythm
 m.body.scale.z*=1+.078*sigh
 m.root.position.y+=(.156*g.bounce+.182*g.jump)*(1-sit)
 // V11.7 hand gestures (handGestures): the head follows the paw.
 if(g.point||g.scratch||g.cheek||g.open||g.clasp){
  m.body.rotation.x+=.05*g.point-.03*g.open
  m.head.rotation.x+=.05*g.point+.06*g.scratch-.04*g.cheek
  m.head.rotation.z+=-.14*g.scratch+.1*g.clasp+.05*g.cheek*sin(5*t+g.seed)
 }
}
export function armBeat(side,g,t,hold,soft=false){
 if(!g)return
 const {arm,elbow,foot,s}=side
 if(g.fist){
  elbow.scale.x*=1-.14*g.fist
  elbow.scale.z*=1-.12*g.fist
 }
 if(s===1)foot.position.y+=.097*g.stamp
 foot.rotation.x+=.24*g.bounce
 if(hold>.45)return
 // Arm gestures start from an untwisted forearm (the rest twist in stage.js would skew them).
 elbow.rotation.y*=1-Math.min(1,Math.max(g.raise,g.palm,g.wave,g.fist,g.gather,g.fold,g.belly,(s===g.handSide||g.bothHands)?g.beatHand:0,handBusy(g)))
 arm.position.y+=.117*g.shrug
 arm.rotation.z+=s*(.34*g.shrug+.26*g.fist)
 arm.rotation.x-=.89*g.fist
 elbow.rotation.x-=1.17*g.fist
 if(s===g.handSide||g.bothHands){
  arm.position.y-=.097*g.beatHand
  arm.rotation.x+=.29*g.beatHand
  arm.rotation.z+=.14*s*g.beatHand
 }
 const swing=.17*sin(16*t+g.seed)
 arm.position.y+=.066*g.raise-.113*g.slump
 arm.rotation.x-=.64*g.raise
 arm.rotation.z+=s*(.51*g.raise)
 elbow.rotation.x-=.75*g.raise
 if(s<0){
  arm.rotation.z-=.62*g.palm+.78*g.wave
  arm.rotation.x-=.53*g.palm+.69*g.wave
  elbow.rotation.x-=1.02*g.palm+1.76*g.wave
  elbow.rotation.z+=g.wave*(.64+swing*2)
  elbow.rotation.y+=1.1*g.palm
 }
 // Folded arms (팔짱) used to share this chest pose and the paws vanished under the chin; they now cross lower (below).
 const embrace=Math.max(g.gather,g.belly)
 const mix=(a,b)=>a+(b-a)*embrace
 arm.rotation.x=mix(arm.rotation.x,-.88-.17*g.belly)
 arm.rotation.z=mix(arm.rotation.z,-s*(.39-.12*g.belly))
 elbow.rotation.x=mix(elbow.rotation.x,-.99+.39*g.belly)
 elbow.rotation.z=mix(elbow.rotation.z,-s*(.72-.27*g.belly))
 arm.position.y-=.125*g.belly
 // V11.7 hand gestures (handGestures). Each blends the arm toward a held target, so it reads the same on every body
 // type whatever the base pose. The right paw points and scratches; open, clasp and cheek use both paws.
 const to=(w,ax,az,ex,ez,ey=0)=>{
  if(!w)return
  arm.rotation.x+=(ax-arm.rotation.x)*w;arm.rotation.z+=(s*az-arm.rotation.z)*w
  elbow.rotation.x+=(ex-elbow.rotation.x)*w;elbow.rotation.z+=(s*ez-elbow.rotation.z)*w
  elbow.rotation.y+=(s*ey-elbow.rotation.y)*w
 }
 if(s>0){
  to(g.point,-1.05,.8,-.1,0)
  to(g.scratch,-1.95,1.3,-1.55,-.95)
  elbow.rotation.z+=.16*g.scratch*sin(17*t+g.seed)
 }
 // 팔짱: forearms cross in front of the belly, one paw a little higher and nearer the camera.
 // The back forearm sits lower so its paw shows under the front one instead of hiding behind it.
 if(!soft&&s>0){to(g.fold,-1.12,-.12,-.46,-.98);arm.position.y+=.05*g.fold;arm.position.z+=.08*g.fold}
 else if(!soft){to(g.fold,-1.2,-.04,-.62,-1.02);arm.position.y-=.07*g.fold;arm.position.z+=.05*g.fold}
 to(g.open,-.72,.52,-.6,0,-1.05)
 to(g.clasp,-.85,-.18,-.45,-.62)
 to(g.cheek,-1.95,.78,-1.3,-1.2)
}
// The inside paw arrives first. The other forearm passes in front of it,
// then both settle together. All poses depend only on the shot clock.
export function foldArms(m,beat,build,canShift){
 const progress=beat?.foldProgress??beat?.fold
 if(!(progress>0))return
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 const blend=(a,b,t)=>a+(b-a)*t
 const {unfolding,breath=0}=beat
 const settle=ease((progress-.74)/.26)
 // Lead the fold with a small shoulder turn. Keep the head looking at the
 // partner and let the upper body relax as the outer hand releases.
 const through=sin(Math.PI*ease(progress))
 if(canShift){
  const turn=(unfolding?.024:-.068)*through+.044*settle
  m.body.rotation.y+=turn
  m.head.rotation.y-=turn*.9
  m.body.rotation.z+=.023*settle
  m.head.rotation.z-=.016*settle
  m.head.rotation.x+=(unfolding?.009:.027)*through-.035*settle
  m.body.position.x-=.024*settle
 }
 for(const {s,arm,elbow,wrist} of m.side){
  const outer=s<0
  // On release the outer elbow relaxes first. Gravity lowers the forearm
  // rather than playing the entry arc backwards.
  const u=unfolding?progress-.021*through:progress
  const phase=(u-(outer?.144:0))/(outer?.825:.692)
  const lift=ease(phase/.76),cross=ease((phase-.20)/.80)
  const pass=outer?Math.sin(Math.PI*ease((u-.20)/.71)):0
  const size=arm.scale.z-1.2
  const width=build.arm*(outer?.90:.80)-(outer?.075*size:0)
  const y=(outer?1.27:1.18)+.021*(1-settle)+.36*breath
  // Depth clearance depends on both the tie and the paw diameter.
  const gap=.221+.32*Math.min(size,.10)+.20*Math.max(0,size-.10)
  const z=build.depth+.235+.12*size+(outer?gap:0)+.038*(1-cross)-(outer?.008:.100)*sin(Math.PI*cross)
  const sy=1.54+.028*(1-settle)+.36*breath,sz=build.depth*.60
  const ax=-Math.atan2(z-sz,sy-y)
  arm.position.x=blend(arm.position.x,s*width,lift)+s*.078*pass
  arm.position.y=blend(arm.position.y,sy,lift)-.104*pass-(unfolding?.045:0)*through
  arm.position.z=blend(arm.position.z,sz,lift)
  arm.rotation.x=blend(arm.rotation.x,ax,lift)
  arm.rotation.z*=1-lift
  arm.scale.y=blend(arm.scale.y,arm.scale.z,lift)
  elbow.position.y=blend(-.319,-Math.hypot(z-sz,sy-y)/arm.scale.z,lift)
  elbow.rotation.x=blend(elbow.rotation.x,-Math.PI/2-ax,lift)
  elbow.rotation.y=blend(elbow.rotation.y,s*(outer?.34:.205),cross)
  elbow.rotation.z=blend(elbow.rotation.z,-s*(outer?1.62:1.57),cross)
  elbow.scale.y=blend(elbow.scale.y,outer?1.45:1.25,cross*cross)
  elbow.scale.x=blend(elbow.scale.x,.91,cross)
  elbow.scale.z=blend(elbow.scale.z,.91,cross)
  elbow.rotateY(-s*ease((phase-.02)/.84)*1.35)
  // Pivot the paw about the cuff so the pads turn inward last.
  if(wrist){
   const curl=ease((phase-.53)/.47)
   wrist.rotation.x=-(outer?.38:.14)*curl
   wrist.scale.y=1-(outer?.16:.10)*curl
   const pivot=.226
   wrist.position.set(0,pivot*(cos(wrist.rotation.x)*wrist.scale.y-1),pivot*sin(wrist.rotation.x)*wrist.scale.y)
  }
 }
}
export const handBusy=g=>{
 if(!g)return 0
 const w=Math.max(g.point||0,g.scratch||0,g.clasp||0,g.cheek||0,g.open||0)
 // naturalMotion lets a gesture overshoot a little; a busy weight above 1 would turn the emotion arm pose inside out.
 return g.natural?Math.min(1,w):w
}
// V11.8 naturalMotion: every gesture that takes the arm over to a held pose, not only the V11.7 hand gestures.
// While one plays, the emotion arm pose (bodyAct) yields by the same amount instead of bending the gesture.
export const armBusy=g=>g?.natural?Math.min(1,Math.max(handBusy(g),g.fold||0,g.gather||0,g.belly||0,g.wave||0,g.palm||0,g.raise||0,g.fist||0)):handBusy(g)
