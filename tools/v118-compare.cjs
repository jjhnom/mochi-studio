// V11.8 naturalMotion check: the finished EP.10 plan, same frames and voices, option off (left) vs on (right).
// node tools/v118-compare.cjs <render dir with ep10.json> v118-<suffix> [from-to,...]
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {chromium}=need('playwright-core'),{compile}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const [src,name,list]=process.argv.slice(2)
if(!/^v118-[a-z0-9]+$/.test(name??''))throw Error('Use a fresh v118-<suffix>')
const dir=path.join(engine,'test_out','v118',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
const scene=JSON.parse(fs.readFileSync(path.join(src,'ep10.json'),'utf8').replace(/^﻿/,''))
const spans=(list??'9.0-12.6,20.3-24.0,35.0-41.8').split(',').map(s=>s.split('-').map(Number))
const frames=spans.flatMap(([a,b])=>{const out=[];for(let f=Math.round(a*30);f<Math.round(b*30);f++)out.push(f);return out})
;(async()=>{
 for(const side of ['off','on'])fs.mkdirSync(path.join(dir,side),{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const bundle=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  await Promise.all(['off','on'].map(async side=>{
   const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message))
   await page.addScriptTag({content:bundle})
   const plan=compile({...scene,size:[540,960],naturalMotion:side==='on'}),{voices}=mix(scene,src,plan.count)
   await page.evaluate(([p,v])=>window.setup(p,v),[plan,voices])
   for(const [k,f] of frames.entries())fs.writeFileSync(path.join(dir,side,String(k).padStart(5,'0')+'.jpg'),Buffer.from(await page.evaluate(x=>window.frame(x),f),'base64'))
  }))
 }finally{await browser.close()}
 // Sound: the same stretches of the finished episode.
 const movie=path.join(root,'output','ep10','ep10.mp4')
 const trims=spans.map(([a,b],k)=>`[2:a]atrim=${a}:${b},asetpts=PTS-STARTPTS[a${k}]`).join(';')
 const label=(t,x)=>`drawtext=text='${t}':x=${x}:y=24:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.5:fontfile='C\\:/Windows/Fonts/malgun.ttf'`
 execFileSync(ffmpeg,['-v','error','-y','-framerate','30','-i',path.join(dir,'off','%05d.jpg'),'-framerate','30','-i',path.join(dir,'on','%05d.jpg'),'-i',movie,
  '-filter_complex',`[0:v][1:v]hstack=2,${label('꺼짐 (이전)',24)},${label('켜짐 naturalMotion',564)}[v];${trims};${spans.map((_,k)=>`[a${k}]`).join('')}concat=n=${spans.length}:v=0:a=1[a]`,
  '-map','[v]','-map','[a]','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-shortest',path.join(dir,'compare.mp4')])
 for(const side of ['off','on'])fs.rmSync(path.join(dir,side),{recursive:true})
 fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify({src,spans,left:'off',right:'on',size:[540,960]},null,1))
 console.log(dir)
})().catch(e=>{console.error(e);process.exit(1)})
