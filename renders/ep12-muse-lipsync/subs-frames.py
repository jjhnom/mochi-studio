from pathlib import Path
import av
from PIL import Image,ImageDraw
import numpy as np

samples=[0.8,5.4,7.4,11.2,14.6,17.8,20.6,23.35,25.6,28.7,33.6,35.6,39.5,42.7,46.3,50.4,52.45,55.6]
ids={round(t*30):t for t in samples}
out=Image.new('RGB',(780,((len(ids)+1)//2)*112),(38,38,38))
d=ImageDraw.Draw(out)
with av.open('renders/ep12-muse-sync/ep12-v1-video-only.mp4') as c:
    k=0
    for i,frame in enumerate(c.decode(video=0)):
        if i not in ids:continue
        x,y=k%2*390,k//2*112;k+=1
        crop=frame.to_image().crop((180,1450,900,1630)).resize((360,90))
        d.text((x+2,y+2),f'{ids[i]:.2f}',fill='white')
        out.paste(crop,(x+24,y+19))
        for row in (1460,1500,1540,1580,1620):
            d.text((x,y+19+(row-1450)//2),str(row%1000),fill='white')
out.save(Path('renders/ep12-muse-lipsync')/'subtitle-bounds.jpg',quality=94)

