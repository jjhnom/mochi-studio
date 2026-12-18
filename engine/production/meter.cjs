const {ffmpeg}=require('../mix.cjs')
const {execFileSync}=require('child_process')
module.exports=file=>{
 const data=execFileSync(ffmpeg,['-v','error','-i',file,'-vn','-ar','48000','-ac','2','-f','f32le','pipe:1'],{maxBuffer:90e6})
 const local=require('path').resolve(__dirname,'../../.venv/Scripts/python.exe')
 const script='import numpy as np, pyloudnorm as pyln,sys,json; x=np.frombuffer(sys.stdin.buffer.read(),dtype="<f4").reshape(-1,2);print(json.dumps(dict(lufs=round(float(pyln.Meter(48000).integrated_loudness(x)),3),peakDbfs=round(float(20*np.log10(np.max(np.abs(x)))),3))))'
 const stats=JSON.parse(execFileSync(process.env.MOCHI_PYTHON||(require('fs').existsSync(local)?local:'python'),['-c',script],{input:data}))
 console.log('Decoded AAC',stats)
 if(Math.abs(stats.lufs+16)>.6||stats.peakDbfs> -1)throw Error('Check loudness '+file)
 return stats
}
if(require.main===module)module.exports(process.argv[2])
