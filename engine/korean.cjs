// Unicode medial order. Shape channels: height, width, rounding, teeth.
const vowels='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const names=['아','에','아','에','아','에','아','에','오','아','에','에','오','우','아','에','이','우','이','이','이']
const shapes={'아':[1,.87,.08,.07],'이':[.27,1.61,0,.45],'우':[.39,.50,1,0],'에':[.56,1.27,.03,.29],'오':[.68,.72,.88,0],'닫힘':[0,.9,0,0]}
const clamp=x=>Math.min(1,Math.max(0,x))
function decode(c){
 const code=c.charCodeAt(0)-0xac00
 if(code<0||code>=11172)throw Error('Expected spoken Hangul syllable: '+c)
 const initial=Math.floor(code/588),v=Math.floor(code/28)%21,final=code%28
 return {vowel:vowels[v],initial:'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[initial],final:' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'[final].trim(),
  name:names[v],shape:shapes[names[v]],seal:[6,7,8,17].includes(initial),
  endSeal:[10,11,14,16,17,18,26].includes(final)}
}
function syllables(text){return (text.normalize('NFC').match(/[가-힣]/g)||[]).map(ch=>({ch,...decode(ch)}))}
// Snap boundaries to valleys between peaks, in voiced time. Silent
// gaps win over shallow valleys, with each syllable retaining a nucleus.
function estimate(spoken,levels,offset=0){
 const letters=syllables(spoken),n=letters.length
 const live=levels.flatMap((x,i)=>x>.14?[i]:[])
 if(!n||live.length<n)return []
 const stride=live.length/n,min=Math.min(3,Math.floor(stride)),bounds=[0]
 for(let i=1;i<n;i++){
  const target=i*stride,radius=Math.max(1,Math.round(stride*.62))
  let best=Infinity,at
  for(let k=Math.max(bounds.at(-1)+min,Math.floor(target)-radius);k<=Math.min(live.length-(n-i)*min,Math.ceil(target)+radius);k++){
   const f=live[k],gap=f-live[k-1]-1
   const strength=levels[f]+levels[live[k-1]]
   const cost=strength*.58+((k-target)/stride)**2*2-Math.min(1,gap)*1.4
   if(cost<best){best=cost;at=k}
  }
  bounds.push(at)
 }
 bounds.push(live.length)
 return letters.map(({ch},i)=>[Math.max(0,live[bounds[i]]/30-offset),(live[bounds[i+1]-1]+1)/30-offset,ch])
}
function articulate(c,levels,offset=0){
 if(c.inner||c.lip===false||(!c.syllables&&!c.spoken))return null
 const tagged=i=>c.tags?.some(t=>i/30-offset<t.end&&(i+1)/30-offset>t.start)
 const masked=c.tags?.length?levels.map((v,i)=>tagged(i)?null:v):levels
 const cues=c.syllables||estimate(c.spoken,masked,offset)
 if(!cues.length&&!c.tags?.length)return null
 let last=0
 const plan=cues.map(([from,to,ch])=>{
  if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||from<last-1e-6||to>levels.length/30-offset+.034||ch.length!==1)
   throw Error('Invalid syllable at '+from+'s in '+c.file)
  last=to
  const start=Math.ceil((from+offset)*30-.500001),end=Math.ceil((to+offset)*30-.500001)
  return {start,end,ch,...decode(ch)}
 })
 const raw=masked.map((level,i)=>{
  const q=plan.find(s=>i>=s.start&&i<s.end)
  const closed=!q||!level||(q.seal&&i===q.start)||(q.endSeal&&i===q.end-1&&q.end-q.start>(q.seal?2:1))
  const name=closed?'닫힘':q.name
  return {name,ch:q?.ch||'',shape:shapes[name]}
 })
 return raw.map(({shape,name,ch},i)=>{
  // Three-frame coarticulation kernel. Stop consonants stay fully sealed.
  const [height,width,round,teeth]=shape.map((v,k)=>name==='닫힘'?v:.6*v+.2*(raw[i-1]?.shape[k]??v)+.2*(raw[i+1]?.shape[k]??v))
  return {part:clamp(height*(.18+.91*(levels[i]||0))),width,round,teeth,ch,name}
 })
}
module.exports={decode,articulate,estimate,syllables,shapes}
