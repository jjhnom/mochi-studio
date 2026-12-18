const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core')
const {compile}=require('../timeline.cjs'),{mix}=require('../mix.cjs'),{shapes}=require('../korean.cjs')
async function sheet(){
 fs.mkdirSync(path.resolve(__dirname,'../test_out'),{recursive:true})
 const dir=path.join(__dirname,'../../renders/ep03')
 const ep=require(path.join(dir,'ep03.json')),plan=compile(ep),{voices}=mix(ep,dir,plan.count)
 const v=voices[1],samples=[]
 for(let f=0;f<v.levels.length;f+=3)samples.push({frame:v.first+f,t:(f/30).toFixed(1),...v.mouth[f]})
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1464,height:1096}})
  await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[path.join(__dirname,'../episode.js')],bundle:true,write:false,loader:{'.png':'dataurl'}}).outputFiles[0].text})
  const neutral=compile({design:'v4',cinema:true,safeCaptions:true,fps:30,size:[1080,1920],shots:[{id:'pose',set:'office_dusk',start:0,dur:1,actors:[{who:'mochi',keys:[[0,{x:0,z:0,mood:0}]]}],camera:{keys:[[0,{dist:3.42,height:1.7,eyeY:1.7,focusZ:.66,aperture:0}]]}}]})
  const mouth=Object.entries(shapes).map(([name,[part,width,round,teeth]])=>({name,part,width,round,teeth}))
  await page.evaluate(async({plan,voices,neutral,mouth,samples,caption})=>{
   const canvas=document.createElement('canvas');document.body.style.margin='0';document.body.appendChild(canvas)
   canvas.width=1464;canvas.height=1096
   const c=canvas.getContext('2d')
   c.fillStyle='#11192d';c.fillRect(0,0,1464,1096)
   function text(s,x,y,px,color='#f5f6fc'){
    c.fillStyle=color;c.font='bold '+px+'px "Malgun Gothic"';c.fillText(s,x,y)
   }
   let x,y
   window.inspectMouth=(who,u,v)=>{x=u;y=v}
   async function draw(frame,x0,y0,w,h,span){
    const img=new Image();img.src='data:image/jpeg;base64,'+window.frame(frame);await img.decode()
    c.save();c.beginPath();c.roundRect(x0,y0,w,h,15);c.clip()
    const height=span*h/w
    c.drawImage(img,x-span/2,y-height/2,span,height,x0,y0,w,h);c.restore()
   }
   text('모찌  /  한국어 입 모양',34,56,34)
   text('MOCHI STUDIO   •   V6',1155,53,21,'#96dce4')
   await window.setup(neutral,[{first:0,levels:Array(6).fill(1),lip:true,start:0,mouth,who:'mochi'}])
   for(const [i,m] of mouth.entries()){
    const X=34+i*234
    await draw(i,X,85,221,190,498)
    text(m.name,X,313,26,'#ffdf8c')
   }
   text('EP.03   '+caption,34,393,29)
   text('0.1초 간격   /   30 FPS',1150,391,22,'#96dce4')
   await window.setup(plan,voices)
   for(const [i,m] of samples.entries()){
    const X=34+i%7*201,Y=424+Math.floor(i/7)*214
    await draw(m.frame,X,Y,186,145,182)
    text(m.t+'s',X,Y+178,19,'#a8bcd5')
    text((m.ch||'·')+'   '+m.name,X+71,Y+178,20,'#ffdf8c')
   }
  },{plan,voices,neutral,mouth,samples,caption:v.caption.replaceAll('/',' ')})
  fs.mkdirSync(path.resolve(__dirname,'../test_out'),{recursive:true})
  await page.screenshot({path:path.resolve(__dirname,'../test_out/visemes.jpg'),quality:96})
 }finally{await browser.close()}
}
sheet().catch(e=>{console.error(e);process.exitCode=1})
