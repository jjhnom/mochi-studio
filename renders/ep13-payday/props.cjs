const {chromium}=require('../../engine/node_modules/playwright-core')
const {buildSync}=require('../../engine/node_modules/esbuild')
const fs=require('fs'),path=require('path')
const code=buildSync({entryPoints:['props.js'],bundle:true,nodePaths:[path.resolve('../../engine/node_modules')],write:false}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await b.newPage()
 page.on('pageerror',e=>console.error(e.message))
 await page.addScriptTag({content:code})
 await page.evaluate(src=>window.init(src),'data:image/jpeg;base64,'+fs.readFileSync('k.jpg','base64'))
 fs.mkdirSync('props',{recursive:true})
 const list=process.argv.length>2?process.argv.slice(2).map(Number):[[0,72],[142,279],[385,453],[502,558],[608,754],[823,880],[975,1265],[1464,1554]].flatMap(([a,b])=>Array.from({length:b-a},(_,j)=>a+j))
 for(let f of list){
 const name='props/'+f+'.jpg'

 const data=await page.evaluate(f=>window.paint(f),f)
 fs.writeFileSync(name,Buffer.from(data,'base64'))
 }
 console.log(list.length,'frames')
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
