import {T,V,group,grid,oval,mesh,line,coat,sat,bell,smooth,dye,blend,fuzzy} from './surface'
const {sin,cos,sqrt,PI,abs,max,min}=Math
export function portrait(head,def,lod=1){
 const {id,h:height,w,flare,depth,eye:E}=def
 const mochi=id==='mochi', bear=id==='bear',fox=id==='fox',turtle=id==='turtle',otter=id==='otter',ham=id==='kongi'
 const base=dye(def.fur),cream=dye(ham?'#fff1ce':otter?'#ffe4cf':'#fff4e4')
 const width=y=>w+flare*bell((y+.224)/(ham?.32:bear?.392:.28))-.036*y
 function relief(x,y){
  const a=abs(x)
  if(mochi)return .103*bell((a-.111)/.16)*bell((y+.221)/.122)+.052*bell(x/.19)*bell((y+.135)/.162)
   +.059*bell((a-.58)/.30)*bell((y+.258)/.221)-.057*bell((a-.36)/.202)*bell((y-.005)/.212)+.054*bell(x/.25)*bell((y+.375)/.152)
  const bridge=(fox?.258:bear?.123:otter?.124:ham?.073:.049)*bell(x/(fox?.238:.31))*bell((y+.148)/.182)
  const muzzle=(turtle?.028:fox?.113:.101)*bell((a-.113)/.171)*bell((y+.219)/.139)
  return bridge+muzzle+.041*bell(x/.28)*bell((y+.372)/.124)-.033*bell((a-E[0])/.146)*bell((y-E[1])/.173)
    +(ham?.157:otter?.096:fox?.071:.043)*bell((a-.576)/.26)*bell((y+.223)/.212)
 }
 const front=(x,y)=>depth*sqrt(max(0,1-(x/width(y))**2-(y/height)**2))+relief(x,y)
 function skull(){
  const geo=new T.SphereGeometry(1,158,108),a=geo.attributes.position
  for(let i=0;i<a.count;i++){
   let y=a.getY(i)*height,x=a.getX(i)*width(y),z=a.getZ(i)
   a.setXYZ(i,x,y,depth*z+smooth(z*3)*relief(x,y))
  }
  geo.computeVertexNormals()
  coat(head,geo,turtle?0:Math.round(lod*(mochi?204000:144000)),({x,y,z})=>{
   const b=abs(x),f=smooth(z*4),pink=smooth(z*5)*bell((b-(bear?.729:.648))/(ham?.179:.222))*bell((y+.218)/.133)
   const socket=f*bell((b-E[0])/E[2])*bell((y-E[1])/E[3]),snout=f*bell(x/.25)*bell((y+.22)/.16)
   const bib=1-smooth((y+.22-.139*bell(b/.19)-.112*bell((b-.64)/.246)+(z<.14?.11*(.14-z):0))/.074)
   let rgb=base
   if(fox||otter||ham)rgb=blend(base,cream,bib*smooth((z+.32)*1.94)*(otter?.91:.982))
   if(bear)rgb=blend(base,[1,.78,.51],f*.892*bell(x/.364)*bell((y+.22)/.253))
   if(turtle){
    rgb=blend(base,[.999,.905,.709],smooth((-y-.071)*4.1))
    const dots=[[.245,.557,.071],[.525,.445,.052],[.089,.424,.047],[.75,.305,.047]]
    for(let [dx,dy,r] of dots)rgb=blend(rgb,[.56,.728,.287],.39*f*bell(Math.hypot(b-dx,y-dy)/r))
   }
   const shadow= (bear||turtle)?f*.096*bell((Math.hypot(b-E[0],y+(bear?.017:.131))-(bear?.255:.214))/.044):0
   const shade=shadow+.20*socket+(mochi?.145:0)*bell((b-.388)/.213)*bell((y-.691)/.136)*bell((z+.05)/.32)+.114*f*bell(x/.18)*bell((y+.31)/.056)+.074*bell((y+height)/.124)
   rgb=blend(rgb,[1,.322,.492],pink*(ham?.58:mochi?.49:bear?.546:.38)).map(c=>c*(1-shade))
   const cheek=bell((b-.72)/.28)*bell((y+.22)/.3)
   let l=(.032+.034*cheek+.017*bell((y+.76)/.18)+.02*bell((y-height)/.14))*(1-sat(snout*.99+socket*1.22))
   if(turtle)l=0
   const wave=.148*sin(14*x+9*y)+.088*sin(21*y+7*z)
   const brow=smooth((y-.04)*4)*f
   if(fox)l*=1-.95*f*bell(x/.315)*bell((y+.347)/.189)
   const crown=bell((x-.04)/.173)*bell((y-height)/.073)*bell(z/.33)
   l*=1+.18*brow+.142*cheek+.84*crown
   l*=1-.83*bell((x+.52)/.11)*bell((y-.41)/.11)*f*Number(mochi)
   // Otter guard hair lies close. The rabbit has a fine undercoat, the
   // hamster fuller cheek tufts and the fox a swept, longer side ruff.
   const ruff=cheek*(fox?.55:ham?.34:mochi?.24:.11)
   l*=turtle?0:otter?.77:bear?1.08:1.08+ruff
   const sweep=(otter?.72:fox?1.39:1.12)*x
   const jaw=smooth((-y-.12)*3.3)
   const fall=.91*Math.tanh((y+.066)*5)+.116*sin(x*8)+wave-.26*jaw-.19*ruff
   return {rgb,l,density:1-.53*socket-.38*snout,dir:V(sweep+wave+.16*brow+.6*crown,fall,-.61-.21*jaw)}
  })
 }
function ear(head,s){
 let root=group(head,s*.358,.593,-.107),bend={value:0}
 let geo=new T.SphereGeometry(1,56,62),a=geo.attributes.position
 const pink=(x,y,z)=>smooth((z-.021)*23)*smooth((1-(x/.183)**2-((y-.489)/.422)**2)*5)
 for(let i=0;i<a.count;i++){
  let y=(a.getY(i)+1)*.49,x=a.getX(i)*.24,z=a.getZ(i)*.144
  a.setXYZ(i,x,y,z-.073*pink(x,y,z)*smooth(1-(x/.19)**2-((y-.47)/.44)**2))
 }
 geo.computeVertexNormals()
 coat(root,geo,Math.round(29200*lod),({x,y,z})=>{
  const t=pink(x,y,z)
  return {rgb:[1-.041*t,.961-.403*t,.946-.339*t],l:.041-.023*t,density:1-.57*t,dir:V(.45*x,.92,-.1)}
 },959+s,bend)
 return (droop,flex)=>{root.rotation.z=-s*(.155+.19*droop+.05*s+.038*flex);root.rotation.y=.16*s;bend.value=.12+(s<0?1.1:.21)+droop*(s<0?2.35:2.48)+flex}
}
// Convex eye under two animated eyelid boundaries with an upper lash ridge.
function eye(head,s){
 const u=Object.fromEntries(['iris','pupil','star','gx','gy','light','lid','side'].map(k=>[k,{value:0}]))
 const shader=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:`
 uniform vec3 sun; varying vec2 spec; varying vec3 v;attribute vec3 localEye;
 void main(){v=localEye;
 vec3 world=(modelMatrix*vec4(position,1.)).xyz;
 vec3 halfVector=normalize(sun+normalize(cameraPosition-world));
 spec=vec2(dot(halfVector,normalize(modelMatrix[0].xyz)),dot(halfVector,normalize(modelMatrix[1].xyz)));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 spec; varying vec3 v;uniform float iris,pupil,star,gx,gy,light,lid,side;
 float dotAt(vec2 a,vec2 b,float r){return 1.-smoothstep(r-.012,r+.012,length(a-b));}
 float flash(vec2 p,float s){return 1.-smoothstep(s-.018,s+.012,pow(sqrt(abs(p.x))+sqrt(abs(p.y)),2.));}
 void main(){
 vec2 q=(v.xy-vec2(gx-.074*side,gy-.063))/iris;
 vec2 reflection=vec2(clamp(.91*spec.x+.36*light,-.43,.43),clamp(.22+.48*spec.y,.31,.51)-.36*(1.-lid));
 reflection.y+=.085*star*smoothstep(-.06,.21,reflection.x);
 float r=length(q),a=atan(q.y,q.x);
 vec3 c=mix(vec3(1.,.96,.954),vec3(.61,.423,.4),.62*pow(min(1.,length(v.xy)),3.));
 vec3 base=mix(vec3(.145,.071,.132),vec3(.58,.254,.105),smoothstep(.11,.81,-q.y+.34*(1.-lid)));
 float gold=exp(-pow(abs(r-.824)*7.,2.))*smoothstep(-.18,.94,-q.y);
 base+=vec3(.48,.425,.172)*gold;
 base+=.023*(sin(a*63.+sin(a*31.))+cos(a*101.))*smoothstep(.51,.74,r);
 base=mix(base,vec3(.128,.042,.073),smoothstep(.887,1.,r));
 base=mix(vec3(.047,.027,.094),base,smoothstep(pupil-.014,pupil+.011,r));
 base+=vec3(.219,.167,.27)*exp(-dot(q-vec2(.49*reflection.x,.51),q-vec2(.49*reflection.x,.51))*2.1);
 c=mix(c,base,1.-smoothstep(.985,1.005,r));
 c*=1.-vec3(.41,.47,.45)*exp(-max(v.z,0.)*5.);
 vec2 h=q-reflection;
 c=mix(c,vec3(1.,.985,.979),max(dotAt(h*vec2(1.,.8),vec2(0.),.177),dotAt(h,vec2(.265,.119),.055)));
 c+=vec3(.94,.82,.62)*(dotAt(q,vec2(.332,-.342),.084)+dotAt(q,vec2(.454,-.22),.033));
 float glint=max(flash(q-vec2(.35,.103),.416),flash(q+vec2(.25,.23),.307));
 c=mix(c,vec3(1.,.958,.57),star*glint);
 gl_FragColor=vec4(c,1.);
 }`})
 shader.userData.cornea=true
 const cap=grid(head,shader,60,32),a=cap.geometry.attributes.position,local=new T.BufferAttribute(new Float32Array(a.count*3),3)
 cap.geometry.setAttribute('localEye',local)
 const band=c=>grid(head,new T.MeshStandardMaterial({color:c,side:T.DoubleSide}),48,5)
 let lash=band('#3e2031'),brow=band(def.brow),lid=band(mochi?'#f1d7ce':def.fur)
 const lashes=ham?[band("#482330"),band("#482330")]:[]
 return p=>{
  const open=p.open*(turtle?.76:otter?.82:1),wide=E[2]*(.85+.15*p.iris),cx=E[0],cy=E[1]
  const lift=(x)=>p.tilt*x*.39+-.026*(1-open)
  const upper=x=>lift(x)+(.955*open-.274*(1-open))*Math.pow(max(0,1-x*x),.49)
  const lower=x=>lift(x)-(.94*open+.274*(1-open))*max(0,1-x*x)**.4
  const point=(x,y,d=0)=>{
   const X=s*(cx+x*wide),Y=cy+y*E[3]
   return V(X,Y,front(X,Y)+.016+.079*max(0,1-x*x-y*y)+d)
  }
  let i=0
  cap.update((t,b)=>{
   let x=sin((t-.5)*PI),y=lower(x)+(upper(x)-lower(x))*b
   local.setXYZ(i++,s*x,y,upper(x)-y)
   return point(x,y)
  })
  local.needsUpdate=true;cap.visible=open>.017
  const settings={side:s,lid:open,iris:p.iris*E[4],pupil:p.pupil,gx:p.gx,gy:p.gy,light:p.light,star:p.star}
  for(const k in settings)u[k].value=settings[k]
  lash.update((t,b)=>{
   const x=2*t-1,wing=smooth((t-.917)*12)
   return point(x+.058*wing,upper(x)+(b-.39)*(.039+.088*sqrt(sin(t*PI))+.027*x)+.063*wing,.018)
  })
  lashes.forEach((o,i)=>o.update((t,b)=>{
   const u=.88+i*.101
   return point(u+.129*t,upper(u)+(b-.5)*.103*(1-t)+.114*t*t,.024)
  }))
  lid.update((t,b)=>{
   let x=2*t-1
   return point(x,upper(x)+(.04+.072*b)*sqrt(1-x*x),.008*(1-b))
  })
  brow.update((t,b)=>{
   let x=2*t-1,X=s*(cx+x*(bear?.157:.139)),Y=cy+E[3]+.008+p.brow+s*p.asym+p.arch*(1-x*x)+p.slope*x+(b-.5)*(bear?.091:turtle?.086:.043)*(1-x*x)**.55
   return V(X,Y,front(X,Y)+.032+.013*sin(b*PI))
  })
 }
}
function lips(head){
 const m=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 uniforms:{teeth:{value:0}},fragmentShader:`varying vec2 q;uniform float teeth;
 void main(){
 float x=abs(2.*q.x-1.);
 vec3 c=mix(vec3(.31,.041,.133),vec3(.157,.019,.102),q.y);
 c=mix(c,vec3(.948,.407,.503),1.-smoothstep(.29,.34,length(vec2(.68*x,q.y+.041))));
 c=mix(c,vec3(.99,.901,.84),smoothstep(.92,.95,q.y+teeth*(1.-x*x))*(1.-smoothstep(.62,.69,x)));
 gl_FragColor=vec4(c,1.);}`})
 const inside=grid(head,m,48,12),lip=new T.MeshBasicMaterial({color:'#5b2437',side:T.DoubleSide})
 const seam=grid(head,lip,40,5),stem=grid(head,lip,5,12)
 return p=>{
  const smile=p.smile,w=def.mouth[1]*(.097+.066*max(0,smile))*(.86+.16*p.width-.26*p.round)
  const top=t=>def.mouth[0]+.011*bell(t/.24)+.065*smile*t*t
  const pt=(x,y)=>V(x,y,front(x,y)+(fox?.022:.014))
  stem.visible=!turtle&&(mochi?smile>-.23:true)
  stem.update((t,b)=>pt(.013*(t-.5),def.nose[0]+b*(def.mouth[0]-def.nose[0]+.013)))
  m.uniforms.teeth.value=p.part>.105?p.smile<0?.014:.095+p.teeth*.32:0
  seam.update((t,b)=>pt(w*(2*t-1),top(2*t-1)+(b-.5)*.012).add(V(0,0,.002)))
  inside.visible=p.part>.005
  inside.update((t,b)=>{let x=2*t-1;return pt(x*w,top(x)-(.009+(.115+.064*max(0,smile))*p.part)*(1-b)*max(0,1-x*x)**.68)})
 }
}

 function earOther(s){
  if(turtle)return ()=>{}
  const root=group(head,(fox?.515:otter?.666:.649)*s,fox?.503:otter?.491:.657,fox?-.09:-.16)
  const geo=new T.SphereGeometry(1,58,52),a=geo.attributes.position
  const radius=otter?.168:ham?.244:.259
  for(let i=0;i<a.count;i++){
   const t=(1+a.getY(i))/2
   let x=fox?.291*a.getX(i)*(1.42-.983*t):a.getX(i)*radius
   let y=fox?.919*t:radius*a.getY(i),z=a.getZ(i)*(fox?.169:.149)
   if(z>0)z-=(fox?.077:.104)*smooth(z*8)*bell(x/(fox?.16:.148))*bell((y-(fox?.445:0))/(fox?.33:.149))
   a.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals()
  coat(root,geo,Math.round((fox?19800:8800)*lod),({x,y,z})=>{
   const mask=fox?smooth((1-abs(x)/max(.03,.266-.207*y))*3)*smooth((y-.062)*6):smooth((.78-Math.hypot(x,y)/radius)*5.8)
   let rgb=blend(base,fox?[1,.818,.616]:ham?[.982,.734,.585]:[.397,.188,.143],mask*smooth(z*39))
   if(fox)rgb=blend(rgb,[.205,.113,.157],smooth((y-.662+abs(x)*.28)*7))
   return {rgb,l:fox?.026:.019,dir:V(x,.71,-.15)}
  },128+s)
  return (d,f)=>{root.rotation.y=s*.18;root.rotation.z=-s*((fox?.302:.087)+(fox?.434:.133)*d+s*.068*f);root.rotation.x=.027+.131*d}
 }
 function specs(){
  const metal=new T.MeshStandardMaterial({color:bear?'#eeb43e':'#ac7539',metalness:.39,roughness:.244})
  for(const s of [-1,1]){
   const r=bear?.259:.213,y=bear?.031:-.115,z=bear?.954:.875
   const rim=group(head,s*E[0],y,z);rim.rotation.y=s*.252
   const arc=mesh(rim,new T.TorusGeometry(r,bear?.014:.012,10,72,bear?2*PI:PI),metal)
   arc.rotation.z=PI
   if(turtle)line(rim,metal,.011,[[-r,0,0],[0,.003,0],[r,0,0]])
   mesh(rim,new T.CircleGeometry(r,50,PI,bear?2*PI:PI),new T.MeshBasicMaterial({color:'#f0c478',transparent:true,opacity:.054,depthWrite:false}))
   const start=E[0]+r*.968
   line(head,metal,.011,[[s*start,y,z-.25*r],[s*.81,y+.023,.619],[s*.971,y+.017,.221],[s*.96,y-.048,-.166]])
   if(turtle)line(head,metal,.006,[[s*start,y,.817],[s*.728,-.332,.613],[s*.752,-.529,.29],[s*.534,-.779,.155]])
  }
  const a=E[0]-(bear?.252:.206),b=bear?.011:-.141,z=bear?1.021:.925
  line(head,metal,.016,[[-a,b,z],[0,b+.066,z+.011],[a,b,z]])
 }
 skull()
 if(mochi){
  const pin=group(head,-.627,.443,front(-.627,.443)+.023);pin.rotation.z=.631;pin.rotation.y=-.45
  oval(pin,'#f67419',0,0,0,.058,.098,.046)
  for(let s of [-1,1])oval(pin,'#479f51',s*.025,.113,0,.023,.061,.019).rotation.z=-s*.52
 }
 if(bear||turtle)specs()
 if(fox||otter)for(let s of [-1,1]){
  for(let j=0;j<3;j++){
   let x=s*(.202+.037*j),y=-.204-.027*(j%2)
   oval(head,'#714131',x,y,front(x,y)+.013,.009)
  }
  if(otter)oval(head,'#fff6ef',s*.923,.224,.182,.068,.081,.08)
  for(let j=0;j<3;j++){
   let x=s*.367,y=-.222-.044*j
   line(head,'#ffeddb',.0023,[[x,y,front(x,y)+.019],[s*.553,y+.017,.835],[s*.877,y+.087-.074*j,.635]])
  }
 }
 const [ny,nw,nh,nc]=def.nose,nz=front(0,ny)+.025
 const nose=new T.SphereGeometry(1,42,26),a=nose.attributes.position
 for(let i=0;i<a.count;i++)a.setX(i,a.getX(i)*(1+(turtle?.11:.492)*a.getY(i)))
 nose.computeVertexNormals()
 mesh(head,nose,new T.MeshStandardMaterial({color:nc,roughness:.287}),0,ny,nz).scale.set(nw,nh,nw*.56)
 oval(head,mochi||ham?'#ffcca9':'#f6d5ae',-nw*.31,ny+nh*.424,nz+nw*.508,nw*.165,nh*.105,.004)
 const ears=[-1,1].map(s=>mochi?ear(head,s):earOther(s)),eyes=[-1,1].map(s=>eye(head,s)),mouth=lips(head)
 return p=>{eyes.forEach(f=>f(p));ears.forEach((f,i)=>f(p.droop,p.flex*(i?.83:1)));mouth(p)}
}
