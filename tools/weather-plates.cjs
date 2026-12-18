// Render the background alone. Hold camera, exposure and sample time fixed when testing each toggle.
const fs=require('node:fs'),path=require('node:path')
const engine=path.resolve(__dirname,'../engine'),need=require('node:module').createRequire(path.join(engine,'package.json'))
const places=need('./workplace.json')
const out=path.join(engine,'test_out','weather','plates')
async function main(){
 fs.mkdirSync(out,{recursive:true})
 const b=await need('playwright-core').chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const code=need('esbuild').buildSync({stdin:{resolveDir:engine,contents:`
   import * as T from 'three'
   import {buildLocation} from './locations.js'
   const r=new T.WebGLRenderer({antialias:true})
   r.setSize(1080,1920)
   const camera=new T.PerspectiveCamera(32,9/16,.1,90)
   camera.position.set(0,2.38,11);camera.lookAt(0,2,0)
   window.plate=(id,weather)=>{
    const scene=buildLocation(id)
    function draw(time,opts){
     scene.userData.tick(time,{time,weather,wind:.36,intensity:1,traffic:true,staff:true,clouds:true,...opts})
     r.render(scene,camera)
     return r.domElement.toDataURL('image/jpeg',.95).split(',')[1]
    }
    const jpg=draw(.95,{staff:false})
    r.setSize(432,768)
    const checks={},a=draw(1)
    checks.animated=a!==draw(1.7)
    for(const key of ['staff','traffic','clouds'])checks[key]=[0,1.1,2.6,4.4].some(t=>draw(t)!==draw(t,{[key]:false}))
    checks.weather=draw(1,{weather:'rain'})!==draw(1,{weather:'clear'})&&draw(1,{weather:'snow'})!==draw(1,{weather:'clear'})
    checks.repeat=a===draw(1)
    r.setSize(1080,1920)
    return {jpg,checks}
   }`},bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text
  await page.addScriptTag({content:code})
  const results={}
  for(const [id,plan] of Object.entries(places).filter(([,p])=>p.weather)){
   const {jpg,checks}=await page.evaluate(([s,w])=>window.plate(s,w),[id,plan.weather])
   fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(jpg,'base64'))
   results[id]=checks
  }
  console.table(results)
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(results,null,2))
  if(errors.length||!Object.values(results).every(row=>Object.values(row).every(Boolean)))throw Error('Background checks failed '+errors.join(' '))
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
