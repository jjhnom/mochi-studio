import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import settings from './location-staging.cjs'

const {layouts,CUE_SAMPLE,boxClearance,inZone}=settings
const vec=(...x)=>new T.Vector3(...x),round=x=>Math.round(x*10000)/10000
const glass='#96cad0',cream='#ffedd1',ink='#32464a',wood='#a05b39'
function box(root,b,color,radius=.035){
 const [x,y,z,X,Y,Z]=b
 const m=new T.Mesh(new RoundedBoxGeometry(X-x,Y-y,Z-z,2,radius),new T.MeshStandardMaterial({color,roughness:.76}))
 m.position.set((x+X)/2,(y+Y)/2,(z+Z)/2);root.add(m);return m
}
function tube(root,x,y,z,r,h,color,rim=1){
 const m=new T.Mesh(new T.CylinderGeometry(r,r*rim,h,24),new T.MeshStandardMaterial({color,roughness:.54}))
 m.position.set(x,y,z);root.add(m);return m
}
function card(root,b,title,items){
 box(root,b,wood)
 const [x,y,,X,Y,Z]=b,c=document.createElement('canvas')
 c.width=512;c.height=256
 const g=c.getContext('2d')
 g.fillStyle='#fff1ca';g.fillRect(0,0,512,256)
 g.fillStyle='#eac899';g.fillRect(0,0,512,12)
 g.fillStyle='#254146';g.font='bold 61px Malgun Gothic';g.textAlign='center';g.fillText(title,256,99,476)
 g.strokeStyle='#ccac78';g.lineWidth=4;g.beginPath();g.moveTo(37,123);g.lineTo(476,123);g.stroke()
 g.fillStyle='#635647';g.font='bold 36px Malgun Gothic';g.fillText(items,256,192,467)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(new T.PlaneGeometry((X-x)*.94,(Y-y)*.87),new T.MeshBasicMaterial({map:tex}))
 panel.position.set((x+X)/2,(y+Y)/2,Z+.003);root.add(panel)
}
function mug(root,x,y,z,color){
 tube(root,x,y+.11,z,.108,.22,color,.81)
 const rim=tube(root,x,y+.226,z,.111,.018,cream)
 rim.material.color.set(color)
 tube(root,x,y+.234,z,.085,.01,'#6e4531')
 const loop=new T.Mesh(new T.TorusGeometry(.064,.016,10,22),rim.material)
 loop.position.set(x+.115,y+.128,z);root.add(loop)
}
function make(set,seed){
 const {solids}=layouts[set],root=new T.Group()
 root.name='story-set:'+set
 const colour=['#b45339','#37857b','#c99037']
 const palette=(((seed%3)+3)%3)|0
 for(const [id,b] of Object.entries(solids)){
  const object=new T.Group();object.name=id;root.add(object)
  if(id==='board'){
   if(set==='pantry')card(object,b,'공용 컵','사용 후 제자리에')
   else if(set==='meeting_rain')card(object,b,'점심 메뉴 회의','의견을 하나씩')
   else card(object,b,'점심 메뉴 투표','한 사람에 한 표')
  }else if(id==='notes'){
   box(object,b,cream,.011)
   for(let i=0;i<3;i++)box(object,[-.55+i*.22,1.057,-2.48,-.39+i*.22,1.064,-2.28],colour[(palette+i)%3],.002)
  }else if(id==='cups'){
   box(object,[b[0],1.17,b[2],b[3],1.24,b[5]],wood)
   for(let i=0;i<3;i++)mug(object,1.73+.29*i,1.24,-2.42,colour[(palette+i)%3])
  }else if(id==='gate'){
   box(object,[b[0],0,b[2],b[0]+.37,1.14,b[5]],ink,.05)
   box(object,[b[3]-.39,0,b[2],b[3],1.12,b[5]],ink,.05)
   box(object,[b[0]+.37,.76,b[2]+.22,b[3]-.39,.97,b[2]+.30],glass,.02)
   box(object,[b[0]+.08,1.139,b[2]+.18,b[0]+.29,1.168,b[2]+.38],'#62ce9c',.012)
  }else{
   box(object,[b[0],0,b[2],b[3],.56,b[5]],wood)
   for(let i=0;i<2;i++){
    const x=2.29+.20*i
    tube(object,x,.84,-2.78,.067,.77,colour[(palette+i)%3],.5)
    tube(object,x,1.31,-2.78,.019,.24,ink)
    const hook=new T.Mesh(new T.TorusGeometry(.057,.017,8,18,Math.PI),new T.MeshStandardMaterial({color:ink}))
    hook.position.set(x+.057,1.42,-2.78);object.add(hook)
   }
  }
 }
 let steam=null
 if(set==='pantry'){
  steam=new T.Group();root.add(steam)
  for(let i=0;i<3;i++){
   const curve=new T.CatmullRomCurve3([vec(-.04,0,0),vec(.04,.10,0),vec(-.022,.20,0),vec(.035,.31,0)])
   steam.add(new T.Mesh(new T.TubeGeometry(curve,14,.013,6,false),
    new T.MeshBasicMaterial({color:'#fff2d2',transparent:true,opacity:0,depthWrite:false})))
  }
 }
 return {root,steam}
}
const ray=new T.Raycaster()
function between(camera,point,root,exclude){
 const d=point.clone().sub(camera.position)
 ray.near=.03;ray.far=d.length()-.025
 ray.set(camera.position,d.normalize())
 function hit(o){
  if(!o.visible||o===exclude)return false
  if(o.isMesh&&o.material?.colorWrite!==false&&(!o.material?.transparent||o.material.opacity>=.45)&&ray.intersectObject(o,false).length)return true
  return o.children.some(hit)
 }
 return hit(root)
}
export function inspectForeground(camera,root,points){
 return points.map(p=>{
  const n=p.clone().project(camera)
  return Math.abs(n.x)<=1&&Math.abs(n.y)<=1&&n.z>=-1&&n.z<=1&&between(camera,p,root,null)
 })
}
export function createStorySet(scene){
 const pool=new Map()
 let active=null
 function update(config,t){
  if(active)active.root.visible=false
  active=null
  if(!config)return
  const key=config.set+':'+config.seed
  if(!pool.has(key)){const q=make(config.set,config.seed);scene.add(q.root);pool.set(key,q)}
  active=pool.get(key)
  active.root.visible=true
  if(active.steam){
   const pulse=config.motion?Math.max(0,Math.min(1,(t-.22)/.32,(1.98-t)/.43)):0
   active.steam.visible=pulse>0
   active.steam.children.forEach((o,i)=>{
    const phase=(t*.91+i*.29)%1
    o.position.set(-1.34+(i-1)*.075,1.70+phase*.45,-1.91)
    o.scale.setScalar(.72+.39*phase);o.material.opacity=.36*pulse*Math.sin(phase*Math.PI)
   })
  }
 }
 function inspect(config,camera,cast,faces){
  if(!config||!active)return null
  scene.updateMatrixWorld(true)
  const {root,steam}=active,{solids,camera:zone,stage,aisle,cue}=layouts[config.set]
  const lens=camera.position.toArray()
  const clear=Math.min(...Object.values(solids).map(b=>boxClearance(lens,b)))
  const actors=[...cast].map(([who,{m,scale,actor}])=>{
   const at=m.root.getWorldPosition(vec()),x=at.x,z=at.z
   const height=m.head.getWorldPosition(vec()).y+.35*scale
   const gap=Math.min(...Object.values(solids).map(b=>boxClearance([x,Math.max(.08,Math.min(b[1],height)),z],b)))-scale*.40
   const points=faces.get(who)??[],blocked=inspectForeground(camera,root,points)
   return {who,inside:inZone([x,z],stage),moving:!!actor.loco,aisle:inZone([x,z],aisle),gap:round(gap),
    blocked:blocked.map((b,i)=>b?i:-1).filter(i=>i>=0)}
  })
  const marks=Object.entries(solids).map(([id,b])=>{
   const own=root.getObjectByName(id)
   const points=CUE_SAMPLE(b).map(p=>{
    const world=vec(...p),proj=world.clone().project(camera)
    const x=(1+proj.x)/2,y=(1-proj.y)/2
    const on=proj.z>=-1&&proj.z<=1&&x>=0&&x<=1&&y>=0&&y<=1
    return {x:round(x),y:round(y),on,visible:on&&!between(camera,world,scene,own)}
   })
   return {id,points}
  })
  return {set:config.set,cue,camera:{inside:inZone([lens[0],lens[2]],zone),clearance:round(clear)},actors,marks,
   motion:steam?.visible?steam.children.map(o=>[round(o.position.y),round(o.material.opacity)]):[]}
 }
 return {update,inspect}
}
