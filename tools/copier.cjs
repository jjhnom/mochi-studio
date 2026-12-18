// node tools/copier.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/copier',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const total=300
function scene(name){
 const short=name==='short',who=short?'mochi':name,s=scales[who]
 const shot=(id,start,end,orbit,dist,z,h,eye,x=0)=>({
  id,start:start/30,dur:(end-start)/30,set:'office_day',actors:[{who}],copier:{who,start:0},
  camera:{keys:[[0,{x:x*s,z:z*s,height:h*s,eyeY:eye*s,dist:dist*s,orbit}]]}
 })
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,voices:[],sfx:short?[{file:'copier.wav',t:0}]:[],
  shots:short?[
   shot('office',0,24,-97,9.8,.95,1.38,3.01),
   shot('start',24,57,-127,3.72,.82,1.38,1.83,-.59),
   shot('feed',57,124,112,3.02,1.108,1.047,1.88,.015),
   shot('approach',124,168,83,7.48,.69,1.33,2.52),
   shot('lift',168,217,91,3.92,.781,1.035,1.88),
   shot('align',217,270,80,3.81,.786,1.083,3.31),
   shot('read',270,total,76,7.33,.32,1.45,1.91)
  ]:[shot('fixed',0,total,87,9.41,.859,1.37,2.82)]}
}
function hooks(){
 window.probeCopier=d=>window.job=d
 window.capture=f=>{
  const jpeg=window.frame(f),{kit,m,p,row}=window.job
  const {root,stack,pages,key,bed,base,panel,hood}=kit
  const v=root.position.clone(),inv=root.matrixWorld.clone().invert(),s=root.scale.x
  const feet=m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray())
  const fixed=[bed,base,hood,panel].flatMap(o=>o.matrixWorld.toArray())
  const edge=pages.map(page=>page.localToWorld(v.set(0,0,.248)).applyMatrix4(inv).z)
  const paws=row.hands.map(h=>v.fromArray(h.centre).applyMatrix4(inv).toArray())
  const pose=stack.matrixWorld.toArray()
  const gaps={keyClear:2,panel:2,bed:2,hood:2,head:2,torso:2,deck:2}
  const transform=inv.clone(),vinv=stack.matrixWorld.clone().invert()
  const signed=(a,b,c)=>Math.max(a,b,c)
  function scan(o,kind){
   if(!o.isMesh)return
   const attr=o.geometry.attributes.position,n=Math.min(attr.count,o.geometry.drawRange.count)
   transform.multiplyMatrices(kind==='body'?vinv:inv,o.matrixWorld)
   const stride=kind==='head'?Math.max(1,Math.ceil(n/650)):1
   for(let i=0;i<n;i+=stride){
    const {x,y,z}=v.fromBufferAttribute(attr,i).applyMatrix4(transform)
    if(kind==='body'){
     if(p.take===1)gaps.torso=Math.min(gaps.torso,s*signed(Math.abs(x)-.35,Math.abs(y-.006)-.009,Math.abs(z)-.248))
     continue
    }
    const panel=signed(Math.abs(x+.694)-.164,Math.abs(y-1.382)-.163,Math.abs(z-1.077)-.205)
    if(kind==='head'){gaps.head=Math.min(gaps.head,s*panel,s*(1.24-z));continue}
    if(p.reach===0)gaps.keyClear=Math.min(gaps.keyClear,s*Math.max(Math.hypot(x+.694,y-1.382)-.106,Math.abs(z-.827)-.044))
    gaps.panel=Math.min(gaps.panel,s*panel)
    gaps.bed=Math.min(gaps.bed,s*signed(Math.abs(x)-.2275,Math.abs(y-.831)-.034,Math.abs(z-1.06)-.28))
    gaps.hood=Math.min(gaps.hood,s*(1.207-z))
   }
  }
  m.root.updateMatrixWorld(true)
  for(const {elbow} of m.side)elbow.traverseVisible(o=>scan(o,'arm'))
  m.head.traverseVisible(o=>scan(o,'head'))
  for(const o of m.body.children)if(o.isMesh||o===m.badge||o===m.tie)o.traverseVisible(child=>scan(child,'body'))
  for(const page of pages)if(page.visible){
   const pos=page.geometry.attributes.position
   transform.multiplyMatrices(inv,page.matrixWorld)
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(transform)
    gaps.deck=Math.min(gaps.deck,s*(v.y-.865))
   }
  }
  return {jpeg,row:{f,p,gaps,hands:row.hands,paws,pose,fixed,feet,edge,shift:pages.map(o=>o.position.toArray())}}
 }
}
function summarize(rows){
 const out={frames:rows.length,heldFrames:0,early:0,pressed:0,aligned:0,slip:0,drift:0,button:0,held:0,joint:0,lost:[],clear:1,peak:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r,p=r.p
  for(const [key,gap] of Object.entries(r.gaps))out[key]=Math.min(out[key]??2,gap)
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  if(p.press===1&&r.hands[0].at==='button'&&r.hands[0].weight===1)out.pressed++
  if(p.take===1&&r.hands.every(h=>h.at==='paper'&&h.weight===1))out.heldFrames++
  if((p.take>0&&!p.ready)||(p.lift>0&&p.take<1))out.early++
  if(p.squareZ===1)out.aligned=Math.max(out.aligned,...r.shift.map(([x,,z])=>Math.hypot(x,z)))
  if(p.take>0)out.clear=Math.min(out.clear,1.24-Math.max(...r.edge))
  for(const [k,h] of r.hands.entries()){
   if(h.weight===1){
    const key=h.at==='button'?'button':'held'
    out[key]=Math.max(out[key],h.error)
    if(h.error>.015)out.lost.push(r.f)
   }
   if(prev.f===r.f-1){
    out.joint=Math.max(out.joint,delta(h.q,prev.hands[k].q)*180/Math.PI)
    out.peak=Math.max(out.peak,Math.hypot(...h.centre.map((x,j)=>x-prev.hands[k].centre[j])))
   }
  }
 }
 return out
}
// Seeded printer motor, roller bursts, tray chatter and two paper taps.
function sound(){
 const track=new Float32Array(total*1600)
 let seed=9141,air=0,room=0
 for(let i=0;i<track.length;i++){
  const t=i/48000,f=t*30,n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
  air+=.22*(n-air);room+=.029*(n-room)
  const w=(a,b)=>Math.sin(Math.PI*Math.max(0,Math.min(1,(f-a)/(b-a))))**2
  const motor=Math.max(0,Math.min(1,(f-46)/14,(154-f)/10))
  const rollers=w(60,88)+w(88,116)+w(116,144)
  track[i]=.018*room+motor*(.005*Math.sin(691*t+2*Math.sin(14*t))+.004*Math.sin(1345*t)+.036*room)
    +rollers*(.052*air+.004*Math.sin(2580*t+Math.sin(28*t)))+(.046*w(180,217)+.067*w(228,239)+.067*w(251,262))*(air-room)
 }
 for(const [f,hz,gain] of [[39,731,.023],[41,1046,.013],[86,248,.019],[114,248,.019],[142,248,.019],[236,377,.035],[259,390,.038]]){
  for(let i=0;i<9600;i++){
   const t=i/48000,a=t*2*Math.PI*hz,n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
   track[f*1600+i]+=gain*(Math.exp(-(f===41?25:84)*t)*Math.sin(a)+Math.exp(-134*t)*(1.7*n+.52*Math.sin(.35*a)))
  }
 }
 ff(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','copier.wav'],Buffer.from(track.buffer))
}
async function draw(page,name){
 const ep=scene(name),plan=compile(ep),total=plan.count,{pcm,voices}=mix(ep,dir,total)
 const audio=name==="short"
 save(name,ep)
 if(audio)ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0',name+'.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  window.plan=p;window.voices=v;await window.setup(p,v)
 },[plan,voices])
 const samples=[8,25,34,40,54,79,90,106,132,144,159,176,185,199,212,226,235,258,275,295]
 const frames=preview?samples:Array.from({length:total},(_,i)=>i)
 const rows=[],images=[]
 for(const f of frames){
  const {jpeg,row}=await page.evaluate(f=>window.capture(f),f)
  rows.push(row);images.push(Buffer.from(jpeg,'base64'))
 }
 const report=summarize(rows)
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

  assert.ok(r.slip<.001&&r.drift<.001&&r.held<.015&&r.button<.015&&r.lost.length===0&&r.joint<20&&r.clear>0&&r.seeks.length===20)
  assert.ok(r.bed>0&&r.panel>0&&r.torso>0&&r.hood>0&&r.head>0&&r.keyClear>0&&r.deck>=0)
  assert.ok(r.aligned===0&&r.early===0&&r.heldFrames===124&&r.pressed===4)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
