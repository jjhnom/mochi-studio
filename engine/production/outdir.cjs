// --out guard for make.cjs: test renders go to a separate folder, never into the episode, cache or asset folders.
// Windows paths are case-insensitive and a folder link (junction, symlink) can lead back into a protected folder, so
// both sides are compared as real paths (fs.realpathSync.native) in lower case. A folder that does not exist yet is
// resolved through its nearest existing parent, and is checked before anything is written.
const fs=require('fs'),path=require('path')
const PROTECTED=['renders','output','episodes','cache','assets']
function real(p){
 const abs=path.resolve(p),rest=[]
 let at=abs
 while(!fs.existsSync(at)){
  const up=path.dirname(at)
  if(up===at)break
  rest.unshift(path.basename(at));at=up
 }
 return path.join(fs.existsSync(at)?fs.realpathSync.native(at):at,...rest)
}
const key=p=>process.platform==='win32'?p.toLowerCase():p
function outDir(arg,top,script,read){
 if(typeof arg!=='string'||!arg.trim()||arg.startsWith('--'))throw Error('--out 다음에 출력 폴더를 지정하세요.')
 const dir=path.resolve(arg),at=key(real(dir))+path.sep
 for(const name of PROTECTED){
  const keep=path.join(top,name)
  if(at.startsWith(key(real(keep))+path.sep))throw Error('--out은 회차·캐시 폴더 밖이어야 합니다. '+dir+' → '+real(dir))
 }
 if(key(real(dir))===key(real(top)))throw Error('--out에 프로젝트 루트를 쓸 수 없습니다.')
 const old=path.join(dir,'script.json')
 if(script&&fs.existsSync(old)&&JSON.stringify(read(old))!==JSON.stringify(script))throw Error('다른 대본의 결과가 있어 덮어쓰지 않습니다. '+dir)
 return dir
}
module.exports={outDir,real,PROTECTED}
