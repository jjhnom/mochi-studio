const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile,state}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const file=n=>path.join(engine,'test_out','weather',n)
const preview=process.argv.includes('--preview')
const sets=['atrium_day','maple_walk','rain_arcade','snow_square']
const ep={version:8,fps:30,size:[1080,1920],seed:97,fabric:true,physics:true,acting:true,design:'v4',motion:'spring',cinema:true,safeCaptions:true,
 shots:sets.map((set,i)=>{
 const x=[.53,-.61,.51,-.54][i]
 const cam=(dist,orbit,height)=>({dist,orbit,height,eyeY:height+.39,x:x*.42,z:0,exposure:1.03,focusZ:.47,aperture:.15})
 return {id:set,set,environment:{puffer:i===3},start:i*4,dur:4,windKeys:[[0,.21],[1,.35],[2,.58],[3.7,.28]],
  actors:[{who:'mochi',emotion:['설렘','기쁨','실망','감동'][i],intensity:.68,tears:false,keys:[[0,{x,z:0,yaw:x>0?-16:16,pose:'stand',turn:0}],[1.45,{turn:x>0?-15:15,lookUp:.4}],[3.4,{turn:x>0?16:-16,lookUp:.03,mood:.21}]]}],
  camera:{keys:[[0,cam(12.28,i%2?6:-6.5,2.04)],[4,cam(8.55,i%2?-3:3,1.73)]]},
  texts:[{style:'caption',text:['오늘은 꼭 정시에 퇴근한다.','단풍 구경도 좀 하고…','우산은 회사에 두고 왔는데.','어? 첫눈이다!'][i],t0:.46,t1:3.56}]}
 }),music:{file:'city.wav',gain:1}}
const picks=sets.flatMap((_,i)=>[i*120+4,i*120+86])
function audio(){
 const b=require('./daily-sound.cjs')({...ep,interactions:[]},480)
 let seed=97,bass=0
 for(let i=0;i<48000*16;i++){
  const t=i/48000,j=44+i*2,r=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
  bass+=.018*(r-bass)
  const wet=Math.max(0,Math.min(1,(t-8)*3,(12-t)*3))
  const noise=(.23+.75*Math.sin(2.3*t)**2)*bass*5600+wet*r*715
  b.writeInt16LE(Math.round((.8*b.readInt16LE(j)+noise)*Math.min(1,(16-t)*2.4)),j)
 }
 fs.writeFileSync(file('city.wav'),b)
}
async function run(){
 fs.mkdirSync(path.dirname(file('weather.json')),{recursive:true});audio()
 fs.writeFileSync(file('weather.json'),JSON.stringify(ep,null,2))
 const plan=compile(ep),{voices}=mix(ep,path.dirname(file('weather.json')),plan.count)
 if(preview)plan.size=[540,960]
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(([p,a])=>window.setup(p,a),[plan,voices])
  const draw=f=>page.evaluate(f=>window.frame(f),f)
  const images=[],frames=[]
  for(const f of picks){
   const jpg=await draw(f)
   if(errors.length)throw Error(errors.join(' ').slice(0,600))
   const shot=plan.shots.find(s=>s.end>f)
   frames.push({f,shot:shot.id,...state(shot,f,[]).project.environment})
   images.push(Buffer.from(jpg,'base64'))
  }
  for(const row of [...frames].reverse())row.same=images[picks.indexOf(row.f)].equals(Buffer.from(await draw(row.f),'base64'))
  fs.writeFileSync(file(preview?'preview.json':'review.json'),JSON.stringify({frames,total:plan.count},null,2))
  const order=[0,2,4,6,1,3,5,7]
  execFileSync(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=4','-frames:v','1','-q:v','2',file(preview?'preview.jpg':'weather_sheet.jpg')],{input:Buffer.concat(order.map(i=>images[i]))})
  if(!frames.every(x=>x.same))throw Error('Inconsistent seek')
 }finally{await b.close()}
 if(!preview&&!process.argv.includes('--review'))execFileSync(process.execPath,[path.join(engine,'render.cjs'),file('weather.json'),file('weather.mp4')],{stdio:'inherit'})
}
run().catch(e=>{console.error(e);process.exitCode=1})