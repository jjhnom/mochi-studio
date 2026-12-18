import * as T from 'three'
const ease=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,x)))
function oval(p,color,x,y,z,a,b,c){
 const m=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({color}))
 m.position.set(x,y,z);m.scale.set(a,b,c);p.add(m);return m
}
function pajamas(m){
 const cloth=m.root.children.find(x=>x.isMarchingCubes||x.material?.color?.getHexString()==='303c58'&&x.field)
 const wear=new T.MeshStandardMaterial({color:'#fab5a2',roughness:.99})
 wear.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 fabric;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fabric=position.xy;')
  shader.fragmentShader='varying vec2 fabric;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 q=fabric*vec2(4.6,3.95); q.x+=mod(floor(q.y),2.)*.5;q=fract(q)-.5;
   q=mat2(.89,.45,-.45,.89)*q;
   if(abs(q.x)<.29*(q.y+.32)&&q.y<.14)diffuseColor.rgb=vec3(1.,.19,.014);
   if(length(vec2(q.x*1.4,q.y-.21))<.096||length(vec2(abs(q.x)-.096,q.y-.19))<.061)diffuseColor.rgb=vec3(.028,.37,.16);`)
 }
 const shoes=m.side.map(({foot})=>{
  const originals=[...foot.children],p=new T.Group();foot.add(p)
  oval(p,'#fff2dd',0,.011,.087,.217,.155,.301)
  for(const s of [-1,1]){
   oval(p,'#fff5ec',s*.067,.142,.22,.051,.106,.05).rotation.z=-s*.32
   oval(p,'#fc9b97',s*.067,.164,.254,.026,.055,.019).rotation.z=-s*.32
   oval(p,'#422827',s*.068,.035,.372,.015,.021,.013)
  }
  oval(p,'#e88273',0,.007,.386,.024,.015,.011)
  return {originals,p}
 })
 const old=cloth?.material
 return on=>{
  if(cloth)cloth.material=on?wear:old
  for(const {originals,p} of shoes){p.visible=on;for(const o of originals)o.visible=!on}
 }
}
function cup(m){
 const p=new T.Group();m.body.add(p)
 const cylinder=(r,h,y,c)=>{
  const o=new T.Mesh(new T.CylinderGeometry(r,r*.92,h,42),new T.MeshStandardMaterial({color:c}));p.add(o);o.position.y=y;return o
 }
 cylinder(.151,.292,0,'#ffb325')
 const coffee=cylinder(.136,.009,.15,'#502618')
 const rim=new T.Mesh(new T.TorusGeometry(.145,.01,12,40),new T.MeshStandardMaterial({color:'#fff6cb'}))
 rim.rotation.x=Math.PI/2;rim.position.y=.15;p.add(rim)
 const handle=new T.Mesh(new T.TorusGeometry(.077,.021,12,32),rim.material);handle.position.x=-.153;p.add(handle)
 oval(p,'#fff9ea',0,0,.14,.068,.068,.01)
 for(const s of [-1,1])oval(p,'#593429',s*.022,.01,.153,.008,.011,.009)
 return {p,coffee}
}
export function remotePose(m,who,id,t){
 const live=id?.startsWith?.('mic_')
 if(who==='bear'){
  const g=m.head.getObjectByName('frames')
  if(!g)return
  const off=id==='mic_name'?ease((t-.32)/1.06):['mic_agree','mic_task'].includes(id)?1:0
  g.position.set(-.41*off,-.7*off-1.95*ease((off-.59)/.41),.24*ease(off*4));g.rotation.z=.25*off;g.visible=off<.99
  if(id==='mic_name'||id==='mic_join'){
   const a=ease(t/.44)*(1-ease((t-(id==='mic_join'?.73:1.1))/.52))
   const {arm,elbow}=m.side.find(r=>r.s<0)
   arm.rotation.set(-.62-1.18*a,0,-.23-.72*a);elbow.rotation.set(-1.28*a,0,.91*a)
  }
 }
 if(who!=='mochi')return
 if(!live&&!m.homeWear)return
 m.homeWear??=pajamas(m);m.homeWear(live)
 m.mug??=cup(m)
 const {p,coffee}=m.mug
 p.visible=live&&!['mic_end','mic_agree','mic_task'].includes(id)
 if(!p.visible)return
 const a=id==='mic_home'?ease(t/.45)*(1-ease((t-1.17)/.48)):id==='mic_slip'?ease((t-3.05)/1.18):id==='mic_panic'?1:0
 const jitter=id==='mic_panic'?.024*Math.sin(t*43):0
 p.position.set(-.46+a*.16,1.49+.27*a+jitter,.77+.084*a)
 p.rotation.set(.26-.5*a,0,-.12*a+jitter)
 coffee.material.color.set(id==='mic_home'||id==='mic_join'||id==='mic_clock'&&t<1.33?'#4f2419':'#ffe8bd')
 const {arm,elbow}=m.side.find(r=>r.s<0)
 arm.rotation.set(-.94-.51*a+jitter,0,-.4+.27*a);elbow.rotation.set(-.83,0,.18)
}
