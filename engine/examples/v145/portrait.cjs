const fs=require('fs'),{chromium}=require('playwright-core')
const path=require('node:path')
const dir=process.argv[2]||path.resolve(__dirname,'../../test_out/v145-portraits')
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage(),err=[]
 p.on('console',m=>{if(m.type()==='error')err.push(m.text().slice(-400))})
 const content=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'portrait.js')],bundle:true,write:false}).outputFiles[0].text
 await p.addScriptTag({content})
 for(const id of ['mochi','bear','fox','otter','kongi','turtle']){
  const jpg=await p.evaluate(id=>window.shot(id),id)
  if(err.length)throw Error(err[0])
  fs.writeFileSync(path.join(dir,id+'.jpg'),Buffer.from(jpg,'base64'),{flag:'wx'})
 }
 console.log('Six V14.5 portraits saved in',dir)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
