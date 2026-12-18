// --out guard, only inside a temporary folder: case variants, folder links and missing arguments.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path')
const {outDir}=require('./outdir.cjs')
const top=fs.mkdtempSync(path.join(os.tmpdir(),'mochi-out-'))
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
try{
 for(const d of ['renders/ep10','output','episodes','cache','assets','engine/test_out'])fs.mkdirSync(path.join(top,d),{recursive:true})
 const deny=(arg,why)=>assert.throws(()=>outDir(arg,top,null,read),why,String(arg))
 deny(undefined,/출력 폴더를 지정/)
 deny('',/출력 폴더를 지정/)
 deny('--plan',/출력 폴더를 지정/)
 deny(path.join(top,'renders','ep10'),/회차·캐시 폴더 밖/)
 deny(path.join(top,'renders','new','deep'),/회차·캐시 폴더 밖/)
 deny(path.join(top,'cache'),/회차·캐시 폴더 밖/)
 deny(path.join(top,'engine','..','output','x'),/회차·캐시 폴더 밖/)
 deny(top,/프로젝트 루트/)
 if(process.platform==='win32'){
  deny(path.join(top,'RENDERS','ep10'),/회차·캐시 폴더 밖/)
  deny(path.join(top,'Output','x'),/회차·캐시 폴더 밖/)
 }
 // A folder link that leads back into a protected folder.
 let linked=false
 try{fs.symlinkSync(path.join(top,'renders'),path.join(top,'engine','test_out','link'),'junction');linked=true}catch(e){console.log('skip link case:',e.code)}
 if(linked){
  deny(path.join(top,'engine','test_out','link','ep10'),/회차·캐시 폴더 밖/)
  deny(path.join(top,'engine','test_out','link','new','deep'),/회차·캐시 폴더 밖/)
 }
 const ok=path.join(top,'engine','test_out','v101','new')
 assert.strictEqual(outDir(ok,top,{a:1},read),path.resolve(ok))
 fs.mkdirSync(ok,{recursive:true});fs.writeFileSync(path.join(ok,'script.json'),JSON.stringify({a:1}))
 assert.strictEqual(outDir(ok,top,{a:1},read),path.resolve(ok))
 assert.throws(()=>outDir(ok,top,{a:2},read),/다른 대본/)
 console.log('PASS V10.1 --out guard (case, links, missing argument, other script)'+(linked?'':' [link case skipped]'))
}finally{fs.rmSync(top,{recursive:true,force:true})}
