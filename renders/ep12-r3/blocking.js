import {restHand,pointAt} from '../../engine/v14/hands'
import {V,bell,sat,smooth} from '../../engine/v14/surface'
import {acting,blink} from '../../engine/v14/acting'

const {PI,sin,cos,max,min,abs}=Math
const S=(f,a,b)=>smooth((f-a)/(b-a)),G=(f,m,r)=>bell((f-m)/r)
const eye=(f,...starts)=>Math.max(...starts.map(k=>blink(f/30,k/30)))
function line(voices,id,f){
 const v=voices.find(v=>v.who===id&&f>=v.first&&f<v.first+v.mouth.length)
 if(!v||!v.lip)return {part:0}
 const m=v.mouth[f-v.first]
 return m?{...m,part:min(1.2,m.part*1.13)}:{part:0}
}
function hands(p,f,release,mouse,down){
 p.arms.forEach((a,i)=>{
  const s=i?1:-1
  const tap=i?down:smooth((sin(f*.685)+.44)*.83)
  const x=i?.456:mouse+.024
  const wrist=V(x,1.226+(i?-.012:.015)+(i?.00445:.002)*tap-p.bob,i?.664:.674)
  const shoulder=V(s*.458,1.326,.077)
  const elbow=V(x+s*.069,1.211,.338)
  const beat=G(f,1050,6)
  wrist.lerp(V(s*(.372+.065*beat),1.093+beat*(i?.022:.127),.441+.09*beat),release)
  wrist.y+=.151*sin(PI*release)
  elbow.lerp(V(s*.653,1.054,.179),release)
  shoulder.lerp(V(s*.442,1.356,0),release)
  Object.assign(a,{wrist,elbow,shoulder,freeWrist:false,contact:true,
   angle:[1.585+.022*tap+.766*release,0,s*(.107-.58*release)],
   curl:[.44,(i?.09:.075)+(i?.057:.078)*tap,.089+.023*tap,.12].map(v=>v+.19*release),fan:.1})
 })
}
export function play(fox,boss,desk,f,voices){
 const t=f/30,call=S(f,986,991),pivot=S(f,1007,1038),pull=S(f,995,1008),turn=S(f,994,1028)
 const reply=S(f,1024,1043),fear=S(f,1075,1134),sorry=S(f,1258,1292)
 const game=S(f,717,745)*(1-S(f,992,999)),jolt=G(f,992,4.9),bow=S(f,1304,1323)-.056*S(f,1323,1327)
 const mouse=-.493+.044*sin(t*6.1)*game,down=smooth((sin(t*21)+.42)*.86)*game
 const mouth=line(voices,'fox',f),happy=S(f,718,738)
 const fix=S(f,981,986)
 const p=acting(t,{from:call?'기쁨':'기대',to:call?'놀람':'기쁨',amount:call||happy,
  gaze:.086*game+.052*sin(t*5)*game+.211*S(f,987,990)-.312*turn-.064*reply-.066*fear,
  look:-.147*game-.096*call-.155*fear-.018*sorry,blink:eye(f,742,798,864,936,1010,1073,1121,1183,1227,1271,1299),
  nod:.141*game+.041*sin(9*t)*game-.031*jolt+.004*turn+.157*fear+.297*bow-.114*S(f,1284,1293),
  turn:-(.396+.231*S(f,729,768)*(1-S(f,869,910))+.102*S(f,795,816)*(1-S(f,870,891)))*game+.029*sin(t*4)*game+.75*turn-.047*pivot-.096*fear+.272*S(f,1285,1298),
  roll:.043*sin(7*t)*game-.107*jolt-.069*reply+.09*fear,flex:.27*game*sin(8*t)-1.4*jolt,
  mouth})
 p.open*=1-.245*game+.12*jolt-.24*fear-.51*bow
 p.smile+=.11*game-.36*reply-.31*fear
 p.droop=.057+.31*reply+.41*fear+.27*bow-.23*jolt
 p.brow+=.052*jolt-.048*reply-.055*fear
 p.slope-=.123*reply+.049*fear
 p.open*=1-.38*(G(f,767,3)+G(f,851,4)+G(f,872,4))
 p.iris*=1-.073*jolt+.073*reply+.183*call
 p.seated=true;p.spine=.139*turn;p.bob=.012*sin(5*t)*game+.041*jolt-.034*bow
 p.sway=0;p.tail=.385+.075*game*sin(t*5)-.115*turn
 hands(p,f,pull,mouse,down)
 const yaw=1.773*pivot
 fox.root.rotation.y=desk.swivel.rotation.y=yaw
 const a=fox.pose(p)
 desk.update(f,mouse,down)
 // Stop with both feet planted, after a short braking step.
 const walk=S(f,846,972),stride=walk*7,weight=S(f,846,857)*(1-S(f,957,972)),lean=S(f,1090,1111)*(1-S(f,1191,1209))
 const tilt=S(f,1158,1179)*(1-S(f,1195,1210)),point=S(f,1210,1220)*(1-S(f,1229,1243))
 const b=acting(t,{from:'의심',to:'분노',amount:S(f,929,992),
  gaze:.093+.056*tilt,look:-.077-.062*lean,turn:.041+.043*lean,nod:.108+.137*lean+.046*point+.013*sin(5*t),roll:-.254*tilt-.063*point,
  blink:eye(f,939,981,1058,1103,1157,1221,1268),mouth:line(voices,'turtle',f),walkWeight:weight,stride})
 b.open*=1-.141*lean+.113*point
 b.smile=-.39-.13*lean;b.slope+=.029*lean
 b.bob-=.059*lean;b.head[1]-=.164*turn;b.head[0]+=.04*G(f,1000,5)
 b.arms.forEach((arm,i)=>restHand(arm,i?1:-1,'turtle',0,true))
 pointAt(b.arms[1],point)
 boss.root.position.set(1.912+.78*(1-walk),0,-2.282-3.25*(1-walk))
 boss.root.rotation.y=-.971
 boss.root.visible=f>=848
 const joins=boss.pose(b)
 return {a,joins,p,b,down,pull,mouse,yaw}
}
export function shot(f){
 const q=(az,x,y,z,h,el,blur)=>({az,x,y,z,h,el,blur})
 if(f>=745&&f<807)return q(-.838+.084*S(f,745,805),0,2.584,.204,4.624-.32*S(f,745,804),.044,6)
 if(f<807){
  const g=S(f,713,747)
  return q(-2.41+.823*g,-.05,2.39+.143*g,.93-.154*g,5.04-.327*g,.16-.084*g,5)
 }
 if(f<887){
  const g=S(f,807,886)
  return q(-1.746+.116*g,-.21,2.236,.874-.083*g,3.811+.205*g,.078,6)
 }
 if(f<1015){
  const g=S(f,886,971)
  return q(-1.344+.037*g,.305,2.264-.123*g,.518-1.245*g,4.78+2.863*g,.069,4)
 }
 if(f<1126){
  const g=S(f,1015,1055)
  return q(3.209+.034*g,.117,2.339+.16*g,-.189,5.105-.513*g,.077,7)
 }
 if(f<1209){
  const g=S(f,1126,1195)
  return q(-1.661-.082*g,1.951,2.782+.161*g,-2.223,4.613-.42*g,-.056,6)
 }
 if(f<1287)return q(-1.821,1.834,2.287,-2.062,5.31,.013,5)
 const g=S(f,1287,1327)
 return q(3.241,.041,2.43-.231*g,-.072,4.62-.343*g,-.036,7)
}
