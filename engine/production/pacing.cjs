// V8.1 checks: long-pause budget and repeated voice values within a mood group.
const {LONG}=require('./cadence.cjs')
const TIRED=['직장인 현타','절망','야근 피로']
const group=e=>TIRED.includes(e)?'tired':['당황','놀람'].includes(e)?'panic':e||'기본'
const near=(a,b,floor)=>Math.abs(a-b)/Math.max(Math.abs(a),Math.abs(b),floor)<.03
function same(a,b){
 return near(a.speed,b.speed,.1)&&near(a.pitch,b.pitch,1)&&near(a.db,b.db,1)
}
function pacing(takes){
 const gaps=takes.map(t=>t.gapBefore).filter(g=>g!=null)
 const long=gaps.filter(g=>g>=LONG).length
 let back=0
 for(let i=1;i<gaps.length;i++)if(gaps[i]>=LONG&&gaps[i-1]>=LONG)back++
 let run=1,flat=0
 for(let i=1;i<takes.length;i++){
  const a=takes[i-1],b=takes[i]
  if(a.voiceMood&&b.voiceMood&&group(a.emotion)===group(b.emotion)&&same(a.voiceMood,b.voiceMood))run++
  else run=1
  if(run>=3)flat++
 }
 const kinds={'빠른 대꾸':0,'보통':0,'뜸':0}
 for(const g of gaps)kinds[g<.25?'빠른 대꾸':g<LONG?'보통':'뜸']++
 return {longGaps:long,backToBack:back,flatVoiceRuns:flat,kinds}
}
function verify(takes){
 const r=pacing(takes)
 if(r.longGaps>=3)throw Error('0.6초 이상 간격이 '+r.longGaps+'번입니다 (최대 2번)')
 if(r.backToBack)throw Error('0.6초 이상 간격이 연속으로 나옵니다')
 if(r.flatVoiceRuns)throw Error('같은 감정 그룹에서 같은 말투가 3줄 이상 이어집니다')
 return r
}
module.exports={pacing,verify,same}
