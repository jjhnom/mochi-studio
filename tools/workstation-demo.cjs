// node tools/workstation-demo.cjs [preview|cast|short|all]
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {chromium}=require('../engine/node_modules/playwright-core')
const {buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs'),{ffmpeg}=require('../engine/mix.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview'
const cast=['mochi','kongi','bear','otter','turtle','fox']
const dir=path.resolve(__dirname,'../engine/test_out/workstation',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
console.log(dir)
const save=(name,obj)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(obj,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{input,cwd:dir,windowsHide:true,maxBuffer:4e7})
function scene(who,portrait){
 const s=scales[who],top=1.12
 const shot=(id,start,dur,orbit,dist,z,h,eye,x=0)=>({
  id,start,dur,set:'office_day',actors:[{who}],workstation:{who,start:0,top},
  camera:{keys:[[0,{x:x*s,z:z*s,height:top+h*s,eyeY:top+eye*s,dist:dist*s,orbit}]]}
 })
 return {fps:30,size:portrait?[540,960]:[324,576],design:'v4',furLight:true,voices:[],
  shots:portrait?[
   shot('read',0,2,-52,5.64,.19,.71,1.18),
   shot('type',2,2.8,-79,3.65,.49,.21,1.16),
   shot('mail',4.8,1.1,-100,3.18,1.47,.61,.85,.24),
   shot('pause',5.9,2,-47,5.22,.21,.94,1.08),
   shot('resume',7.9,2.1,-69,5.25,.33,.48,1.33)
  ]:[shot('side',0,10,-86,8.41,.455,.32,2.27)]}
}
function hooks(){
 window.probeActor=(_,m)=>window.rig=m
 window.probeWorkstation=item=>window.desk=item
 window.inspectInteraction=log=>window.row=log.workstation
 window.take=f=>{
  const jpeg=window.frame(f)
  const {root,cushion,step,rear,top,board,monitor,mouse}=window.desk,m=window.rig
  const v=root.position.clone(),scale=root.scale.x
  const feet=m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray())
  const fixed=[cushion,step,rear,top,board,monitor,mouse].flatMap(o=>o.matrixWorld.toArray())
  // Signed clearances in the workstation frame from the drawn geometry.
  const inv=root.matrixWorld.clone().invert(),mat=inv.clone()
  const edge=top.position.z-.565,under=top.position.y-.039
  let nearest='',seat=Infinity,back=Infinity,table=Infinity,sole=Infinity
  function scan(o,kind){
   if(!o?.isMesh)return
   mat.multiplyMatrices(inv,o.matrixWorld)
   const attr=o.geometry.attributes.position
   const n=Math.min(attr.count,o.geometry.drawRange.count)
   for(let i=0;i<n;i++){
    const {x,y,z}=v.fromBufferAttribute(attr,i).applyMatrix4(mat)
    if(kind==='pants'&&z<=.035&&z>-.48)seat=Math.min(seat,y-cushion.position.y-.057)
    if(kind==='shoe')sole=Math.min(sole,y-step.position.y-.027)
    if(kind!=='shoe'&&y>=rear.position.y-.19&&y<=rear.position.y+.19&&Math.abs(x)<.53)
     back=Math.min(back,z-rear.position.z-.062)
    const d=Math.max(edge-z,y-under-.078,under-y)
    if(d<table){nearest=kind+' '+o.geometry.type+' '+[x,y,z].map(n=>n.toFixed(3));table=d}
   }
  }
  scan(m.root.children.find(o=>o.isMarchingCubes||o.field),'pants')
  for(const {elbow,foot} of m.side){
   foot.traverseVisible(o=>scan(o,'shoe'))
   elbow.traverseVisible(o=>scan(o,'forearm'))
  }
  for(const o of m.body.children)if(o.isMesh||o===m.badge||o===m.longTail)o.traverseVisible(obj=>scan(obj,'body'))
  return {jpeg,row:{f,...window.row,nearest,feet,fixed,seat:seat*scale,back:back*scale,table:table*scale,sole:sole*scale,mouth:m.mouth.part.value}}
 }
}
function summary(rows){
 const max=(a,fn)=>Math.max(...a.map(fn)),min=k=>Math.min(...rows.map(r=>r[k]))
 const hands=rows.flatMap(r=>r.hands)
 const delta=(a,b)=>max(a,(x,i)=>Math.abs(x-b[i]))
 return {frames:rows.length,strikes:hands.filter(h=>h.pressed).length,
  lost:rows.filter(r=>r.hands.some(h=>(h.pressed||h.atMouse)&&Math.abs(h.gap)>.015)).map(r=>r.f),
  maxError:max(hands,h=>h.error),minPaw:Math.min(...hands.map(h=>h.clearance)),
  maxJoint:max(rows,(r,i)=>max(r.hands,(h,j)=>delta(h.angles,rows[Math.max(0,i-1)].hands[j].angles)))*180/Math.PI,
  slip:max(rows,r=>delta(r.feet,rows[0].feet)),drift:max(rows,r=>delta(r.fixed,rows[0].fixed)),
  seat:min('seat'),sole:min('sole'),back:min('back'),table:min('table'),mouth:max(rows,r=>r.mouth)}
}
async function render(page,who,portrait){
 const ep=scene(who,portrait),plan=compile(ep),name=portrait?'short':who
 save(name,ep)
 await page.evaluate(async p=>{
  if(!window.plan){window.plan=p;await window.setup(p,[])}
  else Object.assign(window.plan,p)
 },plan)
 const samples=[35,42,124,153,176,190,214,264]
 const frames=preview?samples:Array.from({length:plan.count},(_,i)=>i)
 const imgs=[],rows=[]
 for(const f of frames){
  const {jpeg,row}=await page.evaluate(f=>window.take(f),f)
  imgs.push(Buffer.from(jpeg,'base64'));rows.push(row)
 }
 const report=summary(rows)
 if(preview)delete report.maxJoint
 console.log(name,JSON.stringify(report))
 if(!preview){
  // An empty cut retains the same furniture. The returning actor must render
  // identically after the cut, including when we seek backwards into typing.
  const fixed=await page.evaluate(async empty=>{
   const prev={...window.plan}
   Object.assign(window.plan,empty)
   for(const f of [35,153]){
    window.frame(f)
    const {button,keys,root}=window.desk
    if(!root.visible||button.position.y!==.037||keys.some(k=>k.material.emissive.getHex()!==0))
     throw Error('Empty workstation changed an input')
   }
   const d=window.desk
   const result=[d.cushion,d.step,d.rear,d.top,d.board,d.monitor,d.mouse].flatMap(o=>o.matrixWorld.toArray())
   Object.assign(window.plan,prev)
   return result
  },compile({...ep,shots:[{...ep.shots[0],dur:10,actors:[],workstation:{...ep.shots[0].workstation,occupied:false}}]}))
  assert.deepEqual(fixed,rows[0].fixed)
  report.emptySeat=true
  report.seeks=[]
  for(const f of samples.slice().reverse()){
   const {jpeg}=await page.evaluate(f=>window.take(f),f)
   if(imgs[f].equals(Buffer.from(jpeg,'base64')))report.seeks.push(f)
  }
 }
 save(name+'-review',{report,rows:rows.map(({fixed,...r})=>r)})
 const input=['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0']
 if(!preview)ff([...input,'-c:v','libx264','-pix_fmt','yuv420p','-crf','15',name+'.mp4'],Buffer.concat(imgs))
 ff([...input,'-vf','scale=234:-2,tile=4x2','-frames:v','1','-q:v','2',name+'.jpg'],Buffer.concat(samples.map(f=>imgs[frames.indexOf(f)])))
 return report
}
;(async()=>{
 const code=buildSync({entryPoints:[path.resolve(__dirname,'../engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const reports=[]
 try{
  for(const portrait of [false,true]){
   if(mode===(portrait?'cast':'short'))continue
   const page=await b.newPage()
   await page.addScriptTag({content:code});await page.evaluate(hooks)
   for(const who of portrait?['mochi']:cast)reports.push(await render(page,who,portrait))
   await page.close()
  }
 }finally{await b.close()}
 if(!preview){
  if(mode!=='short'){
   const names=['모찌','콩이','부장','단비','상무','박 과장']
   const labels=names.map((name,i)=>'['+i+':v]crop=324:466:0:27,pad=328:506:2:38:color=0x19313b,drawtext=fontfile=\'C\\:/Windows/Fonts/malgunbd.ttf\':text='+name+':fontcolor=white:fontsize=21:x=(w-tw)/2:y=7[v'+i+']')
   const stack=names.map((_,i)=>'[v'+i+']').join('')+'xstack=inputs=6:layout=0_0|328_0|656_0|0_506|328_506|656_506'
   ff([...cast.flatMap(w=>['-i',w+'.mp4']),'-filter_complex',[...labels,stack].join(';'),'-crf','16','six.mp4'])
  }
  for(const r of reports)assert.ok(r.seeks.length===8&&r.strikes===15&&!r.lost.length&&r.maxError<.015&&r.slip<.001&&r.drift<.001&&r.maxJoint<20&&r.minPaw>0&&r.table>=0&&r.back>=0&&Math.abs(r.seat)<.015&&Math.abs(r.sole)<.002,JSON.stringify(r))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
