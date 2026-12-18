// EP.06 「마니또는 부장님」: draw box, paper slips and a Christmas tree, plus the hand poses that hold them.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI}=Math
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>.5-.5*cos(PI*clamp(x))
const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.62})
function add(p,g,c,x,y,z){const m=new T.Mesh(g,c.isMaterial?c:mat(c));p.add(m);m.position.set(x,y,z);return m}
const box=(p,c,x,y,z,w,h,d,r=0)=>add(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
function label(text,w,h,bg,fg,size){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h)
 x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font='900 '+size+'px "Malgun Gothic"';x.fillText(text,w/2,h/2+4)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map:t,roughness:.7})
}
// Red gift-wrapped box with a slot on top and a "마니또" label.
export function drawBox(){
 const g=new T.Group()
 box(g,'#d33a3f',0,0,0,.9,.74,.66,.06)
 box(g,'#f7d36b',0,0,0,.14,.76,.68)
 box(g,'#f7d36b',0,0,0,.92,.76,.12)
 box(g,'#3a1a24',0,.372,0,.42,.012,.09,.004)
 const front=add(g,new T.PlaneGeometry(.62,.25),label('마니또',512,206,'#fff6e2','#c42f37',132),0,.06,.352)
 front.renderOrder=2
 for(const s of [-1,1]){const bow=add(g,new T.TorusGeometry(.085,.032,10,24),'#f7d36b',s*.085,.43,0);bow.rotation.set(0,PI/2,s*.5)}
 return g
}
// A folded paper slip, opened enough to show the name.
export function slip(text='부장님'){
 const g=new T.Group()
 const paper=label(text,384,256,'#fffdf4','#1d2a4a',86)
 const left=add(g,new T.PlaneGeometry(.17,.23),paper.clone(),-.085,0,0)
 const right=add(g,new T.PlaneGeometry(.17,.23),paper,.085,0,0)
 // split the texture between the two halves
 left.material.map=paper.map.clone();left.material.map.repeat.set(.5,1);left.material.map.needsUpdate=true
 right.material.map=paper.map.clone();right.material.map.repeat.set(.5,1);right.material.map.offset.set(.5,0);right.material.map.needsUpdate=true
 left.rotation.y=.28;right.rotation.y=-.28
 for(const m of [left,right])m.material.side=T.DoubleSide
 return g
}
export function tree(p){
 const g=new T.Group();p.add(g)
 add(g,new T.CylinderGeometry(.09,.11,.42,12),'#6b3b22',0,.21,0)
 add(g,new T.CylinderGeometry(.33,.38,.3,20),'#c43a3a',0,.15,0)
 const greens=['#1f8a4c','#23995a','#2aa865']
 for(let i=0;i<4;i++)add(g,new T.ConeGeometry(.78-.15*i,.78,24),greens[i%3],0,.62+.42*i,0)
 const star=new T.Shape();star.moveTo(0,1)
 for(let i=1;i<=10;i++){const r=i%2?.45:1;star.lineTo(r*sin(i*PI/5),r*cos(i*PI/5))}
 const s=add(g,new T.ExtrudeGeometry(star,{depth:.05,bevelEnabled:false}),new T.MeshStandardMaterial({color:'#ffd84a',emissive:'#ffcf3a',emissiveIntensity:.8}),0,2.36,-.02)
 s.scale.setScalar(.17)
 const lights=[]
 for(let i=0;i<26;i++){
  const h=.55+i*.064,r=.7-.27*(h-.55)
  const b=add(g,new T.SphereGeometry(.045,10,8),new T.MeshStandardMaterial({color:['#ff5c5c','#ffd84a','#6fd3ff','#fff4cf'][i%4],emissive:['#ff3030','#ffc400','#40c0ff','#fff0b0'][i%4],emissiveIntensity:.9}),r*cos(i*2.1),h,r*sin(i*2.1))
  lights.push(b)
 }
 return t=>lights.forEach((b,i)=>{b.material.emissiveIntensity=.35+.75*Math.max(0,sin(3*t+i*1.7))})
}
// Box tipped over on a desk with slips spilling out (the reveal).
export function spilled(p){
 const b=drawBox();p.add(b);b.position.set(.15,1.21,0);b.rotation.set(0,.15,-.5)
 const slips=[]
 for(let i=0;i<14;i++){
  const s=slip();p.add(s)
  s.position.set(-.55+.11*i+.05*sin(i*7),.875,.12*cos(i*5));s.rotation.set(-PI/2+.15*sin(i*3),0,i*1.3)
  s.scale.setScalar(1.15);slips.push(s)
 }
 return slips
}
export function manittoPose(m,who,id,t){
 for(const k of ['xmBox','xmSlip'])if(m[k])m[k].visible=false
 if(!id?.startsWith?.('xm_'))return
 if(who==='bear'&&(id==='xm_box'||id==='xm_two')){
  if(!m.xmBox){m.xmBox=drawBox();m.body.add(m.xmBox)}
  const shake=id==='xm_box'?.05*sin(t*14)*ease((t-.5)/.3)*(1-ease((t-2.1)/.3)):0
  m.xmBox.visible=true;m.xmBox.position.set(shake,1.32+.02*sin(t*3),.9);m.xmBox.rotation.set(.08,0,shake*2)
  for(const {s,arm,elbow} of m.side){arm.rotation.set(-1.02,0,-s*.2);elbow.rotation.set(-.62,0,-s*.78)}
 }
 if((who==='mochi'&&(id==='xm_slip'||id==='xm_both'))||(who==='kongi'&&(id==='xm_kongi'||id==='xm_both'))){
  if(!m.xmSlip){m.xmSlip=slip();m.body.add(m.xmSlip)}
  const lift=id==='xm_both'?.6:ease(t/.4)
  m.xmSlip.visible=true;m.xmSlip.scale.setScalar(1.25)
  m.xmSlip.position.set(-.2,1.28+.24*lift,.78);m.xmSlip.rotation.set(-.2,.25,.05)
  const {arm,elbow}=m.side.find(r=>r.s<0)
  arm.rotation.set(-1.0-.3*lift,0,.14);elbow.rotation.set(-.8,0,.16)
 }
}
