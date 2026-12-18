const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{execFileSync}=require('child_process')
const engine=path.resolve(__dirname,'../engine'),need=require('module').createRequire(path.join(engine,'package.json')),{direct}=need('./production/direct.cjs'),{compile}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const name=process.argv[2];if(!/^v112-[a-z0-9]+$/.test(name??''))throw Error('Use existing V11.2 run')
const dir=path.join(engine,'test_out','v112',name),read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),save=(f,x)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(x,null,2))
const review=read('review.json'),src=review.source.find(s=>s.kind==='crowd').path,old=read('crowd-plan-old.json'),previous=read('crowd-plan-new.json'),script={...JSON.parse(fs.readFileSync(path.join(src,'script.json'),'utf8')),gazeActing:true,secondaryMotion:true,weightShift:true},takes=JSON.parse(fs.readFileSync(path.join(src,'takes.json'),'utf8'))
const envelopes=takes.map(t=>{const v=execFileSync(ffmpeg,['-v','error','-i',path.join(src,t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:36e6});return need('./motion.cjs').envelope(new Float32Array(v.buffer,v.byteOffset,v.length/4),1).map((x,j)=>(t.tags??[]).some(q=>j/30<q.end&&(j+1)/30>q.start)?null:x)})
const now=direct(script,takes,envelopes,8)
assert.deepEqual(previous.voices,now.voices);assert.deepEqual(previous.interactions,now.interactions)
const strip=s=>{const {director,...q}=s;return q}
assert.deepEqual(previous.shots.map(strip),now.shots.map(strip),'only automatic camera target may change')
const changed=now.shots.flatMap((s,i)=>JSON.stringify(s.director)===JSON.stringify(previous.shots[i].director)?[]:[i+1])
assert.ok(changed.every(n=>now.studio.lines[n-1].attention?.address?.explicit))
assert.equal(now.shots[5].director.partner,'mochi')
assert.deepEqual(previous.shots[0].director,now.shots[0].director,'group diagnostic remains identical')
const p=compile(old),{voices}=mix(old,src,p.count),picks=review.actualCamera.frames
async function capture(b,code,ep,mode){
 const plan=compile(ep);plan.size=review.size
 const page=await b.newPage(),errors=[],pictures={},logs={},faces={},camera={},seek=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
  await page.addScriptTag({content:code})
  await page.evaluate(async ([p,v])=>{window.inspectGaze=true;window.inspectInteraction=x=>window.log=x;window.inspectCamera=x=>window.camera=x;window.probeActor=(who,m)=>window.faces[who]={mouth:m.mouth.part.value,art:m.mouth.art.value.toArray()};await window.setup(p,v)},[plan,voices])
  const draw=f=>page.evaluate(i=>{window.log=null;window.faces={};window.camera=null;const jpeg=window.frame(i);return {jpeg,log:window.log,faces:window.faces,camera:window.camera}},f)
  for(const f of picks){const r=await draw(f);pictures[f]=Buffer.from(r.jpeg,'base64');logs[f]=r.log;faces[f]=r.faces;camera[f]=r.camera}
  for(const f of [...picks].reverse()){const r=await draw(f);if(!pictures[f].equals(Buffer.from(r.jpeg,'base64'))||JSON.stringify(logs[f])!==JSON.stringify(r.log)||JSON.stringify(camera[f])!==JSON.stringify(r.camera))seek.push(f)}
  assert.ok(!errors.length&&!seek.length)
  return {pictures,logs,faces,camera,seek,errors,frames:picks}
 }finally{await page.close()}
}
;(async()=>{
 const code=need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const a=await capture(b,code,old,'old'),n=await capture(b,code,now,'new')
  const images=picks.flatMap(f=>[a.pictures[f],n.pictures[f]])
  fs.copyFileSync(path.join(dir,'actual-camera.jpg'),path.join(dir,'actual-camera-before-align.jpg'))
  save('crowd-plan-before-camera-align.json',previous);save('crowd-plan-new.json',now)
  for(const [mode,r] of [['old',a],['new',n]]){const {pictures,...data}=r;save('crowd-'+mode+'-actual.json',data)}
  execFileSync(ffmpeg,['-v','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=3','-frames:v','1','-q:v','2',path.join(dir,'actual-camera.jpg')],{input:Buffer.concat(images)})
  review.actualCamera={frames:picks,seekOld:a.seek,seekNew:n.seek,changedAutomaticLines:changed,oldPartner:previous.shots[5].director.partner,newPartner:now.shots[5].director.partner,groupDiagnosticUnchanged:true}
  save('review.json',review);save('camera-align-review.json',{pass:true,changedAutomaticLines:changed,actualCamera:review.actualCamera,old:a.camera,new:n.camera})
  console.log('Automatic addressee camera aligned, lines',changed,'; actual camera frames',picks,'; seek OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
