from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import av,json
def grab(file,lo,hi):
 with av.open(str(file)) as c:
  v=c.streams.video[0];v.thread_type="AUTO"
  c.seek(int(lo/30/v.time_base),stream=v)
  for f in c.decode(v):
   n=round(f.pts*f.time_base*30)
   if n>=hi:break
   if n>=lo:yield n,f
def grid(file,frames,n,w,name):
 h=round(w*16/9);im=Image.new('RGB',(n*w,(h+16)*((len(frames)+n-1)//n)));d=ImageDraw.Draw(im)
 for i,f in grab(file,min(frames),max(frames)+1):
  if i in frames:
   j=frames.index(i);x=j%n*w;y=j//n*(h+16)
   im.paste(f.reformat(w,h,format='rgb24').to_image(),(x,y));d.text((x,y+h),str(i))
 im.save(name+'.jpg',quality=93)
ref='../../../EP11-AI/EP11-choice-v2.mp4'
office='../ep13-ai/final-clean.mp4'
if __name__=='__main__':
 grid(ref,[331,338,345,352,359,366,373,380,585,610,636,670,746,760,784,808,822,840,855,875,888,1066,1075,1081],8,124,'check11')
 grid(office,[108,120,148,162,346,347,376,470,491,581,590,615,740,772,804,838,981,1000,1041,1059,1086,1110,1434,1449,1465,1564,1599,1638,1662,1692],6,137,'check13')
