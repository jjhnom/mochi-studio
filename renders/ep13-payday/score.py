from media import *
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
sr=48000
N=1680
out=Path('../../output/ep13-payday')
starts=[22,79,151,248,338,429,534,614,728,787,895,981,1021,1074,1127,1220,1331,1417]
takes=json.load(open('takes.json',encoding='utf8'))
ends=[a+round(t['duration']*30) for a,t in zip(starts,takes)]
def ts(n):
 m=round(1000*n/30);return f'00:00:{m//1000:02},{m%1000:03}'
def finish(i):
 return min(starts[i+1]-1 if i+1<len(starts) else N, max(starts[i]+31,ends[i]+8))
def sound():
 srt='';mix=np.zeros((N*1600,2));music=np.zeros_like(mix)
 def add(f,x,pan=0,track=mix):
  k=round(f*1600);x=x[:len(track)-k];track[k:k+len(x)]+=x[:,None]*np.array([1-pan,1+pan])
 def read(p):
  x,s=sf.read(p);x=x.mean(1) if x.ndim==2 else x
  if s!=sr:x=resample_poly(x,160,147)
  return x
 for i,(t,a) in enumerate(zip(takes,starts)):
  x=read(t['file']);x*=.094/np.std(x)
  if 11<=i<=13:x*=np.interp(np.arange(len(x))/sr,[0,.283,.345],[.20 if i==11 else .01,.20 if i==11 else .01,1])
  add(a,x)
  if t.get('inner'):add(a+2.4,x*.062,.45)
  text=t['text'].replace('/','\n')
  if t.get('inner'):text='('+text+')'
  srt+=f'{i+1}\n{ts(a)} --> {ts(finish(i))}\n{text}\n\n'
 (out/'EP13-payday.srt').write_text(srt,encoding='utf-8-sig')
 def note(f,m,d,amp,pan=0,mode=0,track=music):
  t=np.arange(int(sr*d))/sr
  w=2*np.pi*440*2**((m-69)/12)*t
  x=np.sin(w+.06*np.sin(w*3.008))+.22*np.sin(w*(2.008 if mode else 2))+.1*np.sin(w*4.01)
  x*=np.exp(-t/d*5)*np.minimum(t*290,1)*np.minimum((d-t)*80,1)
  add(f,x*amp,pan,track)
 rng=np.random.default_rng(1325)
 for bar in range(28):
  b=bar*60
  bass,notes=[(38,[62,66,69,73]),(35,[59,62,66,69]),(40,[64,67,71,74]),(33,[61,64,67,71])][bar%4]
  if 219<=b<975: bass-=2;notes=[p-2 for p in notes]
  for z in [0,30,52.5]:
   note(b+z,bass+(7 if z==30 else 0),.51,.049,-.08)
  for z in [7.5,37.5]:
   for j,p in enumerate(notes[:3]):note(b+z+j*.25,p,.33,.013,.26)
  for j,z in enumerate([0,22.5,30,45]):
   if bar%4!=3 or j<2:note(b+z,notes[[1,2,3,2][j]]+12,.38,.026 if j!=1 else .018,-.18,1)
  for z in [15,45]:
   t=np.arange(2800)/sr;add(b+z,np.diff(rng.normal(0,.008,len(t)+1))*np.exp(-81*t),.2,music)
 level=np.interp(np.arange(len(mix))/1600,[0,5,214,219,234,245,685,694,821,880,963,974,1108,1130,1206,1213,1464,1510,1549,1554,1644,1677],[.4,1,1,.04,.04,.66,.73,.08,.09,.5,.51,.84,.75,.47,.6,0,0,0,0,1,1,0])
 mix+=music*level[:,None]
 def fx(f,name,vol,p=0):
  x=read('../../assets/sfx/'+name+'.wav');add(f,x*vol/np.max(abs(x)),p)
 for f,name,v in [(6,'ding',.26),(72,'choice',.105),(279,'boing',.105),(608,'whoosh',.10),(1133,'cursor',.105),(1180,'tick',.085),(1213,'thud',.20),(1359,'ding',.122),(1554,'stinger',.17)]:
  fx(f,name,v)
 for f in range(142,174,5):note(f,76+(f-142)/5,.10,.069,.1,1,mix)
 for i,f in enumerate([219,389,505,694]):
  note(f,84-i*2,.36,.116,.08,1,mix);note(f+4,77-i*2,.43,.099,-.08,1,mix)
 for f in [978,1018,1071]:
  note(f,84,.23,.088,-.2,1,mix);note(f+2,88,.21,.068,.2,1,mix)
 for f in [1273,1303]:fx(f,'tick',.084)
 for f in [1475,1486,1506,1517]:
  for j in range(3):
   t=np.arange(9600)/sr
   u=rng.uniform(1300,2010)
   clink=(np.sin(2*np.pi*t*u)+.56*np.sin(2*np.pi*t*u*1.69)+.7*rng.standard_normal(len(t)))*np.exp(-t*47)
   add(f+j*.98,clink*.060/(1+j*.95),-.25 if f<1500 else .25)
  for j in range(14):
   t=np.arange(4700)/sr
   add(f+rng.uniform(0,6),np.sin(t*rng.uniform(3200,7900)*(1+4*t))*np.exp(-t*77)*.026)

 mix=.939*np.tanh(mix*1.23)
 print(round(np.max(abs(mix)),3),round(20*np.log10(np.std(mix)),2))
 sf.write('mix.wav',mix,sr,subtype='PCM_24')
if __name__=='__main__':sound()
