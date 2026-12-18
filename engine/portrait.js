import {glassEyes,softCheeks,flexibleEar} from './detail'
import {look,LIGHTS} from './lighting'
// Sculpted local coordinates, +Z facing camera. Surface anchors also drive the face rig.
import * as T from 'three'
const {sin,cos,PI,sqrt,abs,min,max,exp}=Math
const v=(...a)=>new T.Vector3(...a),C=h=>new T.Color(h)
const sat=x=>min(1,max(0,x)),soft=x=>sat(x)**2*(3-2*sat(x)),bell=x=>exp(-x*x)
// Species-local surfaces keep each rig independent when several actors share a shot.
function speciesRig(species,plush=false,detail=false){
const bunny=species==='rabbit',bear=species==='bear',ham=species==='kongi',turtle=species==='turtle',otter=species==='otter',fox=species==='fox',cat=!bear&&!ham&&!bunny&&!turtle&&!otter
const H=plush ? (bear ? .692 : turtle ? .64 : otter ? .65 : fox ? .655 : .665) : bear?.677:.614
function width(y){
 if(plush)return .745*(1-.026*y/H+(ham ? .17 : bear ? .034 : turtle ? .11 : otter ? .12 : fox ? .1 : .069)*bell((y+.17)/.31))*(turtle?.97:fox?.97:1)
 return .739*(1-.061*y/H+(ham?.29:bear?.023:.088)*bell((y+.2)/.204))}
function sculpt(x,y){
 const u=abs(x)
 return (bear?.082*bell(u/.28)*bell((y+.12)/.22):turtle?.075*bell(u/.24)*bell((y+.17)/.15):otter?.09*bell(u/.25)*bell((y+.14)/.15):fox?.085*bell(u/.19)*bell((y+.13)/.13):ham?.09*bell((u-.434)/.23)*bell((y+.246)/.17):0)+.137*bell((u-.086)/.144)*bell((y+.152)/.113)
 +.049*bell(x/.16)*bell((y+.034)/.139)
 +.065*bell((u-.405)/.205)*bell((y+.217)/.159)
 -.03*bell((u-.282)/.167)*bell((y-.059)/.177)
 +.031*bell(x/.19)*bell((y+.327)/.096)
}
function front(x,y){return .622*sqrt(max(.00001,1-(y/H)**2-(x/width(y))**2))+sculpt(x,y)}
function headPoint(l,a){
 const y=H*sin(a),x=width(y)*cos(a)*sin(l)
 return v(x,y,.622*cos(a)*cos(l)+sculpt(x,y)*soft(cos(l)*3))
}
function add(parent,geo,mat){let obj=new T.Mesh(geo,mat);parent.add(obj);return obj}
function patch(root,w,h,fn,material){
 const geo=new T.PlaneGeometry(1,1,w,h),p=geo.attributes.position,c=[],uv=geo.attributes.uv
 for(let i=0;i<p.count;i++){
 const [pt,col]=fn(uv.getX(i),uv.getY(i));p.setXYZ(i,pt.x,pt.y,pt.z)
 if(col)c.push(col.r,col.g,col.b)
 }
 if(c.length)geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 geo.computeVertexNormals();return add(root,geo,material)
}
const ginger=C(bunny?'#fff6e9':turtle?'#8dbf68':otter?'#94643f':fox?'#ec8536':plush ? (bear?'#a76237':ham?'#ffc36b':'#ffb356') : bear?'#83431f':ham?'#ffb555':'#f59c46'),cream=C(bear?'#ad673c':turtle?'#ece6ad':otter?'#f3e0c3':fox?'#fff7ec':'#fff1d6'),russet=C('#ab4418'),honey=C('#ffcf85')
function coat(l,a){
 const col=baseCoat(l,a)
 if(!plush)return col
 const x=abs(l),y=H*sin(a)
 const tint=bell((x-(ham ? .64 : .65))/.205)*bell((y+.166)/.092)
 if(detail){
  const blush=bell((x-.718)/.244)*bell((y+.178)/.095)
  return col.lerp(C(bear?'#f8836a':'#ff7785'),(turtle?.42:otter?.6:fox?.45:.88)*blush)
 }
 return col.lerp(C(bear?'#ff8874':'#ff797d'),.84*tint)
}
function baseCoat(l,a){
 if(bunny)return ginger.clone().lerp(C('#f5d2c3'),.41*soft((abs(l)-.93)/.94)+.27*soft((-a-.12)/.71))
 if(fox){
  // Orange fur, white cheeks and jaw sweeping out to the sides, a darker crown.
  const x=abs(l),y=H*sin(a)
  const pale=soft((-.13-y+.12*bell((x-.6)/.32)+.03*bell(x/.2))/.05)*soft((1.15-x)/.15)
  return ginger.clone().multiplyScalar(1-.1*soft((y-.3)/.14)).lerp(cream,pale)
 }
 if(otter){
  // Brown fur with a pale muzzle, cheeks and chin, and a slightly darker crown.
  const x=abs(l),y=H*sin(a)
  const pale=soft((-.03-y+.09*bell(x/.3))/.06)*soft((.9-x)/.14)
  return ginger.clone().multiplyScalar(1-.12*soft((y-.32)/.14)).lerp(cream,pale)
 }
 if(turtle){
  // Olive skin, a pale jaw and a few darker scale spots on the crown.
  const x=abs(l),y=H*sin(a)
  const col=ginger.clone().lerp(cream,soft((-.23-y+.04*bell(x/.25))/.06))
  const spot=soft((sin(l*9.3+1.1)*sin(a*11.7)-.55)/.12)*soft((y-.12)/.1)
  return col.lerp(C('#5f8f45'),.55*spot).multiplyScalar(1-.12*bell((x-.9)/.3))
 }
 const x=abs(l),y=H*sin(a)
 if(bear)return ginger.clone().lerp(C('#e4ac72'),soft((1.13-Math.hypot(x/.485,(y+.153)/.247))/.24))
 if(ham)return ginger.clone().lerp(cream,soft((-.024-y+.075*bell(x/.23)+.07*bell((x-1.26)/.38))/.09))
 const col=ginger.clone().lerp(honey,.36*bell(x/.31)*bell(y/.38))
 const border=-.05-.176*(1-bell(x/.44))+.118*bell((x-1.44)/.53)
 col.lerp(cream,soft((border-y)/.067+.53))
 let band=0
 for(let i=0;i<2;i++){
 let d=a-(i?.61:.405),center=i?(.284+.21*d):0
 band=max(band,soft((.113*sqrt(sat(d*3.7))-abs(x-center))/.024)*soft(d/.08))
 }
 for(let i=0;i<3;i++){
 const d=x-(.83+.053*abs(i-1))
 const mid=.176-i*.226+.109*d+.042*sin(d*4)
 band=max(band,soft((.128*sqrt(sat(d*.99))-abs(a-mid))/.037)*soft(d*6)*soft((2.9-x)*2))
 }
 col.lerp(russet,band*.85)
 col.lerp(C('#ff9665'),.37*bell((x-.7)/.21)*bell((y+.154)/.082))
 return col.multiplyScalar(1-.29*bell((x-.412)/.305)*bell((y-.15)/.17))
}
function velvet(sun={value:.92},thin=false){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})
 // V11.5 furLight: THIN marks ears (light passes through them from behind).
 if(thin)m.defines={THIN:''}
 m.onBeforeCompile=s=>{s.uniforms.keylight=sun;s.uniforms.hairRim=sun.rim??{value:new T.Vector3()}
 s.uniforms.lookOn=look.on;s.uniforms.lookFur=look.fur;s.uniforms.lookDirs=look.dirs;s.uniforms.lookColors=look.colors;s.uniforms.lookSky=look.sky
 s.fragmentShader=`uniform vec3 hairRim;uniform float keylight;uniform float lookOn,lookFur;uniform vec3 lookDirs[${LIGHTS}],lookColors[${LIGHTS}],lookSky;\n`+s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing) normal=-normal;').replace('#include <opaque_fragment>',`
 vec3 nF=normal;
 float grazing=pow(1.0-clamp(dot(nF,normalize(vViewPosition)),0.0,1.0),3.2);
 if(lookOn>.5&&lookFur>.5){
  // Every real light: a fur edge lit from its side, strongest when the light is behind the actor; ears glow
  // where a light behind them shines through. The ambient fill and shadow-side rim take the sky light colour.
  vec3 V=normalize(vViewPosition),trans=vec3(0.);
  float side=0.;
  for(int i=0;i<${LIGHTS};i++){
   vec3 L=normalize((viewMatrix*vec4(lookDirs[i],0.)).xyz);
   float s=smoothstep(-.2,.89,dot(nF,L)),behind=smoothstep(-.3,.9,-dot(V,L));
   trans+=lookColors[i]*s*(.3+.7*behind);
   side=max(side,s*clamp(dot(lookColors[i],vec3(.2126,.7152,.0722))*.5,0.,1.));
   #ifdef THIN
   outgoingLight+=diffuseColor.rgb*lookColors[i]*max(0.,-dot(nF,L))*behind*.12;
   #endif
  }
  outgoingLight+=diffuseColor.rgb*.145*lookSky;
  outgoingLight+=pow(grazing,.73)*(.31*trans+.067*lookSky);
  outgoingLight+=lookSky*vec3(.20,.15,.29)*grazing*(1.-side);
 }else{
 float sideLight=smoothstep(-.2,.89,dot(nF,normalize(vec3(-.76,.62,.08))));
 float transmission=pow(grazing,.73)*(.24+1.02*sideLight);
 outgoingLight+=diffuseColor.rgb*(.145+vec3(.012,.014,.06)*(1.-sideLight));
 outgoingLight+=vec3(1.,.54,.19)*transmission*(.28+1.47*keylight);
 outgoingLight+=vec3(.20,.15,.29)*grazing*(1.-sideLight);
 }
 if(hairRim.x>0.){
  float edge=smoothstep(-.18,.84,dot(nF,normalize(vec3(hairRim.y,.54,-.07))));
  vec3 back=mix(vec3(.34,.72,1.25),vec3(1.42,.66,.21),.5+.5*hairRim.z);
  outgoingLight+=back*hairRim.x*edge*(2.1*grazing+.33*pow(grazing,.32));
 }
 #include <opaque_fragment>`)}
 return m
}
// Tapered fibers rooted in object space. A seeded groom keeps the coat stable between frames.
function groom(parent,count,seed,sample,material){
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const pos=[],colors=[],norm=[]
 for(let i=0;i<count;i++){
 let a=sample(rnd);if(!a)continue
 let [pt,n,dir,len,w,col]=a
 dir.addScaledVector(n,-dir.dot(n)).normalize()
 let span=v().crossVectors(n,dir).normalize().multiplyScalar(w)
 let end=pt.clone().addScaledVector(dir,len).addScaledVector(n,len*(.29+.26*rnd()))
 let brightness=.75+rnd()*.44
 for(let j=0;j<3;j++){
 let p=j===2?end:pt.clone().addScaledVector(span,j?-1:1)
 pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z)
 let b=brightness*(j===2?1.16:.92);colors.push(col.r*b,col.g*b,col.b*b)
 }
 }
 const geo=new T.BufferGeometry()
 for(let [key,data] of Object.entries({position:pos,color:colors,normal:norm}))geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
 return add(parent,geo,material)
}
// Five vertices per bent ribbon. Changing loft does not slide its roots.
function tufts(parent,count,seed,length,sun,fn){
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const xyz=[],nrm=[],rgb=[],delta=[],index=[]
 const material=velvet(sun),base=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
  base(shader)
  shader.uniforms.loft=length
  shader.uniforms.fiberFlow=length.flow
  shader.vertexShader='attribute vec3 displacementFur;uniform float loft;uniform vec4 fiberFlow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+loft*displacementFur;
   // Bend each ribbon from its root. Project the breeze into the skin tangent plane.
   if(dot(fiberFlow.xyz,fiberFlow.xyz)>0.0000001){
    float span=length(displacementFur);
    float ripple=sin(dot(position,vec3(13.,8.,3.))-fiberFlow.w);
    vec3 drift=fiberFlow.xyz*(1.+.23*ripple);
    drift-=normal*dot(normal,drift);
    vec3 strand=displacementFur+drift*span*smoothstep(0.,.073,span);
    transformed+=loft*(strand*(span/max(.000001,length(strand)))-displacementFur);
   }`)
 }
 material.customProgramCacheKey=()=> 'curved-fiber'
 for(let i=0;i<count;i++){
  const data=fn(random)
  if(!data)continue
  let [p,n,t,len,w,c]=data
  t.addScaledVector(n,-t.dot(n)).normalize()
  const binormal=v().crossVectors(n,t).normalize()
  const light=.88+.23*random(),lift=.39+.37*random(),drift=(random()-.5)*.26
  const offset=xyz.length/3
  for(let j=0;j<5;j++){
   const u=[0,0,.52,.52,1][j]
   const point=p.clone().addScaledVector(binormal,(j%2?-1:1)*(1-u)*w)
   const along=t.clone().multiplyScalar(len*u).addScaledVector(n,len*(lift*u+.125*sin(PI*u))).addScaledVector(binormal,len*drift*u*u)
   const normal=n.clone().addScaledVector(t,.15*u).addScaledVector(binormal,.14*drift).normalize()
   xyz.push(point.x,point.y,point.z);delta.push(along.x,along.y,along.z)
   nrm.push(normal.x,normal.y,normal.z)
   const b=light*(.79+.48*u);rgb.push(c.r*b,c.g*b,c.b*b)
  }
  for(const j of [0,1,2,2,1,3,2,3,4])index.push(offset+j)
 }
 const geometry=new T.BufferGeometry()
 for(const [name,values] of Object.entries({position:xyz,color:rgb,normal:nrm,displacementFur:delta}))geometry.setAttribute(name,new T.Float32BufferAttribute(values,3))
 geometry.setIndex(index)
 return add(parent,geometry,material)
}

function fur(head,length,sun){
 const m=velvet(sun)
 const skin=patch(head,196,116,(u,t)=>{let l=(u-.5)*2*PI,a=(t-.5)*PI;return [headPoint(l,a),coat(l,a)]},m)
 if(turtle)return skin
 groom(head,detail?82300:59500,772,r=>{
 let l=(r()-.5)*4.64,a=Math.asin(2*r()-1),pt=headPoint(l,a),{x,y}=pt
 let n=headPoint(l+.001,a).sub(pt).cross(headPoint(l,a+.001).sub(pt)).normalize()
 let side=Math.tanh(x*11),cheek=bell((y+.21)/.22)*soft(abs(x)*2.3)
 let dir=v(side*.93+(r()-.5)*.38,Math.tanh((y-.056)*8)*.76+cheek*.45+(r()-.5)*.41,-.37)
 const size=(.014+.032*cheek+.016*max(0,y))*(.65+r()*.77)
 return [pt,n,dir,size,.0012+r()*.0011,coat(l,a)]
 },m)
 // Short dense undercoat plus secondary tufts following the cheek, chin and crown.
 tufts(head,detail?46600:32600,537,length,sun,r=>{
  let l=(r()-.5)*4.2,a=Math.asin(r()*2-1),p=headPoint(l,a),{x,y}=p,u=abs(x)
  const cheek=soft((u-.344)/.32)*bell((y+.223)/(detail ? .305 : .217)),crown=soft((y-.41)/.19)
  let side=Math.tanh(x*12),chin=soft((-y-.353)/.22)
  const limit=max(cheek,crown,chin*.73,soft((u-.48)/.22)*.5)
  if(limit<.05)return
  let n=headPoint(l+.001,a).sub(p).cross(headPoint(l,a+.001).sub(p)).normalize()
  let tuft=sin(64*y+4*cos(5*l))*.19+.09*sin(134*y+13*l)
  let dir=v(side*(.8+.17*r())+.35*crown,cheek*(tuft-.27)-.55*chin+.95*crown+(r()-.5)*.28,-.39-.43*crown)
  let len=(.024+(detail ? .036 : .049)*cheek+.031*chin+.027*crown)*(.64+r()*.69)*limit
  let c=coat(l,a)
  c.multiplyScalar(.93+tuft*.35)
  return [p,n,dir,len,.0018+r()*.0013,c]
 })
 // The parting between the ears has longer guard hairs directed slightly sideways.
 tufts(head,detail?2650:1150,831,length,sun,r=>{
  const x=(r()-.5)*.235,z=r()*.21-.07
  const n=v(x/.74,sqrt(1-(x/.74)**2-(z/.622)**2),z/.622).normalize()
  const p=v(n.x*width(n.y*H),n.y*H,z)
  return [p,n,v(.68+.75*r(),.4,-.52+.38*r()),(detail ? .089+.071*r() : .056+.047*r())*bell(x/.117),.0021,ginger]
 })
 return skin
}
function rabbitEar(head,s,length,sun){
 const root=new T.Group();head.add(root)
 root.position.set(.282*s,.438,-.068)
 const mat=velvet(sun,true)
 // Rounded, concave ear with a soft bend at the tip.
 function point(a,b){
  const t=.5+.5*sin(b),u=sin(a)*cos(b),z=cos(a)*cos(b)
  const fold=soft((t-.64)/.39)*(s<0?1:.23)
  const inset=soft((z-.46)*3)*bell(u/.64)
  return v((detail ? .204 : .189)*u+.074*s*t*t+s*.083*fold,.969*t-.066-.115*fold,.118*z-.063*inset+.19*fold-.041*t)
 }
 function color(a,b){
  const t=.5+.5*sin(b),u=sin(a)*cos(b)
  const inside=cos(a)>0?soft((1-Math.hypot(u/.677,(t-.536)/.387))/.19):0
  return ginger.clone().lerp(C(detail?'#ff728c':'#ff8b9a').lerp(C('#ffc5bb'),t*.83),inside)
 }
 patch(root,70,58,(u,t)=>{
  const a=2*PI*u,b=PI*(t-.5)
  return [point(a,b),color(a,b)]
 },mat)
 if(detail)tufts(root,4600,s<0?989:173,length,sun,r=>{
  const a=(r()<.5?1:-1)*(.75+.62*r()),b=(r()-.5)*2.47
  const p=point(a,b),n=point(a+.001,b).sub(p).cross(point(a,b+.001).sub(p)).normalize()
  return [p,n,v(-sin(a)*.35,1,.16),.013+.022*r(),.0013,color(a,b)]
 })
 groom(root,detail?17200:11900,s<0?84:73,r=>{
  const a=2*PI*r(),b=Math.asin(2*r()-1)
  const p=point(a,b),n=point(a+.001,b).sub(p).cross(point(a,b+.001).sub(p)).normalize()
  const len=(.011+.024*abs(sin(a)))*(.65+r()*.78)
  return [p,n,v(.45*sin(a),.82,-.12),len,.0016,color(a,b)]
 },mat)
 return root
}

function ear(head,s,length,sun){
 if(bunny)return rabbitEar(head,s,length,sun)
 if(turtle){const g=new T.Group();head.add(g);return g}
 if(!cat){
  const root=new T.Group();head.add(root);root.position.set(otter?s*.6:s*.52,otter?.36:.468,otter?-.13:-.057)
  const radius=otter?.165:plush ? (bear ? .251 : .238) : bear?.218:.201
  const mat=velvet(sun,true)
  function surface(u,t){
   const a=2*PI*u,b=PI*(t-.5)
   return v(radius*sin(a)*cos(b),radius*sin(b),radius*.56*cos(a)*cos(b))
  }
  patch(root,48,26,(u,t)=>{
   const pt=surface(u,t),inner=soft((pt.z/radius-.36)*18)
   pt.z-=inner*.041
   return [pt,ginger.clone().lerp(C(bear?'#522824':otter?'#4f2f20':'#fc8e75'),inner)]
  },mat)
  groom(root,3000,s>0?94:109,r=>{
    const b=surface(r(),r()),n=v(b.x,b.y,b.z*2).normalize()
    if(b.z>radius*.39)return
    return [b,n,v(s*.5,.75,-.13),.022*r(),.0016,ginger]
  },mat)
  return root
 }
 const root=new T.Group();head.add(root);root.position.set(s*.409,.352,-.072);if(plush)root.scale.set(1,.89,1)
 if(fox){root.position.set(s*.42,.4,-.09);root.scale.set(.95,1.32,1);root.rotation.z=-s*.08}
 const m=velvet(sun,true),inner=C(fox?'#fff3e4':'#af4b44'),pink=C(fox?'#ffe6d2':'#ffa18a'),tip=C('#3a221b')
 function pt(u,t){
 const w=.309*Math.pow(max(.00002,1-t),.425)
 const inside=soft(t*7)*soft((1-t)*6)*bell(u/.65)
 return v(u*w,.588*t-.055,.153-.099*u*u*(1-t)-.127*inside+.021*t)
 }
 function tint(u,t){let f=soft((.78-abs(u))/.18)*soft((t-.15)*12)*soft((.922-t)*9)
 const col=ginger.clone().lerp(honey,fox?0:abs(u)*.43).lerp(inner.clone().lerp(pink,t),f)
 return fox?col.lerp(tip,soft((t-.7)/.08)):col}
 patch(root,42,40,(u,t)=>[pt(2*u-1,t),tint(2*u-1,t)],m)
 patch(root,36,30,(u,t)=>{let x=1-2*u,p=pt(x,t);p.z-=.167*sqrt(1-x*x)*sqrt(1-t);return [p,ginger]},m)
 groom(root,4100,s<0?42:75,r=>{
 let u=r()*2-1,t=1-(1-r())**.72,base=pt(u,t)
 let n=pt(u+.001,t).sub(base).cross(pt(u,t+.001).sub(base)).normalize()
 let edge=bell((abs(u)-.74)/.13)
 return [base,n,v(-u*(edge+.29),.77+r()*.65,0),(.009+.036*edge)*(.5+r()),.0016,tint(u,t)]
 },m)
 tufts(root,2770,s<0?102:47,length,sun,r=>{
  const u=r()*2-1,t=.13+.85*r(),base=pt(u,t)
  const n=pt(u+.001,t).sub(base).cross(pt(u,t+.001).sub(base)).normalize()
  const edge=soft((abs(u)-.55)/.26)
  const tuft=bell((u+.55*s)/.34)*bell((t-.34)/.19)
  const col=tint(u,t).lerp(cream,tuft*.88+edge*.13)
  return [base,n,v(-u*(.9+tuft),.45+r()*.43,.035),(.013+.019*edge+.086*tuft)*(.45+r()),.0017,col]
 })
 return root
}
function ribbon(root,c,path,r,segments=25){
 const obj=patch(root,segments,6,(t,u)=>{
 let p=path(t),tangent=path(t+.0001).sub(p).normalize(),side=v(0,0,1).cross(tangent).normalize()
 return [p.addScaledVector(side,r(t)*cos(u*PI)).addScaledVector(v(0,0,1),r(t)*sin(u*PI))]
 },new T.MeshStandardMaterial({color:c,side:T.DoubleSide}))
 return obj
}
function eye(head,s,length,sun){
 const uniforms={plush:{value:+plush},glare:{value:0},opening:{value:1},gaze:{value:0},size:{value:1},side:{value:s},lookUp:{value:0},mood:{value:0},
  // V11.5 furLight eyes: catchlight position (iris space) and colours from the real lights; catchOn 0 keeps the old ones.
  catchOn:{value:0},catchAt:{value:new T.Vector2()},catchTint:{value:new T.Vector3(1,1,1)},catchBounce:{value:new T.Vector3()}}
 const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 varying vec2 q;
 void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 q;uniform float glare,plush,opening,gaze,size,side,lookUp,mood,catchOn;uniform vec2 catchAt;uniform vec3 catchTint,catchBounce;
 float disc(vec2 p,float r){float a=max(.004,fwidth(length(p))*.66);return 1.-smoothstep(r-a,r+a,length(p));}
 void main(){
 vec2 p=q*1.18;
 float x=p.x*side;
 if(abs(x)>1.14)discard;
 float curve=sqrt(max(0.,1.-x*x));
 float shut=${bear?"0.216-.60*abs(x)":"-.23+.22*x*x+.095*x"};
 float upper=mix(shut,curve*.99+.092*x-.18*x*max(-mood,0.)*curve+glare*(.64*x-.13)*curve,opening);
 float lower=mix(${bear?"mix(shut,-.23+.22*x*x,smoothstep(0.,.56,opening))":"shut"},(-.888+.173*max(mood,0.))*curve+.076*x,opening);
 float lash=${bear?"2.0":ham?"1.31":"1."}*(.048+.038*x+.034*opening)*(1.-smoothstep(.84,1.14,x));
 float wing=.081+.78*(x-1.)+opening*(.24+.043*mood);
 bool tip=x>.949&&abs(p.y-wing)<(1.14-x)*.39;
 if(tip&&${bear?"false":"true"}){gl_FragColor=vec4(.038,.013,.014,1.);}
 else {
 if(abs(x)>1.||p.y<lower-.022||p.y>upper+lash)discard;
 vec2 iris=(p-vec2(gaze-.081*side,.014+lookUp))*vec2(1.,.97)/size;
 float r=length(iris),a=atan(iris.y,iris.x);
 vec3 c=mix(vec3(.98,.913,.763),vec3(.61,.354,.237),smoothstep(.64,1.1,length(p)));
 float flecks=sin(a*76.+r*7.)*.091+cos(a*131.)*.075;
 vec3 amber=mix(vec3(.12,.031,.009),vec3(.89,.317,.033),clamp(.42-iris.y+flecks,0.,1.));
 amber=mix(amber,vec3(.057,.011,.005),smoothstep(.613,.732,r));
 c=mix(c,amber,disc(iris,.74));
 c=mix(c,vec3(.029,.009,.013),disc(iris,.505+.066*plush));
 c*=.49+.51*smoothstep(0.,.38,upper-p.y);
 c+=vec3(.14,.1,.112)*smoothstep(.08,.51,iris.y+.09*iris.x)*disc(iris,.71);
 vec2 window=catchOn>.5?iris-catchAt:iris+vec2(.242+.074*gaze,-.279-.053*side);
 float gloss=1.-smoothstep(.02+.031*plush,.12+.019*plush,length(window*vec2(1.,.66+.18*plush))-.021);
 c+=vec3(.46,.22,.115)*disc(iris,.68)*smoothstep(.34,.68,iris.y);
 c=mix(c,catchOn>.5?vec3(1.,.986,.877)*catchTint:vec3(1.,.986,.877),gloss);
 c=mix(c,vec3(1.,.92,.79),disc(iris-vec2(-.063,.441),.048));
 c=mix(c,vec3(1.,.854,.64),disc(iris-vec2(.235,-.297),.061+.014*plush));
 c=mix(c,vec3(.035,.009,.008),smoothstep(upper-.029,upper+.004,p.y));
 c=mix(c,vec3(.206,.076,.033),.33*(1.-smoothstep(.0,.058,p.y-lower)));
 if(p.y<lower)c*=.42;
 if(opening<.12)c=vec3(.035,.009,.008);
 gl_FragColor=vec4(c,1.);}
 #include <colorspace_fragment>
 }`})
 if(detail)glassEyes(m,bear,ham)
 const rx=plush?(bear?.167:ham?.218:.207):bear?.149:ham?.231:.212,ry=plush?(bear?.164:ham?.234:.215):bear?.133:ham?.225:.192
 const point=(a,b)=>{const x=s*(plush?.29:.28)+rx*a,y=(plush?(ham?.046:.019):ham?.085:.045)+ry*b
 return v(x,y,front(x,y)+(bear?.052:.021)+.078*max(0,1-a*a-b*b))}
 patch(head,34,32,(u,t)=>[point((u-.5)*2.36,(t-.5)*2.36)],m)
 // The iris is painted on a curved mesh. A virtual optical centre behind its
 // neutral shader centre gives a calibrated direction without changing geometry.
 const neutral=point(-.081*s,.014),depth=rx*.56
 const optic={neutral,origin:neutral.clone().add(v(0,0,-depth)),rx,ry,depth}
 const brow=ribbon(head,bunny?'#986353':bear?'#381d16':turtle?'#f4f0e6':otter?'#4a2a1c':fox?'#5b2a14':'#73331b',t=>{
 let x=s*(.149+t*.242),y=.288+.052*sin(PI*t)+.017*t
 return v(x,y,front(x,y)+.027)},t=>.002+.023*max(0,sin(PI*t))**.6)
 const e=ear(head,s,length,sun)
 return {s,e,uniforms,brow,optic,flex:detail&&bunny?flexibleEar(e):null}
}
function portrait(body){
 const head=new T.Group();body.add(head);head.position.z=.035
 const coatLength={value:1,flow:{value:new T.Vector4()}},sunPower={value:.92,rim:{value:new T.Vector3()}}
 const skin=fur(head,coatLength,sunPower)
 const cheeks=detail?softCheeks(head):null
 const eyes=[-1,1].map(s=>eye(head,s,coatLength,sunPower))
 function oval(root,color,x,y,z,w,h,d,roughness=.7){
 const obj=add(root,new T.SphereGeometry(1,36,22),new T.MeshStandardMaterial({color,roughness}))
 obj.scale.set(w,h,d);obj.position.set(x,y,z);return obj}
 const nose=oval(head,bear||otter||fox?'#2f1c19':turtle?'#4d7536':'#ef7f79',0,-.083,bear?.867:otter?.83:fox?.85:.794,bear?.126:turtle?.05:otter?.108:fox?.082:.071,bear?.083:turtle?.022:otter?.07:fox?.055:.052,bear?.074:otter?.06:fox?.05:.035,.32)
 if(plush)nose.scale.multiplyScalar(.78)
 if(detail){
  nose.material.roughness=.22
  if(bear)oval(head,'#a76253',-.027,-.053,.92,.018,.007,.004)
  if(otter||fox)oval(head,'#9a6a5c',-.022,-.063,otter?.885:.893,.014,.006,.004)
 }
 const attr=nose.geometry.attributes.position
 for(let i=0;i<attr.count;i++)attr.setX(i,attr.getX(i)*(1+.52*attr.getY(i)))
 nose.geometry.computeVertexNormals()
 if(!bear&&!turtle&&!otter&&!fox)oval(head,'#ffb7a2',-.019,-.063,.826,.018,.006,.004)
 if(fox){
  // Sparkle by the grin; stage.js makes it twinkle.
  const star=new T.Shape();star.moveTo(0,1)
  for(let i=1;i<=8;i++){const r=i%2?.28:1;star.lineTo(r*sin(i*PI/4),r*cos(i*PI/4))}
  const sp=add(head,new T.ExtrudeGeometry(star,{depth:.1,bevelEnabled:false}),new T.MeshStandardMaterial({color:'#fffbe8',emissive:'#fff0a8',emissiveIntensity:1.2}))
  sp.name='sparkle';sp.scale.setScalar(.055);sp.position.set(.3,-.2,front(.3,-.2)+.06)
 }
 if(otter){
  // White wireless earbuds tucked under the ears.
  const pod=new T.MeshStandardMaterial({color:'#fbfbf8',roughness:.18})
  for(const s of [-1,1]){
   const bud=new T.Group();bud.name='earbud';head.add(bud);bud.position.set(s*.79,.15,.06);bud.rotation.set(0,s*.9,s*.15)
   add(bud,new T.SphereGeometry(.058,18,14),pod)
   const stem=add(bud,new T.CapsuleGeometry(.02,.1,6,10),pod);stem.position.set(0,-.085,.014)
  }
 }
 if(turtle){
  // Half-moon reading glasses low on the snout, with a thin chain.
  const frames=new T.Group();frames.name='readers';head.add(frames)
  const gold=new T.MeshStandardMaterial({color:'#d8b25a',metalness:.6,roughness:.25})
  for(const s of [-1,1]){
   const rim=add(frames,new T.TorusGeometry(.15,.011,10,40,PI),gold)
   rim.position.set(s*.2,-.035,.78);rim.rotation.set(0,s*.22,PI)
   const top=add(frames,new T.BoxGeometry(.3,.014,.012),gold);top.position.set(s*.2,-.035,.785);top.rotation.y=s*.22
   const lens=add(frames,new T.CircleGeometry(.15,32,PI,PI),new T.MeshStandardMaterial({color:'#e9f6ff',transparent:true,opacity:.22,roughness:.05}))
   lens.position.set(s*.2,-.035,.78);lens.rotation.y=s*.22
   add(frames,new T.TubeGeometry(new T.CatmullRomCurve3([v(s*.35,-.04,.74),v(s*.55,-.25,.6),v(s*.6,-.5,.38)]),16,.005,6),gold)
  }
  add(frames,new T.TubeGeometry(new T.CatmullRomCurve3([v(-.06,-.03,.8),v(0,-.005,.81),v(.06,-.03,.8)]),10,.009,6),gold)
 }
 if(bunny){
  // Tiny carrot barrette, attached to the fur below the ear.
  const pin=new T.Group();head.add(pin)
  pin.position.set(-.474,.4,front(-.474,.4)+.042);pin.rotation.z=.64
  oval(pin,'#ff8333',0,-.013,0,.055,.096,.042)
  for(const s of [-1,1])oval(pin,'#75bc78',s*.024,.092,0,.022,.053,.017).rotation.z=-s*.5
 }
 const mouth=lips(head)
 if(bear){
  const frames=new T.Group();frames.name='frames';head.add(frames)
  const gold=new T.MeshStandardMaterial({color:'#ffcb59',metalness:.54,roughness:.23})
  for(const s of [-1,1]){
   const ring=add(frames,new T.TorusGeometry(.213,.013,12,64),gold)
   ring.position.set(s*.297,.036,.721);ring.rotation.y=s*.31
   const arm=add(frames,new T.TubeGeometry(new T.CatmullRomCurve3([v(s*.496,.057,.653),v(s*.697,.069,.34),v(s*.749,.114,-.046)]),18,.011,8),gold)
  }
  add(frames,new T.TubeGeometry(new T.CatmullRomCurve3([v(-.096,.04,.788),v(0,.075,.79),v(.096,.04,.788)]),16,.012,8),gold)
 }
 if(ham){
  for(const s of [-1,1]){
   for(let j=0;j<3;j++){
    const x=.478-j*.018,y=(plush ? .112 : .156)+j*.024
    ribbon(head,'#3c211d',t=>v(s*(x+.087*t),y+.045*t+.038*t*t,front(x,y)+.046),t=>.012*(1-t)+.001)
   }
  }
 }
 for(const s of [-1,1]){

 if(!bear&&!bunny&&!turtle)for(let j=0;j<3;j++){
 const x=s*(.191+.039*j),y=-.158-.031*(j%2)
 oval(head,otter?'#6b4630':fox?'#8a4a26':'#bd7645',x,y,front(x,y)+.009,.008,.008,.005)
 ribbon(head,'#fff6e4',t=>{
 let x=s*(.298+.58*t),y=-.175-.044*j+.104*sin(t*2.12)-j*t*.1
 return v(x,y,.611-.183*t-.048*t*t)},t=>.0047*(1-.92*t),22)
 }}
 ribbon(head,'#884536',t=>{let y=-.117-.088*t;return v(0,y,front(0,y)+.015)},()=>.006)
 return {skin,head,eyes,mouth,coatLength,sunPower,cheeks}
}
// The lips are sculpted in the same coordinate space as the muzzle. Varying the
// contours continuously avoids a hard mesh swap from a smile to an open mouth.
function lips(head){
 const uniforms={part:{value:0},mood:{value:0},art:{value:new T.Vector4()}}
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 varying vec2 q;
 uniform vec4 art;uniform float part;
  void main(){ q=uv*2.-1.; vec3 lip=position;lip.z+=.044*art.y*art.w*smoothstep(.0,.24,part);gl_Position=projectionMatrix*modelViewMatrix*vec4(lip,1.); }`,
 fragmentShader:`
 varying vec2 q;uniform float mood,part;uniform vec4 art;
 void main(){
 float smile=max(mood,0.),frown=max(-mood,0.);
 float width=mix(.42+.46*smile+.05*frown,(.577+.105*smile)*art.x,art.w);
 float x=(q.x-.068*frown*(1.-art.y))/min(.967,width);
 float d=abs(x);
 if(d>=1.)discard;
 float h=sqrt(max(0.,1.-x*x));
 float rise=.31+smile*(.36*x*x-.15*sin(3.14*d))-.39*frown*x*x+.17*frown*x;
 rise=mix(rise,.298,art.y*.94);
 float arc=.40*art.y*art.w*part;
  float upper=rise+.092*part*h+arc*(h-1.);
 float lower=rise-(.077+.99*part)*h+arc*(h-1.);
 float aa=max(.008,fwidth(q.y)*.8);
 if(q.y>upper+aa||q.y<lower-aa)discard;
 vec3 c=mix(vec3(.119,.024,.018),vec3(.052,.007,.012),part);
 float tongue=lower+.397*part*(1.-pow(abs(x-.08),2.));
 c=mix(c,vec3(.89,.172,.184),smoothstep(.04,.14,tongue-q.y)*smoothstep(.32,.69,part));
 ${ham?`
 // Hamster incisors: two rounded teeth hung from the upper lip line, so they follow every mouth shape.
 float open=smoothstep(.05,.2,part),below=upper-q.y,len=(.26+.14*part)*open;
 vec2 tp=vec2(abs(x)-.225,below-(len-.25)*.5),tb=vec2(.205,(len+.25)*.5);
 vec2 tk=abs(tp)-tb+.09;
 float sd=length(max(tk,0.))+min(max(tk.x,tk.y),0.)-.09,sa=max(.006,fwidth(sd));
 vec3 ivory=vec3(1.,.975,.9)*mix(.84,1.,smoothstep(.0,.16,below));
 c=mix(c,vec3(.62,.38,.33),open*(1.-smoothstep(-sa,sa,sd)));
 c=mix(c,ivory,open*(1.-smoothstep(-sa,sa,sd+.026)));`:`
 float teeth=${plush?"0.10":"0.37"}*part*smile;
 teeth+=.42*art.z*smoothstep(.03,.19,part);
 if(teeth>.012&&d<.78)c=mix(c,vec3(.98,.874,.71),smoothstep(.0,.016,q.y-upper+teeth*h)*smoothstep(0.,.014,upper-q.y));`}
 c=mix(c,vec3(.36,.096,.05),.29*smoothstep(.64,.99,d));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 patch(head,52,38,(u,t)=>{
 const x=(u-.5)*(bunny ? .302 : plush ? .346 : .426),y=-.25+(t-.5)*.308
 return [v(x,y,front(x,y)+.018)]
 },mat)
 return {...uniforms,depth:front(0,-.25)+.018}
}
function tiltBrow({brow,s},worry,lift,asym){
 const geo=brow.geometry,uv=geo.attributes.uv,p=geo.attributes.position
 for(let i=0;i<uv.count;i++){
 const t=uv.getX(i),u=uv.getY(i)
 const x=s*(plush ? .174+.196*t : .141+.264*t)
 const arc=sin(PI*t),y=(ham?.336:bear?.328:turtle?.31:.287)+.043*arc+.012*t+worry*(.095-.158*t)+lift*.036+s*asym*.019
 const r=.0018+(plush ? (bear||turtle ? .032 : .014) : bear?.049:.021)*max(0,arc)**.55
 const py=y+r*cos(PI*u)
 p.setXYZ(i,x,py,front(x,py)+.024+.76*r*sin(PI*u))
 }
 p.needsUpdate=true;geo.computeVertexNormals()
}
function express(m,blink,ears,shock,t,gaze,mood,lookUp,part,expression){
 const worry=sat(-mood),happy=sat(mood)
 for(const eye of m.eyes){
 const {s,e,uniforms}=eye
 const twitch=ears*bell((t-2.135)/.115)*sin(27*(t-2.02))
 e.rotation.z=(cat?1:.23)*-s*(.313+.83*ears+.073*s*ears+(s>0?.158:-.061)*twitch+.017*sin(t*5+s))

 e.rotation.x=-.04+.18*ears
 e.rotation.y=s*(.19+.106*ears)
 uniforms.opening.value=(bear?1-soft((mood-.48)/.28):turtle?.6:otter?.86:fox?.72:1)*blink*min(1,(plush ? .895 : .80)+.22*shock-.083*happy+.018*s*ears)
 uniforms.size.value=(plush ? 1.17-.023*happy-.066*shock : 1.00+.034*happy-.364*shock)*(turtle?.86:fox?.93:1)
 uniforms.gaze.value=gaze*(plush ? .34 : .503)
 uniforms.lookUp.value=lookUp*(plush ? .32 : .48)
 uniforms.mood.value=mood
 const glare=expression?.glare??0
 uniforms.glare.value=glare
 const lift=expression?(s<0?expression.browL:expression.browR):0
 tiltBrow(eye,worry-1.69*glare,shock+.28*happy+lift*2.2,ears)
 }
 m.mouth.mood.value=mood
 m.mouth.part.value=sat(part??(.04+.87*shock+.51*happy-.14*worry))
}

// Continuous tapered tail with a striped coat. Blend each ring between the two nearest joints.
function tailCoat(parent,chain){
 const m=velvet(),joints=chain.map(()=>new T.Matrix4()),inverse=new T.Matrix4()
 const light=m.onBeforeCompile
 m.onBeforeCompile=shader=>{
 light(shader);shader.uniforms.bonesTail={value:joints}
 shader.vertexShader='uniform mat4 bonesTail[13];\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
 float f=clamp(-position.z/.099,0.,12.);
 int j=min(int(f),11);
 mat4 A=bonesTail[j], B=bonesTail[j+1];
 vec3 objectNormal=normalize(mix(mat3(A)*normal,mat3(B)*normal,f-float(j)));`)
 .replace('#include <begin_vertex>',`
 vec3 pa=(A*vec4(position.xy,position.z+.099*float(j),1.)).xyz;
 vec3 pb=(B*vec4(position.xy,position.z+.099*float(j+1),1.)).xyz;
 vec3 transformed=mix(pa,pb,f-float(j));`)
 }
 function pos(a,t){
 let r=(.075+.036*t)*sqrt(1-sat((t-.9)*10)**2)
 return v(r*cos(a),r*sin(a),-1.31*t)}
 function color(t){return ginger.clone().lerp(russet,soft(.5+3*sin(t*20))).lerp(cream,soft((t-.804)*39))}
 const skin=patch(parent,28,90,(u,t)=>[pos(-2*PI*u,t),color(t)],m)
 const hairs=groom(parent,10300,67,r=>{let a=r()*PI*2,t=r()
 return [pos(a,t),v(cos(a),sin(a),-sat((t-.9)*10)*2).normalize(),v(0,0,-1),.028+.018*r(),.002,color(t)]},m)
 skin.frustumCulled=hairs.frustumCulled=false
 return ()=>{parent.updateWorldMatrix(true,true);inverse.copy(parent.matrixWorld).invert()
 chain.forEach((link,i)=>joints[i].multiplyMatrices(inverse,link.matrixWorld))}
}
function plushPaw(parent,s){
 if(turtle||fox)return
 const m=velvet()
 function shape(y,z,rx,ry,rz,col,count,seed){
  const pile=groom(parent,count,seed,r=>{
   let a=PI*r()*2,h=2*r()-1,ring=sqrt(1-h*h)
   let n=v(cos(a)*ring,h,sin(a)*ring)
   return [v(n.x*rx,n.y*ry+y,n.z*rz+z),n,v(n.x*.2,-1,n.z*.2),.011+r()*.005,.0015,col.clone().multiplyScalar(.81)]
  },m)
  if(y<-.25)pile.name='pawFur'}
 shape(-.149,0,.087,.231,.094,ginger,2700,s+15)
 shape(-.318,.006,detail ? .114:.102,detail ? .152:.135,detail ? .115:.103,(bear||otter)&&detail?ginger:cream,detail?4400:1900,s+36)
}





 return {portrait,express,tailCoat,plushPaw}
}
const rigs=Object.fromEntries(['mochi','bear','kongi','rabbit','turtle','otter','fox'].map(name=>[name,speciesRig(name)]))
const softRigs=Object.fromEntries(Object.keys(rigs).map(name=>[name,speciesRig(name,true)]))
const detailRigs=Object.fromEntries(Object.keys(rigs).map(name=>[name,speciesRig(name,true,true)]))
export function portrait(body,species='mochi',plush=false,detail=false){return {...(detail?detailRigs:plush?softRigs:rigs)[species].portrait(body),species,plush,detail}}
export function express(m,...args){(m.detail?detailRigs:m.plush?softRigs:rigs)[m.species].express(m,...args)}
export const tailCoat=rigs.mochi.tailCoat
export function plushPaw(parent,s,species,detail=false){(detail?detailRigs:rigs)[species].plushPaw(parent,s)}

