const assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild')
const sets=require('./location-staging.cjs'),{compile}=require('./timeline.cjs'),{direct}=require('./production/direct.cjs')
const panel=[-.65,.9,2,.65,2.2,2.1]
const fixture={stage:[-7,7,-3,5],camera:[-11,11,-1,11],solids:{panel}}
assert.equal(sets.segmentHits([0,1.5,5],[0,1.5,0],panel),true)
assert.equal(sets.segmentHits([0,1.5,5],[4,1.5,0],panel),false)
assert.equal(sets.cameraProblem(fixture,[0,1.5,5],[[0,1.5,0]]),'장소 소품이 얼굴을 가림 · panel')
assert.equal(sets.cameraProblem(fixture,[0,1.5,2.03],[]),'카메라와 장소 소품 간격 · panel')
assert.equal(sets.cameraProblem(fixture,[0,1.5,12],[]),'장소 카메라 경계')
const s=require('../docs/V10.3-예시대본.json')
const base={...s,storySet:true,setMotion:true,set:'pantry',
 lines:s.lines.map(({set,...l},i)=>i===2?{...l,storySet:false}:l)}
const plan=compile(direct(base,base.lines.map(l=>({...l,duration:1.5})),[],8))
assert.equal(plan.shots[0].storySet.motion,true)
assert.equal(plan.shots[1].storySet.motion,false)
assert.equal(plan.shots[2].storySet,undefined)
assert.throws(()=>direct({...base,storySet:1},base.lines.map(l=>({...l,duration:1.5})),[],8),/storySet must be boolean/)
async function actual(){
 const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  import * as T from 'three'
  import {createStorySet,inspectForeground} from './story-set.js'
  window.run=()=>{
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,9/16,.03,60)
   camera.position.set(0,1.5,5);camera.lookAt(0,1.5,0);camera.updateMatrixWorld()
   const object=new T.Mesh(new T.BoxGeometry(1,1,.16),new T.MeshStandardMaterial())
   object.position.set(0,1.5,2);scene.add(object);scene.updateMatrixWorld(true)
   const face=[new T.Vector3(0,1.5,0),new T.Vector3(0,1.7,0)]
   const hidden=inspectForeground(camera,object,face)
   object.position.x=2;scene.updateMatrixWorld(true)
   const visible=inspectForeground(camera,object,face)
   const stage=createStorySet(scene),cfg={set:'pantry',seed:13,motion:true}
   const read=t=>{stage.update(cfg,t);return stage.inspect(cfg,camera,new Map(),new Map())}
   const first=read(.85),last=read(3),seek=read(.85)
   stage.update(null,0)
   return {hidden,visible,first,last,seek,old:scene.children.filter(o=>o.name.startsWith('story-set')).every(o=>!o.visible)}
  }`},bundle:true,write:false}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage();await p.addScriptTag({content:code})
  const r=await p.evaluate(()=>window.run())
  assert.deepEqual(r.hidden,[true,true]);assert.deepEqual(r.visible,[false,false])
  assert.ok(r.first.motion.length);assert.deepEqual(r.last.motion,[])
  assert.deepEqual(r.first,r.seek);assert.equal(r.old,true)
 }finally{await b.close()}
}
actual().then(()=>console.log('V11.4 camera zones, foreground occlusion, opt-out, fixed seed and deterministic movement passed'))
 .catch(e=>{console.error(e);process.exitCode=1})
