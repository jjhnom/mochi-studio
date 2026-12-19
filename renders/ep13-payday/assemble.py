from score import *
import subprocess,math,functools,sys
from PIL import ImageOps,ImageFilter
# Inclusive source range. Only the two edited films listed in media.py are decoded.
cuts=[
(0,'P',0,71,'급여 입금'),(72,'D',347,377,'두 앞발을 모으는 모찌'),
(142,'P',142,215,'적금 이체 직전'),(216,'P',216,278,'카드값 출금'),
(279,'V',758,783,'귀가 접히는 순간'),(332,'V',785,820,'지난달의 기억'),
(385,'P',385,452,'월세 출금'),(453,'D',469,494,'억지로 납득'),
(502,'P',502,557,'보험료 출금'),(558,'D',105,150,'휴대폰을 확인하는 앞발'),
(608,'P',608,689,'잠깐의 희망'),(690,'P',690,753,'통신비 출금'),
(754,'V',839,847,'눈꺼풀이 가라앉는다'),(823,'P',823,879,'잔액과 입출금 내역'),
(880,'D',581,622,'월급이 먼저 퇴근'),(975,'P',975,1116,'콩이의 메시지 세 통'),
(1117,'P',1117,1179,'사내 카페 메뉴'),(1180,'P',1180,1264,'두 잔 합계와 잔액'),
(1265,'Z',1264,1264,'200원 부족'),(1294,'V',346,380,'눈치를 보는 콩이'),
(1359,'V',1066,1081,'모찌가 눈을 뜬다'),(1417,'D',199,236,'얼음물은 어때?'),
(1464,'P',1464,1553,'두 컵에 얼음이 떨어진다'),(1554,'I',0,0,'정수기 앞의 두 사람')]
navy='#10172e';gold='#ffdd71';mint='#88efd6';white='#fff9ee';blue='#a9dcff'
W,H=720,1280
@functools.lru_cache(None)
def font(size):return ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf',size)
def txt(d,x,y,t,size,color=white,stroke=1):
 d.text((x,y),t,font=font(size),fill=color,stroke_width=stroke,stroke_fill=color,anchor='mm')
def label(d,text,x,y,color=mint):
 width=round(font(24).getlength(text)/2)+21
 d.rounded_rectangle((x-width,y-24,x+width,y+24),24,color)
 txt(d,x,y-2,text,24,navy,0)
def s(t):
 a=min(1,max(0,t));return a*a*(3-2*a)
@functools.lru_cache(None)
def gradient(h):
 return Image.fromarray(np.repeat(np.array([round(255*s(k/h)) for k in range(h)],np.uint8)[:,None],720,axis=1))
def bg(pic,end=1010,fade=157):
 im=Image.new('RGB',(W,H),navy);im.paste(pic,(0,0))
 im.paste(navy,(0,end-fade,720,end),gradient(fade))
 if end<H:im.paste(navy,(0,end,720,H))
 return im
def caption(im,f):
 d=ImageDraw.Draw(im)
 if f<22:
  label(d,'동물주식회사    EP.13',360,947,gold)
  txt(d,360,1048,'월급이 들어왔다',60)
  return
 if f>=1554:
  if f>=1580:
   label(d,'동물주식회사    EP.13',360,990,mint)
   txt(d,360,1080,'월급이 들어왔다',55)
  return
 for i,(t,a) in enumerate(zip(takes,starts)):
  if a<=f<finish(i):
   inner=t.get('inner',False);who=t['who']
   msg=t['text'].split('/')
   if inner:msg[0]='('+msg[0];msg[-1]+=')'
   label(d,who+('의 속마음' if inner else ''),360,952,mint if who=='모찌' else blue)
   for j,row in enumerate(msg):
    size=46
    while font(size).getlength(row)>637:size-=1
    txt(d,360,1058+(2*j-len(msg)+1)*32,row,size,'#ffefc9' if inner else white)
   return
 if f in range(1265,1294):return
def compose(info,stop,only=None):
 start,k,lo,hi,name=info
 frames={}
 if k in ['D','V']:
  frames={n:v.to_image() for n,v in grab(ref if k=='V' else office,lo,hi+1)}
 if k=='I':still=Image.open('ice.png').convert('RGB')
 if k=='Z':still=Image.open('props/1264.jpg').convert('RGB')
 for f in range(start,stop):
  if only!=None and f not in only:continue
  t=(f-start)/(stop-start-1);u=s(t);n=round(lo+t*(hi-lo))
  if k=='P':
   p=Image.open(f'props/{f}.jpg').convert('RGB');im=bg(p,1024,128)
  elif k=='Z':
   z=1.31+.17*u;w=720/z;h=1010/z;x=360-w/2;y=1019-h
   im=bg(still.resize((720,1010),Image.Resampling.BICUBIC,box=(x,y,x+w,y+h)),1010,120)
  elif k=='I':
   w,h=still.size;w1=w*(.936+.064*u);l=(w-w1)*.5;y=(h-w1*1.44)*.53
   im=bg(still.resize((720,1036),Image.Resampling.LANCZOS,box=(l,y,l+w1,y+w1*1036/720)),1036,162)
  else:
   if start==1417:n=round(np.interp(f,[1417,1422,1428,1437,1441,1446,1463],[199,205,212,222,226,232,236]))
   if start==1359:n=round(np.interp(f,[1359,1376,1394,1416],[1066,1069,1074,1081]))
   fr=frames[n];w,h=fr.size
   # left,top,source width,source bottom limit
   x,y,width,limit={
    72:(0,137+65*u,1080-68*u,1920),
    279:(8+12*u,0,704-20*u,921),
    332:(59+12*u,0,602-20*u,783),
    453:(8,151+33*u,1064-65*u,1920),
    558:(0,663+67*u,560-32*u,1920),
    754:(44+23*u,8+62*u,628-72*u,782),
    880:(0,172+116*u,1079-118*u,1920),
    1294:(26+17*u,133+28*u,668-41*u,919),
    1359:(36+28*u,98+73*u,616-36*u,821),
    1417:(0,188-54*u,1044+36*u,1920)
   }[start]
   if start in [72,453,880]:x=(w-width)*.48
   height=min(1016,int((limit-y)/width*720))
   pic=fr.resize((720,height),Image.Resampling.BICUBIC,box=(x,y,x+width,y+width*height/720))
   im=bg(pic,height,105 if k=='V' else 151)
   d=ImageDraw.Draw(im)
  caption(im,f);yield f,im
def make():
 preview='--draft' in sys.argv
 ends=[c[0] for c in cuts[1:]]+[N]
 sample=[f for c,e in zip(cuts,ends) for f in (c[0],(c[0]+e)//2,e-1)]
 if preview:sheet=Image.new('RGB',(120*9,230*8))
 else:
  ff='../../engine/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
  enc=subprocess.Popen([ff,'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-framerate','30','-i','pipe:0','-i','mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-crf','15','-preset','veryfast','-c:a','aac','-b:a','192k','-movflags','+faststart',str(out/'EP13-payday.mp4')],stdin=subprocess.PIPE)
 for c,e in zip(cuts,ends):
  for f,im in compose(c,e,sample if preview else None):
   if preview:
    j=sample.index(f);x=j%9*120;y=j//9*230;sheet.paste(im.resize((120,213)),(x,y));ImageDraw.Draw(sheet).text((x,y+213),str(f))
   else:enc.stdin.write(im.tobytes())
 if preview:sheet.save('draft.jpg',quality=96)
 else:
  enc.stdin.close();assert enc.wait()==0
if __name__=='__main__': make()
