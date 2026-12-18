from PIL import Image,ImageDraw
from pathlib import Path
import av, numpy as np

vid='renders/ep12-muse-sync/ep12-v1-video-only.mp4'
groups=[
('first',4.3,9.7,0.20,(0,210,360,440)),('fox-ah',34.9,37.08,0.13,(87,270,357,520)),
('end-lecture',39.95,43.69,.15,(10,138,330,419)),('sorry',43.67,45.52,.12,(20,280,350,550)),
('bye-report',46.1,49.95,.19,(0,235,205,460)),('goodbye',50.07,53.68,.15,(0,160,360,402)),
('last',54.02,57.6,.16,(25,275,305,472))]
needs={round(u*30) for _,s,e,p,_ in groups for u in np.arange(s,e,p)}
with av.open(vid) as c:
    frames={i:fr.reformat(width=360,height=640,format='rgb24').to_image() for i,fr in enumerate(c.decode(video=0)) if i in needs}
for name,s,e,step,crop in groups:
    seq=[round(u*30) for u in np.arange(s,e,step)]
    w,h,n=153,126,8
    sheet=Image.new('RGB',(n*w,((len(seq)+n-1)//n)*h),(32,32,32)); d=ImageDraw.Draw(sheet)
    for k,i in enumerate(seq):
        x,y=(k%n)*w,(k//n)*h
        p=frames[i].crop(crop)
        p.thumbnail((w,h-17),Image.Resampling.LANCZOS)
        sheet.paste(p,(x+(w-p.width)//2,y+16))
        d.text((x+4,y),f'{i/30:.2f}',fill='white')
    sheet.save(Path('renders/ep12-muse-lipsync')/('detail-'+name+'.jpg'),quality=93)


