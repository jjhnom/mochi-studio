// Run from project root: node tools/desk-visit.cjs preview|check|render [actor IDs]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales,layout}=require('../engine/interaction/workstation.cjs')
const {total}=require('../engine/interaction/desk-visit.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/desk-visit',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const scene=name=>{
 const short=name==='short',who=short?'mochi':name,s=scales[who],fit=layout(who,1)
 const cam=(orbit,dist,x,z,y,eye)=>({orbit,dist:s*dist,x:s*x,z:s*z,height:s*y,eyeY:s*eye})
 const shot=(id,start,end,...keys)=>({id,start:start/30,dur:(end-start)/30,set:'office_day',actors:[{who}],workstation:{who,start:0,visit:true},camera:{keys:keys.map(([f,...c])=>[(f-start)/30,cam(...c)])}})
 const top=fit.desk-fit.rest
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,voices:[],
  shots:short?[
   shot('arrival',0,112,[0,12,7.1,-3.21,.03,1.4,1.82],[72,7,7.3,-1.92,.1,1.36,2],[111,-17,7.63,-1.53,.21,1.27,2.2]),
   shot('lower',112,262,[112,-49,8.84,-1.23,.33,1.26,2.47],[200,-71,7.43,-.06,.37,1.24,2.02],[261,-74,6.75,0,.34,1.19,1.88]),
   shot('work',262,350,[262,-48,5.74,0,.18,top+.7,top+1.05]),
   shot('mouse',350,394,[350,-78,3.84,0,.48,top+.22,top+1.14]),
   shot('message',394,421,[394,-100,3.28,.24,1.46,top+.61,top+.85]),
   shot('pause',421,522,[421,-49,5.37,0,.2,top+.89,top+1.14]),
   shot('rise',522,668,[522,84,7.94,0,.28,1.2,1.85],[578,80,7.9,.12,.27,1.23,2.25],[667,70,8.56,1.46,.21,1.31,2.46]),
   shot('leave',668,total,[668,33,7.08,1.85,.13,1.32,1.91],[708,28,7.1,2.23,.08,1.35,1.89],[779,25,7.13,3.58,0,1.41,1.83])
  ]:[shot('fixed',0,total,[0,-65,11.85,-.13,.20,1.29,3.35])]}
}
// Check real mesh vertices against the furniture in its own coordinates.
// Signed distance to a rounded box (negative is inside). Skip unused marching-cubes vertices.
function hooks(){
 window.probeActor=(_,m)=>window.rig=m
 window.probeWorkstation=d=>window.desk=d
 window.inspectInteraction=r=>window.meta=r.workstation
 window.capture=f=>{
  const jpeg=window.frame(f),m=window.rig,d=window.desk,{root,top,cushion,rear}=d
  m.root.updateMatrixWorld(true)
  const {path:p,hands}=window.meta,s=root.scale.x
  const fixed=[top,cushion,rear,d.monitor,d.board,d.mouse].flatMap(o=>o.matrixWorld.toArray())
  const inv=root.matrixWorld.clone().invert(),mat=inv.clone(),v=root.position.clone()
  const feet=m.side.map(({foot},i)=>({at:foot.getWorldPosition(v).toArray(),planted:p.feet[i].planted,sole:Infinity}))
  const near={},who={}
  const boxes=root.children.slice(0,root.children.indexOf(top)+1).map((o,i)=>{
   const {width:w,height:h,depth:b,radius:r}=o.geometry.parameters
   return {name:o===cushion?'seat':o===top?'desk':o===rear?'back':'base'+i,
    x:o.position.x,y:o.position.y,z:o.position.z,w:w/2,h:h/2,b:b/2,r}
  })
  function scan(o,kind,shoe){
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position,n=Math.min(pos.count,o.geometry.drawRange.count)
   mat.multiplyMatrices(inv,o.matrixWorld)
   for(let i=0;i<n;i++){
    const {x,y,z}=v.fromBufferAttribute(pos,i).applyMatrix4(mat)
    if(shoe!=null)feet[shoe].sole=Math.min(feet[shoe].sole,y*s+root.position.y)
    for(const box of boxes){
     if(Math.abs(x-box.x)>box.w+.13||Math.abs(y-box.y)>box.h+.13||Math.abs(z-box.z)>box.b+.13)continue
     const a=Math.abs(x-box.x)-box.w,b=Math.abs(y-box.y)-box.h,c=Math.abs(z-box.z)-box.b
     const key=box.name==='seat'&&kind==='pants'?'contact':box.name
     let gap=Math.max(a,b,c)
     if(gap*s>=(near[key]??.1))continue
     const r=box.r
     if(r&&gap>-r)gap=Math.hypot(Math.max(0,a+r),Math.max(0,b+r),Math.max(0,c+r))-r
     if(gap*s<(near[key]??.1)){near[key]=gap*s;who[key]=kind}
    }
   }
  }
  scan(m.root.children.find(o=>o.field),'pants')
  for(const [i,{elbow,foot}] of m.side.entries()){
   foot.traverseVisible(o=>scan(o,'shoe',i))
   elbow.traverseVisible(o=>scan(o,'arm'+i))
  }
  for(const o of m.body.children)if(o.isMesh||o===m.badge||o===m.longTail)o.traverseVisible(obj=>scan(obj,o===m.longTail?'tail':o===m.badge?'badge':'body'))
  const joints=m.side.flatMap(({arm,elbow,hip,knee})=>[arm.rotation.x,arm.rotation.y,arm.rotation.z,elbow.rotation.x,hip.rotation.x,hip.rotation.z,knee.rotation.x])
  const row={f,phase:p.stage,height:p.height*s,feet,fixed,joints,near,who,reach:p.reach,weight:p.seated,hands}
  return {jpeg,row}
 }
}
function summarize(rows){
 const out={frames:rows.length,slip:0,drift:0,floor:0,planted:0,reach:0,steps:0,presses:0,lost:[],joint:0,dip:0,contact:[],clearance:{}}
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r
  for(const [k,foot] of r.feet.entries()){
   out.floor=Math.min(out.floor,foot.sole)
   if(foot.planted){
    out.planted=Math.max(out.planted,Math.abs(foot.sole))
    const last=prev.feet[k]
    if(last.planted&&prev.f+1===r.f)out.slip=Math.max(out.slip,Math.hypot(...foot.at.map((x,j)=>x-last.at[j])))
    else if(!last.planted)out.steps++
   }
  }
  for(const [k,d] of Object.entries(r.near))if(d<(out.clearance[k]?.d??.1))out.clearance[k]={d,f:r.f,part:r.who[k]}
  if(r.weight===1)out.contact.push(r.near.contact??.1)
  out.drift=Math.max(out.drift,...r.fixed.map((x,j)=>Math.abs(x-rows[0].fixed[j])))
  if(r.reach===1)for(const h of r.hands){
   out.reach=Math.max(out.reach,h.error)
   if(h.pressed)out.presses++
   if((h.pressed||h.atMouse)&&Math.abs(h.gap)>.015)out.lost.push(r.f)
  }
  if(r.f===prev.f+1){
   const step=Math.max(...r.joints.map((v,j)=>Math.abs(v-prev.joints[j])*180/Math.PI))
   if(step>out.joint){out.joint=step;out.peak=r.f}
   out.dip=Math.max(out.dip,Math.abs(r.height-prev.height))
  }
 }
 out.contact=[Math.min(...out.contact),Math.max(...out.contact)]
 return out
}
async function draw(page,name){
 const ep=scene(name),plan=compile(ep)
 save(name,ep)
 await page.evaluate(async p=>{
  if(!window.plan){window.plan=p;await window.setup(p,[])}
  else Object.assign(window.plan,p)
 },plan)
 const samples=[30,85,114,155,188,206,219,229,242,282,406,454,532,553,569,589,617,666,695,755]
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
 const brief={...report,clearance:Object.fromEntries(Object.entries(report.clearance).filter(([k,v])=>v.d<0||k==='contact')),seeks:report.seeks.length}
 console.log(name,JSON.stringify(brief,(k,v)=>typeof v==='number'?+v.toFixed(5):v))
 save(name+'-review',{report,rows:rows.map(({fixed,...r})=>r)})
 const input=['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0']
 if(!check&&!preview)ff([...input,'-pix_fmt','yuv420p','-c:v','libx264','-crf','15',name+'.mp4'],Buffer.concat(images))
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
   const page=await b.newPage()
   await page.addScriptTag({content:code});await page.evaluate(hooks)
   for(const who of group)reports.push(await draw(page,who))
   await page.close()
  }))
 }finally{await b.close()}
 if(!preview&&!check&&Object.keys(names).every(n=>cast.includes(n))){
   const labels=Object.values(names).map((name,i)=>'['+i+':v]crop=324:466:0:54,pad=328:506:2:38:color=0x19313b,drawtext=fontfile=\'C\\:/Windows/Fonts/malgunbd.ttf\':text='+name+':fontcolor=white:fontsize=21:x=(w-tw)/2:y=7[v'+i+']')
   const stack=Object.values(names).map((_,i)=>'[v'+i+']').join('')+'xstack=inputs=6:layout=0_0|328_0|656_0|0_506|328_506|656_506'
   ff([...Object.keys(names).flatMap(w=>['-i',w+'.mp4']),'-filter_complex',[...labels,stack].join(';'),'-crf','16','six.mp4'])
 }
 if(!preview)for(const r of reports){
  assert.ok(r.slip<=.005&&r.drift<.0001&&r.planted<.002&&r.floor>-.002&&r.contact.every(d=>Math.abs(d)<.015)&&r.presses===15&&!r.lost.length&&r.reach<.015&&r.seeks.length===20&&r.joint<20)
  for(const [name,c] of Object.entries(r.clearance))assert.ok(c.d>=(name==='contact'?-.015:0),name+' '+JSON.stringify(c))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
