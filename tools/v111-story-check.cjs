const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile,state}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs'),{handoffMetrics,eatMetrics}=need('./interaction/review.cjs')
const suffix=process.argv[2]??'v111-story1'
if(!/^v111-[a-z0-9]+$/.test(suffix))throw Error('Use v111-<new suffix>')
const dir=path.join(engine,'test_out','v111',suffix)
if(fs.existsSync(dir))throw Error('Choose a fresh directory')
fs.mkdirSync(dir,{recursive:true})
const out=n=>path.join(dir,n),save=(n,x)=>fs.writeFileSync(out(n),JSON.stringify(x,null,2))
const source=path.join(root,'renders','ep10'),raw=JSON.parse(fs.readFileSync(path.join(source,'ep10.json'),'utf8').replace(/^\uFEFF/,''))
const p=compile(raw),{voices}=mix(raw,source,p.count)
const interactions=need('./interaction/plan.cjs').validate(raw.interactions,p.shots).filter(i=>i.type==='handoff'||i.type==='eat')
const baseline=JSON.parse(fs.readFileSync(path.join(source,'review10.json'),'utf8'))
const span=(start,end)=>Array.from({length:Math.ceil(end*30)-Math.floor(start*30)+1},(_,i)=>Math.floor(start*30)+i)
const actionFrames=interactions.flatMap(it=>it.type==='handoff'?span(it.times.offer-.10,it.t1-1/30):span(it.times.lift-.10,it.chew[1]))
const dialogue=voices.flatMap(v=>[v.first+2,v.first+Math.floor(v.levels.length/2),v.first+v.levels.length-3].map(f=>({f,who:v.who,lip:v.lip})))
const frames=[...new Set([...actionFrames,...dialogue.map(x=>x.f)])].filter(f=>f>=0&&f<p.count).sort((a,b)=>a-b)
const picks=interactions.flatMap(it=>it.type==='handoff'?[it.times.contact,it.times.release+.17]:[it.times.bite,it.chew[0]+.36]).map(t=>Math.round(t*30))
const oldFrames=[...new Set([...dialogue.map(x=>x.f),...picks])].filter(f=>f>=0&&f<p.count).sort((a,b)=>a-b)
async function measure(b,code,enabled){
 const ep=structuredClone(raw);if(enabled)ep.secondaryMotion=true
 const plan=compile(ep);plan.size=[360,640]
 const page=await b.newPage(),errors=[],rows={},logs=Array(plan.count).fill(null),images={}
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 try{
  await page.addScriptTag({content:code})
  await page.evaluate(async ([p,v])=>{
   window.probeActor=(who,m)=>window.faces[who]={mouth:m.mouth.part.value,art:m.mouth.art.value.toArray(),head:m.head.quaternion.toArray(),cheek:m.cheeks?.value??null}
   window.inspectInteraction=x=>window.log=x
   await window.setup(p,v)
  },[plan,voices])
  const draw=f=>page.evaluate(i=>{window.faces={};window.log=null;const jpg=window.frame(i);return {jpg,faces:window.faces,log:window.log}},f)
  const selected=enabled?frames:oldFrames
  for(const f of selected){
   const row=await draw(f)
   if(errors.length)throw Error(errors.join(' ').slice(0,1000))
   rows[f]=row.faces;logs[f]=row.log
   if(picks.includes(f))images[f]=Buffer.from(row.jpg,'base64')
  }
  const seek=[]
  for(const f of [...picks].reverse()){
   const row=await draw(f)
   if(!images[f]?.equals(Buffer.from(row.jpg,'base64'))||JSON.stringify(rows[f])!==JSON.stringify(row.faces)||JSON.stringify(logs[f])!==JSON.stringify(row.log))seek.push(f)
  }
  const gives=enabled?interactions.filter(it=>it.type==='handoff').map(it=>({id:it.id,...handoffMetrics(logs,it,it.id)})):baseline.handoffs
  const eats=enabled?interactions.filter(it=>it.type==='eat').map(it=>({id:it.id,...eatMetrics(logs,it)})):baseline.bites
  console.log(enabled?'new':'old',selected.length+' rendered frames',gives.map(x=>[x.id,x.pass,x.palmTargetMaxError.metres]),eats.map(x=>[x.id,x.pass,x.closestContact.metres]),'seek',seek)
  return {rows,logs,gives,eats,images,seek}
 }finally{await page.close()}
}
async function main(){
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 let old,now
 try{old=await measure(browser,code,false);now=await measure(browser,code,true)}finally{await browser.close()}
 const mouths=[],heads=[],missing=[],inner=[]
 for(const [f,sample] of Object.entries(old.rows))for(const [who,a] of Object.entries(sample)){
  const n=now.rows[f]?.[who];if(!n){missing.push([f,who]);continue}
  if(a.mouth!==n.mouth||JSON.stringify(a.art)!==JSON.stringify(n.art))mouths.push([f,who,a.mouth,n.mouth])
  if(a.head.some((x,i)=>Math.abs(x-n.head[i])>1e-7))heads.push([f,who])
 }
 for(const {f,who,lip} of dialogue)if(!lip&&now.rows[f]?.[who])inner.push({f,who,mouth:now.rows[f][who].mouth})
 const handoff=now.gives.every(x=>x.pass&&!x.headContact.shownFrames.length)
 const eating=now.eats.every(x=>x.pass)
 const status={handoff,eating,speechParity:!mouths.length&&inner.length>0&&inner.every(x=>x.mouth<=.001),primaryHeadParity:!heads.length,seek:!old.seek.length&&!now.seek.length,allSamplesPresent:!missing.length}
 const images=picks.flatMap(f=>[old.images[f],now.images[f]])
 execFileSync(ffmpeg,['-v','error','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=320:568,tile=2x6:padding=4','-frames:v','1','-q:v','2',out('contacts.jpg')],{input:Buffer.concat(images)})
 const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')
 save('review.json',{pass:Object.values(status).every(Boolean),source:path.join(source,'ep10.json'),sourceSha256:sha(path.join(source,'ep10.json')),voiceSha256:Object.fromEntries([...new Set(raw.voices.map(v=>v.file))].map(f=>[f,sha(path.resolve(source,f))])),environment:{node:process.version,platform:process.platform,renderer:'Chrome / SwiftShader',cpu:require('node:os').cpus()[0]?.model,size:[360,640],fps:30,seed:raw.seed},renderedFrames:{old:oldFrames.length,new:frames.length},oldContactMetrics:path.join(source,'review10.json'),dialogueSamples:dialogue.length,picks,status,old:{gives:old.gives,eats:old.eats,seek:old.seek},new:{gives:now.gives,eats:now.eats,seek:now.seek},mouths,heads,missing,inner})
 console.log(JSON.stringify({status,mouths:mouths.slice(0,4),heads:heads.slice(0,4),missing:missing.slice(0,4),inner:inner.length}))
 if(!Object.values(status).every(Boolean))throw Error('V11.1 story sample failed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
