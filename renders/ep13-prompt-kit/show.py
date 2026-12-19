import av
from pathlib import Path
from PIL import Image,ImageDraw
def grid(src,ls,name):
 with av.open(str(src)) as v:
  print(name,v.streams.video[0].width,v.streams.video[0].height,v.streams.video[0].average_rate)
  sheet=Image.new('RGB',(6*162,310*((len(ls)+5)//6)))
  for k,f in enumerate(v.decode(video=0)):
   if k>max(ls):break
   if k in ls:
    i=ls.index(k);x,y=i%6*162,i//6*310
    sheet.paste(f.reformat(162,288,format='rgb24').to_image(),(x,y))
    ImageDraw.Draw(sheet).text((x+3,y+289),str(k))
  sheet.save(name+'.jpg',quality=94)
grid('../../output/ep13-payday-v3/EP13-payday-v3.mp4',[57,106,159,230,440,660,833,940,996,1102,1280,1377,1439,1486,1561,1611,1645,1668],'edit13')
