import * as T from 'three'

// Cloth weave and contact shading in local coordinates; they follow the pose.
export function finishMaterial(color) {
 const textile=['#fff8ee','#f6e3cf','#2a3451'].includes(color)
 const leather=['#904325','#ad5830','#542a22','#4f2d21'].includes(color)
 if(color==='#efba60')return new T.MeshStandardMaterial({color,roughness:.31,metalness:.41})
 if(!textile&&!leather)return new T.MeshStandardMaterial({color,roughness:.72})
 const coat=new T.MeshStandardMaterial({color,roughness:textile?.84:.46,metalness:0})
 coat.customProgramCacheKey=()=>textile?'oxford':'calf'
 coat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 threadPos;varying float elevation;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\n threadPos=position;elevation=(modelMatrix*vec4(position,1.)).y;')
  s.fragmentShader='varying vec3 threadPos;varying float elevation;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 st=(threadPos.xy+threadPos.z*vec2(.53,.73))*210.;
    float cell=fract(52.982*fract(dot(floor(st*1.85),vec2(.06711,.00583))));
    float woven=sin(st.x*1.87)*cos(st.y*1.37);
    float variation=${textile?'(.044*woven+.068*cell-.034)':'(.135*cell-.075)'};
    float falloff=1.-smoothstep(1.39,1.74,elevation);
    diffuseColor.rgb*=vec3(.62,.57,.6)+.38*falloff+variation;
    diffuseColor.rgb*=.67+.33*smoothstep(.03,.78,elevation);
    diffuseColor.rgb*=1.-.14*exp(-40.*abs(elevation-1.13));`)
 }
 return coat
}
export function portraitBadge(g,rabbit=false){
 g.fillStyle='#fffbef';g.fillRect(0,0,192,240)
 g.fillStyle='#374055';g.fillRect(0,0,192,28)
 g.fillStyle='#f8d193';g.fillRect(12,11,49,6);g.fillStyle='#e5cbb2'
 g.beginPath();g.arc(96,105,64,0,Math.PI*2);g.fill()
 if(rabbit===true){
  g.fillStyle='#fff9ed'
  for(const x of [74,118]){g.beginPath();g.ellipse(x,74,14,40,0,0,Math.PI*2);g.fill()}
 }else{
 g.fillStyle='#f09241'
 g.beginPath();g.moveTo(42,104);g.lineTo(53,48);g.lineTo(86,81);g.lineTo(138,48);g.lineTo(150,104);g.fill()
 }
 g.beginPath();g.ellipse(96,111,55,44,0,0,Math.PI*2);g.fill()
 g.fillStyle='#fff2d0';g.beginPath();g.ellipse(96,133,44,20,0,0,Math.PI*2);g.fill()
 g.fillStyle='#3b2031'
 for(const x of [75,117]){g.beginPath();g.arc(x,107,6,0,Math.PI*2);g.fill()}
 g.fillRect(91,122,10,6);g.fillRect(49,183,94,9)
 for(let x=29;x<165;x+=6)g.fillRect(x,208,x%5+1,18)
}
export function tailoredLeg(parent,mat,thigh){
 const rings=thigh?
 [[-.495,.09],[-.457,.118],[-.425,.126],[-.406,.125],[-.389,.134],[-.35,.128],[-.22,.137],[-.047,.153],[.041,.151],[.105,.122],[.123,.062]]:
 [[-.387,.107],[-.374,.118],[-.358,.119],[-.344,.115],[-.337,.12],[-.321,.116],[-.08,.119],[-.045,.128],[-.012,.126],[.043,.118],[.091,.069]]
 const geo=new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),44)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const fold=Math.exp(-Math.abs(y+(thigh?.406:.05))*30)*.008*Math.sin(123*y+11*x)
  p.setZ(i,z*(thigh?1.18:1.07)+fold+.008*Math.exp(-Math.abs(x)*81)*Math.sign(z))
 }
 geo.computeVertexNormals()
 const leg=new T.Mesh(geo,mat);parent.add(leg)
}

