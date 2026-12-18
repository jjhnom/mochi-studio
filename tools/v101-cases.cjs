// V10.1 review cases: the padding + drink case and the manual camera / focus cases, measured before (V10.0 plan,
// rebuilt here) and after (V10.1 plan) on the example script's real voice timing. Frames and numbers go to
// engine/test_out/v101/cases. Measurement only: nothing is written outside that folder.
//   node tools/v101-cases.cjs
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..'),need=require('node:module').createRequire(path.join(root,'engine','package.json'))
const {direct}=need('./production/direct.cjs'),{compile}=need('./timeline.cjs'),{mix}=need('./mix.cjs')
const {frames}=need('./interaction/daily.cjs')
const voices=path.join(root,'engine','test_out','v10','new')  // V10.0 dub of the example (read only)
const out=path.join(root,'engine','test_out','v101','cases');fs.mkdirSync(out,{recursive:true})
const example=JSON.parse(fs.readFileSync(path.join(root,'docs','V10-예시대본.json'),'utf8'))
const takes=JSON.parse(fs.readFileSync(path.join(voices,'takes.json'),'utf8'))
const withLine=(k,patch)=>({...example,lines:example.lines.map((l,i)=>i===k?{...l,...patch}:l)})
const plan=s=>direct(s,s.lines.map((l,i)=>({...takes[i],...l})),[],8)
const r4=x=>x==null?null:Math.round(x*10000)/10000
async function render(ep,picks,tag){
 const p=compile(ep),{voices:v}=mix(ep,voices,p.count);p.size=[540,960]
 const browser=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage(),errors=[],rows={}
 page.on('pageerror',e=>errors.push(e.message))
 await page.addScriptTag({content:need('esbuild').buildSync({entryPoints:[path.join(root,'engine','episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
 await page.evaluate(([p,v])=>{window.inspectInteraction=x=>window.act=x;window.inspectLens=x=>window.lens=x;return window.setup(p,v)},[p,v])
 for(const f of picks){
  const r=await page.evaluate(i=>{window.act=null;window.lens=null;const img=window.frame(i);return {img,act:window.act?.actions??null,lens:window.lens}},f)
  fs.writeFileSync(path.join(out,tag+'_f'+f+'.jpg'),Buffer.from(r.img,'base64'))
  rows[f]={act:r.act,lens:r.lens}
 }
 await browser.close()
 if(errors.length)throw Error(errors.join(' '))
 return rows
}
;(async()=>{
 const report={}
 // 1. Padding + drink: line 4 in the snow square. V10.0 planned the drink there; V10.1 skips it.
 {
  const s=withLine(3,{set:'snow_square'}),after=plan(s)
  const before=JSON.parse(JSON.stringify(after))
  const drink=plan(example).interactions.find(it=>it.type==='drink')
  const shot=before.shots[3],t0=Math.round((shot.start+.2)*1000)/1000
  before.interactions=[...before.interactions.filter(it=>!(it.type==='look'&&it.who==='mochi')),{...drink,t0,t1:Math.round((t0+2.6)*1000)/1000,shots:before.shots.filter(x=>x.start<t0+2.6&&x.start+x.dur>t0&&x.scene===shot.scene).map(x=>x.id)}]
  const it=before.interactions.at(-1),f=frames(it),mid=f[Math.floor(f.length*.55)]
  const b=await render(before,[mid],'puffer_before'),a=await render(after,[mid],'puffer_after')
  const c=b[mid].act?.[it.id]?.contacts??[]
  report.puffer={frame:mid,set:'snow_square',
   before:{plan:'V10.0: drink 계획됨',contacts:c.map(x=>({name:x.name,error:x.error,shown:x.shown})),
    review:'V10.0 검수: 활성 접촉 오차만 보고 통과 → V10.1 검수: 보이지 않는 손 '+c.filter(x=>x.active&&x.shown===false).length+'개로 실패'},
   after:{plan:'V10.1: '+after.studio.skipped.find(x=>x.line===4&&x.what==='drink')?.why,drink:after.interactions?.some(x=>x.type==='drink')??false}}
 }
 // 2. Manual focus on line 2 and fixed / keyed cameras on line 1.
 for(const [tag,s,line] of [['focus',withLine(1,{focus:'부장'}),1],['camfalse',withLine(0,{camera:false}),0],['camdist',withLine(0,{camera:{dist:8}}),0]]){
  const ep=plan(s),shot=ep.shots[line],v=ep.voices[line]
  const f=Math.min(Math.round((shot.start+shot.dur)*30)-1,Math.round((v.start+.56*takes[line].duration)*30))
  const rows=await render(ep,[f],tag),lens=rows[f].lens
  const depth=Object.fromEntries(lens.actors.map(a=>[a.id,a.eye.depth]))
  const intent=ep.studio.lines[line].camera.focus
  const used=lens.lens?.focus
  report[tag]={frame:f,line:line+1,intent,camera:lens.camera,director:lens.director,lensDistance:used,eyeDepth:depth,
   errorDiopters:intent.target&&used?r4(Math.abs(1/used-1/depth[intent.target])):null,
   nearest:used?Object.entries(depth).sort((a,b)=>Math.abs(1/used-1/a[1])-Math.abs(1/used-1/b[1]))[0][0]:null}
 }
 fs.writeFileSync(path.join(out,'cases.json'),JSON.stringify(report,null,1))
 console.log(JSON.stringify(report,null,1))
})().catch(e=>{console.error(e);process.exitCode=1})
