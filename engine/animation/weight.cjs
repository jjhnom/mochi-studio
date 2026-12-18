// V11 compact run-in. Fractions of the authored duration and distance.
// The stride ablation uses the same contacts but retains the original upper body.
const profiles={
 mochi:{cadence:[1.72,.70],onset:.79,remaining:.155,brace:.81,skid:.119,dip:.22,load:.10,recover:.30,spring:[3.4,.58],pitch:.19,rebound:.045},
 bear:{cadence:[1.28,.55],onset:.68,remaining:.258,brace:.76,skid:.155,dip:.24,load:.16,recover:.43,spring:[2.45,.82],pitch:.16,rebound:0},
 kongi:{cadence:[2.12,.84],onset:.81,remaining:.142,brace:.85,skid:.094,dip:.19,load:.07,recover:.22,spring:[4.5,.66],pitch:.14,rebound:.025}
}
function shape(track,mode,leg){
 const p=profiles[track.who]
 if(!p||!mode)return track
 const start=track.keys[0][0],[end,d]=track.keys.at(-1),dur=end-start
 const time=u=>start+dur*u,round=x=>Math.round(x*1e6)/1e6
 const at=(u,v)=>[round(time(u)),round(v*d)]
 // Approach cruise speed gradually, then ease distance to a horizontal tangent.
 const keys=[at(0,0),at(.125,.029),at(.30,.18),at(.50,.45),at(p.onset,1-p.remaining)]
 for(const u of [.45,.78,.94])keys.push(at(p.onset+(1-p.onset)*u,1-p.remaining*(1-u)**1.75))
 keys.push([end,d])
 const t=round(time(p.brace)),skid=dur*p.skid
 const face=track.face.map(([,v],i)=>[round(t+i*skid),v])
 const full=mode==='weight'
 const brake={...track.brake,t,skid,pre:Math.min(.1,skid*.4),dip:full?leg*p.dip:track.brake.dip}
 const lean=full?[[0,0],[.22,p.pitch],[p.onset-.05,p.pitch],[p.brace,-.13],[p.brace+.055,-.15],[.98,0]].map(([u,v])=>[round(time(u)),v]):track.lean
 return {...track,keys,face,brake,lean,gait:{cadence:p.cadence},weight:{mode,version:11,...(full?{spring:p.spring,load:p.load,recover:p.recover,rebound:p.rebound}:{})}}
}
module.exports={profiles,shape}
