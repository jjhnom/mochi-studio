// V11.5 furLight: the same pose and exposure under day, sunset and night-monitor light, off and on.
// node tools/v115-demo.cjs v115-<suffix> [--baseline]
//  -> engine/test_out/v115/<name>/ sheet.jpg (full body), faces.jpg (close-ups), turn.mp4 (slow head turn, off | on),
//     review.json (face highlight clipping, pupil contrast, fur edge flicker, render time per frame).
// --baseline also renders the off frames with the engine before V11.5 (cache/backup/before-v115) and compares bytes.
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {chromium}=need('playwright-core'),{compile}=need('./timeline.cjs'),{ffmpeg}=need('./mix.cjs'),esbuild=need('esbuild')
const name=process.argv[2]??'v115-check1',baseline=process.argv.includes('--baseline')
if(!/^v115-[a-z0-9]+$/.test(name))throw Error('Use a fresh v115-<suffix>')
const dir=path.join(engine,'test_out','v115',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
fs.mkdirSync(dir,{recursive:true})
const LIGHT=[['day','office_day','daylight'],['sunset','office_dusk','sunset'],['monitor','office_night','moon']]
// [who, full-body dist/height, close-up dist/height/eyeY]
const CAST=[['mochi',7.4,1.75,4.6,2.0],['bear',9,2.2,5.8,2.55],['kongi',6.2,1.5,4,1.62]]
const W=540,H=960
// Desk beside the actor (screen toward the actor): it lights the face at night and never hides the feet.
const desk=[{type:'desk',x:1.55,z:.35,yaw:-60}]
function shotsFor(on){
 const shots=[],cells=[]
 for(const [who,fd,fh,cd,ch] of CAST)for(const [light,set,preset] of LIGHT)for(const close of [false,true]){
  const i=shots.length
  shots.push({id:'s'+i,start:i*1.5,dur:1.5,set,film:{preset},...(on?{furLight:true}:{}),props:desk,
   camera:{keys:[[0,close?{dist:cd,height:ch,eyeY:ch+.05,focusZ:.4,aperture:.7}:{dist:fd,height:fh,focusZ:.75,aperture:.6}]]},
   actors:[{who,keys:[[0,{pose:'stand',x:0,z:0,turn:14}]]}]})
  cells.push({who,light,close,frame:Math.round((i*1.5+.9)*30)})
 }
 // Slow head turn for flicker: mochi, close-up, each light, 3 s from turn -40 to 40 (yaw of the whole actor).
 const turns=[]
 for(const [light,set,preset] of LIGHT){
  const start=shots.length*1.5+turns.length*3
  shots.push({id:'t'+light,start,dur:3,set,film:{preset},...(on?{furLight:true}:{}),props:desk,
   camera:{keys:[[0,{dist:4.6,height:2.0,eyeY:2.05,focusZ:.4,aperture:.7}]]},
   actors:[{who:'mochi',keys:[[0,{pose:'stand',x:0,z:0,yaw:-40}],[3,{yaw:40}]]}]})
  turns.push({light,from:Math.round(start*30),to:Math.round((start+3)*30)})
 }
 // Shots are laid out back to back; recompute starts so the turn shots follow the cells.
 let t=0;for(const s of shots){s.start=t;t+=s.dur}
 const firstTurn=shots.findIndex(s=>s.id[0]==='t')
 cells.forEach((c,k)=>c.frame=Math.round((shots[k].start+.9)*30))
 turns.forEach((x,k)=>{const s=shots[firstTurn+k];x.from=Math.round(s.start*30);x.to=Math.round((s.start+s.dur)*30)-1})
 return {plan:compile({fps:30,size:[W,H],design:'v4',cinema:true,shots}),cells,turns}
}
function bundle(dirEngine){
 return esbuild.buildSync({entryPoints:[path.join(dirEngine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'},nodePaths:[path.join(engine,'node_modules')]}).outputFiles[0].text
}
// Engine as it was before V11.5: a scratch copy of the sources with the backed-up files put back.
function oldEngine(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'v115-base-'))
 const skip=new Set(['node_modules','test_out'])
 const copy=(a,b)=>{fs.mkdirSync(b,{recursive:true});for(const e of fs.readdirSync(a,{withFileTypes:true})){if(skip.has(e.name))continue;const s=path.join(a,e.name),d=path.join(b,e.name);e.isDirectory()?copy(s,d):fs.copyFileSync(s,d)}}
 copy(engine,path.join(tmp,'engine'))
 fs.cpSync(path.join(root,'assets'),path.join(tmp,'assets'),{recursive:true})
 const back=path.join(root,'cache','backup','before-v115')
 const put=(a,b)=>{for(const e of fs.readdirSync(a,{withFileTypes:true})){const s=path.join(a,e.name),d=path.join(b,e.name);e.isDirectory()?put(s,d):fs.copyFileSync(s,d)}}
 put(back,path.join(tmp,'engine'))
 fs.rmSync(path.join(tmp,'engine','lighting.js'))
 return {src:bundle(path.join(tmp,'engine')),tmp}
}
// Decode a JPEG into RGB bytes with ffmpeg.
function rgb(jpg){return execFileSync(ffmpeg,['-v','error','-i','pipe:0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{input:jpg,maxBuffer:64<<20})}
const L=(b,i)=>.2126*b[i]+.7152*b[i+1]+.0722*b[i+2]
function faceBox(a){
 const xs=[a.cheeks[0].x,a.cheeks[1].x,a.nose.x,a.eye.x],ys=[a.eye.y,a.mouth.y,a.nose.y]
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),pad=(x1-x0)*.08
 return [Math.max(0,(x0-pad)*W)|0,Math.max(0,(y0-(y1-y0)*.9)*H)|0,Math.min(W-1,(x1+pad)*W)|0,Math.min(H-1,(y1+(y1-y0)*.35)*H)|0]
}
function measure(buf,a){
 const [x0,y0,x1,y1]=faceBox(a)
 let n=0,clip=0,sum=0
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=3*(y*W+x);n++;sum+=L(buf,i);if(Math.max(buf[i],buf[i+1],buf[i+2])>=250)clip++}
 // Pupil: darkest 3x3 mean within 4 px of the eye point; surround: mean of a ring 0.9-1.3 eye-to-nose distances.
 const ex=a.eye.x*W,ey=a.eye.y*H,r=Math.hypot((a.nose.x-a.eye.x)*W,(a.nose.y-a.eye.y)*H)
 let pupil=255
 for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
  let s=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)s+=L(buf,3*((Math.round(ey)+dy+j)*W+Math.round(ex)+dx+k))
  pupil=Math.min(pupil,s/9)
 }
 let ring=0,m=0
 for(let q=0;q<64;q++){const t=q/64*2*Math.PI;for(const f of [.9,1.1,1.3]){const x=Math.round(ex+Math.cos(t)*r*f),y=Math.round(ey+Math.sin(t)*r*f);if(x>=0&&x<W&&y>=0&&y<H){ring+=L(buf,3*(y*W+x));m++}}}
 ring/=m
 return {box:[x0,y0,x1,y1],clipped:+(clip/n).toFixed(4),faceMean:+(sum/n).toFixed(1),pupil:+pupil.toFixed(1),surround:+ring.toFixed(1),contrast:+((ring-pupil)/(ring+pupil)).toFixed(3)}
}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const src=bundle(engine),out={name,size:[W,H],device:os.cpus()[0].model,cells:[],turns:[],cost:{}}
 try{
  async function open(source,on){
   const page=await browser.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await page.addScriptTag({content:source})
   const job=shotsFor(on)
   const t0=Date.now()
   await page.evaluate(p=>{window.inspectLens=x=>window.lens=x;return window.setup(p,[])},job.plan)
   const prep=Date.now()-t0
   const shot=async f=>{const r=await page.evaluate(f=>{window.lens=null;const t=performance.now();const jpg=window.frame(f);return {jpg,ms:performance.now()-t,lens:window.lens}},f);if(errors.length)throw Error(errors.join(' ').slice(0,800));return {...r,jpg:Buffer.from(r.jpg,'base64')}}
   return {page,job,prep,shot}
  }
  const runs={}
  for(const on of [false,true]){
   const r=await open(src,on),tag=on?'on':'off'
   runs[tag]=r
   for(const c of r.job.cells){
    const {jpg,lens}=await r.shot(c.frame)
    fs.writeFileSync(path.join(dir,`${c.who}-${c.light}-${c.close?'close':'full'}-${tag}.jpg`),jpg)
    const a=lens?.actors?.[0]
    out.cells.push({who:c.who,light:c.light,close:c.close,furLight:on,frame:c.frame,...(c.close&&a&&!a.back?measure(rgb(jpg),a):{})})
   }
   // Head turn: every frame, kept for the video and the flicker measure (second difference inside the head box).
   for(const x of r.job.turns){
    const frames=[],boxes=[]
    for(let f=x.from;f<=x.to;f++){
     const {jpg,lens}=await r.shot(f)
     fs.writeFileSync(path.join(dir,`turn-${x.light}-${tag}-${String(f-x.from).padStart(3,'0')}.jpg`),jpg)
     frames.push(rgb(jpg));boxes.push(lens?.actors?.[0])
    }
    const res=[]
    for(let k=1;k<frames.length-1;k++){
     const a=boxes[k];if(!a)continue
     const [x0,y0,x1,y1]=faceBox(a),w=x1-x0
     // Widen to the whole head with ears: fur edges are where flicker shows.
     const X0=Math.max(0,x0-w*.4|0),X1=Math.min(W-1,x1+w*.4|0),Y0=Math.max(0,y0-w*1.2|0),Y1=Math.min(H-1,y1+w*.2|0)
     let s=0,n=0
     for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const i=3*(y*W+x);s+=Math.abs(L(frames[k],i)-.5*(L(frames[k-1],i)+L(frames[k+1],i)));n++}
     res.push(s/n)
    }
    out.turns.push({light:x.light,furLight:on,frames:frames.length,flickerMean:+(res.reduce((a,b)=>a+b,0)/res.length).toFixed(3),flickerP95:+[...res].sort((a,b)=>a-b)[Math.floor(res.length*.95)].toFixed(3)})
   }
  }
  // Render cost: the same 45 frames (sunset head turn) three times each, after preparation, off and on alternately.
  const seg=runs.off.job.turns[1],times={off:[],on:[]}
  for(let rep=0;rep<3;rep++)for(const tag of ['off','on']){
   const ms=[];for(let f=seg.from;f<seg.from+45;f++)ms.push((await runs[tag].shot(f)).ms)
   times[tag].push(ms)
  }
  for(const tag of ['off','on']){
   const all=times[tag].flat()
   out.cost[tag]={prepMs:runs[tag].prep,medianMsPerFrame:+median(all).toFixed(1),runs:times[tag].map(r=>+median(r).toFixed(1)),slowestMs:+Math.max(...all).toFixed(1),p95Ms:+[...all].sort((a,b)=>a-b)[Math.floor(all.length*.95)].toFixed(1)}
  }
  if(baseline){
   const {src:old,tmp}=oldEngine()
   const r=await open(old,false),same=[]
   for(const c of r.job.cells){
    const a=(await r.shot(c.frame)).jpg,b=fs.readFileSync(path.join(dir,`${c.who}-${c.light}-${c.close?'close':'full'}-off.jpg`))
    same.push(a.equals(b))
   }
   out.baseline={frames:same.length,identical:same.filter(Boolean).length}
   fs.rmSync(tmp,{recursive:true,force:true})
  }
  // Sheets: rows = actor x (off, on), columns = day, sunset, monitor.
  const font=path.join(process.env.WINDIR,'Fonts','malgun.ttf').replace(/\\/g,'/').replace(':','\\:')
  const sheet=(close,file)=>{
   const items=[]
   for(const [who] of CAST)for(const tag of ['off','on'])for(const [light] of LIGHT)items.push({f:path.join(dir,`${who}-${light}-${close?'close':'full'}-${tag}.jpg`),label:`${who} ${light} ${tag}`})
   const inputs=items.flatMap(x=>['-i',x.f])
   const f=items.map((x,k)=>`[${k}]drawbox=y=0:w=iw:h=40:color=black@0.55:t=fill,drawtext=fontfile='${font}':text='${x.label}':fontsize=24:fontcolor=white:x=10:y=8[v${k}]`).join(';')+';'+items.map((_,k)=>`[v${k}]`).join('')+`xstack=inputs=${items.length}:layout=`+items.map((_,k)=>`${(k%3)*W}_${Math.floor(k/3)*H}`).join('|')+',scale=iw/3:-1'
   execFileSync(ffmpeg,['-v','error','-y',...inputs,'-filter_complex',f,'-q:v','3',path.join(dir,file)])
  }
  sheet(false,'sheet.jpg');sheet(true,'faces.jpg')
  // Head-turn video: off left, on right; the three lights one after another.
  const parts=[]
  for(const [light] of LIGHT){
   const p=path.join(dir,`turn-${light}.mp4`)
   execFileSync(ffmpeg,['-v','error','-y','-framerate','30','-i',path.join(dir,`turn-${light}-off-%03d.jpg`),'-framerate','30','-i',path.join(dir,`turn-${light}-on-%03d.jpg`),
    '-filter_complex',`[0][1]hstack,drawtext=fontfile='${font}':text='${light}   off | furLight':fontsize=26:fontcolor=white:box=1:boxcolor=black@0.5:x=12:y=12,format=yuv420p`,'-c:v','libx264','-crf','18',p])
   parts.push(p)
  }
  fs.writeFileSync(path.join(dir,'list.txt'),parts.map(p=>`file '${p.replace(/\\/g,'/')}'`).join('\n'))
  execFileSync(ffmpeg,['-v','error','-y','-f','concat','-safe','0','-i',path.join(dir,'list.txt'),'-c','copy',path.join(dir,'turn.mp4')])
  for(const f of fs.readdirSync(dir))if(/^turn-.*-\d{3}\.jpg$/.test(f)||/^turn-[a-z]+\.mp4$/.test(f)||f==='list.txt')fs.rmSync(path.join(dir,f))
  fs.writeFileSync(path.join(dir,'review.json'),JSON.stringify(out,null,1))
  console.log(dir)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
