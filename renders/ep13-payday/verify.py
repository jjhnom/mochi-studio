from assemble import *
from fractions import Fraction
mp4=out/'EP13-payday.mp4'
bounds=[c[0] for c in cuts[1:]]+[N]
pts=[35,103,193,259,321,358,438,480,544,566,653,742,806,863,934,1099,1165,1236,1291,1339,1394,1431,1529,1615]
checks=[f for (lo,*_),pt,hi in zip(cuts,pts,bounds) for f in (lo,pt,hi-1)]
extra=[279,285,296,307,319,331,558,570,578,582,594,607,754,775,795,812,880,903,925,944,974,1359,1377,1392,1403,1416,1417,1423,1431,1436,1443,1449,1463,1470,1475,1486,1506,1517,1545,1554,1602,1679]
images={}
with av.open(str(mp4)) as c:
 v=c.streams.video[0];a=c.streams.audio[0];v.thread_type='AUTO'
 assert (v.width,v.height,v.average_rate)==(720,1280,30)
 assert v.frames==N
 result=dict(video=v.codec_context.name,width=v.width,height=v.height,fps=str(v.average_rate),containerSeconds=c.duration/1e6,audio=a.codec_context.name,sampleRate=a.rate,channels=a.channels)
 n=0;k=0;peak=0;blank=[]
 for f in c.decode():
  if isinstance(f,av.VideoFrame):
   assert f.pts*f.time_base==Fraction(n,30)
   if n in checks or n in extra or n in [94,33,167,604,1442]:images[n]=f.to_image()
   if np.std(f.reformat(54,96,format='gray').to_ndarray())<8:blank.append(n)
   n+=1
  else:
   peak=max(peak,float(np.max(np.abs(f.to_ndarray()))));k+=f.samples
 result.update(decoded=n,videoSeconds=n/30,audioDecoded=k/a.rate,peakDB=round(20*math.log10(peak),2),blank=blank)
 assert n==1680 and abs(k/a.rate-56)<.05 and peak<1 and not blank
 assert 2800000-1380000-1100000-240000-76800==3200 and 1700*2-3200==200
 assert len(takes)==18 and all(ends[i]<=starts[i+1] for i in range(17))
 print(result)
Path('verify.json').write_text(json.dumps(result,indent=2),encoding='utf8')
def board(frames,name,cols,w):
 h=round(w*16/9);im=Image.new('RGB',(w*cols,(h+17)*math.ceil(len(frames)/cols)),navy);d=ImageDraw.Draw(im)
 for j,n in enumerate(frames):
  x=j%cols*w;y=j//cols*(h+17)
  im.paste(images[n].resize((w,h)),(x,y));d.text((x+4,y+h),str(n),fill=gold)
 im.save(name,quality=94)
board(checks,'cuts.jpg',9,129);board(extra,'motion.jpg',7,128)
sheet=Image.new('RGB',(1240,2062),navy);d=ImageDraw.Draw(sheet)
def left(x,y,s,size,col):
 d.text((x,y),s,font=font(size),anchor='lm',fill=col)
left(31,52,'동물주식회사    /    EP.13',25,mint);left(29,115,'월급이 들어왔다',49,white)
d.text((1206,113),'24 CUTS     /     00:56     /     30 FPS',font=font(23),anchor='rm',fill=gold)
for j,n in enumerate(pts):
 x=30+j%6*198;y=180+j//6*467
 sheet.paste(images[n].resize((189,336),Image.Resampling.LANCZOS),(x,y))
 left(x,y+368,f'{j+1:02}    {cuts[j][0]/30:05.2f}s',19,mint)
 labeltext=cuts[j][-1];sz=19
 while font(sz).getlength(labeltext)>189:sz-=1
 left(x,y+401,labeltext,sz,white)
sheet.save(out/'EP13-sheet.jpg',quality=95)
cover=Image.new('RGB',(720,1280),navy)
cover.paste(images[94].crop((0,0,720,865)),(0,168))
cover.paste(navy,(0,883,720,1033),gradient(150))
d=ImageDraw.Draw(cover)
label(d,'동물주식회사    EP.13',360,1000,mint)
txt(d,360,1104,'월급이 들어왔다',76,gold)
d.rounded_rectangle((39,21,681,152),34,white)
txt(d,172,84,'급여 입금',40,navy)
txt(d,465,84,'+2,800,000원',51,'#007866')
cover.save(out/'EP13-cover.jpg',quality=96)
for n in (321,1394,1442,1615):
 images[n].resize((360,640)).save(str(n)+'.jpg',quality=95)
