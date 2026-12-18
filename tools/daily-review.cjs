const {frames:actionFrames}=require('../engine/interaction/daily.cjs')
// rows: [{f, act}] for every drawn frame (each global frame once). Each action is checked against the frames the
// renderer draws it on (daily.cjs frames): missing, extra and repeated frames are counted separately.
module.exports=function review(rows,seek,ep){
 const summary={}
 for(const it of ep.interactions){
  const want=actionFrames(it),got=rows.filter(row=>row.act?.[it.id]).map(row=>row.f)
  const frames=rows.map(row=>row.act?.[it.id]).filter(Boolean)
  const seen=new Set(),repeated=got.filter(f=>seen.has(f)||!seen.add(f)).length
  const coverage={first:want[0]??null,last:want.at(-1)??null,expected:want.length,
   missing:want.filter(f=>!seen.has(f)).length,extra:got.filter(f=>!want.includes(f)).length,repeated}
  // A contact on a hand that is not drawn (a costume swapped the arm) proves nothing: it is counted as hidden.
  const active=frames.flatMap(row=>row.contacts.filter(c=>c.active))
  const contacts=active.filter(c=>c.shown!==false),hidden=active.filter(c=>c.shown===false)
  const heads=frames.map(row=>row.headGap).filter(Number.isFinite)
  const hits=frames.filter(row=>row.press>.75&&Number.isFinite(row.strikeGap))
  const strokes=frames.filter((frame,i)=>frame.press>.75&&!(frames[i-1]?.press>.75)).length
  const max=a=>a.length?Math.max(...a):null
  summary[it.id]={frames:frames.length,coverage,hiddenContacts:hidden.length,strokes,headSamples:heads.length,contacts:contacts.length,maxError:max(contacts.map(c=>c.error)),
   minHeadGapBound:heads.length?Math.min(...heads):null,
   maxStrikeGap:max(hits.map(row=>Math.abs(row.strikeGap))),
   contactFrames:frames.filter(row=>row.contacts.some(c=>c.active)).length}
 }
 const checks={
  complete:Object.values(summary).every(x=>x.coverage.expected>0&&!x.coverage.missing&&!x.coverage.extra&&!x.coverage.repeated),
  contacts:Object.values(summary).every(x=>x.contacts>0&&x.maxError<=.02),
  visibleHands:Object.values(summary).every(x=>x.hiddenContacts===0),
  heads:ep.interactions.filter(it=>it.partner).every(it=>summary[it.id].headSamples===summary[it.id].frames&&summary[it.id].minHeadGapBound>=.02),
  presses:ep.interactions.filter(it=>['typing','mouse','pat'].includes(it.type)).every(it=>{
   const s=summary[it.id]
   return s.strokes===require('../engine/interaction/daily.cjs').phase(it,it.t0).count&&s.maxStrikeGap!=null&&s.maxStrikeGap<=.02
  }),
  seek:seek.length>0&&seek.every(x=>x.same)
 }
 return {summary,checks}
}