// EP.07 「라떼는 말이야」: lobby elevator with sliding doors, and the latte mug the executive carries.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI}=Math
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>.5-.5*cos(PI*clamp(x))
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.62,...o})
function add(p,g,c,x,y,z){const m=new T.Mesh(g,c.isMaterial?c:mat(c));p.add(m);m.position.set(x,y,z);return m}
const box=(p,c,x,y,z,w,h,d,r=0)=>add(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
function canvasMat(w,h,draw,o={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map:t,roughness:.7,...o})
}
// Lobby wall with an elevator. n (0..100) is how far the doors are open.
export function elevator(p){
 const g=new T.Group();p.add(g)
 const W=1.5,H=2.45,wall='#e4d6c3',steel=mat('#c3cad3',{metalness:.65,roughness:.32})
 // wall around the opening (front face at z=0)
 const sides=[-1,1].map(s=>box(g,wall,s*(W/2+1.1),1.75,-.12,2.2,3.5,.24))
 const lintel=box(g,wall,0,H+(3.5-H)/2,-.12,W,3.5-H,.24)
 const trim=box(g,'#b9a588',0,.06,.01,4.4+W,.12,.03)
 // steel frame
 for(const s of [-1,1])box(g,steel,s*(W/2+.05),H/2,.02,.1,H+.02,.06,.02)
 box(g,steel,0,H+.05,.02,W+.2,.1,.06,.02)
 // car interior: warm lit box behind the opening
 const glow=mat('#f6dfb2',{emissive:'#f3c77c',emissiveIntensity:.55})
 box(g,glow,0,H/2,-2.5,W+.4,H+.2,.06)
 for(const s of [-1,1])box(g,mat('#e7cfa2',{emissive:'#e0b46a',emissiveIntensity:.3}),s*(W/2+.2),H/2,-1.35,.06,H+.2,2.35)
 box(g,'#8f7a62',0,.005,-1.35,W+.4,.02,2.35)
 box(g,mat('#fff6dc',{emissive:'#ffe8b0',emissiveIntensity:1}),0,H+.06,-1.35,W*.7,.04,1.2)
 box(g,steel,-(W/2+.15),1.05,-.6,.04,.04,1.4)
 // doors, sliding into the wall
 const doors=[-1,1].map(s=>{const d=box(g,steel,s*W/4,H/2,-.1,W/2-.01,H,.05,.012);d.userData.s=s;return d})
 for(const d of doors)box(d,mat('#aeb6bf',{metalness:.7,roughness:.25}),-d.userData.s*(W/4-.03),0,.03,.012,H-.1,.01)
 // floor indicator and call buttons
 const lamp=canvasMat(256,128,(x,w,h)=>{x.fillStyle='#1d1f29';x.fillRect(0,0,w,h);x.fillStyle='#ffb84d';x.font='900 88px "Segoe UI"';x.textAlign='center';x.textBaseline='middle';x.fillText('▼ 7',w/2,h/2+4)},{emissive:'#ffffff',emissiveIntensity:0})
 lamp.emissiveMap=lamp.map
 const ind=add(g,new T.PlaneGeometry(.52,.26),lamp,0,H+.38,.01)
 box(g,steel,W/2+.42,1.2,.01,.18,.36,.03,.02)
 const call=add(g,new T.CircleGeometry(.045,24),mat('#ffe9a8',{emissive:'#ffb43a',emissiveIntensity:.9}),W/2+.42,1.26,.03)
 add(g,new T.CircleGeometry(.045,24),mat('#dfe3e8'),W/2+.42,1.14,.03)
 // Embedded in a set's own wall (corridor): the set draws the wall, so the prop hides its wall panels and adds a
 // depth-only holdout around the opening and the shaft. The car is then seen only through the doorway, from any angle.
 let holdout=null
 const panels=[...sides,lintel,trim]
 function embed(on){
  if(on&&!holdout){
   holdout=new T.Group();g.add(holdout)
   const hide=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
   const front=new T.Shape();front.moveTo(-9,-.5);front.lineTo(9,-.5);front.lineTo(9,7);front.lineTo(-9,7);front.closePath()
   const hole=new T.Path();hole.moveTo(-W/2-.1,-.01);hole.lineTo(-W/2-.1,H+.1);hole.lineTo(W/2+.1,H+.1);hole.lineTo(W/2+.1,-.01);hole.closePath()
   front.holes.push(hole)
   const wall=new T.Mesh(new T.ShapeGeometry(front),hide);wall.position.z=-.005;holdout.add(wall)
   // Shaft around the car: two sides, a back and a lid, just outside the car walls.
   for(const s of [-1,1]){const m=new T.Mesh(new T.PlaneGeometry(2.7,H+.4),hide);m.rotation.y=PI/2;m.position.set(s*(W/2+.27),(H+.4)/2-.01,-1.36);holdout.add(m)}
   const back=new T.Mesh(new T.PlaneGeometry(W+.6,H+.4),hide);back.position.set(0,(H+.4)/2-.01,-2.7);holdout.add(back)
   const lid=new T.Mesh(new T.PlaneGeometry(W+.6,2.7),hide);lid.rotation.x=PI/2;lid.position.set(0,H+.38,-1.36);holdout.add(lid)
   holdout.traverse(o=>{o.renderOrder=-998})
   // Steel threshold flush with the floor.
   box(holdout,steel,0,.006,.02,W+.12,.012,.16)
  }
  if(holdout)holdout.visible=on
  for(const p of panels)p.visible=!on
 }
 // wall: width of the wall on each side of the opening (2.2 by default).
 return {set(n,wall=2.2,embedded=false){
  embed(embedded)
  for(const [i,side] of sides.entries()){side.scale.x=wall/2.2;side.position.x=(i?1:-1)*(W/2+wall/2)}
  trim.scale.x=(2*wall+W)/(4.4+W)
  const o=ease(n/100)
  for(const d of doors)d.position.x=d.userData.s*(W/4+o*(W/2-.02))
  lamp.emissiveIntensity=n>0?.9:.25;call.visible=n<100
 }}
}
// White mug of latte with heart foam art.
export function mug(){
 const g=new T.Group()
 add(g,new T.CylinderGeometry(.1,.085,.2,28),'#fbf7ef',0,0,0)
 const top=add(g,new T.CircleGeometry(.09,28),canvasMat(256,256,(x,w,h)=>{
  x.fillStyle='#b9824e';x.fillRect(0,0,w,h)
  x.fillStyle='#fff3df';x.beginPath();x.moveTo(128,196);x.bezierCurveTo(40,140,60,58,128,96);x.bezierCurveTo(196,58,216,140,128,196);x.fill()
 }),0,.09,0)
 top.rotation.x=-PI/2
 const handle=add(g,new T.TorusGeometry(.055,.016,10,20,PI*1.2),'#fbf7ef',.1,0,0);handle.rotation.z=-PI*.6
 return g
}
export function lattePose(m,who,id,t){
 if(m.ltMug)m.ltMug.visible=false
 if(who!=='turtle'||!id?.startsWith?.('lt_'))return
 if(!m.ltMug){m.ltMug=mug();m.body.add(m.ltMug)}
 const sip=id==='lt_yagun'?0:0
 m.ltMug.visible=true;m.ltMug.position.set(-.37,1.36+sip,.62);m.ltMug.rotation.set(.12,.5,0);m.ltMug.scale.setScalar(1.25)
 const {arm,elbow}=m.side.find(r=>r.s<0)
 arm.rotation.set(-.62,0,.28);elbow.rotation.set(-1.05,0,.1)
}
