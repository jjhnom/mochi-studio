// 새 캐릭터 확인용: node char-lineup.cjs fox (또는 otter, turtle)
// 모든 캐릭터 단독 컷, 새 캐릭터 얼굴·옆모습, 다 함께 선 단체 컷 → test_out/<who>-lineup.jpg (design v4)
const fs=require('fs'),{chromium}=require('playwright-core'),{compile}=require('./timeline.cjs')
process.chdir(__dirname)
fs.mkdirSync('test_out',{recursive:true})
const who=process.argv[2]||'otter',label={turtle:'라떼 상무',otter:'단비',fox:'박 과장'}[who]||who
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const src=require('esbuild').buildSync({entryPoints:['episode.js'],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 await page.addScriptTag({content:src})
 const solo=[['mochi',7.4,2],['bear',9,2.55],['kongi',6.2,1.67],['turtle',8.2,2.25],['otter',6.8,1.85],['fox',7.8,2.1]]
 const shots=solo.map(([w,dist,height],i)=>({id:'s'+i,start:i,dur:1,set:'office_dusk',
  camera:{keys:[[0,{dist,height,focusZ:.75,aperture:1.14}]]},
  actors:[{who:w,keys:[[0,{pose:'stand',x:0,z:0,mood:.55,part:.2,turn:6}]]}]}))
 const [,d,h]=solo.find(s=>s[0]===who)
 shots.push({id:'face',start:solo.length,dur:1,set:'office_dusk',camera:{keys:[[0,{dist:d*.56,height:h+.2,focusZ:.75,aperture:1.14}]]},
  actors:[{who,keys:[[0,{pose:'stand',x:0,z:0,mood:.3,part:.1,turn:-8,gaze:.3}]]}]})
 shots.push({id:'side',start:solo.length+1,dur:1,set:'office_dusk',camera:{keys:[[0,{dist:d*1.05,height:h,focusZ:.75,aperture:1.14}]]},
  actors:[{who,keys:[[0,{pose:'stand',x:0,z:0,yaw:-70,mood:.2}]]}]})
 shots.push({id:'all',start:solo.length+2,dur:1,set:'office_dusk',camera:{keys:[[0,{dist:20.5,height:2.1,focusZ:.7,aperture:.5}]]},
  actors:[['turtle',-2.5,-.35,16],['bear',-1.25,-.2,10],['fox',-.05,-.1,4],['mochi',1,0,-4],['kongi',1.8,.1,-10],['otter',2.55,.2,-16]].map(([w,x,z,yaw])=>({who:w,keys:[[0,{pose:'stand',x,z,yaw,mood:.5}]]}))})
 const plan=compile({fps:30,size:[540,960],design:'v4',shots})
 await page.evaluate(p=>window.setup(p,[]),plan)
 const pics=[]
 for(let i=0;i<shots.length;i++)pics.push(await page.evaluate(f=>window.frame(f),i*30+15))
 fs.writeFileSync('test_out/'+who+'-solo.jpg',Buffer.from(pics[solo.findIndex(s=>s[0]===who)],'base64'))
 fs.writeFileSync('test_out/'+who+'-face.jpg',Buffer.from(pics[solo.length],'base64'))
 const names=['모찌','부장','콩이','상무','단비','박 과장',label+' 얼굴',label+' 옆모습','단체']
 const sheet=await browser.newPage({viewport:{width:1640,height:900}})
 await sheet.setContent(`<style>body{margin:0;background:#142039;color:#fff;font:bold 22px "Malgun Gothic";padding:16px}
 section{display:grid;grid-template-columns:repeat(9,170px);gap:8px}img{width:170px;border-radius:12px}
 p{margin:6px 0 0;text-align:center;font-size:15px;color:#cfe}</style>
 <header>동물주식회사 · ${label} 확인</header><section>${pics.map((p,i)=>`<div><img src="data:image/jpeg;base64,${p}"><p>${names[i]}</p></div>`).join('')}</section>`)
 await sheet.screenshot({path:'test_out/'+who+'-lineup.jpg',quality:92,fullPage:true})
 }finally{await browser.close()}})()
