from scenes import *
from graphlib import TopologicalSorter
def pic(key):return 'ep13-'+key+'.png'
def graph(s,preview):
 guided=bool(s['end'])
 w,h,steps=(288,512,20) if preview else (576,1024,30)
 mode='preview' if preview else 'production'
 frames=s['frames']
 prefix=f"EP13/{mode}/EP13_{s['id']}"
 j=json.loads(Path('guides.json' if guided else 'simple.json').read_text())
 n={x['id']:x for x in j['nodes'] if x['id'] not in (41,86,93)}
 links=[a for a in j['links'] if a[3] in n]
 n[8]['outputs'][0]['links']=[]
 def edit(i,title,x,y,width,height,data=None,pair=None):
  d=n[i];d.update(title=title,pos=[x,y],size=[width,height],mode=0)
  if data is not None:d['widgets_values']=data
  if pair:d.update(color=pair[0],bgcolor=pair[1])
 def new(i,kind,title,x,y,width,height,data,ins,outs,pair=None):
  n[i]=dict(id=i,type=kind,flags={},properties={'Node name for S&R':kind},inputs=[],outputs=[dict(name=t,type=t,slot_index=k,links=[]) for k,t in enumerate(outs)])
  edit(i,title,x,y,width,height,data,pair)
  for k,(name,a,slot) in enumerate(ins):
   out=n[a]['outputs'][slot];typ=out['type'];num=max(e[0] for e in links)+1
   if out['links'] is None:out['links']=[]
   out['links'].append(num)
   links.append([num,a,slot,i,k,typ]);n[i]['inputs'].append(dict(name=name,link=num,type=typ))
 mint=('#163d38','#21534b');gold=('#563a21','#694a2d');blue=('#213350','#314963')
 label='테스트' if preview else '본 생성'
 note=f"""EP.13  /  {s['id']}  {s['title']}
{label}   {w} × {h}   {frames} frames   24 fps
{s['who']}   {s['text'] or '표정만'}

{s['ko']}

입력 PNG 7개를 ComfyUI/input에 넣고 실행.
결과는 output/EP13/{mode}에 저장."""
 edit(76,'00   월급이 들어왔다',0,50,382,292,[note],gold)
 edit(38,'T5 XXL   /   ltxv',0,432,380,114)
 edit(44,'LTX-Video   /   2B  v0.9.5',0,636,380,114)
 edit(6,'02   연기  /  English',446,50,498,329,[s['pos']],mint)
 edit(7,'03   제외할 요소',446,456,498,174,[s['neg']])
 edit(78,'01   시작 이미지',0,843,345,424,[pic(s['src']),'image'],mint)
 edit(82,'시작 프레임 전처리',417,850,276,72,[30])
 edit(69,'재생 속도   /   24 fps',1440,65,285,100,[24])
 edit(73,'Euler',1440,241,285,70)
 edit(71,'스텝 수',1440,395,294,180,[steps,2.05,.95,True,.1])
 edit(72,'04   생성  /  시드 고정',1810,65,346,270,[True,130425 if s['desk'] else 130425+int(s['id']),'fixed',3],blue)
 if guided:
  edit(81,'9:16   /   길이',768,800,302,165,[w,h,frames,1])
  edit(79,'A   첫 프레임',1110,763,284,221,[0,1],mint)
  edit(85,'B   마지막 자세 기준',410,1015,305,375,[pic(s['end']),'image'],mint)
  edit(92,'끝 프레임 전처리',768,1114,277,78,[30])
  edit(84,'B   끝 프레임 유도',1455,807,304,224,[-1,.92],mint)
  edit(94,'가이드 제거',1810,443,343,117)
 else:edit(95,'9:16   /   길이 및 시작 강도',1027,436,315,238,[w,h,frames,1,1.0],mint)
 edit(8,'VAE   /   프레임 복원',2240,65,270,84)
 src=8
 if s['desk']:
  new(101,'LoadImage','고정 배경 원본  /  교체하지 않음',1830,770,310,370,[pic('desk'),'image'],[],['IMAGE','MASK'],blue)
  new(102,'ImageScale','고정판 크기',2220,690,270,157,['bilinear',w,h,'center'],[('image',101,0)],['IMAGE'])
  new(103,'LoadImageMask','흰 영역 고정  /  red',2220,936,270,322,[pic('desk-mask'),'red','image'],[],['MASK'],blue)
  new(104,'ImageCompositeMasked','05   외곽 배경 고정',2580,385,290,183,[0,0,False],[('destination',8,0),('source',102,0),('mask',103,0)],['IMAGE'],blue)
  src=104
 off=2960 if s['desk'] else 2610
 new(105,'CreateVideo','24 fps  /  무음',off,65,290,200,[24],[('images',src,0)],['VIDEO'])
 n[105]['inputs'].append(dict(name='audio',type='AUDIO',link=None))
 new(106,'SaveVideo','06   영상 저장',off+366,65,352,760,[prefix,'mp4','auto'],[('video',105,0)],['VIDEO'],mint)
 new(107,'ImageFromBatch','마지막 한 프레임',off,416,290,112,[frames-1,1],[('image',src,0)],['IMAGE'])
 new(108,'SaveImage','07   연결용 PNG 저장',off+366,915,352,427,[prefix+'_end'],[('images',107,0)],[],mint)
 order=list(TopologicalSorter({i:{a for _,a,b,c,d,t in links if c==i} for i in n}).static_order())
 for idx,i in enumerate(order):n[i]['order']=idx
 j.update(nodes=[n[i] for i in order],links=links,last_node_id=max(n),last_link_id=max(l[0] for l in links),extra={'ds':{'scale':.43,'offset':[65,80]}})
 (out/mode/('EP13_'+s['id']+'.json')).write_text(json.dumps(j,ensure_ascii=False,indent=2),encoding='utf-8')
for s in scenes:
 for p in [True,False]:graph(s,p)
 (out/'prompts'/(s['id']+'.txt')).write_text(s['pos']+'\n',encoding='utf-8')
