import json, sys, subprocess
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

directory = Path(sys.argv[1])
video = directory / 'ep12-v1-video-only.mp4'
ffmpeg = subprocess.check_output(['node', '-p', "require('./engine/mix.cjs').ffmpeg"], text=True).strip()
w, h = 420, 70
pixels = subprocess.check_output([ffmpeg,'-v','error','-i',str(video),'-vf','scale=540:960,crop=420:70:60:749,format=gray','-f','rawvideo','pipe:1'])
frames = np.frombuffer(pixels, dtype=np.uint8).reshape((-1,h,w))
print('frames',len(frames))
sheet = Image.new('RGB',(5*252,12*60),(45,45,45))
draw=ImageDraw.Draw(sheet)
for i,t in enumerate([x+0.35 for x in range(60)]):
    x,y=(i%5)*252,(i//5)*60
    sheet.paste(Image.fromarray(frames[round(t*30)]).resize((252,42)),(x,y+16))
    draw.text((x+4,y),f'{t:05.2f}',fill='white')
sheet.save(directory/'caption-overview.jpg',quality=93)
ref=[1.8,5.4,7.4,11.2,14.6,17.8,20.6,23.35,25.6,28.7,33.6,35.6,39.5,42.7,46.3,50.4,52.45,55.6]
blur=gaussian_filter(frames.astype(np.float32),sigma=(0,1.9,1.9))
detail=frames.astype(np.float32)-blur
ranges=[]
for t in ref:
    at=round(t*30)
    left=max(0,at-150)
    right=min(len(frames),at+150)
    batch=detail[left:right]
    tile=detail[at]
    mask=tile>45
    sim=np.mean(batch[:,mask],axis=1)
    threshold = max(16,sim[at-left]*.55)
    ok=sim>threshold
    a=b=at-left
    while a>0 and ok[a-1]:a-=1
    while b+1<len(ok) and ok[b+1]:b+=1
    info=[t,(left+a)/30,(left+b+1)/30,round(float(sim[at-left]),1),int(mask.sum())]
    ranges.append(info)
    print(info, flush=True)
(directory/'caption-ranges.json').write_text(json.dumps(ranges,indent=2))


