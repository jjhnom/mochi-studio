import os,sys
sys.path.insert(0,str(__import__('pathlib').Path('../ep13-payday').resolve()))
sys.path.insert(0,str(__import__('pathlib').Path('../ep13-payday-v2').resolve()))
os.chdir('../ep13-payday-v2')
from recut import *
import recut as base
import shutil
here=Path('../ep13-payday-v3')
v3=Path('../../output/ep13-payday-v3')
final=v3/'EP13-payday-v3.mp4'
story=[
(0,'R',974,'출근길 급여 알림'),
(50,'P',50,'월급 280만 원'),
(92,'R',185,'절약을 결심한다'),
(142,'P',142,'적금 100만 원 입력'),
(216,'R',1024,'카드 대금에 멈칫'),
(248,'P',248,'카드값 138만 원'),
(296,'R',1079,'믿기지 않는 잔액'),
(342,'R',487,'아차, 지난달에…'),
(385,'P',385,'월세 110만 원'),
(437,'D',388,'애써 납득한다'),
(502,'P',502,'보험료 24만 원'),
(558,'R',774,'일단 일하자'),
(608,'D',347,'아직 살 수 있다'),
(639,'P',639,'찜한 운동화'),
(690,'D',105,'통신비가 빠졌다'),
(736,'P',736,'잔액 3,200원'),
(777,'D',581,'한숨과 함께 처진 귀'),
(819,'P',819,'통장 내역을 되짚는다'),
(897,'R',896,'나보다 먼저 퇴근'),
(975,'P',975,'모찌 언니!'),
(1017,'D',469,'모찌가 고개를 든다'),
(1043,'P',1043,'커피 사 주세요!'),
(1098,'R',235,'콩이의 기대'),
(1117,'P',1117,'가장 싼 메뉴'),
(1180,'P',1180,'두 잔에 3,400원'),
(1232,'D',1563,'200원의 벽'),
(1306,'Z',1264,'둘 사이의 정적'),
(1325,'D',151,'콩아.'),
(1346,'R',825,'무언가 생각났다'),
(1417,'R',534,'얼음물은 어때?'),
(1451,'P',1451,'두 컵에 얼음 네 개'),
(1554,'I',0,'정수기 앞의 두 사람'),
(1645,'R',440,'말을 잃은 콩이')]
stops=[p[0] for p in story[1:]]+[N]
def transfer(im,y,name,cost,balance):
 d=ImageDraw.Draw(im)
 d.rounded_rectangle((28,y,692,y+175),32,fill=navy)
 d.rounded_rectangle((38,y+10,682,y+165),25,fill=white)
 txt(d,188,y+56,name,32,navy,0);txt(d,478,y+56,cost,42,'#b83b32')
 d.line((80,y+93,640,y+93),fill='#e1ddd9',width=2)
 txt(d,360,y+127,'잔액   '+balance,31,'#364560',0)
def scene(info,b,sel=None):
 a,k,n,title=info
 if a not in (92,216,296,437,608,690,1017,1098,1232):
  yield from frames_for(info,b,sel);return
 for i,frame in grab(str(source) if k=='R' else office,n,n+b-a):
  f=a+i-n
  if sel is not None and f not in sel:continue
  u=s((f-a)/(b-a-1))
  fr=frame.to_image()
  if a==92:im=bg(fr.crop((0,0,720,819)),819,52)
  elif a in (216,296):
   im=bg(fr.crop((0,0,720,1024)),1024,117)
   if a==296:
    # Isolate the eye movement, keeping the open gasp out of the inner monologue.
    width=583+7*u;x=(720-width)*.5
    eye=fr.resize((720,690),Image.Resampling.LANCZOS,box=(x,208,x+width,208+width*690/720))
    im=bg(eye,690,71)
    transfer(im,673,'카드값','-1,380,000원','1,420,000원')
   elif f>=219:transfer(im,37,'카드값','-1,380,000원','1,420,000원')
  elif a==437:
   x,y,w=0,575+20*u,481-14*u
   im=bg(fr.resize((720,1016),Image.Resampling.LANCZOS,box=(x,y,x+w,y+w*1016/720)),1016,140)
  elif a==608 or a==1017:
   im=bg(fr.resize((720,1016),Image.Resampling.LANCZOS,box=(0,126,1080,1650)),1016,130)
  elif a==690:
   im=bg(fr.resize((720,1024),Image.Resampling.LANCZOS,box=(0,567,566,1372)),1024,107)
   if f>=694:transfer(im,round(35-237*(1-s((f-693)/5))),'통신비','-76,800원','3,200원')
  elif a==1098:
   w=533-70*u;y=275-8*u
   im=bg(fr.resize((720,1016),Image.Resampling.LANCZOS,box=(0,y,w,y+w*1016/720)),1016,93)
  elif a==1232:
   # Dark, cool reaction insert during the two silent ticks.
   fr=fr.resize((720,1016),Image.Resampling.LANCZOS,box=(0,82,1080,1606))
   tone=ImageOps.colorize(ImageOps.grayscale(fr),'#12102c','#e1eaff')
   im=bg(Image.blend(fr,tone,.20+.64*s((f-1232)/36)),1016,136)
   d=ImageDraw.Draw(im)
   d.rounded_rectangle((411,42,688,119),22,navy)
   txt(d,548,78,'200원 부족',38,'#ffbaa0')
  card(im,f)
  yield f,im
def make3(test):
 sample=[f for c,b in zip(story,stops) for f in [c[0],(c[0]+b)//2,b-1]]
 if test:sheet=Image.new('RGB',(9*111,11*215))
 else:
  ff='../../engine/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
  enc=subprocess.Popen([ff,'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-framerate','30','-i','pipe:0','-i',str(v1),'-map','0:v','-map','1:a','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-crf','15','-preset','veryfast','-c:a','copy','-movflags','+faststart',str(final)],stdin=subprocess.PIPE)
 count=0
 for c,b in zip(story,stops):
  for f,im in scene(c,b,sample if test else None):
   if test:
    j=sample.index(f);x=j%9*111;y=j//9*215;sheet.paste(im.resize((111,197)),(x,y));ImageDraw.Draw(sheet).text((x,y+197),str(f))
   else:
    assert f==count;count+=1;enc.stdin.write(im.tobytes())
 if test:sheet.save(here/'draft.jpg',quality=95)
 else:enc.stdin.close();assert enc.wait()==0 and count==N
if __name__=='__main__':make3('--draft' in sys.argv)
