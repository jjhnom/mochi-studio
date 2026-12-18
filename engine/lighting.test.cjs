// V11.5 furLight: opt-in, validated, carried to the frame; catchlights and contact shadows follow the real lights.
const assert=require('node:assert/strict'),path=require('node:path'),Module=require('node:module')
const {compile,furLight}=require('./timeline.cjs')
const {direct}=require('./production/direct.cjs')
const example=require('../docs/V10.3-예시대본.json')
// lighting.js is a browser module: bundle it for node.
const code=require('esbuild').buildSync({stdin:{contents:"export * from './lighting.js';export * as T from 'three'",resolveDir:__dirname},bundle:true,format:'cjs',platform:'node',write:false}).outputFiles[0].text
const mod=new Module(path.join(__dirname,'lighting.bundle.cjs'));mod.paths=Module._nodeModulePaths(__dirname);mod._compile(code,mod.id)
const lighting=mod.exports,T=lighting.T

// Option parsing.
assert.equal(furLight(undefined),null);assert.equal(furLight(false),null)
assert.deepEqual(furLight(true),{contact:true,fur:true,eyes:true})
assert.deepEqual(furLight({eyes:false}),{contact:true,fur:true,eyes:false})
assert.throws(()=>furLight('yes'));assert.throws(()=>furLight({glow:true}));assert.throws(()=>furLight({fur:1}))

// Plan: off leaves no trace (old frames), on reaches every frame of the shot.
const shot=(extra={})=>({id:'a',start:0,dur:1,set:'office_day',camera:{keys:[[0,{dist:6,height:1.7}]]},actors:[{who:'mochi',keys:[[0,{pose:'stand'}]]}],...extra})
const ep=shots=>({fps:30,size:[270,480],design:'v4',cinema:true,shots})
const base=compile(ep([shot()])),off=compile(ep([shot({furLight:false})])),on=compile(ep([shot({furLight:true})]))
assert.deepEqual(off,base,'furLight:false is the old plan')
assert.ok(!('furLight' in base.shots[0]))
assert.deepEqual(on.shots[0].furLight,{contact:true,fur:true,eyes:true})
const {state}=require('./timeline.cjs')
assert.deepEqual(state(on.shots[0],5,[]).project.furLight,{contact:true,fur:true,eyes:true})
assert.equal(state(base.shots[0],5,[]).project.furLight,undefined)
assert.deepEqual(compile({...ep([shot()]),furLight:{contact:false}}).shots[0].furLight,{contact:false,fur:true,eyes:true},'episode level')

// Studio scripts: per scene or line, validated; voices, timing and cameras do not change.
const takes=example.lines.map(l=>({...l,duration:2.2}))
const dOff=direct(example,takes,[],8),dOn=direct({...example,furLight:true},takes,[],8)
assert.ok(dOn.shots.every(s=>s.furLight===true)&&dOff.shots.every(s=>!('furLight' in s)))
assert.deepEqual(dOn.voices,dOff.voices);assert.deepEqual(dOn.shots.map(s=>s.camera),dOff.shots.map(s=>s.camera))
assert.throws(()=>direct({...example,furLight:'on'},takes,[],8))

// Lights: the dusk office rig, as dusk.js builds it for the actor pass.
function rig(night=false){
 const scene=new T.Scene()
 const add=(c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);return l}
 scene.add(new T.HemisphereLight(night?'#324990':'#ffe7df',night?'#34325b':'#ddafbb',night?.88:1.26))
 add(night?'#aecfff':'#ffe1c8',night?.53:2.12,-4,4.5,4);add('#a8c5ff',night?.53:.72,4,1,2.8);add(night?'#7c9eff':'#ffae5a',night?2.32:5.24,-3,2,-5)
 scene.updateMatrixWorld(true);return scene
}
const head=new T.Object3D();head.position.set(0,1.7,0);head.updateMatrixWorld(true)
const eye=new T.Vector3(.28,1.75,.6)
const cam=(deg)=>{const c=new T.PerspectiveCamera();const r=deg*Math.PI/180;c.position.set(6*Math.sin(r),1.75,6*Math.cos(r));c.lookAt(0,1.7,0);c.updateMatrixWorld(true);return c}
const day=lighting.sample(rig(),head.position)
assert.equal(day.lights.length,3)
const front=lighting.catchlight(day,head,eye,cam(0))
// The old fixed catchlight sat at (-.217, .251): a key light up and to the left from a frontal camera.
assert.ok(Math.abs(front.at.x+.217)<.05&&Math.abs(front.at.y-.251)<.05,'frontal catchlight matches the old one '+front.at.toArray())
const side=lighting.catchlight(day,head,eye,cam(-60))
// Camera swung toward the key light: the half vector, and the catchlight on the eye, swing the same way.
assert.ok(front.at.x-side.at.x>.08,'catchlight follows the light and camera '+side.at.toArray())
assert.ok(front.tint.x>=front.tint.z,'warm key: warm catchlight')
const night=lighting.sample(rig(true),head.position),moon=lighting.catchlight(night,head,eye,cam(0))
assert.ok(moon.tint.z>moon.tint.x&&moon.bounce.z>moon.bounce.x,'night: cool catchlight and crescent')
// A monitor straight ahead would sit on the pupil: kept 0.3 from the centre.
const desk=rig(true),screen=new T.PointLight('#69bdff',3,3.2,1.65);screen.position.set(0,1.75,1.2);desk.add(screen);desk.updateMatrixWorld(true)
const glow=lighting.catchlight(lighting.sample(desk,head.position),head,eye,cam(0))
assert.ok(glow.at.length()>=.299&&glow.at.length()<=.521)
// Contact shadow: the dusk office keeps the old tint; night turns it blue; direction away from the back sun.
const c0=lighting.contact(day),c1=lighting.contact(night)
for(const k of ['r','g','b'])assert.ok(Math.abs(c0.tint[k]-1)<1e-6)
assert.ok(c1.tint.b>c1.tint.r)
assert.ok(c0.dir[0]>0&&c0.dir[1]>0,'sun behind-left: shadow falls forward-right')
// apply: off clears every light uniform.
lighting.apply(day,{contact:true,fur:true,eyes:true});assert.equal(lighting.look.on.value,1)
lighting.apply(null,null);assert.equal(lighting.look.on.value,0);assert.ok(lighting.look.colors.value.every(v=>v.length()===0))
console.log('lighting ok')
