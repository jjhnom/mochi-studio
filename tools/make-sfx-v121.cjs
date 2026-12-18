// V12.1 sound effects, synthesised (no outside recordings): choice-card cursor blip and select chime, the stamp of
// an empty slot filling, and tape being torn and pressed on the clock. 48 kHz stereo 16-bit like assets/sfx.
// node tools/make-sfx-v121.cjs [--out assets/sfx]   (deterministic: the same bytes every run)
const fs=require('fs'),path=require('path')
const RATE=48000
const arg=process.argv.indexOf('--out'),dir=path.resolve(__dirname,'..',arg>0?process.argv[arg+1]:'assets/sfx')
let seed=12345
const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648*2-1}
function wav(file,seconds,fn){
 const n=Math.round(seconds*RATE),buf=Buffer.alloc(44+n*4)
 buf.write('RIFF',0);buf.writeUInt32LE(36+n*4,4);buf.write('WAVE',8);buf.write('fmt ',12);buf.writeUInt32LE(16,16)
 buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(RATE,24);buf.writeUInt32LE(RATE*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34)
 buf.write('data',36);buf.writeUInt32LE(n*4,40)
 const data=[];let peak=0
 for(let i=0;i<n;i++){const v=fn(i/RATE);data.push(v);peak=Math.max(peak,Math.abs(v[0]),Math.abs(v[1]))}
 const k=peak>0?.7/peak:0
 // 3 ms fade in and out against clicks.
 data.forEach(([l,r],i)=>{const f=Math.min(1,i/144,(n-1-i)/144);buf.writeInt16LE(Math.round(l*k*f*32767),44+i*4);buf.writeInt16LE(Math.round(r*k*f*32767),46+i*4)})
 fs.writeFileSync(path.join(dir,file),buf)
 console.log(file,seconds+'s')
}
const sine=(f,t)=>Math.sin(2*Math.PI*f*t)
const env=(t,a,d)=>t<a?t/a:Math.exp(-(t-a)/d)
// Cursor: a short soft blip.
wav('cursor.wav',.12,t=>{const v=.8*sine(1250,t)*env(t,.004,.025)+.2*sine(2500,t)*env(t,.002,.012);return [v,v]})
// Select: two rising bell notes, a game menu "ding-ding".
wav('choice.wav',.42,t=>{
 const note=(f,at)=>t<at?0:(sine(f,t-at)+.35*sine(2*f,t-at)+.12*sine(3*f,t-at))*env(t-at,.003,.09)
 const v=note(988,0)+1.1*note(1480,.075)
 return [v,.92*v]
})
// Fill: a stamp thump with a bright shimmer on top.
wav('fill.wav',.5,t=>{
 const thump=sine(110*Math.exp(-t*9),t)*env(t,.002,.06)
 const shine=(sine(2093,t)+.6*sine(2637,t)+.4*sine(3136,t))*env(t-.02,.01,.16)*(t>.02?1:0)
 return [thump+.35*shine,thump+.3*shine]
})
// Tape: torn off the roll (crackling noise), then pressed on with a soft pat.
let lp=0
wav('tape.wav',.5,t=>{
 const crackle=t<.26?rnd()*(.55+.45*Math.abs(Math.sin(t*310)))*env(t,.01,.12):0
 lp+=.35*(crackle-lp)
 const pat=t>.32?sine(180,t-.32)*env(t-.32,.003,.035)+.3*rnd()*env(t-.32,.001,.012):0
 const v=.8*(crackle-lp)+.6*pat
 return [v,.9*v]
})
