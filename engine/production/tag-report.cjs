const fs=require('fs'),path=require('path')
const dir=path.resolve(__dirname,'../test_out/tag-tests'),catalog=require('./voice-tags.json')
const actors={F1:'모찌',M2:'부장',F2:'콩이'}
const voices=Object.keys(actors)
const player=file=>'<audio preload="none" controls src="'+file+'"></audio>'
const row=(name,items)=>'<tr><th>'+name+'</th>'+items.map(item=>'<td>'+item+'</td>').join('')+'</tr>'
const header=row('태그',voices.map(a=>'<b>'+actors[a]+' · '+a+'</b>'))
const table=[header,row('대조군',voices.map(a=>player('../../../cache/voice/'+catalog.probe.control[a].wav)))]
for(const [tag,info] of Object.entries(catalog.tags)){
 table.push(row('<code>&lt;'+tag.slice(1,-1)+'&gt;</code><br>'+info.name,voices.map(a=>{
  const v=info.voices[a]
  return player('../../../cache/voice/'+v.wav)+'<div>'+v.heard+' · '+(v.deltaMs>=0?'+':'')+v.deltaMs+' ms</div>'
 })))
}
const html=`<!doctype html><html lang="ko"><meta charset="UTF-8"><title>모찌 스튜디오 · 표현 태그 청취실</title>
<style>body{font:16px/1.6 "Malgun Gothic",sans-serif;background:#edf3f6;color:#17324a;margin:4% auto;width:min(1120px,96%)}h1,h2{letter-spacing:-1px}small,code{font-weight:bold;color:#076856}table{width:100%;border-collapse:collapse;background:white;border-radius:16px;overflow:hidden}th,td{padding:14px;border-bottom:1px solid #dfebf0}td{font-size:14px}th{background:#f5fbfc}audio{height:37px;width:255px}p{max-width:900px}section{overflow:auto;margin-bottom:35px}code{font-size:16px}</style>
<small>동물주식회사　/　MOCHI STUDIO　V8</small><h1>표현 태그 청취실</h1>
<p>한 문장씩 눌러 원음을 비교하세요. 짧은 문장과 긴 문장에서 같은 태그도 다르게 들립니다. 한 번에 하나의 소리만 재생합니다.</p>
<h2>01　세 목소리와 합성 단계</h2><p>“잠시만요! 저도 탈게요!”를 사용했습니다. 첫 줄은 들숨 · 한숨 · 웃음 순서이고, 둘째 줄은 들숨 태그를 넣어 14 · 20 · 24단계 순으로 합성했습니다.</p>
<section><table>${header+row('세 가지 표현',voices.map(a=>player(a+'-long.wav')))+row('단계 비교',voices.map(a=>player(a+'-steps.wav')))}</table></section>
<h2>02　문장 앞 태그 30개 실험</h2><p>“잠깐만요.” 앞에 태그 한 개를 넣었습니다. 숫자는 태그가 없는 대조군과의 길이 차이입니다. 소리의 종류는 직접 듣고 기록했습니다. 위 세 가지 외에는 커뮤니티 보고를 바탕으로 시험했습니다.</p>
<section><table>${table.join('')}</table></section><script>document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()}),true)</script></html>`
fs.writeFileSync(path.join(dir,'index.html'),html)
