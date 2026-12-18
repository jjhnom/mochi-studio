const {articulate}=require('./korean.cjs')
const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {envelope}=require('./motion.cjs')
const ffmpeg=process.env.FFMPEG_PATH||require('@ffmpeg-installer/ffmpeg').path
function mix(ep,dir,count){
 const length=count*3200
 const out=new Float32Array(length),duck=new Float32Array(count)
 const cache=new Map()
 function track(c,t){
  if(!Number.isFinite(t)||t<0||t>=count/30||!Number.isFinite(c.gain??1))throw Error('Invalid clip timing or gain: '+c.file)
  const file=path.resolve(dir,c.file)
  if(!fs.statSync(file).isFile())throw Error('Audio file required: '+file)
  if(!cache.has(file)){
   const raw=execFileSync(ffmpeg,['-nostdin','-v','error','-i',file,'-t',String(count/30),'-vn','-f','f32le','-ar','48000','-ac','2','pipe:1'],{maxBuffer:length*4+65536})
   if(!raw.length)throw Error('Empty audio: '+file)
   cache.set(file,new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)))
  }
  const offset=Math.round(t*48000)*2
  return {offset,data:cache.get(file).subarray(0,length-offset)}
 }
 // A reaction can outlast the audio clip, but only inside the same scene.
 const sceneCuts=(ep.shots??[]).filter((shot,i,shots)=>i>0&&
  (shot.scene!==shots[i-1].scene||shot.set!==shots[i-1].set)).map(shot=>Math.round(shot.start*30))
 const voices=(ep.voices||[]).map(c=>{
  if(!c.who||c.caption!=null&&typeof c.caption!=='string')throw Error('Invalid voice '+c.file)
  const {data,offset}=track(c,c.start),first=Math.floor(offset/3200)
  const aligned=new Float32Array(offset%3200+data.length)
  for(let i=0;i<data.length;i++)out[offset+i]+=aligned[offset%3200+i]=data[i]*(c.gain??1)
  const levels=envelope(aligned)
  for(let i=0;i<levels.length;i++)if(levels[i]!=null){
   for(let j=-3;j<=9;j++){
    const f=i+first+j
    if(f>=0&&f<count)duck[f]=Math.max(duck[f],j<0?1+j/4:1-j/10)
   }
  }
  const sceneEnd=sceneCuts.find(cut=>cut>first)??count
  return {sceneEnd,mouth:articulate(c,levels,(offset%3200)/96000),lip:c.lip!==false&&!c.inner,who:c.who,caption:c.caption,start:c.start,levels,first}
 })
 for(const c of ep.sfx||[]){
  const {data,offset}=track(c,c.t)
  const pan=c.pan??0
  if(!Number.isFinite(pan)||Math.abs(pan)>1)throw Error('Invalid sound pan')
  const gains=[Math.sqrt(1-pan),Math.sqrt(1+pan)]
  for(let i=0;i<data.length;i++)out[offset+i]+=data[i]*(c.gain??1)*gains[i%2]
 }
 for(const bed of [ep.music,ep.ambience].filter(Boolean)){
  const c=typeof bed==='string'?{file:bed}:bed
  const {data,offset}=track(c,0)
  for(let i=offset;i<out.length;i+=2){
   const f=Math.floor(i/3200),u=(i%3200)/3200
   const fade=Math.min(1,(length-i)/12000)
   const gain=(c.gain??.24)*fade*(1-.76*(duck[f]*(1-u)+(duck[f+1]??0)*u))
   out[i]+=data[i%data.length]*gain;out[i+1]+=data[i%data.length+1]*gain
  }
 }
 if(ep.version===8){
  const local=path.resolve(__dirname,'../.venv/Scripts/python.exe')
  const pcm=execFileSync(process.env.MOCHI_PYTHON||(fs.existsSync(local)?local:'python'),[path.join(__dirname,'production/dsp8.py')],{input:Buffer.from(out.buffer),maxBuffer:out.byteLength+65536})
  return {pcm,voices,duck}
 }
 let peak=0
 for(const x of out)peak=Math.max(peak,Math.abs(x))
 if(peak>.94)for(let i=0;i<out.length;i++)out[i]*=.94/peak
 return {pcm:Buffer.from(out.buffer),voices,duck}
}
module.exports={mix,ffmpeg}
