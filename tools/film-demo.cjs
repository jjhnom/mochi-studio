const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const {compile}=need('./timeline.cjs'),{mix,ffmpeg}=need('./mix.cjs')
const file=n=>path.join(engine,'test_out','film',n)
const preview=process.argv.includes('--preview')
const picks=[47,113,181,246,329,355,410,449]
function build(){
 const src=path.join(engine,'test_out','acting','acting.json')
 if(!fs.existsSync(src))execFileSync(process.execPath,[path.join(__dirname,'acting-demo.cjs'),'--preview'],{stdio:'inherit'})
 const base=require(src)
 const ep={...base,film:true,fabric:true,interactions:[],shots:[]}
 for(const clip of [...ep.voices,ep.music])clip.file='../acting/'+clip.file
 const cast=(who,x,z,yaw,emotion,beats=[],turn=0)=>({who,emotion,beats,keys:[[0,{pose:'stand',turn,x,z,yaw}]]})
 const beat=(at,emotion,blend=.55,intensity=1)=>({at,emotion,blend,intensity})
 const camera=(x,z,y,d,orbit,aperture=1.26)=>({x,z,height:y,dist:d,eyeY:y+.09,orbit,aperture,exposure:1.03})
 function add(id,start,dur,set,actors,a,b,film=true,director){
  ep.shots.push({id,start,dur,set,film,actors,camera:{keys:[[0,a],[dur,b]],director},environment:{staff:false}})
 }
 add('call',0,5,'atrium_day',[
  cast('bear',-1.08,-1.45,31,'설렘',[beat(0,'설렘',.5,.29)]),
  cast('mochi',.69,1.12,-14,'기쁨',[beat(.76,'당황',.31,.83),beat(1.88,'불안'),beat(4.13,'실망',.61,.71)],-8)
 ],camera(-.12,0,1.7,10.05,0,1.54),camera(-.12,0,1.74,9.43,1,1.54),{preset:'daylight',windowLight:.75,pullTime:.66})
 add('news',5,2.1,'atrium_day',[cast('bear',0,0,18,'설렘',[beat(.48,'기쁨',.68,.58)])],
  camera(.03,0,2.26,7.33,4),camera(.04,0,2.3,6.8,8),{preset:'daylight',side:1})
 add('wish',7.1,2.4,'office_dusk',[cast('bear',-.95,0,35,'기쁨',[beat(.07,'행복',.63,.68)]),cast('mochi',.98,0,-45,'당황',[beat(.35,'안도')])],
  camera(-.06,0,1.76,11.35,-5,.65),camera(-.05,0,1.74,10.68,0,.65),{preset:'sunset',autoFocus:false,windowLight:.44})
 add('thanks',9.5,3.1,'office_dusk',[cast('mochi',0,0,-14,'안도',[beat(0,'감동',.59)])],
  camera(-.05,0,1.84,5.89,-8),camera(-.04,0,1.84,5.16,-5),{preset:'sunset',rim:.83,windowLight:.39})
 add('goodnight',12.6,2.9,'snow_square',[cast('mochi',0,0,-6,'감동',[beat(.27,'행복',.98,.88),beat(1.89,null,1.64)])],
  camera(.01,0,1.53,5.8,-10),camera(.04,0,1.71,9.4,5),{preset:'moon',side:1})
 ep.shots.at(-1).environment.puffer=true
 return ep
}
async function run(){
 fs.mkdirSync(path.dirname(file('film.json')),{recursive:true})
 const ep=build(),before={...ep,film:false,shots:ep.shots.map(s=>({...s,film:false}))}
 for(const [name,script] of [['film',ep],['previous',before]])fs.writeFileSync(file(name+'.json'),JSON.stringify(script,null,2))
 const plan=compile(ep),{voices}=mix(ep,path.dirname(file('film.json')),plan.count)
 if(preview)plan.size=[540,960]
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(engine,'episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  const draw=f=>page.evaluate(f=>{window.info=null;return {jpg:window.frame(f),info:window.info}},f)
  const images=[],frames=[]
  const dialogue=plan.shots[0],from=Math.floor(ep.voices[1].start*30)
  const to=Math.ceil((ep.voices[1].start+ep.shots[0].film.pullTime)*30)
  // Request both eye probes at the endpoints as well. Frame mode leaves camera keys untouched.
  dialogue.director.check=dialogue.players.map(a=>a.who)
  await page.evaluate(([p,a])=>{window.inspectCamera=x=>window.info=x;return window.setup(p,a)},[plan,voices])
  const sweep=Array.from({length:to-from+1},(_,i)=>from+i)
  for(const f of [...new Set([...picks,...sweep])].sort((a,b)=>a-b)){
   const {jpg,info}=await draw(f)
   if(errors.length)throw Error(errors.join(' ').slice(0,1000))
   const shot=plan.shots.find(s=>s.end>f)
   frames.push({f,shot:shot.id,...info})
   if(picks.includes(f))images.push(Buffer.from(jpg,'base64'))
  }
  for(const row of [...frames].reverse())if(picks.includes(row.f))row.same=images[picks.indexOf(row.f)].equals(Buffer.from((await draw(row.f)).jpg,'base64'))
  const pull=frames.filter(r=>sweep.includes(r.f))
  const checks={
   seek:frames.filter(x=>x.same===true).length===picks.length,
   eyes:pull.length===sweep.length&&pull.every(x=>x.samples?.length===2&&x.samples.every(a=>a.inside&&a.blocked===false)),
   smooth:pull.every((x,i)=>!i||x.depth<=pull[i-1].depth),
   ends:pull[0].depth===pull[0].samples?.[0].depth&&pull.at(-1).depth===pull.at(-1).samples?.[1].depth
  }
  fs.writeFileSync(file(preview?'preview.json':'review.json'),JSON.stringify({frames,total:plan.count,checks},null,2))
  execFileSync(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-vf','scale=360:640,tile=4x2:padding=4','-frames:v','1','-q:v','2',file(preview?'preview.jpg':'film_sheet.jpg')],{input:Buffer.concat(images)})
  if(!Object.values(checks).every(Boolean))throw Error('Film checks failed '+JSON.stringify(checks))
 }finally{await b.close()}
 if(preview||process.argv.includes('--review'))return
 for(const name of ['film','previous'])execFileSync(process.execPath,[path.join(engine,'render.cjs'),file(name+'.json'),file(name+'.mp4')],{stdio:'inherit'})
 const label=(i,text)=>'['+i+':v]scale=720:1280,drawtext=fontfile=arial.ttf:text='+text+':x=30:y=35:fontsize=40:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=14[v'+i+']'
 const vf=label(0,'V9.7')+';'+label(1,'V9.8')+';[v0][v1]hstack=inputs=2[v]'
 execFileSync(ffmpeg,['-loglevel','error','-y','-i',file('previous.mp4'),'-i',file('film.mp4'),'-filter_complex',vf,'-map','[v]','-map','1:a','-c:a','copy','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',file('compare.mp4')],{cwd:path.join(process.env.WINDIR,'Fonts')})
}
run().catch(e=>{console.error(e);process.exitCode=1})