const {sin,cos,max,min,PI}=Math
const natural=require('./animation/natural.cjs')
const speech=require('./animation/speech.cjs')
function ramp(x){x=max(0,min(1,x));return x*x*(3-2*x)}
// Only old precompiled V6 shot files lack a baked gesture plan.
function accent(v,f){
 const k=f-v.first,a=v.levels
 let amount=0
 for(let j=max(1,k-6);j<=min(a.length-2,k+3);j++){
  if(a[j]>.52&&a[j]>a[j-1]&&a[j]>=a[j+1]){
   const delta=k-j
   amount=max(amount,a[j]*ramp((delta+3)/4)*ramp((6-delta)/5))
  }
 }
 return amount
}
function perform(shot,actors,cam,active,t,f,timing){
 const p=shot.performance,r=shot.reaction,cut=r&&f>=Math.round(r.start*30)&&f<Math.round(r.end*30)
 const voice=active.find(v=>v.who===p.speaker&&v.lip)
 for(const [idx,a] of actors.entries()){
  const speaking=a.who===p.speaker,seed=p.seed+idx*1.93
  const g={modern:p.revision===71,grip:0,farewell:0,still:0,shrug:0,foldEar:0,perk:0,droopEar:0,beatHand:0,widen:0,sway:0,avert:0,fist:0,jump:0,exhale:0,lean:0,raise:0,tilt:0,palm:0,down:0,slump:0,bounce:0,gather:0,recoil:0,fold:0,chinUp:0,leanIn:0,stamp:0,sigh:0,wave:0,smile:0,belly:0,roll:0,nod:0,point:0,scratch:0,clasp:0,cheek:0,open:0,seed}
  if(p.enabled){
   a.beat=g
   const nat=a.naturalMotion
   if(nat)g.natural=true
   let stroke
   for(const e of (speaking?p.events:p.listeners?.[a.who]||[])){
    const dt=t-e.start,blend=min(.31,e.length/2)
    let alpha
    // V11.8 naturalMotion: entry and exit last as long as the move is big; entry settles with a small overshoot.
    if(nat){const {attack,release}=natural.timing(e);alpha=dt<=0||dt>=e.length?0:natural.enter(dt,attack)*natural.release((e.length-dt)/release)}
    else alpha=ramp(dt/(e.attack??blend))*ramp((e.length-dt)/(e.release??blend))
    if(e.channels.fold>0&&(shot.design==='v4'||shot.design==='soft')){
     const u=foldProgress(e,dt)
     if(u*e.channels.fold>(g.foldProgress||0)){
      g.foldProgress=u*e.channels.fold
      g.unfolding=dt>e.length-(e.release??min(.80,e.length*.42))
     }
    }
    if(speaking&&timing&&e.name==='질문')alpha=speech.question(shot,timing,e,f)??alpha
    if(speaking&&timing&&e.name==='강세'&&Number.isFinite(e.peakFrame)){
     const cue=speech.accent(shot,timing,e,f)
     if(cue){alpha=cue.alpha;stroke=cue}
    }
    if(p.level&&e.channels.bounce)g.pulse=alpha*Math.sin(Math.PI*min(1,max(0,dt/e.length))*2)**2
    for(const [key,w] of Object.entries(e.channels))g[key]=nat&&typeof w==='number'?natural.union(g[key],alpha*w):max(g[key]||0,alpha*w)
   }
   if(speaking&&voice&&p.auto&&p.level==null)g.nod=accent(voice,f)
   if(stroke){g.nod+=stroke.nod;g.lean+=stroke.lean}
   const clock=a.poseTime??t
   if(nat){
    // Weight drifts slowly and unevenly; breath is slower and irregular; the eyes hold, then jump.
    const time=a.idleSeed!=null?f/30:clock,idle=a.idleSeed??seed
    g.shift=.023*natural.drift(.42*time,idle)
    g.breath=.012*natural.breath(time,idle)
    if(!speaking||!voice||p.rest)g.glance=natural.saccade(time,idle)
   }else{
    g.shift=.023*sin(clock*2.37+seed)
    g.breath=.012*sin(clock*3.15+seed)
    if(!speaking||!voice||p.rest)g.glance=.19*sin(seed+1.3*clock)+.066*sin(4.8*clock+seed)
   }
  }
  if(speaking&&p.inner){a.rig.part=0;a.rig.mouth=null}
  if(cut&&r.who===a.who){
   const scale={mochi:1,bear:1.27,kongi:.81,turtle:1.1,otter:.88,fox:1.05}[a.who]
   Object.assign(cam,{x:a.x??0,height:1.98*scale,eyeY:1.94*scale,dist:6.03*scale+(a.z||0),focusZ:(a.z||0)+.65*scale,aperture:1.25})
   a.rig.part=0
   const w=ramp((f/30-r.start+.06)/.26)
   a.beat=g
   if(r.expression==='눈 굴리기'){g.roll=w;a.rig.blink=max(a.rig.blink,.9)}
   if(r.expression==='당황')g.recoil=w
   if(r.expression==='억지 미소')g.smile=w
   if(r.expression==='직장인 현타'){g.slump=w;g.down=w}
   if(a.motion)a.motion={...a.motion,yaw:a.motion.yaw*.39}
  }else if(cut)a.offscreen=true
  else if(shot.shoulder===a.who){
   const side=(a.x||0)<cam.x?-1:1
   a.x=cam.x+side*1.41;a.z=cam.dist-6.53
   for(const key of a.keys)key[2]=-side*137
  }
  if(a.beat){
   if(!p.level)g.nod*=.83+.16*sin(seed)
   // naturalMotion: |sin| and max(0,sin) have corners at zero; sin^2 and max(0,sin)^2 have none.
   g.bounce*=Math.sin(PI*min(1,max(0,(t-.28-.11*sin(seed))/.56)))**2+(g.natural?.36*sin(6*t+seed)**2:.28*Math.abs(sin(6*t+seed)))
   if(g.pulse!=null)g.bounce=g.pulse
   if(g.widen)a.rig.blink=max(a.rig.blink,g.widen)
   if(g.chinUp)a.rig.blink=(a.rig.blink??1)*(1-.19*g.chinUp)
   g.sway*=sin(t*6+seed)
   g.handSide=sin(seed)>0?1:-1
   if(g.beatHand&&g.modern)g.handSide=g.otherHand?-1:1
   g.stamp*=g.natural?max(0,sin(t*10+seed))**2:max(0,sin(t*10+seed))
   if(a.motion)a.motion={...a.motion,base:a.motion.base+.33*g.slump-.29*g.recoil,bend:a.motion.bend+.31*g.slump-.22*g.recoil}
   for(const q of a.keys){
    q[5]=min(1,q[5]+.75*g.recoil+.77*g.widen)
    q[8]=max(-1,min(1,q[8]+.83*g.handSide*g.avert+(g.glance||0)+g.roll*sin(9*(f/30-(r?.start??0))-2.5)))
    q[9]=q[9]*(1-g.smile)+.29*g.smile
    q[10]=max(-1,min(1,q[10]-.59*g.down+.45*g.exhale+.87*g.roll))
   }
  }
 }
 if(shot.handheld){
  const strength=shot.handheld===true?1:min(2,max(0,Number(shot.handheld)||0))
  cam.x=(cam.x||0)+strength*(.009*sin(t*6+p.seed)+.004*sin(t*13))
  cam.height+=strength*.007*cos(t*7.3+p.seed)
 }
}
// Leave room at the peak for the hands to settle. Respect authored timings.
function foldProgress(e,dt){
 const attack=e.attack??min(.84,e.length*.43),release=e.release??min(.80,e.length*.42)
 return dt<=0||dt>=e.length?0:min(1,dt/attack,(e.length-dt)/release)
}
module.exports={perform,accent,foldProgress}
