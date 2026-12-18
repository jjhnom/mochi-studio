import * as MP4 from 'mp4-muxer'
import {backdropReady,createStage,defaults,sample} from './stage'
import {Muxer,ArrayBufferTarget} from 'webm-muxer'
import call from '../assets/audio/call.wav'
const $=id=>document.getElementById(id),status=s=>$('status').textContent=s,canvas=$('screen')
const draw=createStage(canvas),audio=new AudioContext({sampleRate:48000})
const base={...defaults,clip:call,name:'강곰돌 부장 · 김 대리! 잠깐만.'}
let p=structuredClone(base),pos=0,playing=false,busy=false,src,until,buf,history=[],preview=432,raf
const specs=[['이동 거리',0,4,.005],['몸 방향',-75,75,1],['고개 회전',-70,70,1],['귀 젖히기',0,1,.01],['놀란 표정',0,1,.01],['카메라 거리',2.3,9,.01],['카메라 높이',.7,2.9,.01],['좌우 시선',-1,1,.01],['입꼬리',-1,1,.01],['상하 시선',-1,1,.01]]
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
function remember(){history.push(structuredClone(p));if(history.length>35)history.shift()}
function stop(){playing=false;cancelAnimationFrame(raf);if(src){src.stop();src=null}$('play').textContent='▶ 재생'}
function at(){return p.keys.findIndex(k=>Math.abs(k[0]-pos)<.0001)}
function markers(){
 $('keys').replaceChildren()
 p.keys.forEach((k,i)=>{let b=document.createElement('button');b.className='key';b.title=k[0].toFixed(2)+'초';b.style.left=k[0]/p.duration*100+'%';b.onclick=()=>seek(k[0]);$('keys').append(b)})
 $('duration').value=p.duration;$('voice').value=p.voice;$('cue').textContent=p.name
 $('vo').style.left=p.voice/p.duration*100+'%';$('vo').style.width=Math.min(buf.duration,p.duration-p.voice)/p.duration*100+'%'
}
function tab(id){
 const style=id==='look'
 for(const name of ['moves','face','look'])$(name).setAttribute('aria-pressed',String(name===id))
 $('controls').hidden=style;$('stylePane').hidden=!style;$('keybuttons').classList.toggle('inactive',style)
 inputs.forEach((el,i)=>el.parentElement.hidden=([3,4,7,8,9].includes(i))!==(id==='face'))
 status(style?'겉털과 노을빛은 전체 영상에 적용돼.':id==='face'?'입꼬리를 왼쪽으로 내리면 걱정스러운 표정, 오른쪽으로 올리면 웃는 표정이 돼.':'슬라이더를 움직이면 그 시점에 키프레임이 생겨.')
}
for(const name of ['moves','face','look'])$(name).onclick=()=>tab(name)
for(const name of ['warmth','fluff']){
 const slider=$(name)
 let start=true
 slider.oninput=()=>{stop();if(start)remember();start=false;p[name]=+slider.value;render()}
 slider.onchange=()=>start=true
}
function render(){
 for(const name of ['warmth','fluff']){
 const el=$(name);el.value=p[name];el.nextElementSibling.textContent=Math.round(p[name]*100)+'%'
 }
 draw(pos,p,preview)
 $('cursor').style.left=pos/p.duration*100+'%'
 $('stamp').textContent=pos.toFixed(2)+' s'
 $('counter').textContent=pos.toFixed(2)+' / '+p.duration.toFixed(2)+' s'
 const vals=sample(p.keys,pos)
 inputs.forEach((el,i)=>{el.value=vals[i+1];el.nextSibling.textContent=(+el.value).toFixed(specs[i][3]===1?0:2)})
 let n=at();Array.from($('keys').children).forEach((b,i)=>b.classList.toggle('active',n===i))
 $('edit').disabled=n>=0;$('del').disabled=n<0||p.keys.length<2;$('undo').disabled=!history.length
}
function seek(t){stop();pos=clamp(t,0,p.duration);render()}
function ensure(){
 if(at()<0){const k=sample(p.keys,pos);k[0]=pos;p.keys.push(k);p.keys.sort((a,b)=>a[0]-b[0]);markers()}
 return p.keys[at()]
}
const inputs=specs.map(([title,min,max,step],i)=>{
 const r=document.createElement('label');r.className='param';r.innerHTML='<span>'+title+'</span><input type="range"><output></output>'
 const el=r.querySelector('input');Object.assign(el,{min,max,step})
 let pending=true;el.oninput=()=>{stop();if(pending)remember();pending=false;ensure()[i+1]=Number(el.value);render()}
 el.onchange=()=>pending=true;$('controls').append(r);return el})
tab('moves')
$('edit').onclick=()=>{stop();remember();ensure();render()}
$('del').onclick=()=>{stop();remember();p.keys.splice(at(),1);markers();render()}
$('duration').onchange=e=>{stop();remember();let d=clamp(+e.target.value,1,60),r=d/p.duration;p.keys.forEach(k=>k[0]*=r);p.voice=Math.min(d,p.voice*r);pos*=r;p.keys.at(-1)[0]=Math.min(d,p.keys.at(-1)[0]);p.duration=d;markers();render();status('전체 동작과 음성 시작 위치를 길이에 맞춰 조정했어.')}
$('voice').onchange=e=>{stop();remember();p.voice=clamp(+e.target.value,0,p.duration);markers();render()}
$('back').onclick=()=>seek(pos-1/30);$('next').onclick=()=>seek(pos+1/30)
async function play(){
 if(playing){stop();return}
 if(pos>=p.duration-.001)pos=0
 await audio.resume()
 playing=true;$('play').textContent='Ⅱ 정지'
 until=audio.currentTime+p.duration-pos
 if(pos<p.voice+buf.duration){src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start(audio.currentTime+Math.max(0,p.voice-pos),Math.max(0,pos-p.voice))}
 function step(){if(!playing)return;pos=clamp(p.duration-until+audio.currentTime,0,p.duration);render();if(pos>=p.duration)stop();else raf=requestAnimationFrame(step)}
 step()
}
$('play').onclick=play
window.onkeydown=e=>{if(busy||/INPUT|SELECT/.test(e.target.tagName))return;if(e.code==='Space'){e.preventDefault();play()}}
function scrub(e){const r=$('rail').getBoundingClientRect();seek(Math.round((e.clientX-r.left)/r.width*p.duration*30)/30)}
$('rail').onpointerdown=e=>{if(e.target.tagName==='BUTTON')return;$('rail').setPointerCapture(e.pointerId);scrub(e)}
$('rail').onpointermove=e=>{if($('rail').hasPointerCapture(e.pointerId))scrub(e)}
function download(file,name){let a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('save').onclick=()=>download(new Blob([JSON.stringify(p)],{type:'application/json'}),'mochi-v3.json')
function lock(on){busy=on;document.querySelector('main').inert=on;document.querySelector('header').inert=on}
async function apply(q,save=true){
 stop();lock(true)
 try{
 // V1/V2 stored seven channels, V3 adds three independent face tracks.
 if(q&&Array.isArray(q.keys)){
 q={...q,fluff:q.fluff??defaults.fluff,warmth:q.warmth??defaults.warmth,keys:q.keys.map(k=>Array.isArray(k)&&k.length===8?[...k,0,.32-.7*k[5],0]:k)}
 }
 if(!q||!Number.isFinite(q.fluff)||q.fluff<0||q.fluff>1.6||!Number.isFinite(q.warmth)||q.warmth<0||q.warmth>1.2||!Number.isFinite(q.duration)||q.duration<1||q.duration>60||!Number.isFinite(q.voice)||q.voice<0||q.voice>q.duration||!Array.isArray(q.keys)||!q.keys.length||!q.keys.every((k,i)=>Array.isArray(k)&&k.length===specs.length+1&&k.every(Number.isFinite)&&k[0]>=0&&k[0]<=q.duration&&(!i||k[0]>q.keys[i-1][0])&&specs.every((s,j)=>k[j+1]>=s[1]&&k[j+1]<=s[2]))||!/^data:audio\//.test(q.clip))throw Error('올바른 장면 파일이 아니야.')
 let next=q.clip===p.clip&&buf?buf:await audio.decodeAudioData(await (await fetch(q.clip)).arrayBuffer())
 if(save)remember();p=structuredClone(q);buf=next;markers();seek(0);status('슬라이더를 움직이면 그 시점에 키프레임이 생겨.')
 }catch(e){status('불러오기 실패 · '+e.message)}finally{lock(false)}
}
$('reset').onclick=()=>apply(base);$('undo').onclick=()=>apply(history.pop(),false)
$('load').onchange=async e=>{try{await apply(JSON.parse(await e.target.files[0].text()))}catch{status('JSON 파일을 확인해 줘.')}e.target.value=''}
$('voicefile').onchange=e=>{let file=e.target.files[0];if(!file)return;const r=new FileReader();r.onload=()=>apply({...p,name:file.name,clip:r.result});r.readAsDataURL(file);e.target.value=''}
async function encode(width,mp4){
 stop();lock(true)
 let v,a,err
 try{
 const target=mp4?new MP4.ArrayBufferTarget():new ArrayBufferTarget(),mux=mp4?new MP4.Muxer({target,video:{codec:"avc",width,height:width*16/9,frameRate:30},audio:{codec:"aac",numberOfChannels:1,sampleRate:48000},fastStart:"in-memory",firstTimestampBehavior:"offset"}):new Muxer({target,video:{codec:'V_VP8',width,height:width*16/9,frameRate:30},audio:{codec:'A_OPUS',numberOfChannels:1,sampleRate:48000},firstTimestampBehavior:'offset'})
 const error=e=>err=e
 v=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error});v.configure({codec:mp4?'avc1.420028':'vp8',width,height:width*16/9,bitrate:width*9500,framerate:30,latencyMode:'realtime'})
 a=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error});a.configure({codec:mp4?'mp4a.40.2':'opus',sampleRate:48000,numberOfChannels:1,bitrate:96000})
 const len=Math.round(p.duration*30),pcm=new Float32Array(len*1600),offset=Math.round(p.voice*48000)
 for(let ch=0;ch<buf.numberOfChannels;ch++){let d=buf.getChannelData(ch);for(let j=0;j<Math.min(d.length,pcm.length-offset);j++)pcm[offset+j]+=d[j]/buf.numberOfChannels}
 for(let i=0;i<len;i++){
 if(err)throw err
 if(!(i%3)){status('영상 제작 중 · '+(i+1)+' / '+len+' 프레임');await new Promise(r=>setTimeout(r,0))}
 draw(i/30,p,width)
 const timestamp=Math.round(i*1e6/30)
 let frame=new VideoFrame(canvas,{timestamp,duration:33333})
 v.encode(frame,{keyFrame:i%60===0});frame.close()
 let samples=new AudioData({format:'f32',sampleRate:48000,numberOfChannels:1,numberOfFrames:1600,timestamp,data:pcm.subarray(i*1600,(i+1)*1600)})
 a.encode(samples);samples.close()
 if(v.encodeQueueSize>5)await v.flush()
 }
 await Promise.all([v.flush(),a.flush()]);if(err)throw err;mux.finalize();status('영상 제작 완료 · '+len+' 프레임')
 return new Blob([target.buffer],{type:mp4?'video/mp4':'video/webm'})
 }finally{if(v?.state==='configured')v.close();if(a?.state==='configured')a.close();lock(false);render()}
}
$('export').onclick=async()=>{try{const ext=$('format').value;download(await encode(+$('quality').value,ext==='mp4'),'mochi-v3.'+ext)}catch(e){status('저장 실패 · 다른 형식으로 시도해 줘. '+e.message)}}
lock(true);window.ready=backdropReady.then(()=>apply(base,false)).catch(e=>status('배경을 불러오지 못했어. '+e.message))

