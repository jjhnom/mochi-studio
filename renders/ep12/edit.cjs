const fs=require('fs'),path=require('path'),{execFileSync:run}=require('child_process')
const root=path.resolve(__dirname,'../..'),at=n=>path.join(__dirname,n)
const {ffmpeg}=require('../../engine/mix.cjs')
const save=(p,v)=>fs.writeFileSync(at(p),JSON.stringify(v,null,2))
const script=require('../../episodes/ep12.json')
const takes=require('./recorded.json')
const speed=[.95,.89,.97,.82,.81,.81,.81,.86,.95,.85,.94,.93,.96,.96,.82,.93,.96,.92,.9]
const env=takes.map((t,i)=>{
 const original=t.file,tempo=speed[i],line=script.lines[i]
 const file='mix-'+original
 run(ffmpeg,['-y','-v','error','-i',at(original),'-af','atempo='+tempo,'-ar','48000','-c:a','pcm_s24le',at(file)])
 const buf=run(ffmpeg,['-v','error','-i',at(file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:4e6})
 const d=buf.length/192000,r=d/t.duration
 for(const tag of t.tags){tag.start*=r;tag.end*=r}
 for(let k of ['breath','sigh','laugh'])delete t[k]
 Object.assign(t,line,{file,sourceFile:original,editTempo:tempo,rawDuration:t.duration,duration:d})
 return require('../../engine/motion.cjs').envelope(new Float32Array(buf.buffer,buf.byteOffset,buf.length/4),1).map((v,j)=>t.tags.some(q=>j/30<q.end&&(j+1)/30>q.start)?null:v)
})
const ep=require('../../engine/production/direct.cjs').direct(script,takes,env,8)
const s=ep.shots,st=i=>s[i-1].start
function desk(i,start,orbit,dist,x,z,height,eyeY,to){
 const shot=s[i-1],a=shot.actors.find(a=>a.who==='fox')
 a.keys=[[0,{mood:0,part:0,closed:0}]]
 shot.workstation={who:'fox',start,message:'보고서는?'}
 shot.camera={keys:[[0,{orbit,dist,x,z,height,eyeY,aperture:.15}],...(to?[[shot.dur,to]]:[])]}
 shot.framing='착석 · '+(i===4?'시세':i===19?'야근':'게임')
 ep.studio.lines[i-1].workstation=shot.workstation
}
desk(4,st(4)-3.42,-53,6.84,.06,.42,2.03,2.65,{dist:6.15})
desk(9,st(9)-.61,-62,6.84,.02,.42,2.03,2.84,{dist:6.39})
desk(10,st(9)-.61,-29,7.54,-.55,-.29,2.01,2.51)
const game=s[9],end=game.dur
game.actors.push({who:'turtle',keys:[[0,{x:-2.88,z:-4.7,pose:'stand',yaw:25,part:0,mood:-.5}],[end-3.65,{x:-2.88,z:-4.7}],[end-1.79,{x:-1.16,z:-1.59}],[end,{x:-1.16,z:-1.59}]]})
game.camera.keys=[[0,{orbit:-40,dist:6.43,x:.06,z:.4,height:2.03,eyeY:2.46,aperture:.12}],[end-3.86,{dist:6.55}],[end-1.52,{dist:10.95,x:-.54,z:-.61,height:1.88,eyeY:2.75}]]
const cut=st(11),start=cut-3.85,stop=cut-1.36
const tr={who:'turtle',walk:true,path:[[-2.88,-4.7],[-1.16,-1.59]],keys:[[0,0],[start,0],[start+.5,.43],[stop-.5,3.12],[stop,Math.hypot(1.72,3.11)]]}
ep.locomotion={approach:tr}
game.actors[1]={who:'turtle',locomotion:'approach',keys:[[0,{part:0,mood:-.53}]]}
for(const [n,dist,orbit] of [[2,7.8,-37],[3,6.23,34],[5,11.5,0],[6,6.45,18],[7,5.64,27],[8,5.53,-19],[11,6.97,17],[12,5.68,-23],[13,6.88,18],[14,6.07,27],[15,6.4,-19],[16,13.66,0],[17,6.41,-33],[18,7.03,33]]){
 Object.assign(s[n-1].director,{dist,orbit,push:n===12?.15:.064})
 Object.assign(ep.studio.lines[n-1].camera,{dist,orbit})
}
const last=s.at(-1)
const tail=Math.max(0,Math.min(45,1800-Math.round((last.start+last.dur)*30)))/30
last.dur+=tail
last.texts=[{style:'title',text:'낮에는 놀고,/{밤에는 억울하고.}',t0:last.dur-2.32,t1:last.dur}]
desk(19,st(19)-.59,-54,5.43,-.125,.31,1.92,2.51,{dist:12.4,eyeY:5.04,height:1.6})
const seconds=st(19)+last.dur
ep.studio.timing.seconds=seconds
ep.studio.timing.endingPullback=tail
ep.studio.scenes[3].cast.push('turtle')
ep.studio.lines[9].entrance={who:'turtle',track:tr}
ep.studio.lines[18].endCard=last.texts[0].text
s[15].texts.push({style:'clock',text:'17:59',t0:0,t1:s[15].dur})
ep.sfx=[]
const cue=(file,t,gain)=>{fs.copyFileSync(path.join(root,'assets/sfx',file+'.wav'),at(file+'.wav'));ep.sfx.push({file:file+'.wav',t,gain})}
cue('cursor',.61,.22);cue('cursor',1.53,.2);cue('whoosh',st(2),.13);cue('notify',st(5)+.16,.32);cue('ice',st(12),.13);cue('tick',st(16),.31);cue('tick',st(16)+1,.31);cue('thud',st(18)+.14,.22);cue('sad-trombone',seconds-2.31,.23)
require('../../engine/production/music.cjs')(ep,at('score.wav'))
ep.music.file='score-edit.wav';ep.sfx.push({file:'foley.wav',gain:1,t:0})
require('../../engine/timeline.cjs').compile(ep)
save('ep12.json',ep);save('takes.json',takes);save('script.json',script);save('plan10.json',ep.studio)
console.log(seconds,s.map(x=>x.start.toFixed(2)),ep.studio.skipped)
const py=path.join(root,'.venv/Scripts/python.exe')
run(py,[path.join(root,'engine/production/room8.py'),__dirname,'ep12'])
run(py,[at('sound.py')],{cwd:__dirname})



