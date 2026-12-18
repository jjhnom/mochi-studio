// V10 demo: one general script through the normal production path (make.cjs), with and without "studioVersion": 10,
// into a test folder only (default engine/test_out/v101), then a side-by-side comparison. Never touches renders/,
// output/ or episodes/.
//   node tools/v10-demo.cjs [script.json] [--root 폴더]   (default docs/V10-예시대본.json)
// A finished result is reused only when its manifest (done.json) matches the input script, the render settings and
// the engine sources, and its review passed. Anything else goes to a new folder (new-r2, ...), never over old files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const args=process.argv.slice(2),at=args.indexOf('--root')
const out=path.resolve(at>=0?args[at+1]:path.join(root,'engine','test_out','v101'))
const {ffmpeg}=require(path.join(root,'engine','mix.cjs'))
const src=path.resolve(args.find((a,i)=>!a.startsWith('--')&&(at<0||i!==at+1))??path.join(root,'docs','V10-예시대본.json'))
const script=JSON.parse(fs.readFileSync(src,'utf8').replace(/^\uFEFF/,''))
if(script.studioVersion!==10)throw Error('예시 대본에 "studioVersion": 10이 필요합니다.')
const name='ep'+String(script.episode).padStart(2,'0')
const {studioVersion,...legacy}=script
const hash=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex').slice(0,16)
// Engine sources that decide the picture and the review: any change makes old results stale.
function engineHash(){
 const files=[]
 const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){
  const f=path.join(d,e.name)
  if(e.isDirectory()){if(!['node_modules','test_out','.venv','__pycache__'].includes(e.name))walk(f)}
  else if(/\.(c?js|json|py)$/.test(e.name)&&!/\.test\.c?js$/.test(e.name)&&e.name!=='package-lock.json')files.push(f)
 }}
 walk(path.join(root,'engine'))
 return hash(files.sort().map(f=>path.relative(root,f)+':'+hash(fs.readFileSync(f))).join('\n'))
}
const settings={make:['--out'],size:[1080,1920],fps:30,engine:engineHash()}
fs.mkdirSync(out,{recursive:true})
const make=(file,dir)=>execFileSync(process.execPath,[path.join(root,'engine','production','make.cjs'),file,'--out',dir],{cwd:root,stdio:'inherit'})
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
function passed(dir,kind){
 if(kind==='previous')return fs.existsSync(path.join(dir,'review.json'))
 const review=read(path.join(dir,'review.json'))
 return !!review.studio10&&Object.values(review.studio10.checks).every(v=>v!==false)
}
const results={}
for(const [kind,input] of [['new',script],['previous',legacy]]){
 const want={input:hash(input),settings}
 let dir=path.join(out,kind),reuse=false
 for(let i=2;fs.existsSync(dir);i++){
  const done=path.join(dir,'done.json')
  if(fs.existsSync(done)&&JSON.stringify(read(done).key)===JSON.stringify(want)&&fs.existsSync(path.join(dir,name+'.mp4'))){reuse=true;break}
  dir=path.join(out,kind+'-r'+i)
 }
 if(reuse)console.log(kind,'reusing',dir)
 else{
  // The snapshot goes next to the result it belongs to, only when that result is being made.
  fs.mkdirSync(dir,{recursive:true})
  const file=path.join(dir,'input.json')
  fs.writeFileSync(file,JSON.stringify(input,null,2))
  make(file,dir)
  if(!passed(dir,kind))throw Error(kind+' review failed: '+dir)
  fs.writeFileSync(path.join(dir,'done.json'),JSON.stringify({key:want,source:path.relative(root,src),at:new Date().toISOString()},null,2))
 }
 results[kind]=dir
}
// Left: the previous general-script direction. Right: V10. Audio from V10.
const label=(i,text)=>'['+i+':v]scale=540:960,drawtext=fontfile=arial.ttf:text='+text+':x=24:y=28:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=12[v'+i+']'
const both=['previous','new'].map(k=>path.join(results[k],name+'.mp4'))
const compare=path.join(out,'compare-'+path.basename(results.new)+'.mp4')
execFileSync(ffmpeg,['-loglevel','error','-y','-i',both[0],'-i',both[1],'-filter_complex',label(0,'V9.8 general')+';'+label(1,'V10')+';[v0][v1]hstack=inputs=2:shortest=1[v]',
 '-map','[v]','-map','1:a','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',compare],{cwd:path.join(process.env.WINDIR??'C:\\Windows','Fonts')})
console.log('V10 demo',both[1],compare)
