import {commuteSets,winterRoom} from './commute'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {workplace,buildWorkplace} from './workplace.js'
import {buildCorridor} from './corridor.js'
export const sets=[...Object.keys(workplace),...commuteSets,'home_office','chicken_shop','cafe','holiday','lobby','corridor']
export function buildLocation(name){
 if(Object.hasOwn(workplace,name))return buildWorkplace(name)
 if(commuteSets.includes(name))return winterRoom(name)
 if(name==='corridor')return buildCorridor()
 const scene=new T.Scene(),paper='#fff2cc',oak='#bd7548',green='#147b72',gold='#ffb544'
 const mesh=(geo,color,x,y,z)=>{
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.75}))
  m.position.set(x,y,z);scene.add(m);return m
 }
 const box=(x,y,z,w,h,d,c,r=.03)=>mesh(new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
 const cyl=(x,y,z,r,h,c,k=1)=>mesh(new T.CylinderGeometry(r,r*k,h,32),c,x,y,z)
 const orb=(x,y,z,a,b,d,c)=>{const m=mesh(new T.SphereGeometry(1,24,16),c,x,y,z);m.scale.set(a,b,d);return m}
 const sign=(text,y,z,w,h,color,bg)=>{
  const el=document.createElement('canvas');el.width=1200;el.height=300
  const ctx=el.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,1200,300)
  ctx.fillStyle=color;ctx.font='bold 165px Georgia';ctx.textAlign='center';ctx.fillText(text,600,203,1100)
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  const plane=mesh(new T.PlaneGeometry(w,h),paper,0,y,z)
  plane.material=new T.MeshBasicMaterial({map});return plane
 }
 const key=new T.DirectionalLight('#fff6de',2.04);key.position.set(-4,6,4)
 scene.add(key,new T.HemisphereLight('#fffaff','#ffcfa4',1.72))
 scene.background=new T.Color('#80dbed')
 const plant=(x,y,z,s)=>{
  cyl(x,y+.26*s,z,s*.36,.52*s,'#ed8751',.76)
  cyl(x,y+.51*s,z,.37*s,.09*s,paper)
  for(let i=-3;i<=3;i++)orb(x+i*.12*s,y+(1.12-.045*Math.abs(i))*s,z+.09*Math.cos(i),.133*s,.58*s,.105*s,['#27886b','#66b660','#136153'][(i+3)%3]).rotation.z=-.28*i
 }
 if(name==='home_office'){
  scene.background=new T.Color('#ffe5c6')
  box(0,2,-3.6,16,10,.17,'#f5dbc0')
  for(let j=0;j<24;j++)box(0,-.075,-3.4+.32*j,15,.14,.311,j%2?'#d39162':'#d99762')
  box(-1.2,2.69,-3.4,3.1,3.3,.15,paper)
  box(-1.2,2.69,-3.29,2.96,3.12,.06,'#8bd6f3').material.emissive.set('#73b9dd')
  for(let j=0;j<11;j++)orb(-2.74+j*.29,1.32+.16*Math.sin(9*j),-3.18,.35,.51,.05,j%2?'#98c481':'#b4ce87')
  box(-1.2,2.69,-3.07,.081,3.24,.09,paper);box(-1.2,2.84,-3.07,3.05,.078,.09,paper)
  box(-1.2,1.1,-3.07,3.24,.13,.36,oak)
  for(let x of [-2.74,.26])for(let j=0;j<6;j++)orb(x+.089*j-.24,2.59,-2.93+.08*(j%2),.109,2.51,.13,j%2?'#ffc779':'#ffb859')
  box(1.87,.33,-2.62,2.49,.67,1.75,oak,.15)
  box(1.87,.76,-2.62,2.5,.42,1.76,'#fef3db',.2)
  box(1.87,.92,-2.24,2.54,.33,1.16,'#78bcb7',.14)
  box(1.87,1.1,-3,1.52,.37,.55,'#ffbc9d',.18)
  box(1.81,3.13,-3.21,2.02,.12,.46,oak)
  for(let i=0;i<6;i++)box(1.08+i*.138,3.47,-3.21,.115,.45+.13*Math.cos(i),.26,[green,'#e1734a',paper][i%3])
  plant(2.32,3.2,-3.2,.5);plant(-1.67,0,-1.75,1.02)
  for(let i=0;i<=16;i++)orb(-3+i*.37,4.12-.42*Math.cos(.54*i),-2.76,.05,.062,.05,paper).material.emissive.set('#fff8bb')
  return scene
 }
 if(name==='chicken_shop'){
  box(0,2,-3,18,13,.2,'#652024')
  for(let i=-19;i<=19;i++)box(.43*i,1.2,-2.79,.407,5,.12,i%2?'#a75231':'#874429')
  box(0,2.55,-2.57,7,2.48,.15,'#462528')
  box(0,2.55,-2.46,6.7,2.24,.08,'#183259')
  for(let i=-9;i<=9;i++){
   const x=.36*i
   box(x,1.6,-2.34,.34,.87+.44*Math.sin(i*43),.05,'#121e42')
   orb(x,3.02+.32*Math.sin(x*2),-2.22,.052,.064,.05,gold).material.emissive.set('#ffae48')
  }
  for(let i=-3;i<=3;i++)box(i*1.32,2.55,-2.1,.06,2.38,.12,'#492225')
  box(0,1,-1.9,10,1.41,.48,'#b23027',.12)
  sign('★  치 킨 나 라  ★',4.29,-2.13,3.48,.81,'#ffe9aa','#b52018')
  for(const x of [-2.04,2.04]){
   cyl(x,5,-1.34,.024,3.35,'#371c13')
   cyl(x,3.52,-1.34,.133,.36,'#f37726',3.2)
   orb(x,3.34,-1.34,.235,.13,.23,paper).material.emissive.set('#ffe791')
  }
  return scene
 }
 if(name==='holiday'){
  orb(1.08,4.11,-4,1,1,.28,'#fff78a')
  for(let i=-2;i<3;i++)for(let j=-1;j<=1;j++)orb(i*1.57+j*.43,3.4+.74*Math.cos(i*4)-.12*Math.abs(j),-4.8,.57,.38,.4,'#ffffff')
  box(0,.49,-5,20,2.35,1,'#17cbcf')
  for(let i=0;i<6;i++)box(i%2?1.38:-1.55,1.62-i*.18,-4.38,1.26,.032,.05,paper)
  box(0,-.1,0,24,.2,8.9,'#ffe18a')
  for(const side of [-1,1]){
   const x=side*1.77
   cyl(x,1.64,-1.9,.112,3.48,oak,1.6).rotation.z=-side*.2
   for(let i=-3;i<=3;i++)orb(x+side*.23+i*.39,3.44+.18*Math.cos(i),-1.95+.4*Math.sin(i),.78,.19,.2,i%2?'#36b960':'#008557').rotation.z=-i*.21
  }
  return scene
 }
 box(0,-.1,0,24,.2,28,name==='cafe'?'#ecd7ae':'#93a6be')
 box(0,4,-4.25,20,10,.3,name==='cafe'?'#93e5d6':'#d0d5f2')
 if(name==='lobby'){
  box(0,2.86,-3.78,6.86,4.65,.31,'#384567',.13)
  box(0,2.86,-3.57,6.64,4.43,.1,'#a76a47')
  for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
   const x=i*.86,y=1.38+j*.98+.06*Math.sin(i)
   box(x,y,-3.47,.73,.84,.03,[paper,'#ff9f97','#87d5fd','#ffd854'][(i+j+3)%4]).rotation.z=.13*Math.sin(i*23+j)
   orb(x,y+.31,-3.41,.055,.055,.05,'#ae3434')
   for(let k=0;k<3;k++)box(x,y+.11-k*.14,-3.427,.48-.06*k,.028,.015,'#8e7f85')
  }
  plant(-2,.01,-1.7,1.55);plant(2,.01,-1.7,1.24)
  return scene
 }
 for(let i=-10;i<11;i++)box(i*.44,1.9,-4.05,.426,3.3,.08,'#f5f0d9')
 for(let j=0;j<7;j++)box(0,.4+j*.44,-4,10,.018,.04,'#89a99e')
 box(0,.66,-2.65,12,1.32,1.52,green)
 for(let i=-22;i<=22;i++)box(.21*i,.67,-1.86,.11,1.22,.09,'#248f80')
 box(0,1.355,-2.63,12,.15,1.8,oak)
 box(0,1.45,-2.63,12,.065,1.84,paper)
 box(0,3.95,-3.82,3.16,.94,.18,oak,.08)
 sign('Café  Miel',3.95,-3.71,3,.8,'#fff2b5','#126353')
 for(const y of [2.49,3.21]){
  box(0,y,-3.7,7,.09,.6,oak)
  for(let i=-6;i<=6;i++){
   cyl(i*.46,y+.22,-3.62,.158,.35,[gold,green,'#f6835d',paper][(i+6)%4],.83)
   cyl(i*.46,y+.396,-3.62,.17,.03,paper)
  }
 }
 for(const x of [-1.76,1.76]){
  cyl(x,5.65,-1.15,.024,3.1,'#373354')
  cyl(x,4.06,-1.15,.16,.39,gold,2.65)
  orb(x,3.84,-1.15,.19,.18,.18,paper).material.emissive.set('#ffdf80')
 }
 plant(-2.3,1.49,-2.34,.86);plant(2.3,1.49,-2.34,.91)
 box(-1.13,1.95,-2.6,1.3,.93,.74,'#383749',.11)
 box(-1.13,2.2,-2.15,1.18,.28,.28,'#cf5938')
 for(const x of [-1.46,-.84]){
  orb(x,2.2,-1.99,.084,.084,.03,paper)
  cyl(x,1.65,-2.08,.15,.26,paper,.7)
 }
 for(let i=0;i<4;i++)cyl(.55+.31*i,1.69,-2.34,.138,.41,i%2?gold:paper,.76)
 return scene
}
