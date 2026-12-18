// node tools/conference.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'pair','short']
const dir=path.resolve(__dirname,'../engine/test_out/conference',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
function scene(name){
 const short=name==='short',pair=name==='pair',audio=short||pair,total=short?754:pair?235:180
 const report=require('../renders/ep09/ep09.json')
 const voices=audio?report.voices.slice(0,short?8:2).map(({who,start,inner,file,spoken,caption})=>({
  who,start,inner,lip:!inner,file:'../../../../renders/ep09/'+file,spoken:spoken??caption
 })):[]
 const seats=short?['otter','turtle','kongi','mochi','fox','bear']:pair?['fox','bear']:[name,name==='kongi'?'mochi':'kongi']
 const targets=['bear','fox',null,'mochi','fox','bear','fox','fox']
 const turns=audio?voices.map(({who,start},i)=>({at:start,duration:[2.81,1.47,1.52,2.86,1.71,2.11,2.76,3.12][i],who,to:targets[i],question:i===3||i===4})).filter((_,i)=>i!==2):
  [{at:.2,who:seats[1],duration:2.87},{at:3.37,who:seats[0],duration:2.31,question:true}]
 const notes=short?[[.87,'mochi',1.42],[2.45,'otter',1.45],[4.41,'mochi',1.35],[6.55,'turtle',1.63],[9.85,'otter',1.85],[11.77,'fox',.92],[14.2,'kongi',1.56],[16.41,'turtle',1.37],[18.63,'otter',1.25],[21.6,'kongi',1.68]]:
  pair?[[1.31,'bear',2.1]]:[[1.42,name,1.18]]
 const conference={seats,start:0,turns,notes:notes.map(([at,who,duration])=>({at,who,duration}))}
 const camera=(orbit,dist,x,z,height,eyeY)=>({orbit,dist,x,z,height,eyeY})
 function face(who,angle=38,dist=5.64,h=.69,eye=1.41){
  const index=seats.indexOf(who),dir=index%2?-1:1,s=scales[who],z=short?(Math.floor(index/2)-1)*2.46:0
  return camera(dir*(short&&index>=4?Math.max(55,angle):angle),dist*s,-dir*(1.18+.27*s),z,1.12+h*s,1.12+eye*s)
 }
 const wide=camera(0,14.8,0,0,1.45,short?13:4.35)
 const cuts=short?[
  [0,wide],[58,face('fox',48,5.7,.65,1.83)],[126,camera(-34,3.48,1.09,-.14,1.40,3.73)],[176,face('bear',48,5.17,.73,1.54)],
  [228,face('mochi',32,5.48,.79)],[280,face('kongi',34,5.77,.63,1.76)],
  [356,face('mochi',30,5.5)],[388,face('bear',38,5.47,.65)],[444,face('fox',38,5.09,.75)],
  [511,face('mochi',32,5.48,.74)],[605,face('bear',35,5.46,.71)],[691,face('fox',37,5.09,.78)],[725,wide]
 ]:pair?[[0,wide],[70,face('fox',35,6.42)],[179,face('bear',35,5.9)]]:[[0,face(name,22,8.87,.36,2.56)]]
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,voices,
  shots:cuts.map(([f,cam],i)=>({id:'round'+i,start:f/30,dur:((cuts[i+1]?.[0]??total)-f)/30,
   set:'meeting_rain',actors:seats.map(who=>({who})),conference,camera:{keys:[[0,cam]]}}))}
}
function hooks(){
 window.probeConference=d=>window.conference=d
 window.capture=f=>{
  const jpeg=window.frame(f),{table,places}=window.conference
  const fixed=[...table.board.matrixWorld.toArray()],feet=[],hands=[],actors=[]
  let back=1,clearance=1,sole=1,nearest='',seat=1
  for(const {m,chair,notes,hands:pair,who,gaze,p} of places){
   const {root,cushion,step,rear}=chair
   m.root.updateMatrixWorld(true)
   const v=root.position.clone(),scale=root.scale.x
   fixed.push(...[cushion,step,rear,notes.folder].flatMap(o=>o.matrixWorld.toArray()))
   feet.push(...m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray()))
   hands.push(...pair)
   actors.push({who,gaze,tip:notes.pen.position.y,mouth:m.mouth.part.value,press:p.ink.press,progress:p.ink.progress,nod:p.nod,question:p.question,speaker:p.speaker})
   const inv=root.matrixWorld.clone().invert(),mat=inv.clone()
   const edge=notes.folder.position.z-.333,top=(notes.root.position.y-root.position.y)/scale
   function scan(o,kind){
    if(!o?.isMesh)return
    mat.multiplyMatrices(inv,o.matrixWorld)
    const attr=o.geometry.attributes.position,n=Math.min(attr.count,o.geometry.drawRange.count)
    for(let i=0;i<n;i++){
     const {x,y,z}=v.fromBufferAttribute(attr,i).applyMatrix4(mat)
     if(kind==='pants'&&z<=.035&&z>-.48)seat=Math.min(seat,scale*(y-cushion.position.y-.057))
     if(kind==='shoe')sole=Math.min(sole,scale*(y-step.position.y-.027))
     if(kind!=='shoe'&&Math.abs(y-rear.position.y)<=.19&&Math.abs(x)<.53)back=Math.min(back,scale*(z-rear.position.z-.062))
     const d=Math.max(scale*(edge-z),scale*(y-top),scale*(top-y)-.136)
     if(d<clearance){nearest=kind;clearance=d}
    }
   }
   scan(m.root.children.find(o=>o.isMarchingCubes||o.field),'pants')
   for(const {elbow,foot} of m.side){
    foot.traverseVisible(o=>scan(o,'shoe'))
    elbow.traverseVisible(o=>scan(o,'forearm'))
   }
   for(const o of m.body.children)if(o.isMesh||o===m.badge||o===m.longTail)o.traverseVisible(obj=>scan(obj,'body'))
  }
  return {jpeg,row:{f,hands,actors,feet,fixed,back,clearance,nearest,seat,sole}}
 }
}
function summarize(rows,voices){
 const out={frames:rows.length,slip:0,drift:0,reach:0,joint:0,lost:0,table:1,back:1,seat:1,sole:1,pen:0,wrong:0,tracked:0,maxNods:0,inner:0,speaking:0,ink:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  out.table=Math.min(out.table,r.clearance)
  for(const k of ['back','seat','sole'])out[k]=Math.min(out[k],r[k])
  for(const [k,h] of r.hands.entries()){
   out.reach=Math.max(out.reach,h.error)
   if(h.error>.015)out.lost++
   if(prev.f===r.f-1)out.joint=Math.max(out.joint,delta(h.q,prev.hands[k].q)*180/Math.PI)
  }
  out.maxNods=Math.max(out.maxNods,r.actors.filter(a=>a.nod>.001).length)
  for(const a of r.actors){
   if(a.gaze?.state==='steady'&&a.gaze.target!=='page'){
    out.tracked++
    if(a.gaze.wrong)out.wrong++
   }
   if(a.press===1){out.ink++;out.pen=Math.max(out.pen,Math.abs(a.tip-.037))}
   const voice=voices.find(c=>c.who===a.who&&c.first<=r.f&&r.f<c.first+c.levels.length)
   if(voice?.lip===false)out.inner=Math.max(out.inner,a.mouth)
   if(voice?.lip)out.speaking=Math.max(out.speaking,a.mouth)
  }
 }
 return out
}
async function draw(page,name){
 const ep=scene(name),plan=compile(ep),total=plan.count,{pcm,voices}=mix(ep,dir,total)
 const audio=voices.length>0
 save(name,ep)
 if(audio)ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0',name+'.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  window.plan=p;window.voices=v;await window.setup(p,v)
 },[plan,voices])
 const samples=name==='short'?[10,51,85,120,139,164,200,247,299,335,366,401,430,466,505,545,586,644,706,744]:
   [0,7,17,23,29,38,44,57,64,75,85,98,105,117,130,145,155,165,172,total-1]
 const frames=preview?samples:Array.from({length:total},(_,i)=>i)
 const rows=[],images=[]
 for(const f of frames){
  const {jpeg,row}=await page.evaluate(f=>window.capture(f),f)
  rows.push(row);images.push(Buffer.from(jpeg,'base64'))
 }
 const report=summarize(rows,voices)
 report.seeks=[]
 for(const f of samples.slice().reverse()){
  const img=await page.evaluate(f=>window.frame(f),f)
  if(images[frames.indexOf(f)].equals(Buffer.from(img,'base64')))report.seeks.push(f)
 }
 const brief={...report,seeks:report.seeks.length}
 console.log(name,JSON.stringify(brief,(k,v)=>typeof v==='number'?+v.toFixed(5):v))
 save(name+'-review',{report,rows:rows.map(({fixed,...r})=>r)})
 const input=['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0']
 if(!check&&!preview)ff([...input,...audio?['-i',name+'.wav','-c:a','aac','-b:a','160k']:[],'-pix_fmt','yuv420p','-c:v','libx264','-crf','15',name+'.mp4'],Buffer.concat(images))
 if(!check)ff([...input,'-vf','scale=162:288,tile=5x4','-frames:v','1','-q:v','2',name+'.jpg'],Buffer.concat(samples.map(f=>images[frames.indexOf(f)])))
 return report
}
;(async()=>{
 console.log(dir)
 const code=buildSync({entryPoints:[path.resolve(__dirname,'../engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const reports=[]
 try{
  await Promise.all([cast.filter(n=>n!=="short").slice(0,3),cast.filter(n=>n!=="short").slice(3),cast.filter(n=>n==="short")].filter(group=>group.length).map(async group=>{
   for(const who of group){
    const page=await b.newPage()
    await page.addScriptTag({content:code});await page.evaluate(hooks)
    reports.push(await draw(page,who))
    await page.close()
   }
  }))
 }finally{await b.close()}
 if(!preview&&!check&&Object.keys(names).every(n=>cast.includes(n))){
   const labels=Object.values(names).map((name,i)=>'['+i+':v]crop=324:466:0:54,pad=328:506:2:38:color=0x19313b,drawtext=fontfile=\'C\\:/Windows/Fonts/malgunbd.ttf\':text='+name+':fontcolor=white:fontsize=21:x=(w-tw)/2:y=7[v'+i+']')
   const stack=Object.values(names).map((_,i)=>'[v'+i+']').join('')+'xstack=inputs=6:layout=0_0|328_0|656_0|0_506|328_506|656_506'
   ff([...Object.keys(names).flatMap(w=>['-i',w+'.mp4']),'-filter_complex',[...labels,stack].join(';'),'-crf','16','six.mp4'])
 }
 if(!preview)for(const r of reports){

  assert.ok(r.slip<.001&&r.drift<.001&&r.reach<.015&&r.joint<20&&r.lost===0&&r.seeks.length===20)
  assert.ok(r.table>=0&&r.back>=0&&r.ink>0&&r.pen<.001&&r.inner===0&&r.maxNods<=1&&r.wrong===0)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
