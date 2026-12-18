// V11.8 motion review: how smoothly actors move in the rendered rig, measured per frame from world transforms.
// Head and torso: angular speed (deg/frame), acceleration and jerk (deg/frame^2, ^3). Paws: the same in cm.
// "hitches" counts frames where a part stops dead between two moving stretches (stop-start at a key).
// Frames are only differenced inside one shot, never across a cut.
//
//   node animation/motion-review.cjs <render.json> <out.json> [--natural on|off] [--from s] [--to s]
//   node animation/motion-review.cjs --compare <off.json> <on.json> <out.svg>
const fs=require('fs'),path=require('path')
const RAD=180/Math.PI
const r3=x=>Math.round(x*1000)/1000
// Quaternions as [x,y,z,w] (three.js toArray order).
function rotationVector(a,b){
 // b * a^-1, as axis * angle (degrees).
 const [ax,ay,az,aw]=a,[bx,by,bz,bw]=b
 const ix=-ax,iy=-ay,iz=-az,iw=aw
 let x=bw*ix+bx*iw+by*iz-bz*iy,y=bw*iy-bx*iz+by*iw+bz*ix,z=bw*iz+bx*iy-by*ix+bz*iw,w=bw*iw-bx*ix-by*iy-bz*iz
 if(w<0){x=-x;y=-y;z=-z;w=-w}
 const s=Math.hypot(x,y,z)
 if(s<1e-12)return [0,0,0]
 const angle=2*Math.atan2(s,w)*RAD
 return [x/s*angle,y/s*angle,z/s*angle]
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),len=v=>Math.hypot(...v)
const pct=(xs,p)=>{if(!xs.length)return 0;const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))]}
// One part over one shot: a list of per-frame velocity vectors -> speed, accel, jerk and hitches.
function series(vel,{still,moving}){
 const speed=vel.map(len),acc=[],jerk=[]
 for(let i=1;i<vel.length;i++)acc.push(sub(vel[i],vel[i-1]))
 for(let i=1;i<acc.length;i++)jerk.push(len(sub(acc[i],acc[i-1])))
 let hitches=0
 for(let i=1;i<speed.length-1;i++){
  if(speed[i]>speed[i-1]||speed[i]>speed[i+1])continue
  // A local dip to under 20 % of the speed on both sides, moving the same way before and after: it stopped and
  // set off again (a reversal, as at the end of an overshoot, is not a hitch).
  const pick=(a,b)=>{let k=a;for(let j=a;j<b;j++)if(speed[j]>speed[k])k=j;return k}
  const bi=pick(Math.max(0,i-8),i),ai=pick(i+1,Math.min(speed.length,i+9))
  const lo=Math.min(speed[bi],speed[ai])
  const same=vel[bi].reduce((s,v,k)=>s+v*vel[ai][k],0)>0
  if(lo>moving&&speed[i]<.2*lo&&same)hitches++
 }
 return {speed,acc:acc.map(len),jerk,hitches}
}
// rows: [{f, shot, actors:{who:{head,body,paws}}}] in frame order.
function measure(rows){
 const parts={head:{still:.05,moving:.3,unit:'deg'},body:{still:.05,moving:.3,unit:'deg'},paws:{still:.03,moving:.2,unit:'cm'}}
 const out={},trace={}
 const runs=new Map()
 for(let i=0;i<rows.length;i++){
  const r=rows[i]
  for(const [who,m] of Object.entries(r.actors)){
   // A run ends at a cut or where the actor leaves the picture for a frame.
   let key=r.shot+'|'+who,run=runs.get(key)
   if(run&&run.frames.at(-1).f!==r.f-1){runs.set(key+'|'+r.f,run);runs.delete(key);run=null}
   if(!run)runs.set(key,run={who,shot:r.shot,frames:[]})
   run.frames.push({f:r.f,m})
  }
 }
 const acc={}
 for(const {who,frames} of runs.values()){
  const A=acc[who]??={head:{s:[],a:[],j:[],h:0,n:0},body:{s:[],a:[],j:[],h:0,n:0},paws:{s:[],a:[],j:[],h:0,n:0}}
  const T=trace[who]??=[]
  if(frames.length<4)continue
  const vel={head:[],body:[],paws:[[],[]]}
  for(let i=1;i<frames.length;i++){
   const p=frames[i-1].m,q=frames[i].m
   vel.head.push(rotationVector(p.head,q.head));vel.body.push(rotationVector(p.body,q.body))
   for(const k of [0,1])vel.paws[k].push(sub(q.paws[k],p.paws[k]).map(v=>v*100))
   T.push([frames[i].f,r3(len(vel.head.at(-1)))])
  }
  for(const [name,list] of [['head',[vel.head]],['body',[vel.body]],['paws',vel.paws]])for(const v of list){
   const s=series(v,parts[name]),a=A[name]
   a.s.push(...s.speed);a.a.push(...s.acc);a.j.push(...s.jerk);a.h+=s.hitches;a.n+=s.speed.length
  }
 }
 for(const [who,A] of Object.entries(acc)){
  out[who]={}
  for(const [name,a] of Object.entries(A)){
   if(!a.n)continue
   const u=parts[name].unit
   out[who][name]={unit:u,frames:a.n,speedP50:r3(pct(a.s,.5)),speedP95:r3(pct(a.s,.95)),accelP95:r3(pct(a.a,.95)),jerkP95:r3(pct(a.j,.95)),jerkMax:r3(Math.max(0,...a.j)),
    hitches:a.h,hitchesPerMin:r3(a.h/(a.n/30/60)),frozen:r3(a.s.filter(x=>x<parts[name].still/5).length/a.s.length)}
  }
 }
 return {actors:out,trace}
}
async function capture(input,{natural,from=0,to=Infinity,size=[144,256]}={}){
 const {chromium}=require('playwright-core')
 const {compile}=require('../timeline.cjs'),{mix}=require('../mix.cjs')
 const ep=JSON.parse(fs.readFileSync(input,'utf8').replace(/^﻿/,''))
 if(natural!=null)ep.naturalMotion=natural
 const plan=compile(ep),{voices}=mix(ep,path.dirname(path.resolve(input)),plan.count)
 plan.size=size
 const code=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const rows=[],errors=[]
 try{
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.addScriptTag({content:code})
  await page.evaluate(([p,v])=>window.setup(p,v),[plan,voices])
  const first=Math.max(0,Math.round(from*30)),last=Math.min(plan.count,Math.round(to*30))
  for(let f=first;f<last;f++){
   const shot=plan.shots.findIndex(s=>s.end>f)
   const rig=await page.evaluate(i=>{const out={};window.inspectMotion=(who,m)=>{out[who]=m};window.frame(i);window.inspectMotion=undefined;return out},f)
   if(errors.length)throw Error(errors.join(' '))
   rows.push({f,shot,actors:rig})
  }
 }finally{await browser.close()}
 return rows
}
function compareSvg(a,b,labels=['꺼짐','켜짐']){
 const who=[...new Set([...Object.keys(a.trace),...Object.keys(b.trace)])]
 const W=900,H=150,pad=40,all=[a,b].flatMap(r=>Object.values(r.trace).flat())
 const f0=Math.min(...all.map(x=>x[0])),f1=Math.max(...all.map(x=>x[0])),top=Math.max(2,pct(all.map(x=>x[1]),.99))
 const X=f=>pad+(f-f0)/(f1-f0||1)*(W-2*pad),Y=(v,k)=>k*H+H-12-Math.min(v,top)/top*(H-30)
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H*who.length+20}" font-family="sans-serif" font-size="12">`
 who.forEach((w,k)=>{
  svg+=`<text x="${pad}" y="${k*H+14}">${w} 머리 회전 속도 (도/프레임, 0~${r3(top)})</text>`
  for(const [r,c] of [[a,'#9aa3b2'],[b,'#d9534f']]){
   const pts=(r.trace[w]||[]).map(([f,v])=>X(f).toFixed(1)+','+Y(v,k).toFixed(1))
   // Break the line at cuts (gaps in frames).
   let d='',prev=null
   ;(r.trace[w]||[]).forEach(([f],i)=>{d+=(prev==null||f!==prev+1?'M':'L')+pts[i]+' ';prev=f})
   svg+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="1.2"/>`
  }
 })
 svg+=`<text x="${pad}" y="${H*who.length+14}" fill="#9aa3b2">■ ${labels[0]}</text><text x="${pad+80}" y="${H*who.length+14}" fill="#d9534f">■ ${labels[1]}</text></svg>`
 return svg
}
module.exports={measure,rotationVector,series,capture,compareSvg}
if(require.main===module)(async()=>{
 const args=process.argv.slice(2)
 if(args[0]==='--compare'){
  const [a,b,svg]=args.slice(1).map(x=>path.resolve(x))
  const A=JSON.parse(fs.readFileSync(a,'utf8')),B=JSON.parse(fs.readFileSync(b,'utf8'))
  fs.writeFileSync(svg,compareSvg(A,B))
  const table=[]
  for(const w of Object.keys(A.actors))for(const part of Object.keys(A.actors[w]))
   for(const k of ['speedP50','jerkP95','jerkMax','hitchesPerMin','frozen'])table.push({who:w,part,metric:k,off:A.actors[w][part][k],on:B.actors[w]?.[part]?.[k]})
  console.log(JSON.stringify(table))
  return
 }
 const opt=k=>{const i=args.indexOf(k);return i<0?null:args.splice(i,2)[1]}
 const nat=opt('--natural'),from=opt('--from'),to=opt('--to')
 const [input,out]=args
 if(!input||!out)throw Error('node animation/motion-review.cjs <render.json> <out.json> [--natural on|off] [--from s] [--to s]')
 const rows=await capture(path.resolve(input),{natural:nat==null?null:nat==='on',from:from==null?0:+from,to:to==null?Infinity:+to})
 const result={input:path.resolve(input),natural:nat,from,to,frames:rows.length,...measure(rows)}
 fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true})
 fs.writeFileSync(out,JSON.stringify(result,null,1))
 console.log(JSON.stringify(result.actors))
})().catch(e=>{console.error(e);process.exit(1)})
