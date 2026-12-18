// V12.1 office clock (browser): a cubicle partition with a digital clock near the edge on the paster's side, and the
// hand-written time papers taped over the display. Numbers and placement: clock.cjs.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import geo from './clock.cjs'
const {PANEL,FACE,FRONT,PAPER,paperPose,TAPE}=geo
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.7,...o})
function add(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m.isMaterial?m:mat(m));o.position.set(x,y,z);p.add(o);return o}
function texture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return {t,c}
}
// A hand-written time on a sheet of copy paper (marker, a little uneven), with two strips of tape on top.
// Shared with the paper the actor holds before it is stuck (interaction/props.js note).
export function paperSheet(text,k=0){
 const g=new T.Group()
 const {t}=texture(512,244,(c,w,h)=>{
  c.fillStyle='#fffdf3';c.fillRect(0,0,w,h)
  c.fillStyle='#eee8d6';c.fillRect(0,h-10,w,10)
  c.save();c.translate(w/2+6,h/2+10);c.rotate(-.04)
  c.fillStyle='#1d2340';c.font='900 158px "Malgun Gothic",sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillText(text,0,0,w-40)
  // A second pass a hair to the side: the marker stroke is uneven.
  c.globalAlpha=.35;c.fillText(text,3,2,w-40);c.restore()
 })
 const sheet=add(g,new T.PlaneGeometry(PAPER.w,PAPER.h),new T.MeshStandardMaterial({map:t,roughness:.9,side:T.DoubleSide}))
 sheet.name='sheet'
 for(const s of TAPE(k)){
  const tape=add(g,new T.PlaneGeometry(s.len,.035),new T.MeshStandardMaterial({color:'#f1e4b0',roughness:.35,transparent:true,opacity:.78,side:T.DoubleSide}),s.x,s.y,.0012)
  tape.rotation.z=s.rot
 }
 return g
}
export function officeClock(root){
 const g=new T.Group();root.add(g)
 // Partition: fabric panel with an aluminium frame and two feet. Its centre sits outward of the clock (set()).
 const panel=new T.Group();g.add(panel)
 add(panel,new RoundedBoxGeometry(PANEL.w,PANEL.top-.06,PANEL.t,2,.012),mat('#8d97a8',{roughness:.95}),0,(PANEL.top-.06)/2+.03,0)
 add(panel,new RoundedBoxGeometry(PANEL.w+.02,.04,PANEL.t+.016,2,.01),mat('#c5cad3',{metalness:.4,roughness:.35}),0,PANEL.top-.02,0)
 for(const s of [-1,1]){
  add(panel,new T.BoxGeometry(.03,PANEL.top,PANEL.t+.012),mat('#c5cad3',{metalness:.4,roughness:.35}),s*(PANEL.w/2+.005),PANEL.top/2,0)
  add(panel,new T.BoxGeometry(.06,.03,.42),mat('#5d6573'),s*(PANEL.w/2-.06),.015,0)
 }
 // Digital clock box and its display.
 const clock=new T.Group();g.add(clock)
 add(clock,new RoundedBoxGeometry(FACE.w,FACE.h,FACE.d,3,.018),mat('#262c3a',{roughness:.45}),0,0,PANEL.t/2+FACE.d/2)
 const lcd=texture(512,216,()=>{})
 add(clock,new T.PlaneGeometry(FACE.w-.04,FACE.h-.04),new T.MeshBasicMaterial({map:lcd.t}),0,0,FRONT+.0005)
 const papers=[]
 let shown=null
 return {set(c,t){
  g.rotation.y=0
  panel.position.x=c.side*(PANEL.w/2-PANEL.edge)
  clock.position.y=c.y
  if(shown!==c.time){
   shown=c.time
   const x=lcd.c.getContext('2d'),w=lcd.c.width,h=lcd.c.height
   x.fillStyle='#120d0f';x.fillRect(0,0,w,h)
   x.fillStyle='#ff4d3d';x.shadowColor='#ff4d3d';x.shadowBlur=18
   x.font='bold 168px "Consolas","Courier New",monospace';x.textAlign='center';x.textBaseline='middle'
   x.fillText(c.time,w/2,h/2+8);x.shadowBlur=0
   lcd.t.needsUpdate=true
  }
  ;(c.papers??[]).forEach((p,k)=>{
   let s=papers[k]
   if(!s||s.text!==p.text){if(s)clock.remove(s.g);s={text:p.text,g:paperSheet(p.text,k)};clock.add(s.g);papers[k]=s}
   const pose=paperPose(k)
   s.g.position.set(pose.x,pose.y,pose.z);s.g.rotation.set(0,0,pose.rot)
   s.g.visible=t>=p.at-1e-6
  })
  for(let k=(c.papers??[]).length;k<papers.length;k++)papers[k].g.visible=false
 },
 // World points of the display centre and the four corners (review: the clock is on screen in its insert).
 points(){clock.updateMatrixWorld(true);return [[0,0],[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>clock.localToWorld(new T.Vector3(u*FACE.w/2*.9,v*FACE.h/2*.9,FRONT+.03)))},
 group:g}
}
