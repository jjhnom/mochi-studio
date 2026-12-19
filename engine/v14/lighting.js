import * as T from 'three'

// The key camera follows the same physical direction as the studio key.
// Linear light-camera depth (orthographic). Distances below are in rig units.
export const receiver = `
 uniform sampler2D lightDepth;
 uniform vec3 sun,headCenter;
 uniform vec3 coatTint;
 uniform vec2 headRadii;
 uniform mat4 toLight;
 varying vec3 posWorld;
 float occlusion(vec3 world, vec3 normal){
   vec3 s=(toLight*vec4(world+.007*normal,1.)).xyz*.5+.5;
   if(any(lessThan(s.xy,vec2(.01)))||any(greaterThan(s.xy,vec2(.99))))return 0.;
   float face=clamp(dot(normal,sun),0.,1.);
   float bias=.004+.011*(1.-face);
   float total=0.;
   vec2 disk=vec2(1.,0.);
   // Multi-scale disk. An increasing bias bounds self-shadow at grazing angles.
   for(int i=0;i<40;i++){
     float radius=(float(i)+.5)/40.;
     float d=.009+.107*radius*radius;
     float delta=(s.z-texture2D(lightDepth,s.xy+disk*(d/6.4)).r)*14.;
     float limit=bias+d*(1.08-.85*face);
     total+=smoothstep(limit,limit+d*1.34,delta);
     disk=mat2(-.73737,.67549,-.67549,-.73737)*disk;
   }
   return total/40.;
 }
 float underChin(vec3 world){
   vec3 offset=(world-headCenter)/headRadii.xyx;
   return (1.-smoothstep(.88,1.34,length(offset)))*smoothstep(.38,.92,-offset.y);
 }`

export function studioLight(scene,key,fill){
 const rootScale=o=>o.getWorldScale(new T.Vector3()).x
 const size=1536
 const map=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
 const lightCam=new T.OrthographicCamera(-3.2,3.2,3.2,-3.2,.1,14.1)
 const uniforms={coatTint:{value:new T.Vector3(1,1,1)},lightDepth:{value:map.depthTexture},toLight:{value:new T.Matrix4()},
  sun:{value:new T.Vector3()},headCenter:{value:new T.Vector3()},headRadii:{value:new T.Vector2()}}
 const basic=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const objects=new WeakMap()
 function attach(root,head,def){
  const local={...uniforms,headCenter:{value:new T.Vector3()},headRadii:{value:new T.Vector2()}}
  if(head)root.userData.portrait={head,def,local}
  else local.headRadii.value.set(.001,.001)
  root.traverse(o=>{
   if(!o.isMesh||o.material.transparent||o.userData.fibres)return
   const m=o.material
   let depth=basic
   if(m.userData.cornea)m.uniforms.sun=uniforms.sun
   if(m.uniforms?.bend){
    depth=new T.ShaderMaterial({uniforms:{...m.uniforms},vertexShader:m.vertexShader,
     fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide,colorWrite:false})
    Object.assign(m.uniforms,local)
   }else if(m.isMeshStandardMaterial){
    m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,local)
     shader.vertexShader='varying vec3 posWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nposWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
     shader.fragmentShader=receiver+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 normWorld=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      float blocked=occlusion(posWorld,normWorld);
      float contact=underChin(posWorld);
      outgoingLight*=1.-vec3(.57,.61,.51)*blocked*(.58+.42*max(0.,dot(normWorld,sun)));
      outgoingLight*=1.-vec3(.37,.4,.36)*contact;
      #include <opaque_fragment>`)
    }
   }
   objects.set(o,depth)
  })
 }
 function prepare(renderer,angle,center=new T.Vector3(.42,2.2,-.51)){
  key.position.set(5.1*Math.sin(angle),4.45,5.1*Math.cos(angle))
  fill.position.x=-key.position.x
  const dir=uniforms.sun.value.copy(key.position).normalize()
  lightCam.position.copy(center).addScaledVector(dir,7)
  lightCam.lookAt(center);lightCam.updateMatrixWorld()
  uniforms.toLight.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
  const changed=[],bg=scene.background
  scene.traverseVisible(o=>{
   if(o.userData.portrait){
    const {head,def,local}=o.userData.portrait
    head.getWorldPosition(local.headCenter.value)
    local.headRadii.value.set(def.w,def.h).multiplyScalar(rootScale(o))
   }
   if(!o.isMesh)return
   changed.push([o,o.material])
   const m=objects.get(o)
   if(m)o.material=m
   else o.visible=false
  })
  scene.background=null
  try{renderer.setRenderTarget(map);renderer.render(scene,lightCam)}
  finally{
   renderer.setRenderTarget(null);scene.background=bg
   for(const [o,m] of changed){o.material=m;o.visible=true}
  }
 }
 return {prepare,attach,tint:uniforms.coatTint.value}
}
