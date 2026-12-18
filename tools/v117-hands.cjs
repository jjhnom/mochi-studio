// V11.7 hand gesture sheet: each new gesture held at its peak, per actor, from the front-quarter camera.
// node tools/v117-hands.cjs v117-<suffix>   -> engine/test_out/v117/<name>/hands.jpg (+ frames.json)
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {chromium}=need('playwright-core'),{compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs')
const actions=need('./production/actions.json')
const name=process.argv[2]??'v117-hands1'
if(!/^v117-[a-z0-9]+$/.test(name))throw Error('Use a fresh v117-<suffix>')
const dir=path.join(engine,'test_out','v117',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
fs.mkdirSync(dir,{recursive:true})
const GEST=[['기본',null],['가리키기','가리키기'],['양손 펴 보이기','양손 펴 보이기'],['머리 긁기','머리 긁기'],['두 손 맞잡기','두 손 맞잡기'],['뺨 감싸기','뺨 감싸기'],['팔짱(기존)','팔짱']]
const CAST=[['mochi',7.4,1.75],['kongi',6.2,1.5],['bear',9,2.2]]
const W=270,H=480,at=1.2,turn=+(process.argv[3]??14)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const src=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message))
  await page.addScriptTag({content:src})
  const shots=[],cells=[]
  for(const [who,dist,height] of CAST)for(const [label,g] of GEST){
   const i=shots.length
   const events=g?[{name:g,variant:g,label:g,channels:actions[g].channels,start:.3,length:2}]:[]
   shots.push({id:'s'+i,start:i*2.5,dur:2.5,set:'office_day',
    camera:{keys:[[0,{dist,height,focusZ:.75,aperture:.6}]]},
    performance:{speaker:who,enabled:true,revision:71,auto:false,level:'normal',seed:5,events,listeners:{},names:[],accentCount:0,duration:2},
    actors:[{who,keys:[[0,{pose:'stand',x:0,z:0,turn}]]}]})
   cells.push({who,label,frame:Math.round((i*2.5+at)*30)})
  }
  const plan=compile({fps:30,size:[W,H],design:'v4',shots})
  await page.evaluate(p=>window.setup(p,[]),plan)
  for(const [k,c] of cells.entries())
   fs.writeFileSync(path.join(dir,`c${String(k).padStart(2,'0')}.jpg`),Buffer.from(await page.evaluate(f=>window.frame(f),c.frame),'base64'))
  fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify({at,turn,cells},null,1))
  const font=path.join(process.env.WINDIR,'Fonts','malgun.ttf').replace(/\\/g,'/').replace(':','\\:')
  const n=GEST.length
  const inputs=cells.flatMap((_,k)=>['-i',path.join(dir,`c${String(k).padStart(2,'0')}.jpg`)])
  const f=cells.map((c,k)=>`[${k}]drawbox=y=0:w=iw:h=34:color=black@0.55:t=fill,drawtext=fontfile='${font}':text='${c.who} ${c.label}':fontsize=17:fontcolor=white:x=8:y=8[v${k}]`).join(';')+';'+cells.map((_,k)=>`[v${k}]`).join('')+`xstack=inputs=${cells.length}:layout=`+cells.map((_,k)=>`${(k%n)*W}_${Math.floor(k/n)*H}`).join('|')
  execFileSync(ffmpeg,['-v','error','-y',...inputs,'-filter_complex',f,'-q:v','3',path.join(dir,'hands.jpg')])
  console.log(dir)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
