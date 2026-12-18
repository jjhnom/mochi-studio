// Offsets in seconds are derived from normalized beats, independent of seek order.
// eyeY is the lens elevation. height is the target, in world units.
const shots=[
 ['전신 와이드','shiver',.55,[
  [0,{dist:14.6,height:1.94,x:-.44,eyeY:1.36}],[1,{dist:12.55,x:.16}]]],
 ['로우 앵글','wave',.4,[
  [0,{dist:10.42,height:1.85,eyeY:.17,x:-.26}],[1,{dist:8.67,height:1.76,x:.16}]]],
 ['어깨 너머','adjust',.63,[
  [0,{dist:8.33,height:1.65,x:-.32,eyeY:2.25}],[.38,{dist:7.78,x:.04}],[.8,{dist:7.51,height:1.46,x:.095}],[1,{dist:7.83}]]],
 ['얼굴 클로즈업','sweat',.61,[
  [0,{dist:6.75,height:1.87,eyeY:1.92,x:-.78}],[.44,{dist:5.85,x:-.17}],[.53,{dist:5.48,x:-.027}],[1,{dist:5.64,x:.71}]]],
 ['군중 와이드','crush',.48,[
  [0,{dist:13.7,height:1.92,eyeY:2.36,x:.48}],[.68,{dist:12.47,x:-.27}],[1,{dist:11.82,x:-.19}]]],
 ['문 쪽 근접','reach',.46,[
  [0,{dist:9.25,height:1.86,eyeY:1.25,x:-.05}],[.17,{dist:8.83}],[.27,{dist:7.46,x:-.26}],[.72,{dist:7.73}],[1,{dist:8.89,x:-.44}]]],
 ['전신 풀백','hop',.57,[
  [0,{dist:8.82,height:2.05,x:-.31,eyeY:1.18}],[.42,{dist:11.25,x:.16}],[1,{dist:13.38,height:1.74,eyeY:2.71,x:.31}]]],
 ['측면 트래킹','droop',.28,[
  [0,{dist:11.66,height:2.08,x:-.46,eyeY:1.47}],[.36,{x:.21}],[.53,{dist:12.57,x:.76}],[.8,{x:-.62,dist:10.8}],[1,{dist:10.32,x:-.84}]]]
]
module.exports=(shot,i)=>{
 const [framing,gesture,preview,keys]=shots[i]
 Object.assign(shot,{framing,gesture,preview})
 shot.camera.keys=keys.map(([u,k])=>[shot.dur*u,u?k:{focusZ:.58,aperture:.24,exposure:1,...k}])
 const actor=shot.actors[0].keys
 if(i===0)actor[0][1].yaw=31
 if(i===1)Object.assign(actor[0][1],{x:.1,yaw:-10})
 if(i===2){
  Object.assign(actor[0][1],{yaw:22,x:-.25})
  Object.assign(actor[1][1],{turn:3,lookUp:-.47})
  Object.assign(actor[3][1],{yaw:-6,turn:1})
 }
 if(i===3){
  Object.assign(actor[0][1],{yaw:16,turn:-6})
  Object.assign(actor[1][1],{turn:-9,lookUp:-.16,tilt:3,shock:.42})
 }
 if(i===5)Object.assign(actor[0][1],{yaw:-12})
 if(i===7){
  Object.assign(actor[0][1],{yaw:56,turn:5})
  Object.assign(actor[1][1],{turn:10})
  Object.assign(actor[2][1],{yaw:19})
 }
}
