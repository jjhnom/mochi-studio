import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const cream='#fff4da',teal='#307b79',steel=new T.MeshStandardMaterial({color:'#e4ede9',metalness:.32,roughness:.33})
const sphere=new T.SphereGeometry(1,16,12)
function put(parent,g,c,x,y,z){
 const o=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c}))
 o.position.set(x,y,z);parent.add(o)
 return o
}
const box=(p,c,x,y,z,w,h,d,r)=>put(p,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
function oval(p,c,x,y,z,w,h,d){
 const o=put(p,sphere,c,x,y,z)
 o.scale.set(w,h,d)
 return o
}
function vessel(p,c,profile){
 return put(p,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),48),c,0,0,0)
}
function band(p,c,h,r,t){
 const o=put(p,new T.TorusGeometry(r,t,8,48),c,0,h,0)
 o.rotation.x=Math.PI/2
}
export function diningTable({half,top}){
 const root=new T.Group()
 box(root,'#63362e',0,-top-.034,5,24,.068,14,.005)
 for(const x of [-1,1])oval(root,'#42272a',x*1.66,-top,.01,1.08,.005,.83)
 const table=box(root,'#bb7243',0,-.068,0,2*half,.136,2.82,.049)
 box(root,'#754632',0,-.164,0,2*half-.14,.08,2.64,.013)
 for(const i of [-1,1])for(const j of [-1,1])
  box(root,'#80503b',i*(half-.23),-top/2,1.18*j,.14,top-.03,.14,.025)
 for(const s of [-1,1]){
  const dish=new T.Group()
  root.add(dish);dish.position.z=s*.46
  vessel(dish,cream,[[0,0],[.14,0],[.208,.085],[.205,.098],[.189,.098],[.13,.028],[0,.028]])
  band(dish,teal,.078,.202,.004)
  for(let i=0;i<10;i++){
   const a=i*2.4,d=.116*Math.sqrt(i/10)
   const piece=box(dish,(s>0?['#d24820','#fc8732']:['#63a644','#bad44e'])[i%2],d*Math.cos(a),.102-.04*i/10,d*Math.sin(a),.106,.047,.072,.015)
   piece.rotation.set(.18*Math.sin(a),a,.24)
  }
 }
 return {root,table}
}
function rice(p,x,y,z,r){
 const mound=new T.Group()
 p.add(mound);mound.position.set(x,y,z)
 oval(mound,cream,0,0,0,r,.43*r,.9*r)
 for(let i=0;i<(r>.1?33:11);i++){
  const a=i*2.4,d=Math.sqrt(i/(r>.1?34:12))
  oval(mound,i%8?'#fff8e3':'#ffa138',r*d*Math.sin(a),r*.42*Math.sqrt(1-d*d),r*.87*d*Math.cos(a),.018,.013,.011).rotation.y=a
 }
 return mound
}
export function placeSetting({fit}){
 const root=new T.Group(),bowl=new T.Group(),spoon=new T.Group(),cup=new T.Group()
 root.scale.setScalar(fit.scale)
 root.add(bowl,spoon,cup)
 bowl.position.z=fit.front+.282
 vessel(bowl,teal,[[0,0],[.118,0],[.12,.027],[.166,.052],[.207,.106],[.23,.175],[.225,.184],[.212,.18],[.193,.12],[.142,.066],[0,.066]])
 band(bowl,cream,.178,.223,.009)
 band(bowl,'#ffbf5b',.14,.218,.005)
 rice(bowl,0,.145,0,.199)
 const portion=rice(bowl,-.046,.22,-.035,.071)
 oval(spoon,steel,0,0,0,.104,.018,.079)
 box(spoon,steel,-.275,.005,0,.408,.026,.041,.012)
 box(spoon,'#98482b',-.391,.006,0,.223,.038,.055,.018)
 const bite=rice(spoon,.004,.036,0,.073)
 vessel(cup,'#90d2d8',[[0,0],[.118,0],[.14,.278],[.134,.29],[.122,.29],[.102,.029],[0,.029]])
 band(cup,cream,.284,.132,.008)
 const water=put(cup,new T.CylinderGeometry(.12,.12,.012,40),'#458caa',0,.243,0)
 const handle=put(cup,new T.TorusGeometry(.083,.024,10,28,Math.PI),'#90d2d8',.096,.198,-.103)
 handle.rotation.set(0,.82,-Math.PI/2)
 return {root,bowl,spoon,cup,portion,bite,water,handle}
}
