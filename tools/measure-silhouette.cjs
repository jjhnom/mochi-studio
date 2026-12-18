// V10.3: measures each actor's horizontal silhouette (support distance per 0.2 m height band and 5-degree direction,
// in the actor's own frame, default outfit, the largest over a long six-actor scene of every mood) into engine/production/silhouette.json.
// The planner keeps every two actors of a 3+ ensemble apart by these outlines. Run again after a model changes:
//   node tools/measure-silhouette.cjs
const path=require('path'),fs=require('fs'),root=path.join(__dirname,'..')
const need=require('module').createRequire(path.join(root,'engine/package.json'))
const {direct}=need('./production/direct.cjs'),{compile}=need('./timeline.cjs')
const who=['모찌','콩이','부장','상무','단비','박 과장']
// The envelope of each actor's acting, not one standing frame: every actor speaks in turn with each mood (gestures,
// laughs, shock) while the others listen, react and turn to the speaker (V10.3 ensemble gaze), over several rounds.
const moods=['기대','폭소','놀람','행복','짜증','당황']
const lines=[]
for(const [r,m] of moods.entries())for(const [k,w] of who.entries())lines.push({who:w,text:['네, 그렇죠!','정말요? 진짜요?','아하하, 그거 좋네요!','잠깐만요, 그건 아니죠.'][(r+k)%4],emotion:m})
const s={title:'measure',episode:0,studioVersion:10,set:'office_day',seconds:90,seed:7,lines}
const ep=direct(s,s.lines.map(l=>({...l,duration:2})),[],8)
;(async()=>{
 const plan=compile(ep);plan.size=[270,480]
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(root,'engine/episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
 await page.evaluate(([p])=>{window.inspectCrowd=x=>window.crowd=x;window.inspectCrowd.shape=true;return window.setup(p,[])},[plan])
 // Every second frame; the support per band and direction is the largest seen.
 const count=plan.count,sizes={}
 for(let f=0;f<count;f+=2){
  const now=await page.evaluate(i=>{window.frame(i);return window.crowd.sizes},f)
  for(const [id,v] of Object.entries(now)){
   const acc=sizes[id]??={support:[]}
   v.support.forEach((row,band)=>{if(!row)return;const a=acc.support[band]??=Array(72).fill(0);row.forEach((x,k)=>{if(x>a[k])a[k]=x})})
  }
 }
 await b.close()
 if(errors.length)throw new Error(errors.join('\n'))
 const out={note:'tools/measure-silhouette.cjs: support distance (m) per 0.2 m height band (row) and direction k*5 degrees '+
  '(column; 0 = the way the actor faces, 90 = its own +x, the left side; x*sin+z*cos in its own frame), default outfit, '+
  'largest over the acting of '+lines.length+' lines (every mood, speaking and listening, looks to the speaker).',actors:{}}
 for(const [id,v] of Object.entries(sizes))out.actors[id]=v.support
 fs.writeFileSync(path.join(root,'engine/production/silhouette.json'),JSON.stringify(out))
 console.log(Object.entries(sizes).map(([k,v])=>k+' bands '+v.support.length+' max '+Math.max(...v.support.flat().filter(x=>x!=null))).join('\n'))
})()
