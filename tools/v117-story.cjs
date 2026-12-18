// V11.7 story check: the finished EP.10 scene plan, same frames, bodyPosture off vs on.
// node tools/v117-story.cjs <render dir with ep10.json> v117-<suffix> [seconds,...]
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {chromium}=need('playwright-core'),{compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs')
const [src,name,list]=process.argv.slice(2)
if(!/^v117-[a-z0-9]+$/.test(name??''))throw Error('Use a fresh v117-<suffix>')
const dir=path.join(engine,'test_out','v117',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
fs.mkdirSync(dir,{recursive:true})
const scene=JSON.parse(fs.readFileSync(path.join(src,'ep10.json'),'utf8').replace(/^﻿/,''))
const times=(list??'5.4,19.5,21.5,24.6,28.2,47.2').split(',').map(Number)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const bundle=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message))
  await page.addScriptTag({content:bundle})
  const rows=[]
  for(const on of [false,true]){
   const plan=compile({...scene,size:[360,640],bodyPosture:on})
   await page.evaluate(p=>window.setup(p,[]),plan)
   for(const [k,t] of times.entries()){
    const f=path.join(dir,`${on?'on':'off'}_${k}.jpg`)
    fs.writeFileSync(f,Buffer.from(await page.evaluate(x=>window.frame(x),Math.round(t*30)),'base64'))
   }
   rows.push(on)
  }
  const n=times.length,inputs=[...rows.flatMap(on=>times.map((_,k)=>['-i',path.join(dir,`${on?'on':'off'}_${k}.jpg`)]).flat())]
  const f=`${Array.from({length:n},(_,k)=>`[${k}]`).join('')}hstack=${n}[a];${Array.from({length:n},(_,k)=>`[${n+k}]`).join('')}hstack=${n}[b];[a][b]vstack=2`
  execFileSync(ffmpeg,['-v','error','-y',...inputs,'-filter_complex',f,'-q:v','3',path.join(dir,'story.jpg')])
  fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify({src,times,top:'off',bottom:'on'},null,1))
  console.log(dir)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
