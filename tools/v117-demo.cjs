// V11.7 body posture sheet: the same stand pose per emotion with bodyPosture off and on.
// node tools/v117-demo.cjs v117-<suffix>   -> engine/test_out/v117/<name>/sheet.jpg (+ faceless.jpg, frames.json)
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {chromium}=need('playwright-core'),{compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs')
const name=process.argv[2]??'v117-check1'
if(!/^v117-[a-z0-9]+$/.test(name))throw Error('Use a fresh v117-<suffix>')
const dir=path.join(engine,'test_out','v117',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
fs.mkdirSync(dir,{recursive:true})
// Script emotions map to face profiles in studio10 (FEEL): 행복, 기대→설렘, 당황, 절망→실망, 야근 피로→체념, 짜증→분노.
const EMO=[['행복','행복'],['설렘','기대'],['당황','당황'],['실망','절망'],['체념','야근 피로'],['분노','짜증']]
const CAST=[['mochi',7.4,1.75],['kongi',6.2,1.5],['bear',9,2.2]]
const W=270,H=480,at=1.7
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const src=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message))
  await page.addScriptTag({content:src})
  const shots=[],cells=[]
  for(const [who,dist,height] of CAST)for(const on of [false,true])for(const [emotion,script] of EMO){
   const i=shots.length
   shots.push({id:'s'+i,start:i*2.5,dur:2.5,set:'office_day',bodyPosture:on,
    camera:{keys:[[0,{dist,height,focusZ:.75,aperture:.6}]]},
    actors:[{who,emotion,keys:[[0,{pose:'stand',x:0,z:0,turn:14}]]}]})
   cells.push({who,on,emotion,script,frame:Math.round((i*2.5+at)*30)})
  }
  const plan=compile({fps:30,size:[W,H],design:'v4',shots})
  await page.evaluate(p=>window.setup(p,[]),plan)
  for(const [k,c] of cells.entries()){
   fs.writeFileSync(path.join(dir,`c${String(k).padStart(2,'0')}.jpg`),Buffer.from(await page.evaluate(f=>window.frame(f),c.frame),'base64'))
  }
  fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify({at,cells},null,1))
  const font=path.join(process.env.WINDIR,'Fonts','malgun.ttf').replace(/\\/g,'/').replace(':','\\:')
  const label=(c)=>`drawbox=y=0:w=iw:h=34:color=black@0.55:t=fill,drawtext=fontfile='${font}':text='${c.who} ${c.script}→${c.emotion} ${c.on?'ON':'off'}':fontsize=17:fontcolor=white:x=8:y=8`
  const grid=(out,extra)=>{
   const inputs=cells.flatMap((_,k)=>['-i',path.join(dir,`c${String(k).padStart(2,'0')}.jpg`)])
   const f=cells.map((c,k)=>`[${k}]${extra?extra:label(c)}[v${k}]`).join(';')+';'+cells.map((_,k)=>`[v${k}]`).join('')+`xstack=inputs=${cells.length}:layout=`+cells.map((_,k)=>`${(k%6)*W}_${Math.floor(k/6)*H}`).join('|')+',scale=iw/2:-1'
   execFileSync(ffmpeg,['-v','error','-y',...inputs,'-filter_complex',f,'-q:v','3',path.join(dir,out)])
  }
  grid('sheet.jpg')
  // Face hidden: grey out the head so only the body tells the emotion.
  // No labels here: rows follow frames.json (actor, off/on), columns the EMO order, so a person can guess first.
  grid('faceless.jpg',`drawbox=x=0:y=0:w=iw:h=ih*0.6:color=gray:t=fill`)
  console.log(dir)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
