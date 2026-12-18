import subprocess
import json
from PIL import Image,ImageDraw
from pathlib import Path
import numpy as np

root=Path('renders/ep12-muse-lipsync')
video=Path('renders/ep12-muse-sync/ep12-v1-video-only.mp4')
f=subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
raw=subprocess.check_output([f,'-v','error','-i',str(video),'-vf','framestep=3,scale=270:480','-pix_fmt','rgb24','-f','rawvideo','-'])
frames=np.frombuffer(raw,np.uint8).reshape(-1,480,270,3)
groups=[
 ('intro',0.0,4.0,(5,106,266,355)),('boss-fox',4.2,9.6,(0,77,270,307)),
 ('stock',10.0,13.3,(0,95,240,321)),('danbi-setup',13.3,15.7,(0,130,270,333)),
 ('fox-lecture',15.7,20.0,(0,104,270,320)),('lesson',20,24.4,(0,72,270,380)),
 ('game-setup',24.4,27.1,(0,79,230,310)),('game',27.1,30.5,(0,51,218,330)),
 ('boss-approach',31.2,34.9,(0,120,270,342)),('fox-turn',34.9,40,(0,100,270,350)),
 ('boss-lecture',40,43.6,(0,94,270,328)),('fox-apology',43.6,45.6,(0,101,270,339)),
 ('report',45.6,50,(0,110,270,375)),('late',50.0,53.9,(0,90,270,371)),('night',53.9,57.6,(0,114,270,350)),
]
for name,start,end,crop in groups:
    picks=np.arange(round(start*10),round(end*10),3)[::1]
    n=8; w=152; h=145
    out=Image.new('RGB',(n*w,((len(picks)+n-1)//n)*h),(32,32,32)); d=ImageDraw.Draw(out)
    for k, idx in enumerate(picks):
        x,y=k%n*w,k//n*h
        tile=Image.fromarray(frames[idx]).crop(crop)
        tile.thumbnail((w,h-18),Image.Resampling.LANCZOS)
        out.paste(tile,(x+(w-tile.width)//2,y+17))
        d.text((x+5,y+1),f'{idx/10:.1f}',fill='white')
    out.save(root/(name+'.jpg'),quality=91)

