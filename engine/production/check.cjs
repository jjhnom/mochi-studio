const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),{compile}=require('../timeline.cjs'),{mix,ffmpeg}=require('../mix.cjs')
const {execFileSync}=require('child_process')
async function check(dir,name){
 const base=path.resolve(dir,name)
 const ep=JSON.parse(fs.readFileSync(base+'.json','utf8'))
 if(ep.version>=7){
  const {verify}=require('./gestures.cjs')
  const report=verify(ep)
  if(ep.version>=7.1){
   for(const key of ['familyRepeats','familyWindow','variantReuse','missingAccents','timingErrors'])assert.equal(report[key],0,key)
   assert(report.maxAccents<=2)
  }
  console.log('PASS V'+ep.version+' gestures:',report.gestureTypes,'unique,',report.consecutiveRepeats,'repeats,',report.restLines,'rests')
 }
 const takesFile=path.join(path.dirname(base),'takes.json')
 if(ep.pacing==='8.1'&&fs.existsSync(takesFile)){
  const r=require('./pacing.cjs').verify(JSON.parse(fs.readFileSync(takesFile,'utf8')))
  console.log('PASS V8.1 pacing:',r.longGaps,'long gaps,',JSON.stringify(r.kinds),', flat voice runs',r.flatVoiceRuns)
 }
 const winter=ep.score==='winter'
 ep.size=winter?[360,640]:[270,480]
 const plan=compile(ep),voices=mix(ep,path.dirname(base),plan.count).voices
 const src=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const output=path.resolve(__dirname,'../test_out')
 fs.mkdirSync(output,{recursive:true})
 try{
  const page=await browser.newPage(),warnings=[],checks=[]
  page.on('console',m=>{if(m.type()==='error'||/exceeded|overflow/i.test(m.text()))warnings.push(m.text())})
  page.on('pageerror',e=>warnings.push(e.message))
  await page.addScriptTag({content:src})
  await page.evaluate(args=>window.setup(...args),[plan,voices])
  for(const [i,s] of ep.shots.entries()){
   const {at,end}=plan.shots[i]
   const fraction=s.reaction ? .42 : (s.preview??[.3,.6,.55,.56,.91,.62,.66,.66][i]??.5)
   const main=Math.min(end-1,at+Math.round(s.dur*fraction*30))
   const frames=new Set([main])
   if(winter){
    for(const [t] of s.camera.keys)frames.add(Math.min(end-1,at+Math.round(t*30)))
    for(let f=at;f<end;f+=15)frames.add(f)
   }
   for(const f of frames){
    const {sign,image}=await page.evaluate(([frame,save])=>{
     let sign=null
     window.inspectSign=info=>{sign=info}
     const jpg=window.frame(frame)
     return {sign,image:save?jpg:null}
    },[f,f===main])
    if(winter){
     const id=s.id+' '+s.set+' frame '+f
     assert(sign&&sign.text,id+' missing sign')
     assert(sign.left>=60&&sign.right>=60&&sign.left+sign.right<1080,id+' horizontal bounds '+JSON.stringify(sign))
     assert(sign.top>=0&&sign.bottom<=1920&&sign.bottom>sign.top,id+' vertical bounds')
     if(s.set==='boarding'||s.set==='bus')assert.match(sign.text,/273.*시청 방면/)
     if(s.set==='metro')assert.match(sign.text,/이번 역.*을지로입구/)
     checks.push({shot:s.id,set:s.set,frame:f,representative:f===main,...sign})
    }
    if(image)fs.writeFileSync(path.join(output,'proof'+i+'.jpg'),Buffer.from(image,'base64'))
   }
  }
  assert.deepEqual(warnings,[])
  execFileSync(ffmpeg,['-loglevel','error','-y','-i',path.join(output,'proof%d.jpg'),'-frames:v','1','-vf','tile=4x2',path.join(output,'proof.jpg')])
  if(winter){
   const margins={samples:checks.length,minLeft:Math.floor(Math.min(...checks.map(s=>s.left))),minRight:Math.floor(Math.min(...checks.map(s=>s.right))),representatives:checks.filter(s=>s.representative)}
   fs.writeFileSync(path.join(output,'ep03-signs.json'),JSON.stringify(checks,null,2))
   console.log('PASS',margins.samples,'projected signs, min margins',margins.minLeft,margins.minRight)
   return margins
  }
 }finally{await browser.close()}
}
module.exports=check
if(require.main===module)check(process.argv[2]||path.join(__dirname,'../../renders/ep03'),process.argv[3]||path.basename(process.argv[2]||'ep03').split('-')[0]).catch(e=>{console.error(e);process.exitCode=1})
