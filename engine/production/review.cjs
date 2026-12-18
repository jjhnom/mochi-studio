const {execFileSync}=require('child_process')
const {ffmpeg}=require('../mix.cjs')
const {chromium}=require('playwright-core')
const fs=require('fs'),path=require('path'),assert=require('assert')
const {compile,state}=require('../timeline.cjs')
const {mix}=require('../mix.cjs')
async function review(dir,name){
 const base=path.resolve(dir,name)
 const ep=require(base+'.json'),script=require(path.resolve(dir,'script.json')),takes=require(path.resolve(dir,'takes.json'))
 const plan=compile(ep),{voices}=mix(ep,dir,plan.count)
 const info=execFileSync(ffmpeg,['-v','error','-xerror','-i',base+'.mp4','-map','0:v','-map','0:a','-progress','pipe:1','-f','null','-']).toString()
 assert.equal(+Array.from(info.matchAll(/frame=(\d+)/g)).at(-1)[1],plan.count)
 // Silent shots (a cold open or a tag, marked silent:true, or past the last line) are not reviewed as lines.
 const voiced=ep.shots.map((s,k)=>k).filter(k=>!ep.shots[k].silent).slice(0,voices.length)
 const rows=voiced.map(k=>plan.shots[k]).map((shot,i)=>{
  const v=voices[i],line=takes[i],end=v.start+line.duration
  assert(v.first>=shot.at&&end<=shot.end/30+(takes[i+1]?.overlap??0)+.02)
  let peak=0
  const visemes=Object.fromEntries(Object.keys(require('../korean.cjs').shapes).map(n=>[n,0]))
  for(let j=0;j<v.levels.length;j++)visemes[v.mouth?.[j]?.name??'닫힘']++
  const gestures=shot.performance?.names||[],reaction=shot.reaction??null
  for(let f=v.first;f<Math.min(shot.end,v.first+v.levels.length);f++){
   const a=state(shot,f,voices).project.actors.find(a=>a.who===v.who)
   // an inner line may play over a shot the speaker is not in (point-of-view voice-over)
   if(!a){assert(line.inner,shot.id+' speaker missing');continue}
   if(line.tags?.some(t=>(f+1)/30-v.start>t.start&&f/30-v.start<t.end))assert((a.rig.part??0)<.08,shot.id+' expression lip')
   peak=Math.max(peak,a.rig.part??0)
  }
  assert(line.inner?peak===0:peak>.01,shot.id+' lip '+peak)
  const p=shot.performance||{}
  const variants=(p.events||[]).map(e=>({name:e.name,variant:e.variant??e.name,at:shot.at/30+require('./beats.cjs').peak(e),strength:e.strength??1,peakFrame:e.peakFrame}))
  const accents=variants.filter(e=>e.peakFrame!=null)
  const audio=ep.version===8?{tags:(line.tags??[]).map(t=>({...t,episodeStart:v.start+t.start,episodeEnd:v.start+t.end})),unconfirmedTags:line.unconfirmedTags??[],taggedText:line.taggedText,take:line.selected,score:line.score,voiceMood:line.voiceMood,inhale:line.inhale,breath:line.breath??null,pre:line.pre??null,post:line.post??null,sigh:line.sigh??null,gapBefore:line.gapBefore,gapKind:line.gapKind??null,tone:line.voiceMood?.tone??null,room:line.room,wet:line.wet,spoken:line.spoken}:{}
  return {...audio,shot:shot.id,gestures,variants,accents:{count:accents.length,variants:accents.map(e=>e.variant)},accentCount:p.accentCount??0,rest:p.rest??!gestures.length,gestureLevel:p.level,manual:p.auto===false,blocking:shot.gesture??null,reaction,visemes,framing:ep.shots[voiced[i]].framing,start:shot.at/30,who:line.who,emotion:ep.shots[voiced[i]].emotion,inner:!!line.inner,peak}
 })
 const hits=ep.sfx.filter(a=>a.file==='stack-hit.wav').length
 if(ep.score!=='onboard')assert.equal(hits,ep.shots.filter(r=>r.props?.some(p=>p.type==='papers'&&p.keys?.length>=5)).length*3)
 const times=voices.map((v,i)=>{const k=voiced[i],e=ep.shots[k],p=plan.shots[k]
  return p.reaction?(p.reaction.start+p.reaction.end)/2:e.preview!=null?e.start+e.dur*e.preview:e.set==='depart'?e.start+1.48:i===0?Math.min(1.36,v.start+.5):e.id.endsWith('_papers')?p.end/30-.29:v.start+takes[i].duration*.56})
 const frames=times.map(t=>execFileSync(ffmpeg,['-loglevel','error','-ss',String(t),'-i',base+'.mp4','-frames:v','1','-vf','scale=288:512:flags=lanczos','-f','image2pipe','-vcodec','png','pipe:1'],{maxBuffer:2000000}).toString('base64'))
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:ep.score==="dinner"?1540:ep.score==="mic"?942:1240,height:100}})
  await page.setContent(`<style>
  *{margin:0;box-sizing:border-box}body{background:#10162b;padding:26px;color:#fdfaff;font-family:"Malgun Gothic",sans-serif}
  header,footer{display:flex;align-items:center;justify-content:space-between}
  header{height:50px;margin-bottom:18px;font-size:${ep.score==="mic"?23:29}px;font-weight:bold;white-space:nowrap}
  main{display:grid;grid-template-columns:repeat(${ep.score==="dinner"?5:ep.score==="mic"?3:4},288px);gap:12px}
  img{display:block;border-radius:13px}
  footer{height:58px;font-size:16px;font-weight:bold}
  footer em{display:block;font-style:normal;color:#9ce8ea;font-size:14px;margin-top:2px}span{color:#ffdf69}small{font:16px Consolas;color:#acb8d3;letter-spacing:1px}
  </style><header><div>동물주식회사　<span></span></div><small>MOCHI STUDIO ${ep.version||5}　 /　 ${(plan.count/30).toFixed(2)} s　 /　 30 FPS</small></header>
  <main>${frames.map((data,i)=>`<div><img src="data:image/png;base64,${data}"><footer><div><span>${i+1}</span>　${rows[i].who} · ${rows[i].emotion}${rows[i].framing?`<em>${rows[i].framing}${rows[i].reaction?' → 리액션':''}</em>`:""}</div><small>${rows[i].start.toFixed(1)}s</small></footer></div>`).join('')}</main>`)
  await page.locator('header span').evaluate((el,t)=>el.textContent=t,name.toUpperCase()+'　'+script.title)
  await page.screenshot({path:base+'_sheet.jpg',quality:94,fullPage:true})
 }finally{await browser.close()}
 const signs=ep.score==='winter'?await require('./check.cjs')(dir,name):undefined
 const summary=ep.version>=7?require('./gestures.cjs').verify(ep):undefined
 const audio=ep.version===8?require('./meter.cjs')(base+'.mp4'):undefined
 const pacing=ep.pacing==='8.1'?require('./pacing.cjs').verify(takes):undefined
 const report=JSON.stringify({version:ep.version,pacing,audio,summary,signs,frames:plan.count,seconds:plan.count/30,target:script.seconds,hits,rows},null,2)
 fs.writeFileSync(base+'_review.json',report)
 fs.writeFileSync(path.resolve(dir,'review.json'),report)
 console.log('PASS',plan.count,'frames',hits,'hits')
}
module.exports=review
if(require.main===module)review(path.resolve(process.argv[2]),process.argv[3]).catch(e=>{console.error(e);process.exitCode=1})
