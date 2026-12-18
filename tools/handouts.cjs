// node tools/handouts.cjs preview|check|render [short rowA rowB or actor IDs]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const rowsByName={short:['fox','mochi','kongi'],rowA:['fox','mochi','kongi'],rowB:['otter','bear','turtle'],
 mochi:['fox','mochi','kongi'],bear:['otter','bear','turtle'],fox:['bear','fox','otter'],otter:['kongi','otter','fox'],turtle:['mochi','turtle','bear'],kongi:['otter','kongi','mochi']}
const cast=process.argv.length>3?process.argv.slice(3):Object.keys(rowsByName).slice(0,3)
const dir=path.resolve(__dirname,'../engine/test_out/handouts',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const total=360
function scene(name){
 const short=name==='short',seats=rowsByName[name],order=['rowB','bear','otter','turtle'].includes(name)?[...seats].reverse():seats
 const conference={seats,start:0,handouts:{order},turns:[{at:.25,who:order[0],duration:2.6,to:order[1]},{at:5.1,who:order[1],duration:2.8,to:order[2]},{at:10,who:order[2],duration:1.6}]}
 const camera=(orbit,dist,x,z,height,eyeY)=>({orbit,dist,x,z,height,eyeY})
 const wide=camera(90,17.65,-1.23,0,1.68,11.9)
 // Individual views show the middle seat with the rest of the table for scale.
 const s=scales[name],z=.72*(scales[seats[0]]-scales[seats[2]])
 const cuts=short?[
  [0,camera(60,11.73,-1.31,-.88,1.52,6.74)],
  [27,camera(81,5.4,-1,-1.87,1.53,4.69)],
  [64,camera(90,7.32,-1.16,-1.05,1.58,4.97)],
  [112,camera(115,6.8,-1.23,-.31,1.67,3.33)],
  [154,camera(90,5.22,-.94,.085,1.38,5.34)],
  [210,camera(83,7.23,-1.12,1.06,1.54,4.81)],
  [270,camera(104,6.24,-1.22,1.6,1.61,3.36)],
  [317,wide]
 ]:s?[[0,camera(88,7.62*s,-1.18-.135*s,z,1.12+.48*s,1.12+3.12*s)]]:[[0,camera(90,19.14,-1.14,0,1.61,12.57)]]
 return {fps:30,size:s?[324,576]:[432,768],design:'v4',furLight:true,voices:[],sfx:short?[{file:'papers.wav',t:0}]:[],
  shots:cuts.map(([f,cam],i)=>({id:'pass'+i,start:f/30,dur:((cuts[i+1]?.[0]??total)-f)/30,
   set:'meeting_rain',actors:seats.map(who=>({who})),conference,camera:{keys:[[0,cam]]}}))}
}
function sound(){
 const track=new Float32Array(total*1600)
 let seed=911,room=0,air=0
 for(let i=0;i<track.length;i++){
  const n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
  room+=.021*(n-room);air+=.28*(n-air)
  const f=i/1600%162,t=i/48000
  const slide=(start,end)=>Math.sin(Math.PI*Math.max(0,Math.min(1,(f-start)/(end-start))))**2
  const rustle=i<324*1600?slide(18,39)+slide(58,85)+slide(96,122)+slide(142,162):0
  track[i]=.027*room+rustle*(.049+.011*Math.sin(t*51))*(air-room)
 }
 for(const base of [0,162])for(const f of [18,58,84,142,162]){
  for(let i=0;i<3800;i++){
   const t=i/48000,n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
   track[(base+f)*1600+i]+=.017*Math.exp(-75*t)*(Math.sin(t*1290)+n)
  }
 }
 ff(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','papers.wav'],Buffer.from(track.buffer))
}
function hooks(){
 window.probeConference=d=>window.conference=d
 window.capture=f=>{
  const jpeg=window.frame(f),{table,places,bundle}=window.conference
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
  const pages=bundle.kit.pages.map(page=>page.matrixWorld.toArray())
  return {jpeg,row:{f,pages,shared:bundle.p.shared,hands,actors,feet,fixed,back,clearance,nearest,seat,sole}}
 }
}
function summarize(rows,voices){
 const out={pinned:0,contact:0,both:0,missing:0,kept:0,edge:0,frames:rows.length,slip:0,drift:0,reach:0,joint:0,lost:0,table:1,back:1,seat:1,sole:1,pen:0,wrong:0,tracked:0,maxNods:0,inner:0,speaking:0,ink:0}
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
  for(const h of r.hands)if(h.hold)out.contact=Math.max(out.contact,Math.abs(h.gap))
  for(const h of r.hands)if(h.pinned){
   out.pinned=Math.max(out.pinned,Math.abs(h.gap))
   out.edge=Math.max(out.edge,Math.abs(h.paw[2]-r.pages[h.sheet][14]))
  }
  if(r.shared){
   out.both++
   const holding=r.actors.filter((actor,k)=>r.hands.slice(k*2,k*2+2).some(h=>h.hold))
   if(holding.length!==2||r.shared.some(w=>!holding.some(a=>a.who===w)))out.missing++
  }
  for(const [j,page] of r.pages.entries()){
   if(r.f>=j*162)out.kept=Math.max(out.kept,delta(page,rows.at(-1).pages[j]))
   if(j&&r.f>=(j-1)*162+18&&r.f<=j*162){
    const holding=r.hands.filter(h=>h.hold)
    for(const h of holding)out.edge=Math.max(out.edge,Math.abs(h.paw[2]-page[14]))
   }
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
 const audio=name==='short'
 save(name,ep)
 if(audio)ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0',name+'.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  window.plan=p;window.voices=v;await window.setup(p,v)
 },[plan,voices])
 const samples=[0,23,38,46,58,72,84,95,114,133,154,162,197,221,245,250,279,310,324,359]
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
 console.log(dir);sound()
 const code=buildSync({entryPoints:[path.resolve(__dirname,'../engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const reports=[]
 try{
  await Promise.all([cast.filter(n=>n!=="short").filter((n,i)=>i%2===0),cast.filter(n=>n!=="short").filter((n,i)=>i%2===1),cast.filter(n=>n==="short")].filter(group=>group.length).map(async group=>{
   for(const who of group){
    const page=await b.newPage()
    await page.addScriptTag({content:code});await page.evaluate(hooks)
    reports.push(await draw(page,who))
    await page.close()
   }
  }))
 }finally{await b.close()}
 if(!preview)for(const r of reports){

  assert.ok(r.slip<.001&&r.drift<.001&&r.reach<.015&&r.joint<20&&r.lost===0&&r.seeks.length===20)
  assert.ok(r.contact<.015&&r.pinned<.015&&r.both===26&&r.missing===0&&r.kept<.0001&&r.edge<.5)
  assert.ok(r.table>=0&&r.back>=0&&r.inner===0&&r.maxNods<=1&&r.wrong===0)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
