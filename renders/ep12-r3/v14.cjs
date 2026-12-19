// Supply the approved render plan and its final mix, keeping the old output intact.
const path=require('node:path')
const render=require('../../engine/render.cjs')
const [input,master,output,...flags]=process.argv.slice(2)
if(!output)throw Error('node renders/ep12-r3/v14.cjs ep12.json ep12.mp4 new.mp4')
render([input,output,'--master',master,'--v14',...flags],path.join(__dirname,'direction.js')).catch(e=>{console.error(e);process.exitCode=1})
