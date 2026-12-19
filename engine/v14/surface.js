import {receiver} from './lighting'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export {T}
export const V=(...a)=>new T.Vector3(...a), sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x)), bell=x=>Math.exp(-x*x)
export function group(p,...pos){let g=new T.Group();p.add(g);if(pos.length)g.position.set(...pos);return g}
export function mesh(p,geo,m,...pos){let o=new T.Mesh(geo,m.isMaterial?m:new T.MeshStandardMaterial({color:m,roughness:.84}));p.add(o);if(pos.length)o.position.set(...pos);return o}
const sphere=new T.SphereGeometry(1,40,24)
export function oval(p,c,x,y,z,w,h=w,d=w){let o=mesh(p,sphere,c,x,y,z);o.scale.set(w,h,d);return o}
export function box(p,c,x,y,z,w,h,d,r=.015){return mesh(p,new RoundedBoxGeometry(w,h,d,3,r),c,x,y,z)}
export function line(p,c,r,path){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>V(...a))),30,r,10,false),c)}
export function grid(p,m,n,k,fn){
 const g=new T.PlaneGeometry(1,1,n,k),a=g.attributes.position,uv=g.attributes.uv
 const o=mesh(p,g,m);o.frustumCulled=false
 o.update=f=>{for(let i=0;i<a.count;i++){let v=f(uv.getX(i),uv.getY(i));a.setXYZ(i,v.x,v.y,v.z)}a.needsUpdate=true;g.computeVertexNormals()}
 if(fn)o.update(fn)
 return o
}
// Bend the rest-space groom, normals and skin together.
// The same object-space bend is applied to both ear skin and its fibres.
function down(bend,ear,skin){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{bend,...skin},vertexShader:`
 ${skin?.hinge?'uniform mat3 hinge; uniform float jointAt;':skin?'uniform vec3 O[32],X[32],Y[32],Z[32];':''}
 attribute vec3 dye;
 attribute float end;
 attribute vec3 strand;
 varying vec3 albedo,orient,axis,posWorld;
 varying float fibre;
 void main(){
 vec3 p=position,n=normal,b= strand;
 ${ear?`float t=clamp(p.y/.99,0.,1.);
 float a=bend*t*t*t;
 float y=0.,z=0.;
 for(int i=0;i<10;i++){float r=t*(float(i)+.5)/10.;float theta=bend*r*r*r;
 y+=cos(theta);z+=sin(theta);}
 p.yz=p.y*vec2(y,z)*.1+p.z*vec2(-sin(a),cos(a));
 b.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*b.yz;
 n.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*n.yz;`:''}
 ${skin?.hinge?`float f=smoothstep(jointAt-.046,jointAt+.041,p.y);
 vec3 pivot=vec3(0.,jointAt,0.);
 p=mix(p,pivot+hinge*(p-pivot),f);
 b=mix(b,hinge*b,f);
 n=normalize(mix(n,hinge*n,f));`:skin?`float u=clamp((p.y+.5)*38.75,0.,30.999);
 int k=int(u); float f=fract(u);
 vec3 U=mix(X[k],X[k+1],f),W=mix(Z[k],Z[k+1],f);
 p=mix(O[k],O[k+1],f)+p.x*U+p.z*W;
 b=mat3(U,mix(Y[k],Y[k+1],f),W)*b;
 n=mat3(U,mix(Y[k],Y[k+1],f),W)*n;`:''}
 vec4 mv=modelViewMatrix*vec4(p,1.);
 posWorld=(modelMatrix*vec4(p,1.)).xyz;
 orient=normalMatrix*n;
 axis=normalMatrix*b;
 albedo=dye;
 fibre=end;
 gl_Position=projectionMatrix*mv;
 }`.replace('attribute vec3 dye;', 'uniform float bend; attribute vec3 dye;'),
 fragmentShader:`
 ${receiver}
 varying vec3 albedo,orient,axis;
 varying float fibre;
 void main(){
   vec3 N=normalize(orient*mat3(viewMatrix));
   vec3 V=normalize(cameraPosition-posWorld);
   float facing=clamp(dot(N,V),0.,1.);
   float nl=dot(N,sun);
   float wrap=smoothstep(-.57,1.1,nl);
   float edge=pow(1.-facing,2.);
   vec3 backlight=normalize(vec3(-.72,.76,-.58));
   float rim=clamp(dot(N,backlight)+.16,0.,1.);
   float occ=occlusion(posWorld,N);
   float height=max(fibre,0.);
   float hair=step(0.,fibre);
   vec3 B=normalize(axis*mat3(viewMatrix)+vec3(.00001));
   vec3 H=normalize(sun+V);
   float th=dot(B,H);
   float sheen=pow(max(0.,1.-th*th),5.);
   vec3 ambient=mix(vec3(.641,.582,.63),vec3(.678,.656,.713),smoothstep(-.95,.61,N.y));
   ambient+=vec3(.076,.058,.045)*max(0.,-N.y);
   vec3 direct=vec3(.375,.35,.303)*wrap;
   vec3 rgb=albedo*(ambient+direct*(1.-.78*occ));
   rgb*=1.-vec3(.068,.081,.069)*occ*smoothstep(-.6,.2,nl);
   rgb*=1.-.054*underChin(posWorld);
   rgb+=vec3(1.,.82,.54)*(rim*(.05+.335*edge)+.08*edge);
   rgb+=vec3(.062,.073,.103)*max(0.,N.x)*edge;
   // Broader, softer tip reflections and a darker root give white fibres
   // separation even on the key-lit cheek. No screen-space noise.
   float grazing=1.-abs(dot(B,V));
   rgb+=hair*vec3(1.,.935,.854)*(.011+.064*height)*sheen*(.32+.68*wrap)*(1.-.82*occ);
   rgb*=1.+hair*(.162*height-.095+.018*grazing);
   ${ear?'rgb+=vec3(.095,.041,.017)*rim;':''}
   // Soft shoulder retains detail on the white rabbit.
   vec3 x=max(rgb-.845,0.);
   rgb=min(rgb,vec3(.845))+x/(1.+4.9*x);
   // Preserve strand contrast after highlight compression.
   rgb*=1.+hair*(.045*(height-.36)-.014*occ);
   gl_FragColor=vec4(rgb*coatTint,1.);
 }`})
}
// Deterministic tapered fibres sampled by triangle area. Length and comb are local.
export function coat(root,geo,count,profile,seed=773,bend=null,skin=null){
 const m=down(bend||{value:0},!!bend,skin),a=geo.attributes.position,n=geo.attributes.normal
 const dyes=[],ends=[],rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<a.count;i++){dyes.push(...profile(V().fromBufferAttribute(a,i)).rgb);ends.push(-1)}
 const attr=(g,k,data,size=3)=>g.setAttribute(k,new T.Float32BufferAttribute(data,size))
 attr(geo,'strand',new Float32Array(a.count*3));attr(geo,'dye',dyes);attr(geo,'end',ends,1)
 const base=mesh(root,geo,m);if(skin)base.frustumCulled=false
 const pos=[],norm=[],colors=[],tip=[],strand=[],idx=geo.index.array,cdf=[]
 let area=0
 const vec=i=>V().fromBufferAttribute(a,idx[i])
 for(let i=0;i<idx.length;i+=3){area+=vec(i+1).sub(vec(i)).cross(vec(i+2).sub(vec(i))).length();cdf.push(area)}
 for(let j=0,i=0;j<count;j++){
  while(i/3<cdf.length-1&&cdf[i/3]<(j+.5)*area/count)i+=3
  let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}
  const sample=a=>V().fromBufferAttribute(a,idx[i]).multiplyScalar(1-u-v).addScaledVector(V().fromBufferAttribute(a,idx[i+1]),u).addScaledVector(V().fromBufferAttribute(a,idx[i+2]),v)
  const p=sample(a),N=sample(n).normalize(),{rgb,l,dir,density=1}=profile(p)
  if(l<=0||rnd()>density)continue
  // Coherent locks. Use rest coordinates so the grain cannot swim on motion.
  const {x,y,z}=p, {sin,cos}=Math
  const lock=sin(68*x+29*y+15*z+2*sin(24*y))*cos(49*y-31*z+16*x)
  const curl=cos(96*y-55*x+41*z+2*sin(21*x))
  const r=V(rnd()-.5,rnd()-.5,rnd()-.5)
  const guard=rnd()<.044
  const tuft=sin(37*x+17*z+2.1*sin(16*y-9*x))*cos(32*y-21*z+1.3*sin(13*x))
  const L=l*(.64+.64*rnd()**1.45+.105*lock+.12*tuft)*(guard?1.32:1)
  const comb=dir.clone().addScaledVector(N,-dir.dot(N))
  comb.addScaledVector(V(lock+.9*tuft,curl,lock*curl-.61*tuft),.159)
  comb.addScaledVector(r,.187)
  comb.addScaledVector(N,(guard?.575:.357)+.095*lock+.058*tuft).normalize()
  const q=p.clone().addScaledVector(comb,L)
  const w=comb.clone().cross(N)
  if(w.lengthSq()<.0001)w.copy(r)
  w.normalize().multiplyScalar((.00129+rnd()*.00165)*(guard?.56:1))
  const gain=.931+.153*rnd()+.037*lock+.013*curl+.034*tuft
  for(const [pt,t] of [[p.clone().sub(w),0],[p.clone().add(w),0],[q,1]]){
   strand.push(...comb.toArray())
   pos.push(...pt.toArray());norm.push(...N.toArray());colors.push(...rgb.map(c=>c*gain));tip.push(t)
  }
 }
 const g=new T.BufferGeometry()
 attr(g,'strand',strand);attr(g,'position',pos);attr(g,'normal',norm);attr(g,'dye',colors);attr(g,'end',tip,1)
 if(pos.length){const hair=mesh(root,g,m);hair.userData.fibres=true;if(skin)hair.frustumCulled=false}
}

export const dye=hex=>new T.Color(hex).convertLinearToSRGB().toArray()
export const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*sat(t))
export function fuzzy(p,pos,scale,rgb,len=.025,n=4500){
 const o=group(p,...pos)
 coat(o,new T.SphereGeometry(1,36,28).scale(...scale),len?n:0,q=>({rgb,l:len,dir:V(.4*q.x,.72,.12)}))
 return o
}
