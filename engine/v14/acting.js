import {V,sat,smooth,bell} from './surface'
const {sin,cos,PI,max,min,abs,floor}=Math
// lid aperture, iris radius, pupil fraction, brow height / arch / slope,
// eyelid tilt, left-right brow offset, lip corner lift, ear bend
export const emotions={
 '기쁨':[1,.92,.73,.058,.064,-.008,0,0,1,0],
 '기대':[.91,.88,.71,.079,.054,-.029,0,.016,.56,.145],
 '당황':[.94,.77,.61,.057,.018,-.071,0,.018,-.47,.56],
 '무기력':[.273,.542,.43,-.026,.008,0,0,0,-.39,1],
 '분노':[.54,.63,.55,-.01,.02,.083,.64,.005,-.64,.18],
 '의심':[.56,.68,.54,.028,.038,.05,.18,.075,-.22,.55],
 '체념':[.354,.618,.47,.006,.022,-.046,-.16,-.018,-.51,.88],
 '놀람':[1,.582,.47,.132,.061,-.011,0,0,-.085,.05]}
export const fields='open iris pupil brow arch slope tilt asym smile droop'.split(' ')
const mix=(a,b,t)=>a+(b-a)*t
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
export function blink(t,start,down=.074,up=.133){return smooth((t-start)/down)*(1-smooth((t-start-down-.032)/up))}
export function acting(t,c={}){
 const {from='기대',to=from,amount=0,blink=0,gaze=0,look=0,turn=0,nod=0,roll=0,wave=0,stop=0,grip=0,press=0,carry=false,stride=0,walkWeight=0,mouth={},rest=false}=c
 const values=lerp(emotions[from],emotions[to],amount)
 const p=Object.fromEntries(fields.map((k,i)=>[k,values[i]]))
 const breath=rest?0:sin(t*3.92)
 const phase=stride*PI, swing=sin(phase)*walkWeight
 let walk=[0,1].map(i=>{
  let f=(stride+i)%2
  // A planted foot travels backwards in root space at the exact travel speed.
  return [0,f>1?.152*sin(PI*(f-1))**2*walkWeight:0,((.5-f)+2*smooth(f-1))*.43*walkWeight]
 })
 let bob=.009*breath+.052*sin(phase)**2*walkWeight+.039*wave*sin(t*6.6)-p.droop*.041
 let follow=rest?0:.23*sin(t*3.92-.8)+wave*sin(6.6*t-.66)+sin(phase-1)*walkWeight+(c.after||0)
 let arms=[-1,1].map((s,i)=>{
  let w=i?wave:stop,osc=i?.164*sin(14*t):.02
  let wrist=V(s*.729,.828,.177+s*swing*.292),elbow=V(s*.721,1.091,.075+s*swing*.102)
  let angle=[-2.8,-s*1.14,s*.094],curl=[.63,.68,.73,.78],fan=.09
  if(w){
   wrist.lerp(V(s*(i?1.251:1.207),1.641+osc*.19,.497),w)
   elbow.lerp(V(s*1.029,1.321,.295),w)
   // Swing through the outside of the elbow. The initial Euler triple
   // represents the same resting orientation in the complementary branch.
   const arc=sin(PI*w)
   angle=lerp([2.8-PI,s*(PI-1.14),-s*(PI-.094)],[-.09,s*.134,-s*(.106+osc)],w)
   angle[0]+=.525*arc
   wrist.z+=.058*arc
   elbow.y-=.022*arc
   curl=lerp(curl,[.087,.083,.028,.112],w);fan=.84*w
  }
  if(grip){
   wrist.lerp(V(s*.312,.882+.222*(c.lift??1),.7),grip);elbow.lerp(V(s*.62,1.074,.474),grip)
   angle=lerp(angle,[PI/2,0,-s*PI/2],grip)
   curl=lerp(curl,[.005,.439,.541,.439],grip)
  }
  if(i&&(press||c.paperReady)){
   const hold=max(press,c.paperReady||0)
   wrist.lerp(V(.851,.742,.689),hold).lerp(V(1.103,1.033,.392),press);elbow.lerp(V(.813,1.117,.39),hold)
   angle=lerp(angle,[.03,-.09,-.13],hold)
   curl=lerp(curl,[.08,.051,.036,.067],hold);fan=.34
  }
  return {wrist,elbow,angle,curl,fan}
 })
 return {...p,open:p.open*(1-blink),gx:gaze,gy:look,light:turn*.17,star:c.star||0,flex:.239*follow+(c.flex||0),
  t,breath,follow,bob,arms,carry,walk,swing:roll*.73+.176*follow,sway:.025*swing+roll*.217,
  head:[nod+.013*breath,turn,roll+.035*swing],part:0,width:1,round:0,teeth:0,...mouth}
}
