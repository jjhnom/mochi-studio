// node tools/presentation.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/presentation',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
function scene(name){
 const short=name==='short',who=short?'fox':name,s=scales[who]
 const questioner=who==='bear'?'fox':'bear'
 const seats=short?['mochi','bear','kongi','otter','turtle']:[who==='mochi'?'kongi':'mochi',questioner]
 const episode=require('../renders/ep09/ep09.json')
 const voices=short?[[0,21],[1,117],[2,171],[4,237],[5,296]].map(([i,f])=>{
  const line=episode.voices[i],spoken=line.spoken??line.caption
  const caption=spoken.replace('보고서, ','보고서,/').replace('과장, ','과장,/').replace('그게... ','그게.../')
  return {who:line.who,start:f/30,file:'../../../../renders/ep09/'+line.file,spoken,caption,lip:!line.inner,inner:line.inner}
 }):[]
 const pages=[{title:'비용 절감',value:'8%',bars:[.29,.42,.58,.74]},
  {title:'매출 상숭',value:'+12%',bars:[.18,.31,.64,.91]}]
 const conference={seats,start:0,z:3,turns:[],presentation:{who,questioner,change:5,question:7.9,answer:296/30,pages}}
 const cam=(x,z,height,dist,eyeY,orbit=0,fov=35)=>({x,z,height,dist,eyeY,orbit,fov})
 const focus=cam(-.29*s,-.7-.86*s,1.25*s,8.23*s,5.42*s,-2,63)
 const cuts=short?[
  [0,cam(0,2.33,1.34,10.9,10.7,0,53)],
  [21,focus],
  [69,cam(-1.29*s,-.7-1.13*s,1.69*s,4.33*s,2.28*s,0,76)],
  [109,cam(1.33,4.16,2.05,4.41,2.73,-167,52)],
  [135,focus],
  [171,cam(-1.22,4.16,1.87,4.18,2.67,164,45)],
  [200,focus],
  [235,cam(1.26,4.19,1.98,4.37,2.8,-160,52)],
  [249,cam(.86,-.73,1.52,3.62,2.47,-13,68)],
  [294,cam(1.39,-.7,1.95,3.23,2.35,-10,62)],
  [363,focus]
 ]:[[0,cam(-.28*s,-.7-.86*s,1.31*s,8.22*s,5.6*s,0,64)]]
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',safeCaptions:true,furLight:true,voices,
  shots:cuts.map(([f,camera],i)=>({id:'pt'+i,start:f/30,dur:((cuts[i+1]?.[0]??390)-f)/30,
   set:'meeting_rain',actors:[who,...seats].map(who=>({who})),conference,camera:{keys:[[0,camera]]}}))}
}
function hooks(){
 window.probePresentation=d=>window.pt=d
 window.inspectPresentation=project=>{
  const {kit:{board,surface},p}=window.pt
  const values=[]
  for(const x of [56,250,451])for(const y of [323,474])values.push(project(board.localToWorld(surface(x,y)),board))
  window.pt.values=values
 }
 window.probeConference=d=>window.conference=d
 window.capture=f=>{
  const jpeg=window.frame(f),{table,tables,places}=window.conference
  const {kit,m,p,row,paw,free,gaze,values,target,lookAt}=window.pt
  const v=target.clone(),fixed=[...kit.board.matrixWorld.toArray(),...tables.flatMap(o=>o.board.matrixWorld.toArray())]
  const feet=m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray()),hands=[],actors=[]
  const host={...row,tip:kit.tip.getWorldPosition(v).toArray(),paw:paw.toArray(),floor:v.y,
   grip:kit.pointer.getWorldPosition(v).distanceTo(paw),remote:kit.remote.getWorldPosition(v).distanceTo(free),
   mouth:m.mouth.part.value,turn:m.head.rotation.y+m.body.rotation.y,
   gaze:gaze?.error,state:gaze?.state,respond:p.respond,slide:p.slide,look:p.look,
   audience:lookAt.toArray(),target:target.toArray(),values}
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
  return {jpeg,row:{f,host,hands,actors,feet,fixed,back,clearance,nearest,seat,sole}}
 }
}
function summarize(rows,voices){
 const out={frames:rows.length,slip:0,drift:0,reach:0,joint:0,lost:0,table:1,back:1,seat:1,sole:1,
  wrong:0,tracked:0,inner:0,speaking:0,contact:0,grip:0,floor:2,page:[0,0],chart:0,pointGaze:0,replyGaze:0,
  occluded:0,readable:0,step:0,neck:0,answer:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r,h=r.host
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  out.table=Math.min(out.table,r.clearance)
  for(const k of ['back','seat','sole'])out[k]=Math.min(out[k],r[k])
  for(const [k,h] of r.hands.entries()){
   out.reach=Math.max(out.reach,h.error)
   if(h.error>.015)out.lost++
   if(prev.f===r.f-1)out.joint=Math.max(out.joint,delta(h.q,prev.hands[k].q)*180/Math.PI)
  }
  if(prev.f===r.f-1)out.neck=Math.max(out.neck,Math.abs(h.turn-prev.host.turn)*180/Math.PI)
  if(prev.f===r.f-1)out.step=Math.max(out.step,Math.hypot(...h.paw.map((x,k)=>x-prev.host.paw[k])))
  out.grip=Math.max(out.grip,h.grip,h.remote)
  out.floor=Math.min(out.floor,h.floor)
  const detail=!voices.length||r.f>=21&&r.f<109||r.f>=135&&r.f<171||r.f>=200&&r.f<235||r.f>=363
  if(detail&&(h.slide===0||h.slide===1)){
   if(h.values.some(q=>q.blocked||!q.front||q.x<.01||q.x>.99||q.y<.01||q.y>.72))out.occluded++
   else out.readable++
  }
  if(h.point===1){
   out.contact=Math.max(out.contact,h.gap)
   out.page[h.page]++
   if(h.state==='steady'&&h.look===1)out.pointGaze=Math.max(out.pointGaze,h.gaze)
  }
  if(h.respond===1&&h.state==='steady'){
   out.replyGaze=Math.max(out.replyGaze,h.gaze)
   out.answer++
  }
  for(const a of [...r.actors,h]){
   if(a!==h&&a.gaze?.state==='steady'){
    if(a.gaze.target==='chart'){
     out.chart=Math.max(out.chart,a.gaze.error)
     out.tracked++
    }
    if(a.gaze.wrong)out.wrong++
   }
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
 const samples=[9,23,44,61,88,119,139,150,155,167,189,214,236,248,252,260,300,330,357,380]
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
  assert.ok(r.table>=0&&r.back>=0&&r.inner===0&&r.wrong===0&&r.contact<.001&&r.grip<.001&&r.floor>0)
  assert.ok(r.occluded===0&&r.page.every(n=>n>0)&&r.answer>0&&r.tracked>0&&r.chart<15&&r.replyGaze<15&&r.pointGaze<15)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
