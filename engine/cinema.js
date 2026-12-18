import * as T from 'three'

// The office pass retains its own aperture. Resolve the actor pass separately
// so foreground depth never softens captions or other canvas overlays.
export function lens(renderer,camera){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const pass=new T.WebGLRenderTarget(16,16,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:Math.min(2,renderer.capabilities.maxSamples),
  depthTexture:new T.DepthTexture(16,16,T.UnsignedIntType)
 })
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={film:{value:new T.Vector4()},direction:{value:-1},inverseLens:{value:camera.projectionMatrixInverse},viewWorld:{value:camera.matrixWorld},colorMap:{value:pass.texture},depthMap:{value:pass.depthTexture},
  range:{value:new T.Vector2(camera.near,camera.far)},band:{value:.43},focus:{value:6},iris:{value:1},
  night:{value:0},pixel:{value:new T.Vector2()},exposure:{value:1}}
 const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 uniform mat4 inverseLens,viewWorld;
 uniform vec4 film;
 uniform float direction;
 uniform sampler2D colorMap,depthMap;
 uniform vec2 range,pixel;
 uniform float band,focus,iris,night,exposure;
 varying vec2 st;
 float depthAt(vec2 p){
  float d=texture2D(depthMap,p).r;
  return range.x*range.y/(range.y-d*(range.y-range.x));
 }
 void main(){
  float z=depthAt(st);
  vec3 c=texture2D(colorMap,st).rgb;
  if(z<range.y-.5){
   // Focus is a distance from the optical center. A small in-focus band keeps
   // both eyes sharp when the actor turns toward the edge of the frame.
   float blur=min(12.,max(0.,abs(z-focus)-band)*iris*18./z);
   if(film.w>0.)blur=min(13.,max(0.,abs(z-focus)-band)*iris*26./z);
   if(blur>.45){
    float sum=1.;
    for(int i=0;i<16;i++){
     float a=2.39996*float(i);
     vec2 p=st+pixel*blur*vec2(cos(a),sin(a))*sqrt((float(i)+.5)/16.);
     float sampleZ=depthAt(p);
     float w=smoothstep(-.9,-.22,sampleZ-z);
     c+=texture2D(colorMap,p).rgb*w;sum+=w;
    }
    c/=sum;
   }
   float occ=0.;
   for(int j=0;j<8;j++){
    float a=2.39996*float(j);
    vec2 p=st+pixel*(3.+2.1*float(j))*vec2(cos(a),sin(a));
    float gap=z-depthAt(p);
    occ+=smoothstep(.022,.085,gap)*(1.-smoothstep(.12,.35,gap));
   }
   c*=1.-.042*occ;
  }
  if(film.w>0.){
   // Unproject a ray with camera-space depth 1, including any off-axis lens shift.
   vec4 ray=inverseLens*vec4(st*2.-1.,-1.,1.);
   vec3 dir=mat3(viewWorld)*(ray.xyz/(-ray.z));
   vec3 eye=viewWorld[3].xyz;
   bool subject=z<range.y-.5;
   float ground=eye.y/max(.001,-dir.y);
   float dist=subject?z:min(ground,focus+4.);
   vec3 pos=eye+dir*dist;
   if(film.y>0.){
    // Intersect sun-parallel rays with a window grid in world coordinates.
    vec2 pane=vec2(direction*pos.x+.68*pos.z,pos.y-.84*pos.z);
    vec2 bars=abs(fract((pane+vec2(.64,.8))/vec2(1.74,2.36))-.5);
    float lit=(1.-smoothstep(.365,.475,bars.x))*(1.-smoothstep(.355,.48,bars.y));
    float floorMask=1.-smoothstep(focus+1.,focus+3.,ground);
    float zone=subject?1.:floorMask;
    c*=1.+film.y*zone*(lit*vec3(.68,.48,.21)-vec3(.23,.24,.21));
    // Approximate scattering along the visible segment, terminated at the first surface.
    float rays=0.;
    for(int k=0;k<8;k++){
     vec3 v=pos-dir*float(k)*.12;
     float x=direction*v.x+.68*v.z;
     rays+=1.-smoothstep(.16,.49,abs(fract((x+.64)/1.74)-.5));
    }
    c+=vec3(1.,.72,.34)*film.y*rays*.018*smoothstep(.23,.96,st.y);
   }
   if(film.z>0.){
    vec3 glow=vec3(0.);
    for(int j=0;j<12;j++){
     float a=float(j)*2.39996;
     vec2 p=st+pixel*(3.+float(j)*2.4)*vec2(cos(a),sin(a));
     vec3 b=texture2D(colorMap,p).rgb;
     glow+=min(vec3(1.35),max(vec3(0.),b-.78));
    }
    c+=glow*film.z*.058;
   }
   float lum=dot(c,vec3(.2126,.7152,.0722));
   float amount=abs(film.x);
   vec3 warmth=vec3(.24,.025,-.23)*film.x;
   c=mix(vec3(lum),c,1.+.13*film.x);
   c*=1.+warmth*(.42+.58*smoothstep(.04,.47,lum));
   c+=vec3(.009,.023,.058)*amount*(1.-smoothstep(.03,.44,lum));
   c=max(vec3(0.),c);
  }
  // Preserve fur highlights by rolling off only the shoulder of the curve.
  c*=exposure;
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 tint=mix(vec3(.012,.009,.029),vec3(.003,.007,.022),night);
  c=max(vec3(0.),c*1.09-.019)+tint*(1.-smoothstep(.025,.27,l));
  c*=mix(vec3(1.04,.98,.96),vec3(.98,1.02,1.085),night);
  vec3 excess=max(vec3(0.),c-.68);
  c=min(c,vec3(.68))+.32*(1.-exp(-excess/.32));
  vec2 uv=(st-.5)*vec2(1.06,.85);
  c*=1.-.23*smoothstep(.08,.53,dot(uv,uv));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`})
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return (actor,width,cam,night)=>{
  pass.setSize(width,width*16/9)
  u.pixel.value.set(1/1080,1/1920)
  u.band.value=cam.focusBand??.43
  u.focus.value=cam.focusDistance??(cam.dist-(cam.focusZ??.6))
  u.iris.value=cam.aperture??.9
  u.exposure.value=(cam.exposure??1)*(cam.film?1-.17*cam.film.windowLight-.055*cam.film.rim:1)
  u.night.value=+night
  const f=cam.film
  u.film.value.set(f?.tint??0,f?.windowLight??0,f?.bloom??0,f?1:0)
  u.direction.value=f?.side??-1
  renderer.setRenderTarget(pass)
  renderer.render(actor,camera)
  renderer.setRenderTarget(null)
  renderer.render(screen,flat)
 }
}

export function studioLights(actor,room,renderer){
 const sun=actor.children.find(o=>o.isDirectionalLight&&o.position.z<0)
 const rim=new T.DirectionalLight('#ffb677',0)
 rim.position.set(3,2.3,-2.7);actor.add(rim)
 const shadow=sun.shadow
 shadow.mapSize.set(1536,1536)
 Object.assign(shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.12,far:18})
 shadow.camera.updateProjectionMatrix()
 shadow.bias=-.00045;shadow.normalBias=.017;shadow.radius=5
 renderer.shadowMap.type=T.PCFShadowMap
 const ground=new T.Mesh(new T.PlaneGeometry(16,16),new T.ShadowMaterial({color:'#26162f',opacity:.33,depthWrite:false}))
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;ground.position.y=.002;actor.add(ground)
 const decor=new T.Group();room.add(decor)
 const bulbs=[]
 function box(color,x,y,z,w,h,d){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),color.isMaterial?color:new T.MeshStandardMaterial({color}))
  mesh.position.set(x,y,z);decor.add(mesh);return mesh
 }
 // Recessed window ledge and back-row files, visible through the aisle.
 box('#604344',0,1.09,-4.73,14,.078,.49)
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   const h=.22+.19*Math.abs(Math.sin(2.93*i+s))
   const x=s*(.99+.097*i)
   box(['#44737c','#9d6056','#405775','#d3a567'][i%4],x,1.13+h/2,-4.7,.087,h,.24)
   box('#ffe5be',x,1.22,-4.571,.047,.081,.008)
  }
  for(let j=0;j<4;j++){
   const mat=new T.MeshBasicMaterial({color:'#ffda88'})
   bulbs.push(mat)
   box(mat,s*2.05,3.893,2-j*1.98,.64,.045,.33)
  }
 }
 for(let i=0;i<5;i++)box('#645063',0,4.56+.125*i,-4.84,16,.036,.22).rotation.x=.28
 const seen=new WeakSet()
 return (enabled,night,ox=0,oz=0)=>{
  renderer.shadowMap.enabled=enabled;sun.castShadow=enabled
  ground.visible=decor.visible=enabled
  rim.intensity=enabled?(night?1.8:1.45):0
  rim.visible=enabled
  if(!enabled){sun.position.set(-3,2,-5);return}
  sun.position.set(-3.65+ox,5.5,-4.2+oz)
  sun.target.position.set(ox,0,oz);sun.target.updateMatrixWorld()
  ground.position.set(ox,.002,oz)
  ground.material.opacity=night ? .22 : .35
  for(const bulb of bulbs)bulb.color.set(night?'#141632':'#ffdb95')
  actor.traverseVisible(o=>{
   if(!o.isMesh||seen.has(o)||o===ground)return
   seen.add(o)
   const m=o.material
   if(m.isMeshStandardMaterial&&!m.transparent&&!o.geometry.attributes.displacementFur){
    o.castShadow=!m.vertexColors||o.geometry.index!==null
    o.receiveShadow=!m.vertexColors
   }
  })
 }
}
