import * as T from 'three'

// The actors and foreground props really share a depth buffer in the film. Render them into that
// buffer first, then draw the tagged meshes through it. The isolated pass uses the very same lens.
const W=144,H=256,PAD=3
const channels=[72,144,216]
export function createPropVisibility(renderer){
 let target
 const materials=new WeakMap()
 const mask=(source,code)=>{
  if(!materials.has(source))materials.set(source,new Map())
  const lookup=materials.get(source)
  if(!lookup.has(code)){
   const mat=source.clone()
   // Preserve geometry displacement (e.g. the drumstick's bite) and alpha testing.
   mat.onBeforeCompile=function(shader,r){
    source.onBeforeCompile.call(source,shader,r)
    shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',
     'gl_FragColor = vec4('+code.toFixed(1)+'/255.0, 0.0, 0.0, 1.0);')
   }
   mat.customProgramCacheKey=()=>source.customProgramCacheKey()+':prop-mask:'+code
   mat.blending=T.NoBlending
   lookup.set(code,mat)
  }
  return lookup.get(code)
 }
 return (scene,camera,prop)=>{
  target??=new T.WebGLRenderTarget(W*PAD,H*PAD)
  const width=target.width,height=target.height
  const pixels=new Uint8Array(width*height*4)
  const {root,parts}=prop,keys=[...new Set([...parts.values()].flat().filter(Boolean))]
  const result=Object.fromEntries(keys.map(key=>[key,{projected:0,inFrame:0,visible:0}]))
  const wide=camera.clone()
  // Enlarge the measured image around the exact centre of the original frame without changing its pixel scale.
  const matrix=wide.projectionMatrix
  for(const i of [0,1,4,5,8,9,12,13])matrix.elements[i]/=PAD
  wide.projectionMatrixInverse.copy(matrix).invert()
  const original=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const auto=renderer.autoClear,background=scene.background
  const hidden=scene.children.filter(x=>x!==root&&x.visible&&!x.isLight)
  const replaced=[]
  function tag(){
   root.traverse(o=>{
    if(!o.isMesh)return
    const original=o.material,names=parts.get(o)
    const tint=(m,i)=>mask(m,channels[keys.indexOf(Array.isArray(names)?names[i]:names)]??0)
    replaced.push([o,original])
    o.material=Array.isArray(original)?original.map(tint):tint(original,0)
   })
  }
  const count=(isolated)=>{
   renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const key=keys[channels.indexOf(pixels[4*(y*width+x)])]
    if(!key)continue
    const row=result[key],inFrame=x>=W&&x<2*W&&y>=H&&y<2*H
    if(isolated){row.projected++;if(inFrame)row.inFrame++}
    else if(inFrame)row.visible++
   }
  }
  try{
   scene.background=null
   renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.autoClear=false
   renderer.clear(true,true,true)
   for(const o of hidden)o.visible=false
   tag()
   renderer.render(scene,wide);count(true)
   for(const [o,m] of replaced)o.material=m
   replaced.length=0
   for(const o of hidden)o.visible=true
   root.visible=false
   renderer.clear(true,true,true)
   renderer.render(scene,wide)
   // Clear only the normal colours the foreground wrote. Its original materials keep their actual depth behaviour.
   renderer.clear(true,false,false)
   root.visible=true
   for(const o of hidden)o.visible=false
   tag()
   renderer.render(scene,wide);count(false)
  }finally{
   for(const [o,m] of replaced)o.material=m
   for(const o of hidden)o.visible=true
   root.visible=true
   scene.background=background
   renderer.autoClear=auto
   renderer.setClearColor(clear,alpha);renderer.setRenderTarget(original)
  }
  return result
 }
}
