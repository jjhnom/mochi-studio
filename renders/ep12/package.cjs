const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const {chromium}=require('../../engine/node_modules/playwright-core')
const {ffmpeg}=require('../../engine/mix.cjs'),ep=require('./ep12.json'),takes=require('./takes.json')
const at=p=>path.join(__dirname,p),movie=at('ep12.mp4')
const ms=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')
const rows=ep.voices.map((v,i)=>[v.start,v.start+takes[i].duration,v.caption.replace(/[{}<>【】『』《》]/g,'').replaceAll('/','\n')])
rows.push([ep.shots.at(-1).start+ep.shots.at(-1).texts[0].t0,ep.studio.timing.seconds,'낮에는 놀고,\n밤에는 억울하고.'])
fs.writeFileSync(at('ep12.srt'),rows.map(([start,end,text],i)=>[i+1,ms(start)+' --> '+ms(end),text].join('\n')).join('\n\n')+'\n')
async function cover(){
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const frame=t=>'data:image/png;base64,'+execFileSync(ffmpeg,['-v','error','-ss',String(t),'-i',movie,'-frames:v','1','-f','image2pipe','-vcodec','png','pipe:1'],{maxBuffer:12e6}).toString('base64')
 const p=await b.newPage({viewport:{width:1080,height:1920}})
 await p.setContent(`<style>*{margin:0}body{background:#172345;color:white;font-family:"Malgun Gothic";font-weight:900}img{width:1080px;position:absolute}div{position:absolute;width:100%;overflow:hidden}.a{height:940px}.a img{top:-360px}.b{top:910px;height:1030px}.b img{top:-397px}header{position:absolute;top:65px;left:68px;color:#fff;font-size:46px;border-radius:50px;padding:15px 40px 20px;background:#142043}header b{color:#ffe051}h1{font-size:132px;font-weight:900;letter-spacing:-8px;text-align:center;background:#142043;line-height:1.49;color:#ffdf59;position:absolute;top:837px;left:-3%;width:106%;transform:rotate(-4deg);padding:4px 0 18px;border:solid #ffe585;border-width:9px 0}h1 span{color:white}footer{position:absolute;bottom:0;width:100%;text-align:center;color:white;background:linear-gradient(transparent,#132047ed);padding:200px 0 55px;font-size:77px;letter-spacing:-3px}</style><div class="a"><img src="${frame(17.83)}"></div><div class="b"><img src="${frame(32.05)}"></div><header>동물주식회사　<b>EP.12</b></header><h1><span>자기는</span> 놀면서?</h1><footer>내로남불 박 과장</footer>`)
 await p.screenshot({path:at('ep12_cover.jpg'),quality:96})
 }finally{await b.close()}
}
if(process.argv[2]!=='srt')cover().catch(e=>{console.error(e);process.exitCode=1})
