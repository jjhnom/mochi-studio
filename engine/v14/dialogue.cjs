// Reserve space for the rounded V14 muzzles and glasses. Process only stationary,
// planner-blocked dialogue. Keep prop, contact, move and authored camera scenes intact.
const round=x=>Math.round(x*1000)/1000
function prepare(ep){
 for(const scene of ep.studio?.scenes||[]){
  const ids=scene.cast,old=scene.staging
  if(scene.dialogue145||!old||!ids||ids.length<2||ids.some(w=>!Array.isArray(old[w])))continue
  const shots=ep.shots.filter(s=>s.scene===scene.id)
  if(!shots.length||shots.some(s=>!s.director?.face||s.actors.length!==ids.length||
   s.props?.length||s.storySet||s.camera?.keys?.length||s.follow||s.director.mode==='frame'||
   s.director.mode==='track'||s.actors.some(a=>a.loco)||ep.locomotion&&Object.values(ep.locomotion).some(l=>l.shots?.includes(s.id))||
   s.actors.some(a=>{
    const key=a.keys?.[0]?.[1],pos=old[a.who]
    return a.keys?.length!==1||!pos||key.pose!=='stand'||a.manualTurn||a.manualGaze||
     key.x!==pos[0]||key.z!==pos[1]||key.yaw!==pos[2]
   })))continue
  const linked=ep.interactions?.filter(it=>!it.shots||shots.some(s=>it.shots.includes(s.id)))||[]
  if(linked.some(it=>it.type!=='look'||!it.automatic))continue
  const factor=ids.length===2?1.27:1.245
  const centre=axis=>ids.reduce((a,w)=>a+old[w][axis],0)/ids.length
  const x=centre(0),z=centre(1)
  const staging={}
  for(const id of ids){
   const [u,v,yaw]=old[id]
   staging[id]=[round(x+(u-x)*factor),round(z+(v-z)*factor),yaw]
  }
  for(const s of shots){
   for(const a of s.actors){
    const [x,z]=staging[a.who]
    Object.assign(a.keys[0][1],{x,z})
   }
   const d=s.director
   d.dialogueCast=ids.length
   if(ids.length>2&&s.reaction){
    s.reaction.distScale??=1.34
    s.reaction.push??=.052
    // A tight 0.24 s push overspeeds on a portrait lens. Ease the move
    // over the reaction, keeping the authored in/out frames intact.
    s.reaction.ease??=.68
   }
   if(ids.length>2&&['reaction','shoulder','push'].includes(d.mode)&&!d.dist)d.distScale??=1.22
   if(ids.length>2&&d.mode==='reaction')d.push??=.074
   if(d.mode==='group'&&d.fov)d.fov=round(360/Math.PI*Math.atan(Math.tan(d.fov*Math.PI/360)*factor*1.13))
   // Open the near shoulder when an adjacent partner would mask the muzzle.
   if(ids.length>2&&d.mode==='shoulder'&&d.orbit==null&&staging[d.partner]){
    const [ax,az]=staging[d.subject],[bx,bz]=staging[d.partner]
    const dx=bx-ax,dz=bz-az
    if(Math.hypot(dx,dz)<3.5)d.orbit=round(require('../animation/director.cjs').bearing(dx,dz,d.side,51))
   }
   if(d.mode==='pair'&&!d.dist)d.distScale=(d.distScale??1)*1.135
  }
  scene.dialogue145={factor,original:old}
  scene.staging=staging
  scene.why?.push('V14.5 대화 장면에서 얼굴 사이 여백을 위해 간격을 '+factor+'배로 조정')
 }
 return ep
}
module.exports={prepare}
