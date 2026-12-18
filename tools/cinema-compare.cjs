// Compare the exact same frame numbers, using a single copy of the soundtrack.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const {ffmpeg}=require('../engine/mix.cjs')
const root=path.resolve(__dirname,'..'),out=path.join(root,'engine/test_out/cinema')
const file=name=>path.join(out,name)
const base=path.join(root,'engine/test_out/beta/handoff.mp4')
if(!fs.existsSync(base))throw Error('Render the original Beta handoff first.')
const label=(i,text,color)=>'['+i+':v]scale=540:960,drawbox=x=18:y=18:w=170:h=54:color=0x121421@0.84:t=fill,'+
 "drawtext=fontfile='C\\:/Windows/Fonts/malgunbd.ttf':text='"+text+"':fontsize=25:fontcolor="+color+":x=36:y=29["+i+'v]'
const chain=label(0,'V9.0  기존','white')+';'+label(1,'V9.3  연출','0x91f3d9')+';[0v][1v]hstack=inputs=2,drawbox=x=539:y=0:w=2:h=960:color=0x151829:t=fill[ab]'
function ff(args){execFileSync(ffmpeg,['-nostdin','-loglevel','error','-y',...args],{stdio:'inherit'})}
ff(['-i',base,'-i',file('handoff.mp4'),'-filter_complex',chain,'-map','[ab]','-map','1:a','-c:v','libx264','-crf','18','-preset','medium','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',file('v93-compare.mp4')])
const picks=[12,54,188,211,236,322]
ff(['-i',file('v93-compare.mp4'),'-vf','select='+picks.map(i=>'eq(n\\,'+i+')').join('+')+',scale=720:640,tile=2x3:padding=8:color=0x202235','-frames:v','1','-q:v','2',file('v93-compare.jpg')])
console.log('V9.0 / V9.3 comparison',out)
