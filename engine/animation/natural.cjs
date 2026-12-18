// V11.8 naturalMotion: shared, pure helpers. Every value is a function of (time, seed) only, so sequential play,
// random seeks and reverse seeks draw the same frame. Nothing here is used unless naturalMotion is on.
const {sin,cos,floor,PI,max,min,abs}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
const smoother=u=>{u=clamp(u);return u*u*u*(u*(6*u-15)+10)}
// Integer hash -> [0,1). Same input, same output on every machine.
function hash(i,seed=0){
 let h=(Math.imul(i|0,374761393)+Math.imul(floor(seed*1000)|0,668265263))|0
 h=Math.imul(h^(h>>>13),1274126177)
 return ((h^(h>>>16))>>>0)/4294967296
}
// Smooth noise in about [-1,1]: a Catmull-Rom curve through random lattice values, so velocity is continuous and,
// unlike faded value noise, does not drop to zero at every lattice point (that reads as a small stop).
function noise(x,seed=0){
 const i=floor(x),u=x-i,v=k=>hash(i+k,seed)*2-1
 const p0=v(-1),p1=v(0),p2=v(1),p3=v(2)
 return .8*.5*(2*p1+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u*u*u)
}
// Two octaves, still in about [-1,1].
const drift=(x,seed=0)=>.72*noise(x,seed)+.28*noise(2.3*x+17.1,seed+3.7)
// Breathing about 17-21 times a minute (was 33-40), the rate wandering slowly. Inhale a little quicker than exhale.
function breath(t,seed=0){
 const rate=2*PI*(.31+.035*drift(.11*t,seed+9))
 const phase=rate*t+.9*drift(.07*t,seed+11)+seed
 const s=sin(phase)
 return s+.18*sin(2*phase-.6)*(1-s*s)
}
// Eye fixations with quick saccades: the eyes hold a point 0.6-2.4 s, then move there in 3-4 frames.
// The old glance drifted on two sines and never held still. Returns about [-.24,.24] like the old glance.
function saccade(t,seed=0){
 if(t<0)t=0
 let at=0,k=0,from=0,to=target(0,seed)
 while(true){
  const hold=.6+1.8*hash(k*7+1,seed+5)
  if(at+hold>t)break
  at+=hold;k++;from=to;to=target(k,seed)
 }
 const u=smoother((t-at)/.11)
 return from+(to-from)*u+.012*noise(1.7*t,seed+21)
}
function target(k,seed){
 const r=hash(k*7+3,seed+2)
 // Mostly near the partner, now and then a wider look.
 const wide=hash(k*7+4,seed+4)<.22
 return (r*2-1)*(wide?.24:.09)
}
// Gesture entry: quintic rise plus a small overshoot (about 3 %) that settles by u=1 with zero velocity.
const settle=u=>{u=clamp(u);return smoother(u)+4*u*u*u*(1-u)*(1-u)}
// Entry by duration. Under 0.3 s (accents timed to the voice) the quintic is too sharp in 30 fps steps (measured
// jerk 2.3x the old curve), so short entries keep the old smoothstep; longer ones settle.
const enter=(dt,attack)=>{if(attack>=.3)return settle(dt/attack);const u=clamp(dt/attack);return u*u*(3-2*u)}
// Gesture exit: a slower, soft landing.
const release=u=>smoother(u)
// Smooth union of two weights: no kink where two gestures cross (max() has one). Never below the larger one.
function union(a,b){
 a=max(0,a||0);b=max(0,b||0)
 if(!a||!b)return a||b
 return (a**4+b**4)**.25
}
// Big arm moves need longer to get in and out than a nod.
const BIG=['raise','wave','palm','point','scratch','open','clasp','cheek','fold','gather','belly','fist','shrug','jump']
function timing(e){
 const big=Object.keys(e.channels||{}).some(k=>BIG.includes(k))
 const len=e.length
 const attack=e.attack??min(big ? .38 : .26,len*.45)
 const out=e.release??min(big ? .5 : .34,max(.12,len-attack))
 return {attack,release:out}
}
// Monotone cubic (Fritsch-Carlson) slopes for a [t,value] track: velocity carries through a key instead of stopping
// at every key, with no overshoot between keys. Ends get slope 0. Returns a new track of [t,value,slope].
function slopes(track){
 const n=track.length
 if(n<2||!track.every(k=>Number.isFinite(k[1])))return track
 const d=[]
 for(let i=0;i<n-1;i++)d.push((track[i+1][1]-track[i][1])/(track[i+1][0]-track[i][0]))
 const m=new Array(n).fill(0)
 for(let i=1;i<n-1;i++)if(d[i-1]*d[i]>0)m[i]=(d[i-1]+d[i])/2
 for(let i=0;i<n-1;i++){
  if(!d[i]){m[i]=0;m[i+1]=0;continue}
  const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b
  if(s>9){const k=3/Math.sqrt(s);m[i]=k*a*d[i];m[i+1]=k*b*d[i]}
 }
 return track.map((k,i)=>[k[0],k[1],m[i]])
}
function hermite(a,b,u){
 const h=b[0]-a[0],u2=u*u,u3=u2*u
 return (2*u3-3*u2+1)*a[1]+(u3-2*u2+u)*h*a[2]+(-2*u3+3*u2)*b[1]+(u3-u2)*h*b[2]
}
// A fixed offset per actor so two actors sharing the episode seed never breathe in step.
const actorSeed=who=>({mochi:0,bear:1.5,kongi:2.7,turtle:3.9,otter:5.1,fox:6.3})[who]??0
module.exports={enter,actorSeed,hash,noise,drift,breath,saccade,settle,release,union,timing,slopes,hermite,smoother,BIG}
