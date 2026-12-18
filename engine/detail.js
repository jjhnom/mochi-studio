import * as T from 'three'

// The same displacement is applied to skin and hairs in rest coordinates.
function deform(root,uniform,name,code){
 const materials=new Set(root.children.map(m=>m.material).filter(Boolean))
 for(const m of materials){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-v4-'+name
  m.onBeforeCompile=shader=>{
   before(shader)
   shader.uniforms[name]=uniform
   shader.vertexShader='uniform float '+name+';\n'+shader.vertexShader.replace('#include <project_vertex>',code+'\n#include <project_vertex>')
  }
 }
}
export function softCheeks(head){
 const lift={value:0,sway:{value:0}}
 deform(head,lift,'cheekLift',`
  float ax=abs(position.x);
  float zone=smoothstep(.23,.52,ax)*(1.-smoothstep(.055,.405,abs(position.y+.185)))*smoothstep(-.16,.21,position.z);
  transformed.x+=sign(position.x)*zone*(.015+.03*cheekLift);
  transformed.y+=zone*cheekLift*.029;
  transformed.z+=zone*(.016+.016*cheekLift);
 `)
 // Lateral inertia stays in the soft outer cheek, clear of lips and eyes.
 deform(head,lift.sway,'cheekSway',`
  float softZone=smoothstep(.32,.59,abs(position.x))*(1.-smoothstep(.045,.245,abs(position.y+.198)))*smoothstep(-.12,.23,position.z);
  transformed.x+=.026*cheekSway*softZone;
  transformed.z+=.012*cheekSway*softZone*sign(position.x);
 `)
 // Chewing (engine/interaction): one cheek fills at a time (side -1 right .. 1 left) and the chin drops with the jaw.
 // Both stay 0 unless an eat interaction drives them, which leaves every vertex where it was.
 lift.side={value:0};lift.jaw={value:0}
 deform(head,lift.side,'cheekChew',`
  float full=max(0.,sign(position.x)*cheekChew);
  float pouch=smoothstep(.2,.46,abs(position.x))*(1.-smoothstep(.04,.26,abs(position.y+.235)))*smoothstep(-.05,.3,position.z);
  transformed.x+=sign(position.x)*pouch*.034*full;
  transformed.z+=pouch*.02*full;
  transformed.y+=pouch*.008*full;
 `)
 deform(head,lift.jaw,'jawDrop',`
  float chin=smoothstep(-.2,-.4,position.y)*smoothstep(.15,.5,position.z)*(1.-smoothstep(.16,.42,abs(position.x)));
  transformed.y-=chin*.045*jawDrop;
  transformed.z-=chin*.012*jawDrop;
 `)
 // Modulate the existing cheek colour on skin and fibres; only tuft tips catch wind.
 lift.heat={value:0};lift.wind={value:0}
 const tufts=new Set(head.children.filter(o=>o.geometry?.attributes?.displacementFur).map(o=>o.material))
 for(const m of new Set(head.children.map(o=>o.material).filter(Boolean))){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey(),hair=tufts.has(m)
  m.customProgramCacheKey=()=>key+'-emotion-'+hair
  m.onBeforeCompile=shader=>{
   before(shader)
   shader.uniforms.heat=lift.heat;shader.uniforms.breeze=lift.wind
   shader.vertexShader='uniform float heat,breeze;\n'+shader.vertexShader.replace('#include <color_vertex>',
    '#include <color_vertex>\n#ifdef USE_COLOR\nfloat blush=exp(-pow(abs(abs(position.x)-.68)/.23,2.)-pow(abs(position.y+.18)/.126,2.))*smoothstep(.06,.32,position.z);vColor.rgb=mix(vColor.rgb,heat>0.?vec3(1.,.082,.123):vec3(1.,.82,.71),.56*abs(heat)*blush);\n#endif')
   if(hair)shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','transformed.x+=length(displacementFur)*breeze*.53;\n#include <project_vertex>')
  }
 }
 return lift
}
export function flexibleEar(ear){
 const flex={value:0,curl:{value:0},side:{value:0}}
 deform(ear,flex.curl,'earCurl',`
  float arc=smoothstep(.21,.95,position.y);
  transformed.y-=.22*earCurl*arc*arc;
  transformed.z+=.09*earCurl*arc;
 `)
 deform(ear,flex,'tipBend',`
  float progress=smoothstep(.14,.91,position.y);
  transformed.z+=tipBend*progress*progress;
  transformed.y-=.28*abs(tipBend)*progress;
 `)
 deform(ear,flex.side,'tipSide',`
  float along=smoothstep(.14,.91,position.y);
  transformed.x+=tipSide*along*along;
  transformed.y-=.55*tipSide*tipSide*along;
 `)
 return flex
}
export function glassEyes(mat,bear,ham){
 const u=mat.uniforms
 u.pupil={value:.53};u.night={value:0};u.drift={value:0}
 const hue=bear?'vec3(.58,.193,.045)':ham?'vec3(.94,.386,.059)':'vec3(.63,.203,.075)'
 mat.fragmentShader='uniform float pupil,night,drift;\n'+mat.fragmentShader.replace(/ float flecks=[\s\S]*?(?= c=mix\(c,vec3\(\.035,)/,`
 float flecks=sin(a*63.+r*8.)*.064+cos(a*97.-r*5.)*.032;
 float lit=clamp(.24-iris.y+flecks,0.,1.);
 vec3 irisColor=mix(vec3(.046,.011,.018),${hue},lit*lit);
 irisColor+=vec3(.28,.098,.026)*exp(-pow(abs(r-.548)*19.,2.))*lit;
 irisColor=mix(irisColor,vec3(.041,.008,.018),smoothstep(.625,.74,r));
 c=mix(c,irisColor,disc(iris,.757));
 vec3 deep=mix(vec3(.016,.006,.018),vec3(.084,.025,.034),smoothstep(.07,.55,-iris.y));
 c=mix(c,deep,disc(iris,pupil));
 float rim=disc(iris,.744);
 c*=.42+.58*smoothstep(0.,.38,upper-p.y);
 vec2 ref=iris+vec2(.12*gaze+drift,.16*lookUp);
 float dome=smoothstep(.02,.54,ref.y-.13*ref.x*ref.x);
 c+=mix(vec3(.123,.089,.126),vec3(.068,.15,.29),night)*rim*dome;
 float crescent=smoothstep(.32,.64,-ref.y)*exp(-pow(17.*abs(r-.603),2.));
 c+=(catchOn>.5?catchBounce:mix(vec3(.78,.334,.087),vec3(.21,.44,.78),night))*crescent;
 vec2 spot=ref-(catchOn>.5?catchAt:vec2(-.217,.251-.04*side));
 float halo=exp(-18.*dot(spot,spot));
 c+=vec3(.21,.17,.12)*(catchOn>.5?catchTint:vec3(1.))*halo;
 c=mix(c,catchOn>.5?vec3(1.,.986,.95)*catchTint:vec3(1.,.986,.95),disc(spot*vec2(1.05,.87),.137));
 c=mix(c,vec3(1.,.95,.84),disc(ref-vec2(.011,.406),.053));
 c=mix(c,vec3(1.,.835,.62),disc(ref-vec2(.263,-.277),.068));
 c+=vec3(.51,.45,.37)*disc(ref-vec2(.379,-.199),.027);
 float wet=1.-smoothstep(.0,.027,abs(p.y-lower-.026));
 c+=vec3(.35,.23,.153)*wet*smoothstep(.4,.85,opening)*(1.-smoothstep(.0,.72,abs(p.x+.21)));
 `)
}
export function animateDetail(m,t,night,mood,shock,step,freeze){
 const {sin,cos,exp}=Math
 const smile=Math.max(0,mood)
 m.cheeks.value=.17+.47*smile+.18*m.mouth.part.value+.14*shock+.035*sin(4*t)
 const phase=m.species==='rabbit'?0:m.species==='bear'?2:4
 const focus=Math.tanh(6*sin(2.43*t+phase+.42*sin(4*t)))
 for(const {uniforms:u,s,flex} of m.eyes){
  u.pupil.value=.526+.029*smile+.058*night-.069*shock+.008*cos(4.7*t+phase)
  u.drift.value=.023*sin(2.74*t+phase)
  u.night.value=+night
  u.gaze.value+=.024*focus+.009*sin(t*5.7+phase)
  u.lookUp.value+=.014*cos(2.1*t+phase)
  if(flex){
   const flick=exp(-(((t-1.19-s*.08)/.18)**2))
   flex.value=.037*sin(4.5*t+s)+.067*step+.08*flick+.064*freeze
  }
 }
}
export function shoeDetail(foot,r,bear){
 const trim=new T.MeshStandardMaterial({color:bear?'#cd9969':'#e3b683',roughness:.64})
 const pts=[]
 for(let i=0;i<=26;i++){
  const a=(i/26-.5)*2.7
  pts.push(new T.Vector3(.903*r*Math.sin(a),.034,.059+1.278*r*Math.cos(a)))
 }
 const seam=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),38,.0048,6,false),trim)
 foot.add(seam)
 const pad=new T.Mesh(new T.SphereGeometry(1,20,14),new T.MeshStandardMaterial({color:'#96604a'}))
 pad.position.set(0,-.127,.08);pad.scale.set(.074,.008,.076);foot.add(pad)
 for(const x of [-1,0,1]){
  const toe=pad.clone();toe.scale.set(.024,.012,.027);toe.position.set(.057*x,-.119,.19-.014*Math.abs(x));foot.add(toe)
 }
}
