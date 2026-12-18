# Recheck exported streams and every line of the finished mix from the project root.
from pathlib import Path
from subprocess import check_output
import json, numpy as np, soundfile as sf, hashlib
p=Path(__file__).parent
get=lambda f:json.loads((p/f).read_text(encoding='utf-8-sig'))
ep=get('ep12.json'); takes=get('takes.json')
assert get('script.json')==get('../../episodes/ep12-r3.json')
assert ep['studio']==get('plan10.json') and not ep['studio']['skipped']
ff=check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
def decode(f,channels=1):return np.frombuffer(check_output([ff,'-v','error','-xerror','-i',str(f),'-ar','48000','-ac',str(channels),'-f','f32le','pipe:1']),dtype=np.float32)
movie=p/'ep12.mp4'
stereo=decode(movie,2).reshape(-1,2)
pcm=stereo.mean(axis=1)
db=lambda a:round(float(10*np.log10(np.mean(a.astype(float)**2)+1e-15)),2)
lines=[]
for i,(c,t,l) in enumerate(zip(ep['voices'],takes,get('script.json')['lines'])):
 x=decode(p/c['file'])
 start=round(48000*c['start'])
 y=pcm[start:start+len(x)]
 assert len(x)==len(y) and t['who']==l['who']
 a=c['caption'].translate(str.maketrans('','','<>【】『』《》/ '));b=l['text'].replace(' ','').replace('/','')
 assert a==b,(a,b)
 r=float(np.corrcoef(x,y)[0,1])
 lines.append(dict(line=i+1,caption=l['text'],time=c['start'],speaker=l['who'],rmsDbfs=db(y),correlation=round(r,4),voiceDuration=len(x)/48000,lip=c['lip'],inner=c['inner']))
assert len(lines)==len(ep['shots'])==19
q=dict(sha256=hashlib.sha256(movie.read_bytes()).hexdigest(),aacDecodedSamples=len(pcm),duration=len(pcm)/48000,peakDbfs=float(20*np.log10(np.max(np.abs(stereo)))),minCorrelation=min(row['correlation'] for row in lines),innerCount=sum(c['inner'] for c in lines),lines=lines)
print({k:v for k,v in q.items() if k!='lines'})
(p/'audio-check.json').write_text(json.dumps(q,ensure_ascii=False,indent=2),encoding='utf8')
assert q['minCorrelation']>.65

