// V12.1 seek regression (EP.11): the cloth surface (soft-body.js, three's MarchingCubes) is rebuilt every frame in one
// fixed buffer and draws only its first `count` vertices; the rest of the buffer still holds an earlier frame's
// surface. The head-gap and crowd measures read mesh vertices (interaction/index.js points()), so they must read only
// the drawn range (plan.drawnRange), or a frame depends on the frame drawn before it.
const assert=require('node:assert/strict')
const {drawnRange}=require('./plan.cjs')
;(async()=>{
 const T=await import('three'),{MarchingCubes}=await import('three/addons/objects/MarchingCubes.js')
 const material=new T.MeshBasicMaterial()
 const surface=(...balls)=>{
  const m=new MarchingCubes(24,material,false,false,8000)
  return {m,draw(list=balls){m.reset();for(const [x,y,z,s] of list)m.addBall(x,y,z,s,12);m.update();return m}}
 }
 const big=[[.5,.5,.5,.9],[.3,.6,.4,.5]],small=[[.5,.5,.5,.25]]
 // The same mesh: a big surface, then a small one (a frame drawn after another frame).
 const reused=surface().draw(big).geometry,bigCount=reused.drawRange.count
 const after=surface()
 after.draw(big);const g=after.draw(small).geometry
 const fresh=surface().draw(small).geometry
 const [from,to]=drawnRange(g)
 assert.ok(to<bigCount,'the small surface draws fewer vertices than the big one')
 assert.deepEqual([from,to],[0,fresh.drawRange.count])
 const P=g.attributes.position.array,F=fresh.attributes.position.array
 // Past the draw range the buffer still holds the big surface: reading the whole buffer depends on the earlier frame.
 assert.ok(P.slice(3*to,3*bigCount).some((v,i)=>v!==F[3*to+i]),'stale vertices past the draw range')
 // Inside the draw range the surface is the same as a fresh one: what the measures read now.
 assert.deepEqual([...P.slice(3*from,3*to)],[...F.slice(3*from,3*to)])
 // Ordinary meshes: the whole buffer (default draw range), indexed meshes: every vertex.
 const box=new T.BoxGeometry(1,1,1),plane=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(30),3))
 assert.deepEqual(drawnRange(box),[0,box.attributes.position.count])
 assert.deepEqual(drawnRange(plane),[0,10])
 console.log('PASS V12.1 measures read only drawn vertices (cloth surface seek)')
})().catch(e=>{console.error(e);process.exit(1)})
