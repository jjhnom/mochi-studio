const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),assert=require('assert/strict')
const engine=path.resolve(__dirname,'../engine'),need=require('module').createRequire(path.join(engine,'package.json')), {compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs'),{score}=need('./animation/gaze-review.cjs')
const name=process.argv[2]??'v112-variant1';if(!/^v112-[a-z0-9]+$/.test(name))throw Error('Use fresh v112-<suffix>')
const dir=path.join(engine,'test_out','v112',name);if(fs.existsSync(dir))throw Error('Choose a fresh directory');fs.mkdirSync(dir,{recursive:true})
const ep={fps:30,size:[360,640],seed:112,design:'v4',motion:'spring',gazeActing:true,secondaryMotion:true,shots:[
 {id:'mirror',start:0,dur:2.8,set:'office_day',actors:[{who:'kongi',keys:[[0,{x:0,z:0,yaw:0,mood:.14,closed:0}],[1.5,{closed:0}],[1.72,{closed:1}],[1.92,{closed:1}],[2.14,{closed:0}]]}],camera:{keys:[[0,{x:0,z:0,height:1.5,dist:5.0,orbit:0}],[1.1,{orbit:0}],[1.45,{orbit:40}]]}},
 {id:'avert',start:2.8,dur:1.4,set:'office_day',actors:[{who:'mochi',keys:[[0,{x:0,z:0,yaw:0,turn:0,gaze:-.75,lookUp:.10,mood:-.12}]]}],camera:{keys:[[0,{x:0,z:0,height:1.95,dist:5.3,orbit:15}]]}}
 ],interactions:[
 {id:'mirror-look',type:'look',who:'kongi',keys:[[0,[1.6,1.45,2.9]],[.8,[-1.6,1.45,2.9]]],shots:['mirror']},
 {id:'avert-look',type:'look',who:'mochi',keys:[[0,[2.2,1.85,2.7]]],shots:['avert']}
 ]}
;(async()=>{
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  await page.evaluate(async p=>{window.inspectGaze=true;window.inspectInteraction=x=>window.l=x;window.probeActor=(_,m)=>window.pre=m.eyes.map(e=>[e.uniforms.gaze.value,e.uniforms.lookUp.value]);await window.setup(p,[])},compile(ep))
  const picks=[12,43,54,75,93,108],rows=[],images=[]
  for(const f of picks){const r=await page.evaluate(i=>{const jpg=window.frame(i);return {jpg,log:window.l,pre:window.pre}},f);const who=f<84?'kongi':'mochi',g=r.log.look[who].gaze;rows.push({f,who,g,pre:r.pre,score:score(g)});images.push(Buffer.from(r.jpg,'base64'))}
  const mirror=rows[0].g.binocular.direction[0]>.12&&rows[3].g.binocular.direction[0]<-.12&&rows[0].score.pass&&rows[3].score.pass&&rows[1].g.state==='transition'
  const blink=rows[2].g.state==='closed'&&!rows[2].score.pass
  const intentional=rows.slice(-2).every(r=>r.g.state==='intentional'&&r.g.eyes.every((e,i)=>Math.abs(e.gaze-r.pre[i][0])<.00011&&Math.abs(e.lookUp-r.pre[i][1])<.00011))
  const pass=mirror&&blink&&intentional&&!errors.length
  fs.writeFileSync(path.join(dir,'review.json'),JSON.stringify({pass,mirror,blink,intentional,errors,rows},null,2))
  execFileSync(ffmpeg,['-v','error','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','tile=3x2:padding=3','-frames:v','1','-q:v','2',path.join(dir,'sheet.jpg')],{input:Buffer.concat(images)})
  console.log(JSON.stringify({pass,mirror,blink,intentional,errors,rows:rows.map(r=>({f:r.f,state:r.g.state,error:r.g.error}))}))
  assert.ok(pass)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
