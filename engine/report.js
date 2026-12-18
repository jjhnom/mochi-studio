// EP.09 「제가 밤새 만들었습니다」: the meeting-room screen showing mochi's report (with 박 과장's sticker over the
// author line and the "상숭" typo), and the cold sweat / dimmed sparkle on 박 과장 when he is caught.
import * as T from 'three'
const {sin,cos,PI}=Math
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.6,...o})
function add(p,g,c,x,y,z){const m=new T.Mesh(g,c.isMaterial?c:mat(c));p.add(m);m.position.set(x,y,z);return m}
export function drawSlide(x,w,h){
 x.fillStyle='#fbfcff';x.fillRect(0,0,w,h)
 x.fillStyle='#2b3a67';x.fillRect(0,0,w,92)
 x.fillStyle='#fff';x.font='900 54px "Malgun Gothic"';x.textBaseline='middle';x.fillText('3분기 매출 보고서',36,48)
 // author line: "작성: 모찌" with a crooked purple sticker saying 박 과장 stuck over the name
 x.fillStyle='#55607a';x.font='bold 30px "Malgun Gothic"';x.fillText('작성: 모찌',w-250,128)
 x.save();x.translate(w-140,126);x.rotate(-.12);x.fillStyle='#8c6cd6';x.fillRect(-62,-24,140,48);x.fillStyle='#fff';x.font='900 28px "Malgun Gothic"';x.fillText('박 과장',-50,2);x.restore()
 const bars=[.32,.45,.58,.86]
 bars.forEach((v,i)=>{x.fillStyle=i===3?'#ff8a4c':'#7aa7ff';x.fillRect(70+i*120,h-60-v*330,80,v*330)})
 x.fillStyle='#c8cfdf';x.fillRect(50,h-58,500,4)
 x.fillStyle='#1d2a4a';x.font='900 50px "Malgun Gothic"';x.fillText('매출 상숭 12% ↑',590,h-250)
 x.font='bold 34px "Malgun Gothic"';x.fillStyle='#55607a';x.fillText('· 비용 절감 8%',600,h-170);x.fillText('· 4분기 목표 15%',600,h-115)
}
// A presentation screen on a stand.
export function slideScreen(p){
 const g=new T.Group();p.add(g)
 const c=document.createElement('canvas');c.width=1024;c.height=640;drawSlide(c.getContext('2d'),1024,640)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 add(g,new T.BoxGeometry(2.16,1.41,.06),'#2a2f3d',0,1.75,0)
 add(g,new T.PlaneGeometry(2.08,1.3),new T.MeshStandardMaterial({map:tex,emissive:'#ffffff',emissiveMap:tex,emissiveIntensity:.35,roughness:.5}),0,1.75,.035)
 add(g,new T.CylinderGeometry(.035,.035,1.05,12),'#3b4152',0,.55,-.05)
 for(const s of [-1,1]){const leg=add(g,new T.BoxGeometry(.06,.04,.7),'#3b4152',s*.22,.02,-.05);leg.rotation.y=s*.5}
 return g
}
export function reportPose(m,who,id,t){
 m.noSparkle=false
 if(m.rpSweat)m.rpSweat.visible=false
 if(who!=='fox'||!id?.startsWith?.('rp_'))return
 if(id==='rp_excuse'||id==='rp_verdict'){
  m.noSparkle=true
  if(!m.rpSweat){
   const d=m.rpSweat=new T.Group();m.head.add(d)
   const water=mat('#bfe6ff',{emissive:'#8fd0ff',emissiveIntensity:.35,roughness:.1,transparent:true,opacity:.92})
   const drop=add(d,new T.SphereGeometry(.05,16,12),water,0,0,0);drop.scale.set(1,1.25,1)
   const top=add(d,new T.ConeGeometry(.043,.08,16),water,0,.07,0)
  }
  const u=(t*.9)%1
  m.rpSweat.visible=true;m.rpSweat.position.set(.56,.42-.28*u,.42);m.rpSweat.scale.setScalar(1.1*Math.min(1,u*6))
 }
}
