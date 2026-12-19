const {chromium}=require('../../engine/node_modules/playwright-core'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const page=await b.newPage({viewport:{width:1280,height:950}});const errs=[];page.on('pageerror',e=>errs.push(e.message))
 await page.goto(pathToFileURL(path.resolve('../../output/ep13-ltx/index.html')).href)
 for(let i=1;i<=13;i++){
 let id=String(i).padStart(2,'0');await page.click('[data-id="'+id+'"]')
 let status=await page.evaluate(async()=>{await Promise.all([...document.images].map(x=>x.decode()));return [document.getElementById('pos').value,document.getElementById('test').getAttribute('href'),document.getElementById('prod').getAttribute('href'),document.body.scrollWidth]})
 assert.equal(status[0],fs.readFileSync('../../output/ep13-ltx/prompts/'+id+'.txt','utf8').trim())
 assert.equal(status[1],'preview/EP13_'+id+'.json');assert.equal(status[2],'production/EP13_'+id+'.json');assert(status[3]<=1280)
 if(i==6)await page.screenshot({path:'screen.jpg',quality:87})
 }
 await page.setViewportSize({width:390,height:844})
 await page.click('[data-id="02"]')
 assert(await page.evaluate(()=>document.body.scrollWidth<=390));assert(!errs.length)
 console.log('13 scene controls, image loads, JSON links, positive prompts, desktop/mobile overflow OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
