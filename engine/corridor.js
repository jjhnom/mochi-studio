// Reusable office corridor running along +x (set 'corridor'), plus the hanging clock and document box props.
// Layout: floor at y=0, glass office wall along z=-1.6 with offices behind it, a solid lobby wall from x=11.4 for an
// elevator prop, ceiling at y=4.3 with a light every 1.6 m, end walls at x=-7 and x=19.5. The camera side is open.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI,floor}=Math
const mat=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.7,...o})
function add(p,g,m,x,y,z){const o=new T.Mesh(g,m.isMaterial?m:mat(m));o.position.set(x,y,z);p.add(o);return o}
const box=(p,c,x,y,z,w,h,d,r=0)=>add(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
function canvas(w,h,draw){
 const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'),w,h)
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
const WALL=-1.6,CEIL=4.3,FROM=-7,TO=19.5,LOBBY=11.4

export function buildCorridor(){
 const scene=new T.Scene()
 scene.background=new T.Color('#e9e2d6')
 scene.fog=new T.Fog('#efe6d8',14,34)
 scene.userData.lighting={key:'#fff2df',rim:'#d4ecff',sun:.04,follow:true,tint:[.95,.9,.86]}
 const key=new T.DirectionalLight('#fff4e4',1.35);key.position.set(-3,8,6);key.target.position.set(4,0,-1)
 scene.add(key,key.target,new T.HemisphereLight('#fffaf2','#cbb79f',1.9))
 // Floor: 0.6 m vinyl tiles with seams; a darker border along the wall.
 const tiles=canvas(512,512,(g,w,h)=>{
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
   g.fillStyle=['#d8cfc0','#d3c9b9','#d1c8b8','#dad2c4'][i*2+j];g.fillRect(i*w/2,j*h/2,w/2,h/2)
   for(let k=0;k<70;k++){g.fillStyle=`rgba(120,100,80,${.03+.03*((k*37+i*11+j*5)%7)/7})`;g.fillRect(i*w/2+(k*97+j*31)%(w/2),j*h/2+(k*53+i*17)%(h/2),3,2)}
  }
  g.strokeStyle='#9d9182';g.lineWidth=3
  for(let i=0;i<=2;i++){g.beginPath();g.moveTo(i*w/2,0);g.lineTo(i*w/2,h);g.stroke();g.beginPath();g.moveTo(0,i*h/2);g.lineTo(w,i*h/2);g.stroke()}
 })
 tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.repeat.set((TO-FROM)/1.2,12/1.2)
 const ground=add(scene,new T.PlaneGeometry(TO-FROM,12),new T.MeshStandardMaterial({map:tiles,roughness:.42,metalness:.04}),(FROM+TO)/2,0,WALL+6)
 ground.rotation.x=-PI/2
 box(scene,'#7c7065',(FROM+TO)/2,.004,WALL+.17,TO-FROM,.008,.34)
 // Ceiling with tile grid and a light panel every 1.6 m.
 const ceilingTex=canvas(256,256,(g,w,h)=>{g.fillStyle='#f3efe7';g.fillRect(0,0,w,h);g.strokeStyle='#cfc8bc';g.lineWidth=4;g.strokeRect(0,0,w,h)})
 ceilingTex.wrapS=ceilingTex.wrapT=T.RepeatWrapping;ceilingTex.repeat.set((TO-FROM)/1.2,8/1.2)
 const ceiling=add(scene,new T.PlaneGeometry(TO-FROM,8),new T.MeshStandardMaterial({map:ceilingTex,roughness:.9}),(FROM+TO)/2,CEIL,WALL+4)
 ceiling.rotation.x=PI/2
 const glow=mat('#fffaf0',{emissive:'#fff3d6',emissiveIntensity:1.4})
 for(let x=FROM+.8;x<TO;x+=1.6){
  box(scene,'#d8d2c8',x,CEIL-.015,.4,.42,.03,3.1)
  box(scene,glow,x,CEIL-.035,.4,.3,.02,2.9)
 }
 // Glass office wall: mullions every 1.5 m, a frosted band, doors, and offices behind.
 const glass=new T.MeshStandardMaterial({color:'#cfeaf2',transparent:true,opacity:.2,roughness:.08,metalness:.15,depthWrite:false})
 const frost=new T.MeshStandardMaterial({color:'#ffffff',transparent:true,opacity:.62,roughness:.6,depthWrite:false,map:canvas(256,64,(g,w,h)=>{
  g.fillStyle='#ffffff';g.fillRect(0,0,w,h);g.fillStyle='#e6eef0'
  for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=16)g.fillRect(i+4,j+4,7,7)
 })})
 frost.map.wrapS=T.RepeatWrapping;frost.map.repeat.set(LOBBY-FROM,1)
 const aluminum=mat('#a8b0b8',{metalness:.55,roughness:.35})
 add(scene,new T.PlaneGeometry(LOBBY-FROM,3.3),glass,(FROM+LOBBY)/2,.25+1.65,WALL)
 add(scene,new T.PlaneGeometry(LOBBY-FROM,.42),frost,(FROM+LOBBY)/2,1.5,WALL+.01)
 box(scene,'#5f5650',(FROM+LOBBY)/2,.13,WALL,LOBBY-FROM,.26,.1)
 box(scene,'#f2ede4',(FROM+LOBBY)/2,(3.55+CEIL)/2,WALL,LOBBY-FROM,CEIL-3.55,.14)
 box(scene,aluminum,(FROM+LOBBY)/2,3.55,WALL+.02,LOBBY-FROM,.07,.1)
 for(let x=FROM;x<=LOBBY;x+=1.5)box(scene,aluminum,x,1.9,WALL+.02,.07,3.4,.1)
 for(const x of [-4.6,2.9,8.1]){
  box(scene,'#8b6a4c',x,1.55,WALL+.03,1.18,3.1,.12)
  box(scene,'#c89a6a',x,1.5,WALL+.05,1.0,2.95,.08)
  box(scene,'#b5875a',x,1.5,WALL+.1,.84,2.75,.02)
  box(scene,aluminum,x+.36,1.45,WALL+.15,.05,.3,.06,.02)
  const plate=add(scene,new T.PlaneGeometry(.5,.18),new T.MeshBasicMaterial({map:canvas(256,96,(g,w,h)=>{g.fillStyle='#2f3a52';g.fillRect(0,0,w,h);g.fillStyle='#f6f0e2';g.font='bold 44px sans-serif';g.textAlign='center';g.fillText(['회의실','영업팀','기획팀'][[-4.6,2.9,8.1].indexOf(x)],w/2,64)})}),x,3.28,WALL+.12)
  plate.renderOrder=1
 }
 // Offices behind the glass: desks, monitors, chairs, plants and a bright window wall.
 box(scene,'#ddd5c8',(FROM+LOBBY)/2,-.01,-5,LOBBY-FROM,.02,7)
 box(scene,'#f4efe6',(FROM+LOBBY)/2,CEIL,-5,LOBBY-FROM,.04,7)
 add(scene,new T.PlaneGeometry(LOBBY-FROM,3.2),mat('#fff1d6',{emissive:'#ffe2b0',emissiveIntensity:.9}),(FROM+LOBBY)/2,2.2,-8.4)
 for(let x=FROM+1;x<LOBBY;x+=1.5)box(scene,'#c9c2b7',x,2.2,-8.35,.08,3.2,.08)
 for(let x=FROM+1.2;x<LOBBY-.6;x+=1.9)for(const z of [-3.1,-5.4]){
  const k=floor(x*3+z)
  box(scene,'#c89d74',x,.78,z,1.5,.06,.8,.02)
  for(const s of [-1,1])box(scene,'#8c8378',x+s*.68,.39,z,.05,.78,.7)
  box(scene,'#2a2f3d',x,1.13,z-.22,.62,.38,.04,.015)
  box(scene,mat('#7fb7e8',{emissive:'#5aa0e0',emissiveIntensity:.5}),x,1.13,z-.195,.56,.32,.01)
  box(scene,'#4b5566',x,.55,z+.62,.48,.1,.46,.04)
  box(scene,'#4b5566',x,.86,z+.86,.48,.6,.08,.04)
  if(k%3===0){add(scene,new T.CylinderGeometry(.16,.12,.36,16),'#c26a4a',x+.95,.18,z+.3);add(scene,new T.SphereGeometry(.34,14,10),'#4f9a62',x+.95,.6,z+.3)}
 }
 for(let x=FROM+.8;x<LOBBY;x+=1.6)box(scene,glow,x,CEIL-.04,-4.5,.3,.02,2.4)
 // Lobby wall behind the elevator, with a floor sign and a notice board; end walls.
 box(scene,'#e8e0d3',(LOBBY+TO)/2,CEIL/2,WALL-.05,TO-LOBBY,CEIL,.1)
 box(scene,'#6f655c',(LOBBY+TO)/2,.1,WALL+.02,TO-LOBBY,.2,.06)
 const sign=add(scene,new T.PlaneGeometry(1.1,.5),new T.MeshBasicMaterial({map:canvas(320,144,(g,w,h)=>{g.fillStyle='#24324d';g.fillRect(0,0,w,h);g.fillStyle='#ffd27a';g.font='900 92px sans-serif';g.textAlign='center';g.fillText('7F',w/2,108)})}),17.4,3.1,WALL+.01)
 sign.renderOrder=1
 box(scene,'#6b4b35',17.4,1.75,WALL+.02,1.3,1.0,.04)
 box(scene,'#d7b98d',17.4,1.75,WALL+.05,1.2,.9,.02)
 for(let i=0;i<5;i++)box(scene,['#fff4c9','#ffc6bf','#c2e6ff','#d8f5c9','#fff'][i],17.05+.18*i,1.8+.17*sin(i*2.1),WALL+.07,.24,.3,.005).rotation.z=.12*sin(i*5)
 box(scene,'#ece4d8',TO,CEIL/2,WALL+6,.2,CEIL,12)
 box(scene,'#ece4d8',FROM,CEIL/2,WALL+6,.2,CEIL,12)
 // Sunset window at the far end of the corridor: it is nearly six.
 add(scene,new T.PlaneGeometry(2.6,2.4),new T.MeshBasicMaterial({map:canvas(256,256,(g,w,h)=>{
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#ffb37a');sky.addColorStop(.55,'#ffd9a0');sky.addColorStop(1,'#f3a074')
  g.fillStyle=sky;g.fillRect(0,0,w,h);g.fillStyle='#b57a73'
  for(let i=0;i<9;i++){const bw=18+i%3*10,bh=60+(i*41)%90;g.fillRect(i*30-6,h-bh,bw,bh)}
 })}),TO-.11,2.3,1.6).rotation.y=-PI/2
 box(scene,'#ffffff',TO-.12,2.3,1.6,.04,2.7,.1).scale.set(1,1,1)
 for(const s of [-1,1])box(scene,'#d9d1c4',TO-.12,2.3,1.6+s*1.35,.06,2.6,.1)
 // Corridor props against the glass: water cooler, plants, a bench, a fire extinguisher.
 add(scene,new T.CylinderGeometry(.2,.2,.9,20),'#e9edf1',5.6,.45,WALL+.35)
 add(scene,new T.CylinderGeometry(.17,.17,.45,20),mat('#9fd3f5',{transparent:true,opacity:.75}),5.6,1.13,WALL+.35)
 for(const x of [-2.6,10.7]){
  add(scene,new T.CylinderGeometry(.24,.18,.5,18),'#e9e4dc',x,.25,WALL+.4)
  for(let i=0;i<7;i++){const leaf=add(scene,new T.SphereGeometry(.2,12,8),'#3f8f5c',x+.18*cos(i*.9),.7+.13*(i%3),WALL+.4+.18*sin(i*.9));leaf.scale.set(1,1.6,.6)}
 }
 add(scene,new T.CylinderGeometry(.09,.09,.48,14),'#d63b36',0,.7,WALL+.16)
 box(scene,'#d63b36',0,1.08,WALL+.11,.3,.16,.04)
 return scene
}

// Double-sided clock hanging from the ceiling, faces along +x and -x. time: seconds since midnight.
export function wallClock(p){
 const g=new T.Group();p.add(g)
 const R=.36
 add(g,new T.CylinderGeometry(.015,.015,.9,8),'#7d8691',0,R+.45,0)
 const rim=add(g,new T.CylinderGeometry(R+.03,R+.03,.14,48),mat('#3a4256',{metalness:.3,roughness:.4}),0,0,0);rim.rotation.z=PI/2
 const dial=canvas(512,512,(c,w,h)=>{
  c.fillStyle='#fffdf6';c.beginPath();c.arc(w/2,h/2,w/2,0,2*PI);c.fill()
  c.fillStyle='#253049'
  for(let i=0;i<60;i++){
   const a=i*PI/30,long=i%5===0,r1=w*.46,r0=long?w*.39:w*.43
   c.save();c.translate(w/2,h/2);c.rotate(a);c.fillRect(-(long?6:2.5),-r1,long?12:5,r1-r0);c.restore()
  }
  c.font='bold 58px sans-serif';c.textAlign='center';c.textBaseline='middle'
  for(let i=1;i<=12;i++){const a=i*PI/6;c.fillText(i,w/2+w*.31*sin(a),h/2-w*.31*cos(a))}
 })
 const lcd=document.createElement('canvas');lcd.width=256;lcd.height=72
 const lcdTex=new T.CanvasTexture(lcd);lcdTex.colorSpace=T.SRGBColorSpace
 let shown=null
 const hands=[]
 for(const s of [-1,1]){
  const face=new T.Group();face.position.x=s*.072;face.rotation.y=s*PI/2;g.add(face)
  add(face,new T.CircleGeometry(R,48),new T.MeshStandardMaterial({map:dial,roughness:.5}),0,0,0)
  const hand=(len,wid,color,z)=>{const pivot=new T.Group();pivot.position.z=z;face.add(pivot);box(pivot,color,0,len/2-.04,0,wid,len,.008);return pivot}
  hands.push([hand(.2,.026,'#253049',.01),hand(.29,.018,'#253049',.016),hand(.31,.008,'#e2423b',.022)])
  add(face,new T.CircleGeometry(.022,16),'#e2423b',0,0,.028)
 }
 // Digital readout in a small box under the dial, readable from both sides.
 box(g,'#2b3245',0,-R-.12,0,.12,.13,.4,.02)
 for(const s of [-1,1]){const lcdFace=add(g,new T.PlaneGeometry(.34,.095),new T.MeshBasicMaterial({map:lcdTex}),s*.062,-R-.12,0);lcdFace.rotation.y=s*PI/2}
 return {set(time){
  const sec=floor(time),frac=time-sec
  // The second hand ticks once a second with a small overshoot.
  // The hand moves in the last 60 ms of a second and arrives on the second, then overshoots a little.
  const tick=sec+Math.max(0,(frac-.94)/.06)+.08*sin(PI*Math.min(1,frac/.16))*(frac<.16?1:0)
  const angles=[(time/3600%12)*PI/6,(time/60%60)*PI/30,tick*PI/30]
  for(const set of hands)set.forEach((h,i)=>h.rotation.z=-angles[i])
  if(shown!==sec){
   shown=sec
   const c=lcd.getContext('2d'),hh=floor(sec/3600)%24,mm=floor(sec/60)%60,ss=sec%60,pad=n=>String(n).padStart(2,'0')
   c.fillStyle='#1d2433';c.fillRect(0,0,256,72);c.fillStyle='#7dffb4';c.font='bold 52px monospace';c.textAlign='center';c.textBaseline='middle'
   c.fillText(`${pad(hh)}:${pad(mm)}:${pad(ss)}`,128,38)
   lcdTex.needsUpdate=true
  }
 }}
}

// Low cardboard document box (about 0.42 long, 0.24 tall, 0.36 deep in its own units).
export function fileBox(p){
 const g=new T.Group();p.add(g)
 box(g,'#c99a62',0,.11,0,.42,.22,.36,.012)
 box(g,'#d7ad78',0,.228,0,.44,.03,.38,.01)
 box(g,'#b98a55',0,.12,.181,.2,.06,.005,.004)
 for(let i=0;i<4;i++)box(g,['#fff4d8','#e9f2ff','#ffe7e2','#f4ffe9'][i],-.12+.07*i,.255,-.02+.02*(i%2),.06,.03,.3).rotation.z=.06*sin(i*3)
 const label=add(g,new T.PlaneGeometry(.18,.08),new T.MeshBasicMaterial({map:canvas(192,88,(c,w,h)=>{c.fillStyle='#fffaf0';c.fillRect(0,0,w,h);c.fillStyle='#384055';c.font='bold 44px sans-serif';c.textAlign='center';c.fillText('서류',w/2,60)})}),.11,.12,.184)
 label.renderOrder=1
 return g
}
