const fs=require('fs')
const {validate}=require('./direct.cjs')
function parse(text){
 const rows=text.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 const m=rows.shift()?.match(/^(\d+)화\s+(\d+)초\s+(.+)$/)
 if(!m)throw Error('첫 줄 예시  3화 35초 회의의 이유')
 const s={episode:+m[1],seconds:+m[2],title:m[3]}
 if(rows.length===1&&rows[0].startsWith('주제 '))return {...s,topic:rows[0].slice(3)}
 s.lines=rows.map(row=>{
  const part=row.match(/^(모찌|콩이|부장)(?:\s*\((속마음)\))?(?:\s*\[([^\]]+)\])?\s*[:：]\s*(.+)$/)
  if(!part)throw Error('배역과 대사를 확인해 주세요. '+row)
  return {who:part[1],inner:!!part[2],emotion:part[3],text:part[4]}
 })
 validate(s)
 return s
}
function draft(s){
 const {topic,...rest}=s
 const theme=['회의','회식','보고서','야근','연차','출장','재택근무','점심','청소'].find(x=>topic.includes(x))
 if(!theme)throw Error('이 주제는 대본을 직접 넣어 주세요. 지원 주제는 사용법을 참고하세요.')
 const extras={
  '회식':['오늘 회식은 자유 참석이죠?','그럼! 편하게 빠져도 돼.','오늘은 집에서 혼자 먹는다!','근데 왜 이름을 적어요?','불참 사유서, 확인서,/그리고 반성문.','참석하면요?','그럼 서명 한 번이면 돼!','고깃집에서 혼자/반성문 쓰는 중이다.'],
  '야근':['오늘은 정시에 가도 되죠?','물론이지! 야근 금지야.','드디어 해 뜰 때 집에 간다!','부장님, 저 시계는 왜요?','일단 오늘 할 일부터/정리해 놨어.','지금 벌써 여섯 신데요?','그래서 시계를/세 시간 돌려놨지!','우리 회사만 아직 오후다.'],
  '보고서':['보고서 최종본 보셨어요?','김 대리, 완벽하던데?','드디어 끝났다!','그럼 저 빨간 글씨는요?','사소한 수정 사항들이야.','전부 다 빨간데요?','제목은 그대로 써도 돼!','파일 이름이/최종 진짜 최종 열두 번째다.'],
  '재택근무':['내일부터 재택근무 맞죠?','그럼. 집에서 편하게 일해.','출근 시간 한 시간 벌었다!','저 상자도 가져가세요?','집에서 볼 서류들이야.','이걸 매일 옮겨요?','아침마다 회사에 와서/가져가면 돼!','출근이 두 번이 됐다.'],
  '출장':['이번 출장지는 어디예요?','바다가 보이는 곳이지!','바다라니, 얼마 만이야!','왜 짐이 전부 서류예요?','가서 읽을 자료들이야.','바다는 언제 봐요?','첫 장에 사진 넣어 놨어!','파도 소리인 줄 알았는데/복사기였다.'],
  '점심':['오늘 점심 뭐 먹을까요?','오늘은 내가 쏜다!','드디어 법인 카드다!','이게 다 메뉴판이에요?','주변 식당 리뷰 좀 뽑았어.','언제 다 읽어요?','점심시간에 천천히 봐!','저녁 메뉴부터 고를걸.'],
  '청소':['오늘 대청소 하는 날이죠?','그래. 다 버리고 가볍게 살자!','드디어 책상이 보이겠다!','저건 어디서 난 거예요?','내 책상에서 치운 거야.','근데 왜 제 자리에…?','여기가 제일 깨끗하잖아!','책상이 다시 사라졌다.']
 }
 const lines=theme==='연차'?structuredClone(require('../../episodes/ep02.json').lines):[
  ['모찌','부장님, 오늘 '+theme+' 건은/어떻게 됐어요?','기대'],
  ['부장','김 대리! 좋은 소식이야./오늘은 취소야.','부장님 등장'],
  ['모찌','웬일이야…/내가 꿈을 꾸나?','행복',true],
  ['콩이','근데 저건 다 뭐예요?','당황'],
  ['부장','취소 사유서랑 계획서./그리고 대책 보고서.','서류'],
  ['모찌','취소하는 데도/서류가 필요해요?','절망'],
  ['부장','아, 맞다! 그거부터/회의로 정하자고.','폭소'],
  ['모찌',theme==='회의'?'회의 취소 회의만/세 시간째다.':'그냥 '+theme+' 할걸.','야근 피로',true]
 ].map(([who,text,emotion,inner=false])=>({who,text,emotion,inner}))
 if(extras[theme])lines.forEach((l,i)=>{l.text=extras[theme][i]})
 return {...rest,lines}
}
async function load(file){
 const s=parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
 return s.topic?draft(s):s
}
module.exports=Object.assign(load,{parse,draft})
