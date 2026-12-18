const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),ff=require('../engine/mix.cjs').ffmpeg
const file=s=>path.join(root,s)
const editions=JSON.parse(fs.readFileSync(file('tools/editions.json'),'utf8').replace(/^\uFEFF/,''))
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
fs.mkdirSync(file('docs/thumbs'),{recursive:true})
const cards=Object.entries(editions).reverse().map(([id,v])=>{
 const n=+id.slice(2),dir='output/'+id+'/',base=dir+id,video=base+'.mp4',thumb='docs/thumbs/'+id+'.jpg'
 const source='episodes/'+id+'.json'
 const working='renders/'+id+'/'
 const title=n===1?'퇴근 1분 전':JSON.parse(fs.readFileSync(file(working+'script.json'),'utf8').replace(/^\uFEFF/,'')).title
 const t=[0,2.6,3.8,12.5,2.7,18.5,5,10,5,3][n]||2
 execFileSync(ff,['-loglevel','error','-y','-ss',String(t),'-i',file(video),'-frames:v','1','-vf','scale=360:640','-q:v','3',file(thumb)])
 const links=[[dir+'업로드.txt','업로드 문안'],[base+'_sheet.jpg','장면표'],[base+'_cover.jpg','표지'],[base+'.srt','자막'],[source,'대본'],[working+'review.json','검수']].filter(([f])=>fs.existsSync(file(f)))
 return `<article><a class="pic" href="${video}"><img src="${thumb}" alt="${id}"><span>▶</span></a><div><small>EP.${id.slice(2)}　 /　 ${v.toUpperCase()}</small><h2><a href="${video}">${escapeHTML(title)}</a></h2><nav>${links.map(([f,label])=>'<a href="'+f+'">'+label+'</a>').join('')}</nav></div></article>`
})
fs.writeFileSync(file('index.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>동물주식회사 · 작품 목록</title>
<style>*{box-sizing:border-box}body{background:#f5f2e9;color:#193138;margin:0 auto;padding:42px 4vw;max-width:1420px;font-family:"Malgun Gothic",sans-serif}header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:30px;gap:22px}h1{font-size:clamp(34px,4vw,50px);letter-spacing:-3px;margin:5px 0}small{font:bold 12px Consolas;letter-spacing:1px;color:#086a63}a{color:inherit;text-decoration:none}a:hover{color:#b84921;text-decoration:underline}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,347px),1fr));gap:16px}article{display:flex;align-items:center;background:#fffefa;gap:20px;padding:15px;border-radius:20px;border:1px solid #e2ded2}h2{font-size:21px;letter-spacing:-1px;word-break:keep-all;margin:9px 0 17px}nav{display:flex;flex-wrap:wrap;gap:6px}nav a{padding:7px 10px;background:#eef3ee;border-radius:9px;font-weight:bold;font-size:13px}header nav a{background:#145956;color:white;padding:12px 14px}header a:hover{color:#ffe4a4}.pic{position:relative;flex:none}.pic img{display:block;width:110px;border-radius:12px}.pic span{position:absolute;left:9px;bottom:9px;padding:6px 9px;border-radius:50%;background:#142537bf;color:white;font-size:13px}</style>
<header><div><small>MOCHI STUDIO　 /　 SHORTS　 ·　${cards.length} FILMS</small><h1>동물주식회사</h1></div><nav><a href="assets/locations/tour.mp4">배경 둘러보기</a><a href="assets/locations/mochi.jpg">배경 비교</a><a href="README.md">제작 안내</a></nav></header><main>${cards.join('')}</main></html>`)
console.log('gallery',cards.length)

