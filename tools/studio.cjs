const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const at=(...parts)=>path.join(root,...parts)
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const [mode,num,revision]=process.argv.slice(2)
const run=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit'})
function collect(id,rev){
 const folder=at('renders',id+(rev?'-'+rev:'')),dest=at('output',id)
 const queue=[]
 for(const name of [id+'.mp4',id+'_sheet.jpg',id+'_cover.jpg',id+'.srt','업로드.txt']){
  const from=path.join(folder,name),to=path.join(dest,name)
  if(!fs.existsSync(from)){
   if(name.endsWith('.mp4')&&(rev||!fs.existsSync(to)))throw Error('렌더 결과 없음 '+from)
   continue
  }
  if(!fs.statSync(from).size)throw Error(from)
  if(fs.existsSync(to)){
   if(hash(from)!==hash(to))throw Error('완성본과 내용이 달라 중단했습니다. '+to)
  }else queue.push({from,to})
 }
 fs.mkdirSync(dest,{recursive:true})
 for(const {from,to} of queue){
  fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL)
  if(hash(from)!==hash(to))throw Error('복사 검증 실패 '+to)
 }
 console.log(id,'copied',queue.length)
}
if(mode==='collect'&&!num){
 for(const id of Object.keys(read(at('tools','editions.json'))))collect(id)
}else if(/^\d{1,4}$/.test(num)&&+num>0&&(!revision||/^r\d+(-retake)?$|^retake$/.test(revision))){
 const id='ep'+String(+num).padStart(2,'0'),script=at('episodes',id+'.json')
 if(mode==='collect')collect(id,revision)
 else if(mode==='render'&&id==='ep01')run('engine/render.cjs',script,at('renders',id,id+'.mp4'))
 else if(['plan','preview','render'].includes(mode)&&id!=='ep01'){
  if(read(script).episode!==+num)throw Error('회차 번호 불일치')
  run('engine/production/make.cjs',script,...(mode==='render'?[]:['--'+mode]))
 }else throw Error('EP01은 render 명령을 사용하세요.')
}else throw Error('node tools/studio.cjs plan|preview|render|collect 10')
