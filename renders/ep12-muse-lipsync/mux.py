from pathlib import Path
import subprocess

work=Path('renders/ep12-muse-lipsync')
source=Path('renders/ep12-muse-sync/ep12-v1-video-only.mp4')
ffmpeg=subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
old_captions=[
 (191,251,390,1562,301,60),
 (1037,1085,436,1562,208,60),
 (1103,1253,210,1506,660,56),
 (1103,1253,284,1562,512,60),
 (1265,1313,430,1562,220,60),
 (1349,1397,386,1562,308,60),
 (1619,1697,336,1562,408,60),
]
new_captions=[
 (207,261,'네! 작성 중입니다.'),
 (1077,1109,'아… 상무님.'),
 (1112,1203,'지금 근무 시간이잖아. 회사에 놀러 왔어?'),
 (1206,1310,'기본적인 근무 태도가 있어야지.'),
 (1327,1357,'죄송합니다…'),
 (1395,1447,'박 과장, 보고서는?'),
 (1629,1710,'하… 나만 맨날 야근이야.'),
]

def enabled(a,b):
    return f"enable='gte(n,{a})*lt(n,{b})'"

filters=['setpts=PTS-STARTPTS']
for start,end,x,y,w,h in old_captions:
    filters.append(f"delogo=x={x-4}:y={y-4}:w={w+8}:h={h+8}:"+enabled(start,end))
for i,(start,end,text) in enumerate(new_captions,1):
    file=work/f'caption-{i:02d}.txt'
    file.write_text(text,encoding='utf8')
    filters.append(r"drawtext=fontfile='C\:/Windows/Fonts/malgunbd.ttf':"
                   f"textfile='{file.as_posix()}':expansion=none:fontcolor=white:fontsize=41:"
                   "box=1:boxcolor=0x2C1312:boxborderw=8:x=(w-tw)/2:y=1592-th/2:"
                   +enabled(start,end))

graph=work/'picture-filter.txt'
graph.write_text(',\n'.join(filters),encoding='utf8')
subprocess.run([ffmpeg,'-hide_banner','-v','error','-xerror','-n','-i',str(source),
                '-i',str(work/'retimed.wav'),'-map','0:v:0','-map','1:a:0',
                '-filter_script:v',str(graph),'-c:v','libx264','-preset','fast',
                '-crf','14','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k',
                '-movflags','+faststart','-progress','pipe:1',
                str(work/'ep12-muse-lipsync-r2.mp4')],check=True)

