// Grayscale blend weights for the desk camera, generated from coordinates only.
const fs=require("fs"), z=require("zlib"),W=576,H=1024
const data=Buffer.alloc((W+1)*H)
function easing(f){const t=Math.max(0,Math.min(1,f));return t*t*(3-2*t)}
let white=0,black=0
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=(i+.5)/W,y=(j+.5)/H
 const side=Math.abs(x-.5)
 // Central action space with room for ear and wrist follow-through.
 const a=.34+.123*easing((y-.18)/.2)-.111*easing((y-.57)/.095)
 const m=Math.max(easing((side-a)/.047),easing((.086-y)/.042),easing((y-.89)/.031))
 const w=Math.round(255*m)
 data[j*(W+1)+1+i]=w
 white+=Number(w===255);black+=Number(w===0)
}
const u=x=>{let b=Buffer.alloc(4);b.writeUInt32BE(x>>>0);return b}
function chunk(s,b){const d=Buffer.concat([Buffer.from(s),b]);let c=0xffffffff
 for(let x of d){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}
 return Buffer.concat([u(b.length),d,u(~c)])}
fs.writeFileSync('../../output/ep13-ltx/input/ep13-desk-mask.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u(W),u(H),Buffer.from([8,0,0,0,0])])),chunk('IDAT',z.deflateSync(data)),chunk('IEND',Buffer.alloc(0))]))
console.log('Fully protected %',100*white/W/H,'motion %',100*black/W/H)
