import {buildLocation,sets} from './locations'
import {lens,studioLights} from './cinema'
import * as T from 'three'
import cityUrl from '../assets/art/sunset.png'

// Distant skyline, architectural geometry and foreground character are separate passes.
// The window and floor respond to the moving camera. The city is a static matte.
const image=new Image()
image.src=cityUrl
export const backdropReady=image.decode()
function light(scene,colour,power,x,y,z){
 const lamp=new T.DirectionalLight(colour,power)
 lamp.position.set(x,y,z);scene.add(lamp);return lamp
}
function rig(scene){
 const hemi=new T.HemisphereLight('#ffe7df','#ddafbb',1.26)
 scene.add(hemi)
 const key=light(scene,'#ffdab7',1.95,-4,4.5,4)
 const fill=light(scene,'#a8c5ff',.64,4,1,2.8)
 const sun=light(scene,'#ffae5a',6.6,-3,2,-5)
 return (a,night)=>{
  hemi.color.set(night?'#324990':'#ffe7df');hemi.groundColor.set(night?'#34325b':'#ddafbb')
  key.color.set(night?'#aecfff':'#ffdab7');sun.color.set(night?'#7c9eff':'#ffae5a')
  if(night){hemi.intensity=.88;key.intensity=.26;fill.intensity=.37;sun.intensity=1.66;return}
  hemi.intensity=1.38-.34*a
  key.intensity=1.74+.34*a
  fill.intensity=.83-.24*a
  sun.intensity=2.1+5.7*a
 }
}
const fullscreen=`varying vec2 st;
 void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`
function plane(scene,material,order){
 const card=new T.Mesh(new T.PlaneGeometry(2,2),material)
 card.frustumCulled=false;card.renderOrder=order;scene.add(card);return card
}
export function environment(actor,office,camera,renderer){
 const nightFlag={value:0},cinematic={value:0}
 let grade,lights
 const blue=new T.PointLight('#52baff',0,3.2,1.65);actor.add(blue)
 const warm=rig(actor),ambient=rig(office)
 const tex=new T.Texture(image);tex.colorSpace=T.SRGBColorSpace
 backdropReady.then(()=>tex.needsUpdate=true)
 const vista=new T.Mesh(new T.PlaneGeometry(52,46),new T.ShaderMaterial({
 uniforms:{city:{value:tex},night:nightFlag,cinematic},
 vertexShader:'varying vec2 st;void main(){st=(uv-.5)*vec2(52.,46.)/13.8+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D city;uniform float night,cinematic;varying vec2 st;
 void main(){vec2 p=st;
 if(p.y>.81)p.y=.81+.19*(1.-exp(-5.26*(p.y-.81)));
 vec3 c=texture2D(city,p).rgb;
 c=mix(c,vec3(.16,.09,.28),smoothstep(.86,1.4,st.y));
 if(night>.5){
  float lights=smoothstep(.38,.81,c.g)*(1.-smoothstep(.49,.8,st.y));
  vec3 sky=mix(vec3(.047,.076,.226),vec3(.003,.006,.036),smoothstep(.54,.92,st.y));
  vec2 cell=floor(st*210.);
  float stars=step(.989,fract(sin(dot(cell,vec2(127.1,311.7)))*18333.))*(1.-smoothstep(.04,.19,length(fract(st*210.)-.5)));
  vec3 cityTint=c.b*vec3(.075,.165,.37)+vec3(.008,.006,.024)+lights*vec3(.8,.49,.185);
  c=mix(cityTint,sky+stars*.89,smoothstep(.53,.72,st.y));
  float radius=distance(st,vec2(.325,.742));
  c+=vec3(.27,.41,.72)*exp(-25.*radius)+vec3(.79,.89,1.)*(1.-smoothstep(.041,.042,radius));
 }
 if(cinematic>.5){
  vec2 cellUV=st*vec2(112.,142.);
  vec2 id=floor(cellUV);
  float col=floor(id.x/4.);
  float roof=.49+.153*fract(sin(col*17.63)*743.17);
  float tower=(1.-smoothstep(roof,roof+.002,st.y))*step(.02,fract(cellUV.x*.25));
  float seed=fract(sin(dot(id,vec2(25.72,61.3)))*1847.21);
  vec2 grid=fract(cellUV)-.5;
  float lit=(1.-smoothstep(.137,.31,length(grid*vec2(1.13,.81))))*step(.78,seed);
  vec3 windows=mix(vec3(.37,.69,1.),vec3(1.,.56,.154),step(.83,seed));
  c=mix(c,vec3(.021,.034,.092),tower*(.17+.49*night));
  c+=windows*lit*tower*(.65+2.3*night);
  if(night>.5)c+=vec3(.016,.047,.09)*exp(-8.*abs(st.y-.64));
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 vista.position.set(1.17,1.23,-12.3);office.add(vista)
 const pass=new T.WebGLRenderTarget(360,640,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
 const uniforms={cinematic,night:nightFlag,plate:{value:pass.texture},sun:{value:new T.Vector2()},strength:{value:1},depth:{value:1},clock:{value:0},tint:{value:new T.Vector3(1,1,1)}}
 // Aperture-shaped taps in linear light; deliberately kept out of the face pass.
 // SET_TINT (a set's own lighting.tint) is a separate shader variant, so the default plate grade compiles exactly as before.
 const plateGrade=new T.ShaderMaterial({uniforms,defines:{},depthTest:false,depthWrite:false,vertexShader:fullscreen,
 fragmentShader:`uniform sampler2D plate;
 uniform float strength,depth,cinematic,night;uniform vec2 sun;varying vec2 st;
 #ifdef SET_TINT
 uniform vec3 tint;
 #endif
 void main(){
 vec2 aspect=vec2(.5625,1.);
 float d=depth*smoothstep(.12,.46,st.y);
 vec2 rad=vec2(.008,.0045)*d;
 vec3 c=texture2D(plate,st).rgb;
 for(int i=0;i<12;i++){
 float a=float(i)*2.39996;
 c+=texture2D(plate,st+rad*vec2(cos(a),sin(a))*sqrt(float(i+1)/12.),.55*d).rgb;
 }
 c/=13.;
 float r=length((st-sun)*aspect);
 float halo=exp(-r*r*41.)*.44+exp(-r*r*450.)*.72;
 c*=mix(vec3(.77,.79,.98),vec3(1.,.96,.96),strength);
 c+=vec3(1.,.53,.17)*strength*halo;
 if(cinematic>.5){
  #ifdef SET_TINT
  c=mix(c*tint,c*vec3(.66,.72,1.02),night);
  #else
  c=mix(c*vec3(.83,.686,.8),c*vec3(.66,.72,1.02),night);
  #endif
  // Out-of-focus windows align with the distant city as the camera moves.
  vec2 q=(st-sun)*vec2(16.,28.);
  vec2 id=floor(q);
  float rnd=fract(sin(dot(id,vec2(73.71,15.91)))*4735.2);
  float b=length(fract(q)-vec2(.32+.32*rnd,.5));
  float glow=(1.-smoothstep(.16,.232,b))*.33+.44*exp(-29.*b*b);
  vec3 bulbs=mix(vec3(.14,.47,.97),vec3(1.,.54,.156),step(.89,rnd));
  c+=bulbs*glow*step(.79,rnd)*smoothstep(.19,.36,st.y)*(1.-smoothstep(.41,.59,st.y))*(.21+.57*night);
  float beam=exp(-pow(abs(st.x+.58*st.y-.58)*4.,2.));
  c+=vec3(1.,.476,.146)*beam*strength*.105;
  c+=vec3(.01,.009,.033);
 }else c=mix(c,vec3(.105,.086,.21),.11);
 c*=1.-.32*dot(st-.5,st-.5);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 plane(actor,plateGrade,-999)
 // Soft window flare placed in front of the lens.
 plane(actor,new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,transparent:true,vertexShader:fullscreen,
 fragmentShader:`uniform vec2 sun;uniform float strength,cinematic;varying vec2 st;
 void main(){
 float r=length((st-sun)*vec2(.5625,1.));
 float a=exp(-r*r*39.)*.18+exp(-r*r*190.)*.18;
 gl_FragColor=vec4(1.,.76,.39,a*strength*mix(1.,.19,cinematic));
 }`}),998)
 const pos=[],attr=[]
 for(let j=0;j<87;j++){
 const rand=n=>(Math.sin(n*78.31+5)*1573)%1*.5+.5
 pos.push((rand(j*5)-.5)*6,rand(j*5+1)*5,-3.8+rand(j*5+2)*3.6)
 attr.push(rand(j*5+3),rand(j*5+4))
 }
 const dust=new T.BufferGeometry()
 dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 dust.setAttribute('phase',new T.Float32BufferAttribute(attr,2))
 actor.add(new T.Points(dust,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`uniform float clock;attribute vec2 phase;varying float glow;
 void main(){vec3 p=position+vec3(.18*sin(clock*.48+position.y*4.),.14*cos(clock*.54+phase.x*6.),.02*clock);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 gl_PointSize=1.8+6.*phase.x;
 glow=(.14+.65*phase.y)*(.55+.45*cos(3.*clock*phase.y+position.x*4.));}`,
 fragmentShader:`varying float glow;uniform float strength;
 void main(){gl_FragColor=vec4(1.,.9,.58,glow*strength*(1.-smoothstep(.04,.49,length(gl_PointCoord-.5))));}`})))
 const sunPos=new T.Vector3()
 const lamps=office.children.filter(o=>o.name==='ceiling')
 const floor=office.getObjectByName('parquet')
 const rooms=new Map()
 return (width,t,x,z,a,night=false,items=[],cam=null,set,environment,beforeActors)=>{
  const custom=sets.includes(set)
  if(custom&&!rooms.has(set))rooms.set(set,buildLocation(set))
  cinematic.value=cam?1:0
  if(cam&&!grade){grade=lens(renderer,camera);lights=studioLights(actor,office,renderer)}
  lights?.(!!cam,night)
  nightFlag.value=night?1:0
  floor.material.uniforms.night.value=nightFlag.value
  for(const lamp of lamps)lamp.visible=!night
  office.fog.color.set(night?'#141c39':'#ffc3a3')
  const desk=items.find(p=>p.type==='desk'&&p.monitor!==false)
  const scale=desk?.scale??1
  const angle=(desk?.yaw??0)*Math.PI/180
  blue.position.set((desk?.x??x)+scale*(-.658)*Math.cos(angle),(desk?.y??0)+1.49*scale,(desk?.z??z+.8)-scale*(-.658)*Math.sin(angle))
  blue.intensity=night&&desk?2.45:0
  if(cam&&night){
   blue.position.x+=.08;blue.position.z+=.21
   blue.color.set('#69bdff')
   blue.intensity*=.48
  }else blue.color.set('#52baff')
  if(night)a=0
  warm(a,night);ambient(a,night)
  if(cam){
   const [key,fill,sun]=actor.children.filter(o=>o.isDirectionalLight)
   key.intensity=night ? .53 : 2.12;fill.intensity=night ? .53 : .72;sun.intensity=night ? 2.32 : 5.24
   key.color.set(night?'#aecfff':'#ffe1c8')
  }
  if(custom){const [key,,rim]=actor.children.filter(o=>o.isDirectionalLight);key.color.set('#fff6e5');rim.color.set('#befaff');rim.intensity=3.4;a=.09}
  const plan=custom&&rooms.get(set).userData.lighting
  // Sets that are longer than the shadow frustum move the shadow sun and catcher with the camera target.
  if(plan?.follow)lights?.(!!cam,night,x,z)
  // Daytime cinema grade of the background plate; a set may ask for its own (lighting.tint).
  const tinted=!!plan?.tint
  if(tinted!==("SET_TINT" in plateGrade.defines)){if(tinted)plateGrade.defines.SET_TINT="";else delete plateGrade.defines.SET_TINT;plateGrade.needsUpdate=true}
  if(tinted)uniforms.tint.value.set(...plan.tint)
  if(plan){
   const [key,,rim]=actor.children.filter(o=>o.isDirectionalLight)
   key.color.set(plan.key);rim.color.set(plan.rim);a=plan.sun
   if(set==='rooftop_night'){key.intensity=1.26;rim.intensity=4.65}
  }
  camera.updateMatrixWorld()
  sunPos.set(-2.21,2.96,-12.29).project(camera)
  uniforms.sun.value.set(.5+.5*sunPos.x,.5+.5*sunPos.y)
  uniforms.strength.value=a;uniforms.clock.value=t
  uniforms.depth.value=1.15+Math.max(0,6.2-(camera.position.z-z))*.51
  if(cam)uniforms.depth.value=.73+.43*(cam.aperture??1)+Math.max(0,6.6-cam.dist)*.42
  const w=Math.min(540,width)
  pass.setSize(w,w*16/9)
  renderer.setRenderTarget(pass)
  if(custom)rooms.get(set).userData.tick?.(t,environment)
  renderer.render(custom?rooms.get(set):office,camera)
  renderer.setRenderTarget(null)
  // V11.5 furLight reads the actor lights once they are final for this frame.
  beforeActors?.()
  if(cam)grade(actor,width,cam,night)
  else renderer.render(actor,camera)
 }
}
export function parquet(scene){
 const floor=new T.Mesh(new T.PlaneGeometry(32,32),new T.ShaderMaterial({uniforms:{night:{value:0}},
 vertexShader:`varying vec3 at;void main(){at=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
 fragmentShader:`uniform float night;varying vec3 at;
 void main(){
 vec2 p=at.xz;
 vec2 uv=p*vec2(1.85,.38);
 uv.y+=.33*floor(uv.x);
 vec2 joint=abs(fract(uv)-.5);
 float seams=smoothstep(.488,.5,max(joint.x,joint.y));
 float grain=sin(uv.x*91.+cos(uv.y*3.7)*2.)*.025+.021*sin(uv.x*173.+uv.y*4.);
 float wood=.96+.06*cos(dot(floor(uv),vec2(28.,43.)))+grain-.18*seams;
 float bars=smoothstep(.09,.18,abs(sin(1.57*(p.x-.44*p.y+.32))));
 float pool=exp(-pow(abs(p.x+.66-.42*p.y),2.)*.63);
 float sun=pool*bars;
 vec3 c=mix(vec3(.165,.087,.105),vec3(.89,.435,.19),sun)*wood;
 c+=vec3(.25,.13,.06)*pow(pool,6.);
 if(night>.5)c=vec3(.022,.035,.086)*wood*(.69+.3*pool);
 c*=mix(.48,1.,smoothstep(0.,.94,1.88-abs(p.x)));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 floor.name='parquet';floor.rotation.x=-Math.PI/2;scene.add(floor)
}
