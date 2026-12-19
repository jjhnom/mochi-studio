const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('../../engine/node_modules/playwright-core')
const base=path.resolve('../../output/ep13-prompt-kit')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
 const page=await b.newPage({viewport:{width:1260,height:860}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async str=>window.testStr=str}})})
 await page.goto(pathToFileURL(path.join(base,'index.html')).href)
 for(let i=0;i<13;i++){
  await page.locator('nav button').nth(i).click()
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('img')].map(im=>im.decode())))
  if(i===2)await page.screenshot({path:'layout.jpg'})
  for(const k of ['KO','EN','short','still']){
   await page.locator('[data-k='+k+']').click()
   await page.locator('#copy').click()
   const s=await page.evaluate(()=>window.testStr)
   if(!s||s.length<80)throw Error('length')
   if(['KO','EN'].includes(k)&&s!==fs.readFileSync(path.join(base,'prompts',k,String(i+1).padStart(2,0)+'.txt'),'utf8').replaceAll('\r',''))throw Error(k+' '+i)
  }
 }
 await page.setViewportSize({width:375,height:812})
 await page.locator('[data-k=KO]').click()
 await page.locator('.top button').first().click()
 await page.screenshot({path:'small.jpg'})
 console.log('52 variants',errors,'mobile width',await page.evaluate(()=>document.documentElement.scrollWidth))
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
