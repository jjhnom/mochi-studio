const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const {compile}=require('../engine/timeline.cjs')
const {validate}=require('../engine/production/direct.cjs')
const load=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const get=(...names)=>path.join(root,...names)
for(const dir of ['engine','engine/production','assets','episodes','output','renders']){
 assert.equal(fs.realpathSync(get(dir)),path.resolve(get(dir)))
}
for(const id of Object.keys(load(get('tools','editions.json')))){
 const src=get('episodes',id+'.json'),data=load(src),first=id==='ep01'
 const dir=first?get('episodes'):get('renders',id)
 if(!first){validate(data);assert.equal(data.episode,Number(id.slice(2)))}
 const ep=load(path.join(dir,id+'.json')),count=compile(ep).count
 if(!first)assert.equal(count,load(path.join(dir,'review.json')).frames)
 for(const clip of [...ep.voices,...ep.sfx,ep.ambience,ep.music].filter(Boolean)){
  assert(fs.statSync(path.resolve(dir,clip.file)).size>0,clip.file)
 }
 assert(fs.statSync(get('output',id,id+'.mp4')).size>0)
 console.log(id,count,'frames, audio OK')
}
for(const [,link] of fs.readFileSync(get('index.html'),'utf8').matchAll(/(?:src|href)="([^"]+)"/g)){
 assert(fs.existsSync(get(link)),link)
}
console.log('Gallery OK')
