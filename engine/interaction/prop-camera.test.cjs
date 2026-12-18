const assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild')
const {windowFor,summarize}=require('./prop-camera.cjs')
const {compile}=require('../timeline.cjs')
const {direct}=require('../production/direct.cjs')

const shot={at:0,end:180,propCamera:true,director:{mode:'shoulder',manual:[]},
 interactions:[{id:'bag',type:'handoff',times:{contact:3,release:3.5}}]}
const clean=windowFor(shot,[])
assert.deepEqual(clean,{id:'bag',type:'handoff',start:85,end:113})
assert.deepEqual(windowFor(shot,[{first:76,levels:Array(45),lip:false}]),clean)
assert.deepEqual(windowFor(shot,[{who:'bear',first:76,levels:Array(45),lip:true}]),{...clean,speakers:['bear']})
assert.equal(windowFor({...shot,propCamera:false},[]),null)
assert.equal(windowFor({...shot,director:{...shot.director,manual:['orbit']}},[]),null)
assert.equal(windowFor({...shot,director:{...shot.director,focus:'actor'}},[]),null)
assert.equal(windowFor({...shot,reaction:{start:2.7,end:4}},[]),null)
assert.equal(summarize([8,9,11].map(f=>({f,parts:{front:{projected:100,inFrame:80,visible:0}}}))).parts.front.fullyOccluded.frames,2)

const src=require('../../docs/V10.2-예시대본.json')
const script={...src,propCamera:true,lines:src.lines.map((line,i)=>i===1?{...line,framing:'pair'}:i===2?{...line,propCamera:false}:line)}
const plan=compile(direct(script,script.lines.map(l=>({...l,duration:1.5})),[],8))
assert.deepEqual(plan.shots.slice(0,3).map(s=>s.propCamera),[true,false,false])
assert.throws(()=>direct({...src,propCamera:'yes'},src.lines.map(l=>({...l,duration:1.5})),[],8),/propCamera must be boolean/)

async function maskTest(){
 const bundle=buildSync({stdin:{resolveDir:__dirname,contents:`
 import * as T from 'three'
 import {createPropVisibility} from './prop-visibility.js'
 window.run=()=>{
  const renderer=new T.WebGLRenderer(),scene=new T.Scene()
  const camera=new T.PerspectiveCamera(35,9/16,.03,60)
  camera.position.z=3;camera.updateMatrixWorld()
  const root=new T.Group(),object=new T.Mesh(new T.PlaneGeometry(.5,.5),new T.MeshBasicMaterial())
  root.add(object);scene.add(root)
  const prop={root,parts:new Map([[object,'front']])}
  const measure=createPropVisibility(renderer)
  const blank=measure(scene,camera,prop).front
  const wall=new T.Mesh(new T.BoxGeometry(1,1,.2),new T.MeshBasicMaterial())
  wall.position.z=1;scene.add(wall)
  const hidden=measure(scene,camera,prop).front
  wall.visible=false;root.position.x=.5
  const clipped=measure(scene,camera,prop).front
  renderer.dispose()
  return {blank,hidden,clipped,wall:wall.visible,target:root.visible}
 }`},bundle:true,write:false}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:bundle})
  const {blank,hidden,clipped,wall,target}=await page.evaluate(()=>window.run())
  assert.ok(blank.projected>500)
  assert.equal(blank.visible,blank.projected)
  assert.equal(hidden.projected,blank.projected)
  assert.equal(hidden.inFrame,blank.inFrame)
  assert.equal(hidden.visible,0,'An opaque foreground body must hide a prop despite complete, unchanged framing')
  assert.ok(clipped.visible>0&&clipped.inFrame<clipped.projected)
  assert.equal(clipped.visible,clipped.inFrame)
  assert.equal(wall,false);assert.equal(target,true)
 }finally{await browser.close()}
}
maskTest().then(()=>console.log('V11.3 prop camera overrides, opaque occlusion, cropping and scene restore passed'))
 .catch(e=>{console.error(e);process.exitCode=1})
