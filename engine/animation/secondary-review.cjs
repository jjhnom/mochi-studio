// V11.1 diagnostics, in the normalised motion channels. Use only after the
// source has stopped (no wind, movement or new gesture for this interval).
const abs=Math.abs,max=Math.max
const channels=q=>[...q.ears.flatMap(e=>[e.pitch,e.tip,e.roll,e.side??0]),q.bag.q,q.bag.y,q.bag.roll??0,q.badge,q.badgePitch,q.cheek,q.cheekSide??0,q.flow.hem,q.flow.cuff,q.flow.lift,q.flow.drag,q.flow.belly]
const residual=q=>max(...channels(q).map(abs))
function settling(list,stop,threshold=.025){
 if(stop<0||stop>=list.length-12||list.slice(stop).some(q=>!q||!channels(q).every(Number.isFinite)))return {pass:false,missing:true}
 const frame=list.findIndex((q,i)=>i>=stop&&list.slice(i).every(r=>residual(r)<threshold))
 const peaks=[]
 for(let i=stop+6;i+8<=list.length;i+=8)peaks.push({frame:i,peak:max(...list.slice(i,i+8).map(residual))})
 const growing=peaks.some((p,i)=>i>0&&p.peak>Math.max(.03,peaks[i-1].peak*1.3))
 const finalResidual=residual(list.at(-1))
 return {frame,seconds:frame<0?null:(frame-stop)/30,finalResidual,peaks,growing,pass:frame!==-1&&finalResidual<.015&&!growing}
}
function boundary(reference,actual,frame){
 if(!reference?.[frame]||!actual?.[frame])return {pass:false,missing:true}
 const err=max(...channels(reference[frame]).map((v,i)=>abs(v-channels(actual[frame])[i])))
 return {frame,err,pass:err<1e-8}
}
module.exports={channels,residual,settling,boundary}
