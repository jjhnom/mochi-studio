import json, numpy as np,soundfile as sf
e=json.load(open('ep12.json',encoding='utf8'))
R=48000
s=lambda n:e['shots'][n-1]['start']
v=lambda n:e['voices'][n-1]['start']
d=e['studio']['timing']['seconds']
a,r=sf.read('score.wav'); assert r==R
t=np.arange(len(a))/R
gain=np.interp(t,[0,s(5)-.1,s(5),s(9)-.1,s(9),s(11)-.03,s(11),s(13)-.14,s(13),s(19),d],[.94,.94,.68,.68,.35,.35,0,0,.78,.8,.95])
sf.write('score-edit.wav',a*gain[:,None],R)
w=np.zeros(len(a));rng=np.random.default_rng(12)
def note(start,hz,dur,amp=.05,noise=0,end=None):
 j=round(start*R);l=min(len(w)-j,int(dur*R))
 if l<=0:return
 q=np.arange(l)/R
 phase=2*np.pi*q*(hz+.5*((end or hz)-hz)*q/dur)
 wave=(np.sin(phase)+.25*np.sin(phase*2)+noise*rng.standard_normal(l))
 w[j:j+l]+=amp*wave*np.minimum(1,q*600)*np.exp(-4*q/dur)
for j in range(3):note(s(4)+.22+.145*j,876*.81**j,.25,.042)
for i in [0,.23]:note(s(5)+.04+i,117,.21,.085,.16)
for t in [s(2)-.55,s(2)-.21,s(11)-2.93,s(11)-2.49,s(11)-2.05,s(11)-1.61,s(16)+.13]:
 note(t,129,.22,.059,.23,60)
for i in range(3):note(s(9)+.1+i*.115,[494,659,988][i],.24,.07)
for j in range(7):
 t=s(9)+.55+j*1.08
 if t+.32<s(11):note(t,410,.25,.044,0,1500);note(t+.13,1120,.19,.035)
for i in range(10):
 for start in [s(9)-.61,s(19)-.59]:
  t=start+(35+i*7)/30
  note(t,730+rng.random()*210,.075,.038,.82,310);note(t+.03,234,.063,.024,.22)
for t in [s(4)+1.68,s(9)+4.49]:
 note(t,1260,.046,.034,.71);note(t+.07,1584,.038,.03,.52)
sf.write('foley.wav',w,R,subtype='PCM_24')
