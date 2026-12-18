// Generate a still for each location, a cast contact sheet and a renderable 12 s walkthrough.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),{compile}=require('../timeline.cjs')
const sets=Object.entries(require('../workplace.json')),out=path.join(__dirname,'../../assets','locations')
const save=(f,d)=>fs.writeFileSync(path.join(out,f),d)
async function main(){
 fs.mkdirSync(out,{recursive:true})
 const shots=sets.map(([set,v],i)=>({
  id:set,set,start:2*i,dur:2,
  camera:{keys:[[0,{height:1.86,eyeY:2.13,dist:12.4,x:-.22,focusZ:.68,aperture:.23,exposure:1.04}],[2,{dist:10.2,x:.22}]]},
  actors:[{who:'mochi',keys:[[0,{x:0,z:0,mood:.57,pose:'stand',turn:-12,lookUp:.14,gaze:-.42}],[1,{turn:0,tilt:2,gaze:0}],[2,{turn:12,gaze:.51}]]}],
  texts:[{style:'caption',t0:0,t1:2,text:v.name}]
 }))
 const ep={design:'v4',cinema:true,motion:'spring',seed:812,fps:30,size:[1080,1920],shots,voices:[],sfx:[]}
 save('tour.json',JSON.stringify(ep,null,2))
 const script={episode:99,title:'배경 테스트',seconds:20,lines:sets.map(([set,v],i)=>({set,who:'모찌',emotion:'기대',text:v.name,framing:i%2?'portrait':'wide'}))}
 const direct=require('./direct.cjs')
 direct.validate(script)
 assert.deepEqual(direct.direct(script,script.lines.map(l=>({...l,duration:1}))).shots.map(s=>s.set),sets.map(s=>s[0]))
 const plan=compile({...ep,shots:shots.flatMap((s,i)=>[false,true].map((empty,n)=>({...s,start:i*4+2*n,id:s.id+n,texts:[],actors:empty?[]:s.actors})))})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1140,height:600}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const src=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  await page.addScriptTag({content:src})
  await page.evaluate(p=>window.setup(p,[]),plan)
  const pics=[[],[]]
  for(let i=0;i<sets.length;i++)for(let n=0;n<2;n++){
   const jpeg=await page.evaluate(f=>window.frame(f),120*i+60*n+30)
   assert(jpeg.length>30000)
   pics[n].push(jpeg)
   if(n)save(sets[i][0]+'.jpg',Buffer.from(jpeg,'base64'))
  }
  assert.deepEqual(errors,[])
  for(const n of [0,1]){
   await page.setContent(`<meta charset=utf-8><style>*{box-sizing:border-box;margin:0}body{background:#101829;color:#fff;font:700 21px "Malgun Gothic";padding:30px}header,section{display:flex;align-items:center;justify-content:space-between}header{height:80px;font-size:33px}small{color:#93b6ca;font:16px Consolas}main{display:grid;grid-template-columns:repeat(3,348px);gap:25px 18px}img{display:block;border-radius:16px;width:348px}section{margin:13px 3px 0}b{color:#ffdb79;font:19px Consolas}header small{letter-spacing:2px}</style><header>동물주식회사　·　${n?'배경 원경':'모찌와 함께 보는 배경'}<small>MOCHI STUDIO　/　SET 01</small></header><main>${sets.map(([id,v],i)=>`<div><img src="data:image/jpeg;base64,${pics[n][i]}"><section><span><b>0${i+1}</b>　${v.name}</span><small>${id}</small></section></div>`).join('')}</main>`)
   await page.screenshot({path:path.join(out,n?'empty.jpg':'mochi.jpg'),quality:95,fullPage:true})
  }
  console.log('PASS',sets.length,'locations • script, timeline, WebGL')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

