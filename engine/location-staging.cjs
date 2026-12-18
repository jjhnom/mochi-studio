// Stage layouts in world metres. Box order: min X/Y/Z, max X/Y/Z.
const stage=[-7,7,-2.95,4.8],camera=[-11,11,-.7,11]
const layouts={
 office_day:{stage,camera,aisle:[-5.8,5.8,-.55,2.8],cue:'점심 메뉴 메모',
  solids:{board:[-.82,2.96,-3.37,.82,3.76,-3.20]}},
 meeting_rain:{stage,camera,aisle:[-5.8,5.8,-.55,2.8],cue:'회의 테이블과 안건 메모',
  solids:{board:[-1.57,2.63,-3.27,-.02,3.46,-3.10],notes:[-.68,.961,-2.6,.31,1.06,-2.16]}},
 pantry:{stage,camera,aisle:[-5.8,5.8,-.45,2.8],cue:'커피 머신 옆 공용 컵',
  solids:{board:[-.85,2.49,-3.23,.85,3.10,-3.06],cups:[1.55,1.17,-2.70,2.53,1.76,-2.18]}},
 atrium_day:{stage,camera,aisle:[-1.50,1.50,-2.45,3.8],cue:'출입 게이트와 우산꽂이',
  solids:{gate:[-2.77,0,-3.10,-1.62,1.19,-2.62],umbrella:[2.15,0,-3.03,2.67,1.59,-2.52]}}
}
const CUE_SAMPLE=(box)=>[.19,.5,.81].flatMap(u=>[.23,.56,.82].map(v=>[
 box[0]+u*(box[3]-box[0]),box[1]+v*(box[4]-box[1]),box[5]+.002
]))
function boxClearance([x,y,z],b){
 return Math.hypot(Math.max(b[0]-x,0,x-b[3]),Math.max(b[1]-y,0,y-b[4]),Math.max(b[2]-z,0,z-b[5]))
}
function segmentHits(a,b,box){
 let enter=0,exit=1
 for(let i=0;i<3;i++){
  const step=b[i]-a[i]
  if(Math.abs(step)<1e-8){if(a[i]<box[i]||a[i]>box[i+3])return false;continue}
  const u=(box[i]-a[i])/step,v=(box[i+3]-a[i])/step
  enter=Math.max(enter,Math.min(u,v));exit=Math.min(exit,Math.max(u,v))
  if(enter>exit)return false
 }
 return enter<.995&&exit>.005
}
function inZone([x,z],[x0,x1,z0,z1],margin=0){
 return x>=x0+margin&&x<=x1-margin&&z>=z0+margin&&z<=z1-margin
}
function cameraProblem(layout,at,targets){
 if(!layout)return null
 if(!inZone([at[0],at[2]],layout.camera))return '장소 카메라 경계'
 for(const [id,box] of Object.entries(layout.solids)){
  if(boxClearance(at,box)<.25)return '카메라와 장소 소품 간격 · '+id
  if(targets.some(p=>segmentHits(at,p,box)))return '장소 소품이 얼굴을 가림 · '+id
 }
 return null
}
function config(ep,shot,first){
 const enabled=shot.storySet??ep.storySet??false,motion=shot.setMotion??ep.setMotion??false
 if(typeof enabled!=='boolean'||typeof motion!=='boolean')throw Error('storySet and setMotion must be boolean')
 return enabled&&Object.hasOwn(layouts,shot.set)?{set:shot.set,seed:ep.seed??0,motion:motion&&first&&shot.set==='pantry'}:null
}
module.exports={layouts,CUE_SAMPLE,boxClearance,segmentHits,inZone,cameraProblem,config}
