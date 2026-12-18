// node tools/desk-coffee.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/desk-coffee',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const total=300
function scene(name){
 const short=name==='short',who=short?'mochi':name,s=scales[who],top=1.12
 const shot=(id,start,end,orbit,dist,z,h,eye,x=0)=>({
  id,start:start/30,dur:(end-start)/30,set:'office_day',actors:[{who}],workstation:{who,start:0,coffee:true},
  camera:{keys:[[0,{x:x*s,z:z*s,height:top+h*s,eyeY:top+eye*s,dist:dist*s,orbit}]]}
 })
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,voices:[],sfx:short?[{file:'coffee.wav',t:0}]:[],
  shots:short?[
   shot('office',0,38,72,7.28,.52,.57,2.35),
   shot('screen',38,66,-112,3.92,1.42,.571,1.29,.227),
   shot('grip',66,104,92,3.55,.7,.32,1.9,.54),
   shot('raise',104,141,86,5.43,.46,.67,1.26,.13),
   shot('sip',141,189,80,4.13,.38,.86,1.27,.18),
   shot('return',189,227,-58,5.87,.47,.61,1.75,-.06),
   shot('release',227,276,85,5.54,.47,.47,1.67,.17),
   shot('done',276,total,-112,4.05,1.42,.585,1.28,.228)
  ]:[shot('fixed',0,total,87,8.46,.4,.32,2.47)]}
}
function hooks(){
 window.probeCoffee=d=>window.coffee=d
 window.inspectInteraction=r=>window.meta=r.workstation
 window.capture=f=>{
  const jpeg=window.frame(f),{m,item,sight,paw,point}=window.coffee
  const {root,top,board,monitor,mouse,button,rear,cushion,step,coffee:{cup,coaster,ceramic,handle}}=item
  m.root.updateMatrixWorld(true)
  const {hands,coffee,click}=window.meta
  const s=root.scale.x,v=root.position.clone(),tmp=v.clone(),mat=root.matrixWorld.clone()
  const fixed=[top,board,monitor,mouse,rear,cushion,step,coaster].flatMap(o=>o.matrixWorld.toArray())
  const feet=m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray())
  const monitorInv=monitor.matrixWorld.clone().invert(),inv=root.matrixWorld.clone().invert()
  const origin=v.fromArray(sight.binocular.origin).clone(),direction=tmp.fromArray(sight.binocular.direction).clone()
  const from=origin.clone().applyMatrix4(monitorInv),axis=direction.clone().transformDirection(monitorInv)
  const distance=(-.039-from.z)/axis.z,intersect=from.addScaledVector(axis,distance)
  const inside=distance>0&&Math.abs(intersect.x)<=.62&&Math.abs(intersect.y)<=.365
  let bottom=2,keys=2,screen=2,table=2,back=2,seat=2,sole=2
  for(const obj of [ceramic,handle.children[0]]){
   const pos=obj.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld)
    bottom=Math.min(bottom,v.y-coaster.getWorldPosition(tmp).y-.007*s)
    const a=tmp.copy(v).applyMatrix4(monitorInv)
    screen=Math.min(screen,s*Math.max(Math.abs(a.x)-.658,Math.abs(a.y)-.41,Math.abs(a.z)-.04))
    v.applyMatrix4(inv).sub(board.position)
    keys=Math.min(keys,s*Math.max(Math.abs(v.x)-.455,Math.abs(v.z)-.126,v.y-.041))
   }
  }
  function scan(o,kind){
   if(!o?.isMesh)return
   mat.multiplyMatrices(inv,o.matrixWorld)
   const attr=o.geometry.attributes.position,n=Math.min(attr.count,o.geometry.drawRange.count)
   for(let i=0;i<n;i++){
    const {x,y,z}=v.fromBufferAttribute(attr,i).applyMatrix4(mat)
    if(kind==='pants'&&z<=.035&&z>-.48)seat=Math.min(seat,s*(y-cushion.position.y-.057))
    if(kind==='shoe')sole=Math.min(sole,s*(y-step.position.y-.027))
    if(kind!=='shoe'&&Math.abs(y-rear.position.y)<=.19&&Math.abs(x)<.53)back=Math.min(back,s*(z-rear.position.z-.062))
    table=Math.min(table,s*Math.max(top.position.z-.565-z,y-top.position.y-.039,top.position.y-.039-y))
   }
  }
  scan(m.root.children.find(o=>o.isMarchingCubes||o.field),'pants')
  for(const {elbow,foot} of m.side){
   foot.traverseVisible(o=>scan(o,'shoe'));elbow.traverseVisible(o=>scan(o,'arm'))
  }
  for(const o of m.body.children)if(o.isMesh||o===m.badge||o===m.longTail)o.traverseVisible(obj=>scan(obj,'body'))
  const buttonGap=m.side[0].elbow.localToWorld(v.set(0,-.318,.006)).y-button.localToWorld(tmp.set(0,.013,0)).y
  return {jpeg,row:{f,coffee,hands,feet,fixed,screen,keys,bottom,table,back,sole,seat,click,buttonGap,pose:cup.matrixWorld.toArray(),
   paw:paw.toArray(),eye:intersect.toArray(),inside,state:sight.state,error:sight.error,mouth:m.mouth.part.value}}
 }
}
function summarize(rows){
 const out={frames:rows.length,slip:0,drift:0,reach:0,joint:0,mouse:0,held:0,rim:0,firstLift:0,returned:0,peak:0,off:[],lost:[],gaze:0,steady:0,
  floor:1,table:1,back:1,seat:1,sole:1,screen:1,keys:1,mouth:0,tip:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r,p=r.coffee
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  out.floor=Math.min(out.floor,r.bottom)
  for(const k of ['table','back','seat','sole','screen','keys'])out[k]=Math.min(out[k],r[k])
  if(!p.lift)out.returned=Math.max(out.returned,delta(rows[0].pose,r.pose))
  if(p.lift===1)out.rim=Math.max(out.rim,p.rim)
  if(!p.sip)out.mouth=Math.max(out.mouth,r.mouth)
  if(r.state==='steady'){
   out.steady++;out.gaze=Math.max(out.gaze,r.error)
   if(!r.inside)out.off.push(r.f)
  }
  out.mouse=Math.max(out.mouse,Math.abs(r.hands[0].gap))
  if(p.held)out.held=Math.max(out.held,r.hands[1].gap)
  if(!r.hands[0].atMouse||Math.abs(r.hands[0].gap)>.015||p.held&&r.hands[1].gap>.015)out.lost.push(r.f)
  for(const [k,h] of r.hands.entries()){
   out.reach=Math.max(out.reach,h.error)
   if(prev.f===r.f-1)out.joint=Math.max(out.joint,delta(h.angles,prev.hands[k].angles)*180/Math.PI)
  }
  if(prev.f===r.f-1)out.peak=Math.max(out.peak,Math.hypot(...r.paw.map((x,j)=>x-prev.paw[j])))
  if(r.bottom>.001&&!out.firstLift)out.firstLift=r.f
  if(r.f===282)out.tip=r.click
 }
 return out
}
// Quiet room tone, air drawn through the lips, ceramic on cork, mouse click.
function sound(){
 const track=new Float32Array(total*1600)
 let seed=773,air=0,room=0
 for(let i=0;i<track.length;i++){
  const t=i/48000,n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
  air+=.21*(n-air);room+=.026*(n-room)
  const sip=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-4.79)/.94)))**2
  track[i]=room*.023+sip*(air-room)*(.038+.008*Math.sin(44*t))
 }
 for(const [f,hz,gain] of [[80,906,.012],[239,535,.028],[281,1350,.026],[284,976,.016]]){
  for(let i=0;i<7200;i++){
   const t=i/48000,a=t*2*Math.PI*hz
   const n=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
   track[f*1600+i]+=gain*(Math.exp(-70*t)*(.67*Math.sin(a)+.38*Math.sin(a*2.37))+Math.exp(-250*t)*(1.8*n+1.36*Math.sin(.27*a)))
  }
 }
 ff(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','coffee.wav'],Buffer.from(track.buffer))
}
async function draw(page,name){
 const ep=scene(name),plan=compile(ep),total=plan.count,{pcm,voices}=mix(ep,dir,total)
 const audio=name==="short"
 save(name,ep)
 if(audio)ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0',name+'.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  window.plan=p;window.voices=v;await window.setup(p,v)
 },[plan,voices])
 const samples=[12,42,54,68,79,87,96,111,128,140,155,166,182,201,219,234,243,260,282,295]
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

  assert.ok(r.slip<.001&&r.drift<.001&&r.returned<.0001&&r.reach<.015&&r.joint<20&&r.lost.length===0&&r.seeks.length===20)
  assert.ok(r.table>=0&&r.back>=0&&r.screen>0&&r.keys>0&&r.floor>-.001&&r.rim<.001&&r.mouth===0)
  assert.ok(r.off.length===0&&r.steady>0&&r.tip===1&&r.firstLift>80&&r.firstLift<91)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
