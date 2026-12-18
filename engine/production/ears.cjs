const {chromium}=require('playwright-core')
const path=require('path'),fs=require('fs')
async function ears(){
 const script=require('../../episodes/ep03.json')
 const ep=require('./direct.cjs').direct(script,script.lines.map(l=>({...l,duration:2})))
 ep.size=[540,960]
 const plan=require('../timeline.cjs').compile(ep),shot=plan.shots[5]
 if(!process.argv.includes('--actual')){shot.camera.x=[[0,.07]];shot.camera.dist=[[0,8.35]]}
 shot.texts=[];shot.fx=[];shot.transition='cut'
 const src=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1480,height:562}})
  await page.addScriptTag({content:src})
  const results=await page.evaluate(async ([plan,actual])=>{
   await window.setup(plan,[])
   const shot=plan.shots[5],output=[]
   for(const [channel,label] of [['','기본'],['perk','쫑긋'],['droopEar','처짐'],['foldEar','한쪽 접기']]){
    const angles=[]
    window.inspectEars=e=>angles.push(e.degrees)
    shot.performance.events=channel?[{channels:{[channel]:1},start:.45,length:1.32,attack:.25,release:.35}]:[]
    const data=window.frame(shot.at+(actual?37:30))
    output.push({angles,label,data})
   }
   return output
  },[plan,process.argv.includes('--actual')])
  await page.setContent('<style>body{margin:0;padding:20px;background:#131d35;color:white;font:bold 26px Malgun Gothic;display:flex;gap:16px}section{text-align:center}img{width:348px;height:442px;object-fit:cover;object-position:center 41%;border-radius:18px;display:block;margin-bottom:18px}small{color:#99e7d5;margin-left:14px}</style>'+results.map(r=>'<section><img src="data:image/jpeg;base64,'+r.data+'">'+r.label+'<small>'+Math.max(...r.angles).toFixed(1)+'°</small></section>').join(''))
  const dir=path.resolve(__dirname,'../test_out')
  fs.mkdirSync(dir,{recursive:true})
  await page.screenshot({path:path.join(dir,process.argv.includes('--actual')?'ears-actual.jpg':'ears.jpg'),quality:95})
  return results.map(r=>r.angles)
 }finally{await browser.close()}
}
module.exports=ears
if(require.main===module)ears().then(console.log)
