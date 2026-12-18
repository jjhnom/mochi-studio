// V11.6 moments: the lunch meeting (V10.3 example) edited twice with the same voices, music and timing.
// A = moments off (V10 plan: ends on the boss), B = moments on (named listener, Mochi reacts after the reveal).
// node tools/v116-demo.cjs v116-<suffix>  -> engine/test_out/v116/<name>/{A,B}/ep103.mp4 + review10.json, compare.mp4, plan.json
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'..'),engine=path.join(root,'engine'),need=require('module').createRequire(path.join(engine,'package.json'))
const {direct}=need('./production/direct.cjs'),{ffmpeg}=need('./mix.cjs'),{envelope}=need('./motion.cjs')
const name=process.argv[2]??'v116-check1'
if(!/^v116-[a-z0-9]+$/.test(name))throw Error('Use a fresh v116-<suffix>')
const dir=path.join(engine,'test_out','v116',name)
if(fs.existsSync(dir))throw Error('Choose a fresh output directory')
const src=path.join(engine,'test_out','skills-20261216-141545','render')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^﻿/,''))
const script=read(path.join(src,'script.json')),takes=read(path.join(src,'takes.json')),old=read(path.join(src,'ep103.json'))
// Envelopes exactly as make.cjs computes them from the same voice files.
const envelopes=takes.map(t=>{
 const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(src,t.file),'-f','f32le','-ac','1','-ar','48000','pipe:1'],{maxBuffer:36e6})
 return envelope(new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4),1).map((v,j)=>t.tags.some(q=>j/30<q.end&&(j+1)/30>q.start)?null:v)
})
const summary={source:path.relative(root,src),variants:{}}
const only=process.argv.includes('--plan')
for(const [tag,moments] of [['A',false],['B',true]]){
 const out=path.join(dir,tag);fs.mkdirSync(out,{recursive:true})
 for(const f of fs.readdirSync(src))if(/\.wav$/.test(f))fs.copyFileSync(path.join(src,f),path.join(out,f))
 fs.writeFileSync(path.join(out,'script.json'),JSON.stringify({...script,moments},null,2))
 fs.writeFileSync(path.join(out,'takes.json'),JSON.stringify(takes,null,2))
 const ep=direct({...script,moments},takes,envelopes,8)
 // Same voices and music as the earlier render: the edit must not move any audio.
 if(JSON.stringify(ep.voices)!==JSON.stringify(old.voices))throw Error('voices differ from the source render')
 if(JSON.stringify(ep.music)!==JSON.stringify(old.music))throw Error('music differs from the source render')
 fs.writeFileSync(path.join(out,'ep103.json'),JSON.stringify(ep,null,2))
 fs.writeFileSync(path.join(out,'plan10.json'),JSON.stringify(ep.studio,null,2))
 summary.variants[tag]={moments,shots:ep.shots.map((s,i)=>({id:s.id,start:+s.start.toFixed(3),end:+(s.start+s.dur).toFixed(3),mode:s.director?.mode,subject:s.director?.subject,
  reaction:s.reaction?{who:s.reaction.who,start:+s.reaction.start.toFixed(3),end:+s.reaction.end.toFixed(3)}:null,moment:ep.studio.lines[i].moment??null}))}
 if(only)continue
 execFileSync(process.execPath,[path.join(engine,'render.cjs'),path.join(out,'ep103.json'),path.join(out,'ep103.mp4')],{stdio:'inherit'})
 // Production checks (review.cjs writes review.json, which review10 reads).
 execFileSync(process.execPath,['-e',`(async()=>{await require(${JSON.stringify(path.join(engine,'production','review.cjs'))})(${JSON.stringify(out)},'ep103');await require(${JSON.stringify(path.join(engine,'production','review10.cjs'))})(${JSON.stringify(out)},'ep103')})().catch(e=>{console.error(e.message);process.exit(1)})`],{stdio:'inherit'})
}
fs.writeFileSync(path.join(dir,'plan.json'),JSON.stringify(summary,null,1))
if(!only){
 // Side by side: A left, B right, from 12.5 s (the line that names Mochi) to the end; full sound of A (identical mix).
 const font=path.join(process.env.WINDIR,'Fonts','malgun.ttf').replace(/\\/g,'/').replace(':','\\:')
 const label=t=>`drawtext=fontfile='${font}':text='${t}':fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:x=14:y=14`
 execFileSync(ffmpeg,['-v','error','-y','-ss','12.5','-i',path.join(dir,'A','ep103.mp4'),'-ss','12.5','-i',path.join(dir,'B','ep103.mp4'),'-filter_complex',
  `[0:v]scale=540:960,${label('A  기존')}[a];[1:v]scale=540:960,${label('B  moments')}[b];[a][b]hstack[v]`,'-map','[v]','-map','0:a','-c:v','libx264','-crf','20','-c:a','aac','-b:a','160k',path.join(dir,'compare.mp4')])
}
console.log(dir)
