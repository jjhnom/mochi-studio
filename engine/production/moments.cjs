// V11.6 moments: each cut gets a purpose (place, speech, reaction, action, reveal), and reaction cuts show the right
// listener at the right time. Opt-in per script or line ("moments": true); off leaves the V10 plan untouched.
// A reveal line keeps the speaker on screen until the words are out; the reaction of the one it hits most comes after.
const REVEAL=/사실|알고 ?보니|실은|이미|반전/
const STOP=new Set(['그럼','저는','오늘','우리','정말','진짜','그냥','이제','아니','그래','근데','사실','이미','실은'])
const r3=x=>Math.round(x*1000)/1000
// Content words: Hangul runs of two or more letters, with a trailing particle trimmed.
function words(text){
 return new Set((String(text).replace(/\//g,' ').match(/[가-힣]{2,}/g)??[])
  .map(w=>w.replace(/(이요|이에요|예요|에요|이죠|이랑|으로|에서|부터|까지|이요|요|은|는|이|가|을|를|도|만|로|죠)$/,''))
  .filter(w=>w.length>=2&&!STOP.has(w)))
}
function isReveal(l){return l.reveal===true||l.reveal!==false&&!l.inner&&REVEAL.test(l.text??'')}
// Actor named in the line (other than the speaker), by script name; null when nobody is named.
function named(text,speaker,names){
 for(const [name,id] of Object.entries(names))if(id!==speaker&&String(text).includes(name))return {who:id,name}
 return null
}
// The listener a reveal hits hardest: whose earlier lines (thoughts included) share most words with it.
function struck(scene,i,lines,voices){
 const key=words(lines[i].text),speaker=voices[i].who,score=new Map()
 for(const j of scene.lines){
  if(j>=i)break
  const who=voices[j].who
  if(who===speaker)continue
  let n=0;for(const w of words(lines[j].text))if([...key].some(k=>k.includes(w)||w.includes(k)))n++
  if(n)score.set(who,(score.get(who)??0)+n)
 }
 const best=[...score].sort((a,b)=>b[1]-a[1])[0]
 return best?{who:best[0],shared:best[1]}:null
}
// Camera of a moments cut: no push-in and 10% more room, so the face fit never has to dolly while the reacting actor
// turns toward the lens (the old cut moved up to about 5 cm per frame there). ease is kept for an explicit push.
const CUT={min:.6,max:.9,gap:.2,flash:.4,ease:.8,push:0,room:1.1}
const LENS={ease:CUT.ease,push:CUT.push,distScale:CUT.room}
// A return to the speaker shorter than CUT.flash would be a flash cut: the reaction holds to the end of the shot.
const hold=(stop,shotEnd)=>shotEnd-stop<CUT.flash?shotEnd:stop
// Plans the purpose of shot i and moves or retargets its reaction cut. Returns the plan row (studio.lines[i].moment).
function decide({shot,i,scene,lines,voices,names,actions,addressee,first,reveal}){
 const l=lines[i],v=voices[i],speaker=v.who,old=shot.reaction?{...shot.reaction}:null
 const end=v.start+l.duration,shotEnd=shot.start+shot.dur
 const others=shot.actors.map(a=>a.who).filter(w=>w!==speaker)
 const row={purpose:'speech',why:'대사: 말하는 배우',reaction:null,was:old?{who:old.who,start:r3(old.start),end:r3(old.end)}:null}
 if(actions)row.purpose='action',row.why='손 동작: 주고받는 물건과 손을 먼저 보여 줌'
 else if(first)row.purpose='place',row.why='장면 첫 컷: 장소와 사람 소개'
 if(l.inner){row.why+=' · 속마음: 반응 없음';return row}
 if(isReveal({...l,reveal:reveal??l.reveal})&&!first&&others.length){
  row.purpose='reveal'
  const hit=struck(scene,i,lines,voices)
  const who=hit?.who&&others.includes(hit.who)?hit.who:others.includes(addressee)?addressee:null
  shot.reaction=null
  const start=r3(end+CUT.gap),stop=hold(r3(Math.min(start+CUT.max,shotEnd)),shotEnd)
  if(!who){row.why='반전: 화자를 끝까지 보여 줌 · 반응할 배우 없음';return row}
  if(stop-start<CUT.min){row.why='반전: 화자를 끝까지 보여 줌 · 대사 뒤 여유 '+r3(shotEnd-end)+'초라 반응 컷 생략';return row}
  shot.reaction={start,end:stop,who,expression:old?.expression??'당황',...LENS}
  row.reaction={who,start,end:stop}
  row.why='반전: 대사가 끝날 때까지 화자 · 끝난 뒤 '+CUT.gap+'초에 '+(hit?.who===who?'같은 말을 했던 '+who+'('+hit.shared+'단어 겹침)':'말 상대 '+who)+'의 반응'
  return row
 }
 if(!old)return row
 // Ordinary line: the listener named in it, else the one it is said to, else the old pick.
 const call=named(l.text,speaker,names)
 const who=call&&others.includes(call.who)?call.who:others.includes(addressee)?addressee:old.who
 const stop=hold(old.end,shotEnd)
 shot.reaction={...old,who,end:stop,...LENS}
 row.purpose=row.purpose==='speech'?'reaction':row.purpose
 row.reaction={who,start:r3(old.start),end:r3(stop)}
 row.why+=' · 반응 컷: '+(call&&who===call.who?'대사에서 부른 '+call.name:who===addressee&&who!==old.who?'말 상대 '+who:'기존 선택 '+who)+(who!==old.who?' (기존 '+old.who+')':'')
 if(stop!==old.end)row.why+=' · 화자로 '+Math.round((shotEnd-old.end)*30)+'프레임만 돌아가지 않게 컷 끝까지 유지'
 return row
}
module.exports={decide,isReveal,words,struck,named,hold,CUT}
