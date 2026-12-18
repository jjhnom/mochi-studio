import {layoutHandouts,passAtSeat} from './handouts.js'
import {present,facePoint} from './presentation.js'
import * as T from 'three'
import {eyeAnchor,applyTargetGaze,measureTargetGaze} from '../animation/expression.js'
const v=(...a)=>new T.Vector3(...a),up=v(0,1,0)
function place({root},config,height){
 root.visible=true
 root.position.set(config.x,height,config.z)
 root.rotation.y=config.yaw*Math.PI/180
 root.updateMatrixWorld(true)
}
export function attendConference(config,cast,{prop,pose,palm,extent,touched,log,t}){
 const tables=(config.presentation?.tables??[config]).map((cfg,i)=>{
  const table=prop(['conference',i,cfg.half,cfg.length,cfg.top].join('-'),'conferenceTable',cfg)
  place(table,cfg,cfg.top)
  return table
 })
 const table=tables[0]
 const eyes=new Map(config.seats.map(({who})=>[who,eyeAnchor(cast.get(who).m)]))
 const pt=config.presentation&&present(config,cast,{prop,palm,touched,log,t})
 if(pt){
  eyes.set(pt.who,pt.eye)
  const id=config.presentation.questioner
  eyes.set(id,eyeAnchor(cast.get(id).m))
 }
 const bundle=config.handouts&&layoutHandouts(config,cast,prop,log)
 const places=[]
 log.conference=[]
 for(const seat of config.seats){
  const {who,fit}=seat,rec=cast.get(who),{m,actor}=rec,p=actor.work.phase.conference
  const chair=prop('chair-'+who+'-'+seat.top,'seatedDesk',seat)
  const lines=p.ink.count
  const notes=prop('notes-'+who+'-'+lines,'conferenceNotes',{fit,who,lines})
  place(chair,seat,fit.base)
  place(notes,seat,seat.top)
  const pass=p.pass&&passAtSeat(bundle,seat,rec,{pose,palm,extent})
  if(pass)notes.root.visible=false
  const grip=notes.mark(p.ink)
  notes.root.updateMatrixWorld(true)
  const hands=pass?.hands??m.side.map(({s},k)=>{
   const rest=[-.87,-s*1.28,1.08,-1.44]
   const lift=k?(.174*p.gesture+.187*p.question):0
   const poseAt=point=>pose(m,k,point,1,rest)
   const goal=notes.root.localToWorld(k?v(.385+.108*p.gesture,.22,fit.front+.127-.078*p.question):grip)
   if(k){
    // Rest the free paw on the paper. Keep elbow and shoulder on the same IK branch.
    poseAt(goal)
    goal.y=seat.top+(.039+lift)*fit.scale+extent(m,k,up)
   }
   const {q}=poseAt(goal),paw=palm(m,k)
   return {q,error:paw.distanceTo(goal),paw:paw.toArray(),clearance:paw.y-seat.top-extent(m,k,up)}
  })
  touched.add(who)
  let gaze=null
  if((!actor.manualGaze||pt)&&!rec.attention){
   const page=notes.root.localToWorld(v(-.2,.037,fit.front+.35))
   const goal=v(),weights=Object.entries(p.weights)
   for(const [id,w] of weights)goal.addScaledVector(id==='page'?page:id==='chart'?pt.target:eyes.get(id),w)
   if(pass)goal.copy(pass.goal)
   if(pt)facePoint(rec,goal,.127*p.nod)
   const status=actor.manualGaze?{}:applyTargetGaze(m,actor,goal,t)
   if(window.probeConference){
    const [target,w]=pass?['page',1]:weights.reduce((a,b)=>a[1]>b[1]?a:b)
    const candidates=[...eyes].filter(([id])=>id!==who).map(([who,point])=>({who,point}))
    const g=measureTargetGaze(m,actor,{target,goal,aim:goal,phase:w<.999?'transition':'steady',...status,candidates})
    gaze={target,state:g.state,error:g.error,wrong:g.wrongActor,limited:g.limited}
   }
  }
  log.conference.push({who,speaker:p.speaker,nod:p.nod,ink:p.ink.progress,hands})
  if(window.probeConference)places.push({m,who,chair,notes,hands,gaze,p})
 }
 window.probeConference?.({table,tables,places,bundle})
}
