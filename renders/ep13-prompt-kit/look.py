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
if Path('source.txt').exists():grid(Path('source.txt').read_text(encoding='utf-8-sig').strip(),[5,34,55,78,106,189,235,241,251,270,432,454,487,531,561,593,713,721,771,872,917,990,1010,1035],'raw')
grid('../../../EP11-AI/EP11-choice.mp4',[30,35,60,78,100,132,288,301,332,347,361,370,594,632,653,857,873,956,1210,1236,1275,1293,1309,1326],'edited')
