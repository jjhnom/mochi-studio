import {V,sat,smooth} from './surface'

// Solve in torso coordinates. Bone lengths come from the neutral pose for each build.
export function raiseArm(a,side,build,weight,time){
 const w=sat(weight||0)
 if(!w)return
 const s=side,delta=build-1
 const rest=V(s*.461*build,1.356,0)
 const joint=V(s*(.721+.582*delta),1.091,.075)
 const hand=V(s*(.729+.646*delta),.828,.177)
 const upper=joint.distanceTo(rest),lower=hand.distanceTo(joint)
 const lift=w*(.8+.2*w)
 const shoulder=rest.clone().add(V(s*(.104+.041*lift)*lift,.138*lift,.138*lift))
 // Keep the wave outside of the cheek, with the palm facing the camera.
 const wrist=a.wrist.clone()
 wrist.x=s*(Math.abs(wrist.x)-(s>0?.165:.119)*w +delta*(.266-.106*w))
 wrist.y-=.033*w
 wrist.z-=.027*w
 // Maintain a minimum elbow bend even at the top of the swing.
 const direction=wrist.clone().sub(shoulder)
 const distance=Math.min(direction.length(),(upper+lower)*.958)
 direction.normalize()
 wrist.copy(shoulder).addScaledVector(direction,distance)
 const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
 const pole=joint.clone().sub(rest)
 pole.z-=.071*w;pole.y-=.045*w
 pole.addScaledVector(direction,-pole.dot(direction)).normalize()
 a.elbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
 // At the crest, let the elbow sit below the wrist. Part of the wave
 // comes from forearm rotation, with less lateral swing at the wrist.
 const settle=smooth((w-.22)/.78)
 const beat=s>0?Math.sin(14*time):0
 const humerus=a.elbow.clone().sub(shoulder).normalize()
 const radius=wrist.clone().sub(a.elbow).normalize()
 humerus.lerp(V(s*.917,-.346,.25).normalize(),settle).normalize()
 radius.lerp(V(s*(.561+.124*beat),.822-.049*beat,.21).normalize(),settle).normalize()
 a.elbow.copy(shoulder).addScaledVector(humerus,upper)
 a.wrist.copy(a.elbow).addScaledVector(radius,lower)
 a.shoulder=shoulder
 a.lift=lift
}
