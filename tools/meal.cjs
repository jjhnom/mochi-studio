// node tools/meal.cjs preview|check|render [actor IDs or short]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{ffmpeg,mix}=require('../engine/mix.cjs')
const {chromium}=require('../engine/node_modules/playwright-core'),{buildSync}=require('../engine/node_modules/esbuild')
const {compile}=require('../engine/timeline.cjs')
const {scales}=require('../engine/interaction/workstation.cjs')
const mode=process.argv[2]||'preview',preview=mode==='preview',check=mode==='check'
const names={mochi:'모찌',kongi:'콩이',bear:'부장',otter:'단비',turtle:'상무',fox:'박 과장'}
const cast=process.argv.length>3?process.argv.slice(3):[...Object.keys(names),'short']
const dir=path.resolve(__dirname,'../engine/test_out/meal',mode+'-'+Date.now())
fs.mkdirSync(dir,{recursive:true})
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v,null,2))
const ff=(args,input)=>execFileSync(ffmpeg,['-v','error',...args],{cwd:dir,input,windowsHide:true,maxBuffer:5e7})
const total=420
function scene(name){
 const short=name==='short',who=short?'mochi':name,s=scales[who],top=1.12
 const partner={mochi:'kongi',kongi:'mochi',bear:'turtle',turtle:'bear',fox:'otter',otter:'fox'}[who]
 const swap=['kongi','turtle','fox'].includes(who)
 const shot=(id,start,end,orbit,dist,x,z,h,eye)=>({
  id,start:start/30,dur:(end-start)/30,set:'chicken_shop',actors:[{who},{who:partner}],meal:{who,partner,swap,start:0,top},
  camera:{keys:[[0,{x,z,height:top+h,eyeY:top+eye,dist,orbit}]]}
 })
 return {fps:30,size:short?[432,768]:[324,576],design:'v4',furLight:true,sfx:[{file:'ceramic.wav',t:0}],
  voices:[{who:partner,start:116/30,file:'../../../../renders/ep06/voice-05.wav',spoken:'어? 대리님도 부장님 뽑으셨어요?'},
   {who,start:207/30,file:'../../../../renders/ep06/voice-06.wav',spoken:'콩이 씨도요?!'}],
  shots:short?[
   shot('table',0,30,0,14.5,0,0,.41,3.35),
   shot('scoop',30,62,42,3.08,-.84,.19,.274,2.34),
   shot('taste',62,116,48,5.3,-1.09,.08,.66,1.69),
   shot('question',116,145,-36,5,1.16,0,.68,1.22),
   shot('listen',145,244,36,5.27,-1.23,0,.79,1.26),
   shot('cup',244,305,43,5.99,-1.03,-.06,.48,2.05),
   shot('sip',305,370,23,5.72,-1.13,0,.68,1.45),
   shot('finish',370,total,0,14.5,0,0,.41,3.35)
  ]:[shot('fixed',0,total,swap?-18:18,8.41*s,(swap?1:-1)*(1.01+.235*s),0,.35*s,2.54*s)]}
}
function hooks(){
 window.probeMeal=d=>window.meal=d
 window.capture=f=>{
  const jpeg=window.frame(f),{table,places}=window.meal
  const fixed=[...table.table.matrixWorld.toArray()],feet=[],hands=[],mouth=[]
  let back=1,clearance=1,sole=1,nearest='',seat=1
  for(const {m,chair,setting,hands:pair} of places){
   const {root,cushion,step,rear}=chair
   m.root.updateMatrixWorld(true)
   const v=root.position.clone(),scale=root.scale.x
   fixed.push(...[cushion,step,rear,setting.bowl].flatMap(o=>o.matrixWorld.toArray()))
   feet.push(...m.side.flatMap(({foot})=>foot.getWorldPosition(v).toArray()))
   hands.push(...pair)
   mouth.push(m.mouth.part.value)
   const inv=root.matrixWorld.clone().invert(),mat=inv.clone()
   const edge=setting.bowl.position.z-.282,top=(setting.root.position.y-root.position.y)/scale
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
  const {setting,lip,p}=places[0],{bite,spoon,cup,root,portion}=setting
  const point=(o,x,y,z)=>root.worldToLocal(o.localToWorld(lip.clone().set(x,y,z)))
  const rice=point(spoon,.004,.036,0),rim=point(cup,0,.29,-.134)
  let bowlGap=Infinity
  const pos=cup.children[0].geometry.attributes.position
  const pointInBowl=setting.bowl.matrixWorld.clone().invert().multiply(cup.matrixWorld)
  const vertex=lip.clone()
  for(let i=0;i<pos.count;i++){
   const {x,y,z}=vertex.fromBufferAttribute(pos,i).applyMatrix4(pointInBowl)
   bowlGap=Math.min(bowlGap,Math.max(y-.236,Math.hypot(x,z)-.23)*root.scale.x)
  }
  const props=[spoon,cup].flatMap(o=>o.matrixWorld.toArray())
  return {jpeg,row:{f,hands,mouth,feet,fixed,back,clearance,nearest,seat,sole,props,bowlGap,lip:lip.toArray(),loaded:bite.visible,portion:portion.visible,
   foodGap:rice.distanceTo(lip),rimGap:rim.distanceTo(lip),jaw:p.chew.jaw}}
 }
}
function summarize(rows,voice){
 const out={frames:rows.length,slip:0,drift:0,reach:0,contact:0,joint:0,lost:[],bowlGap:1,table:1,back:1,seat:1,sole:1,reply:0,question:0,chew:0,returnError:0}
 const delta=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])))
 for(const [i,r] of rows.entries()){
  const prev=rows[i-1]||r
  out.slip=Math.max(out.slip,delta(rows[0].feet,r.feet))
  out.drift=Math.max(out.drift,delta(rows[0].fixed,r.fixed))
  out.table=Math.min(out.table,r.clearance)
  for(const k of ['back','seat','sole','bowlGap'])out[k]=Math.min(out[k],r[k])
  if(r.f>=390)out.returnError=Math.max(out.returnError,delta(rows[0].props,r.props))
  for(const [k,h] of r.hands.entries()){
   out.reach=Math.max(out.reach,h.error)
   if(h.held){
    out.contact=Math.max(out.contact,h.gap)
    if(h.gap>.015)out.lost.push(r.f)
   }
   if(prev.f===r.f-1)out.joint=Math.max(out.joint,delta(h.q,prev.hands[k].q)*180/Math.PI)
  }
  if(r.f===100)out.bite=r.foodGap
  if(r.f===339)out.sip=r.rimGap
  if(r.f>=116&&r.f<180)out.question=Math.max(out.question,r.mouth[1])
  if(r.f>=voice.first&&r.f<voice.first+voice.levels.length)out.reply=Math.max(out.reply,r.mouth[0])
  if(r.jaw)out.chew=Math.max(out.chew,r.mouth[0])
  assert.equal(r.loaded,r.f>=49&&r.f<101)
  assert.equal(r.portion,r.f<49)
 }
 return out
}
// Quiet, short ceramic taps under the two recorded lines.
function sound(){
 const track=new Float32Array(total*1600)
 let seed=17
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648)-1
 for(const [frame,hz,gain] of [[27,1160,.017],[48,1450,.014],[249,1200,.023],[388,370,.033]]){
  for(let i=0;i<14400;i++){
   const t=i/48000,a=2*Math.PI*hz*t
   track[frame*1600+i]=gain*(1-Math.exp(-1300*t))*(Math.exp(-47*t)*(.69*Math.sin(a)+.44*Math.sin(2.63*a)+.23*Math.sin(3.78*a))+Math.exp(-158*t)*(2.14*noise()+1.3*Math.sin(.32*a)))
  }
 }
 ff(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','ceramic.wav'],Buffer.from(track.buffer))
}
async function draw(page,name){
 const ep=scene(name),plan=compile(ep),{pcm,voices}=mix(ep,dir,total)
 save(name,ep)
 if(name==='short')ff(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0','short.wav'],pcm)
 await page.evaluate(async ([p,v])=>{
  window.plan=p;window.voices=v;await window.setup(p,v)
 },[plan,voices])
 const samples=[15,34,48,55,72,89,100,108,128,156,177,196,220,245,273,293,319,339,363,403]
 const frames=preview?samples:Array.from({length:total},(_,i)=>i)
 const rows=[],images=[]
 for(const f of frames){
  const {jpeg,row}=await page.evaluate(f=>window.capture(f),f)
  rows.push(row);images.push(Buffer.from(jpeg,'base64'))
 }
 const report=summarize(rows,voices[1])
 report.seeks=[]
 for(const f of samples.slice().reverse()){
  const img=await page.evaluate(f=>window.frame(f),f)
  if(images[frames.indexOf(f)].equals(Buffer.from(img,'base64')))report.seeks.push(f)
 }
 const brief={...report,seeks:report.seeks.length}
 console.log(name,JSON.stringify(brief,(k,v)=>typeof v==='number'?+v.toFixed(5):v))
 save(name+'-review',{report,rows:rows.map(({fixed,...r})=>r)})
 const input=['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0']
 if(!check&&!preview)ff([...input,...name==='short'?['-i','short.wav','-c:a','aac','-b:a','160k']:[],'-pix_fmt','yuv420p','-c:v','libx264','-crf','15',name+'.mp4'],Buffer.concat(images))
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

  assert.ok(r.slip<.001&&r.drift<.001&&r.returnError<.0001&&r.reach<.015&&r.joint<20&&r.lost.length===0&&r.seeks.length===20)
  assert.ok(r.bowlGap>0&&r.table>=0&&r.back>=0&&r.chew===0&&r.question>0&&r.reply>0&&r.bite<.066&&r.sip<.001)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
