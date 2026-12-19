from story import *
from fractions import Fraction
def stream(p):
 with av.open(str(p)) as c:return [(v.pts*v.time_base,v.duration*v.time_base,hashlib.sha256(bytes(v)).digest()) for v in c.demux(audio=0) if v.pts!=None]
pk=stream(v1);assert pk==stream(final)
marks=[23,58,113,185,234,257,314,361,418,464,538,582,627,661,729,749,797,857,926,1001,1035,1082,1109,1163,1224,1264,1314,1339,1401,1437,1535,1615,1665]
check=[f for (a,k,n,t),b,c in zip(story,stops,marks) for f in (a,c,b-1)]
extra=[216,217,218,219,220,221,225,233,238,247,248,295,296,297,312,326,340,341,342,347,437,461,493,501,690,693,694,695,697,699,712,730,735,736,1017,1042,1097,1098,1116,1117,1213,1231,1232,1258,1299,1305,1325,1332,1336,1346,1408,1422,1434,1448,1466,1487,1520,1554,1645,1679]
assert len(marks)==len(story)
stills={};ns=nv=0
with av.open(str(final)) as c:
 v=c.streams.video[0];v.thread_type='AUTO';au=c.streams.audio[0]
 assert (v.width,v.height,v.average_rate)==(720,1280,30)
 for f in c.decode():
  if isinstance(f,av.VideoFrame):
   assert f.pts*f.time_base==Fraction(nv,30)
   if nv in check or nv in extra:stills[nv]=f.to_image()
   if 219<=nv<=247:
    # The entire area containing the earlier notification is under a solid panel.
    roi=stills[nv] if nv in stills else f.to_image()
    now=np.asarray(roi.crop((55,57,663,191)),float)
    if nv==219:sample=now
    assert np.abs(now-sample).mean()<3
   assert np.std(f.reformat(60,100,format='gray').to_ndarray())>7
   nv+=1
  else:ns+=f.samples
 assert nv==N and ns==56*au.rate
 print(nv,ns/au.rate,c.duration,len(pk))
def thumb(lst,cols,w,name):
 h=round(w*16/9);im=Image.new('RGB',(cols*w,math.ceil(len(lst)/cols)*(h+16)),navy);d=ImageDraw.Draw(im)
 for j,i in enumerate(lst):
  x=j%cols*w;y=j//cols*(h+16);im.paste(stills[i].resize((w,h)),(x,y));d.text((x+3,y+h),str(i))
 im.save(here/(name+'.jpg'),quality=96)
thumb(check,9,103,'cuts');thumb(extra,10,105,'details')
sheet=Image.new('RGB',(1448,2590),navy);d=ImageDraw.Draw(sheet)
d.text((37,30),'동물주식회사     /     EP.13     +     V3',font=font(27),fill=mint)
d.text((35,88),'월급이 들어왔다',font=font(49),fill=white)
d.text((1402,119),'33 CUTS     /     00:56     /     30 FPS',fill=gold,font=font(24),anchor='rm')
actors=set()
name={'D':'기존 사무실 연기','R':'EP.11 개선 원본','P':'3D 소품','I':'정수기 그림','Z':'가격 확대'}
log=['# EP.13 〈월급이 들어왔다〉 대사와 반응 편집본','','[본편](EP13-payday-v3.mp4) · [장면표](EP13-sheet-v3.jpg) · [자막](EP13-payday-v3.srt)','','|컷|시간(초)|화면|영상|원본 프레임|','|---|---|---|---|---|']
for j,((a,k,n,title),b,f) in enumerate(zip(story,stops,marks)):
 x=34+198*(j%7);y=194+477*(j//7)
 sheet.paste(stills[f].resize((189,336)),(x,y));d.text((x,y+351),f'{j+1:02}    {a/30:05.2f}s',font=font(19),fill=mint)
 size=20
 while font(size).getlength(title)>188:size-=1
 d.text((x,y+395),title,font=font(size),fill=white)
 ref=''
 if k in 'RD':
  ref=f'{n}~{n+b-a-1}'
  for h in range(n,n+b-a):assert (k,h) not in actors;actors.add((k,h))
 log.append(f'|{j+1:02}|{a/30:.2f}~{b/30:.2f}|{title}|{name[k]}|{ref}|')
print(len(actors),len(actors)/30)
sheet.save(v3/'EP13-sheet-v3.jpg',quality=96)
shutil.copyfile(out/'EP13-payday.srt',v3/'EP13-payday-v3.srt')
log+=['','## 제작과 검수','',f'- EP.11 개선 원본과 기존 사무실 연기 영상에서 {len(actors)}프레임({len(actors)/30:.2f}초)을 골라 컷 내부에서 원속도로 편집했다. 소품 화면은 기존 EP.13 렌더를 사용했다. 51.80~54.83초의 정수기 장면은 기존 정지 그림에 카메라 움직임을 적용했다. 새 AI 영상 생성과 외부 업로드는 하지 않았다.',f'- 720×1280, 30fps, 56초. 영상 {nv}프레임과 오디오 전체 디코딩. 첫 편집본의 음성·음악·효과음과 AAC {len(pk)}패킷의 시간 및 데이터가 일치한다. 7.30초부터 29프레임 동안 새 알림 영역의 픽셀 변화를 검사했다.','- 원본에 따라 시간대, 의상 세부와 전화기 색이 달라진다. 기존 입 모양을 재활용해 실제 대사와 음절마다 맞지는 않는다. 41초의 푸른색 장면은 금액이 모자란 걸 깨달은 모찌의 반응이다.']
(v3/'EP13-편집표.md').write_text('\n'.join(log)+'\n',encoding='utf8')
