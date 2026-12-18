import json
import subprocess
from pathlib import Path
import numpy as np
import av
from PIL import Image,ImageDraw
from scipy.io import wavfile
from scipy.signal import correlate

root=Path('renders/ep12-muse-lipsync')
out=root/'ep12-muse-lipsync-r2.mp4'
f=subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
subprocess.run([f,'-v','error','-xerror','-i',str(out),'-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)
timed=[6.53,7.80,34.92,36.07,36.77,37.2,40.87,42.73,43.57,44.50,45.30,46.75,52.33,55.91,56.83,57.2]
refs={round(t*30):i for i,t in enumerate(timed)}
sheet=Image.new('RGB',(216*8,401*2),(25,25,24))
draw=ImageDraw.Draw(sheet)
data={}
with av.open(out) as c:
    data['duration']=c.duration/av.time_base
    for stream in c.streams:
        data[stream.type]={'start':float(stream.start_time*stream.time_base),
                           'duration':float(stream.duration*stream.time_base),'frames':stream.frames,
                           'codec':stream.codec_context.name}
    bad=[]
    for i,frame in enumerate(c.decode(video=0)):
        if abs(float(frame.pts*frame.time_base)-i/30)>1e-5:
            bad.append(i)
        if i not in refs:continue
        j=refs[i]; x,y=j%8*216,j//8*401
        image=frame.reformat(width=216,height=384).to_image()
        draw.text((x+4,y),f'{i/30:.2f}',fill='white')
        sheet.paste(image,(x,y+16))
    assert i+1==1800 and not bad
sheet.save(root/'review.jpg',quality=92)
rate, retimed=wavfile.read(root/'retimed.wav')
decoded=np.frombuffer(subprocess.check_output([f,'-v','error','-i',str(out),'-vn','-f','f32le','-']),dtype=np.float32).reshape(-1,2)
refs=np.asarray(retimed,dtype=np.float32)/32768
checks=[]
for t in (1.5,4.65,7.80,16.7,23.1,28.5,33.4,36.46,37.4,40.5,42.95,44.49,46.79,50.82,52.22,55.88):
    s=round(t*rate); size=4800; guard=480
    ref=refs[s:s+size,0]
    segment=decoded[s-guard:s+size+guard,0]
    # Compare normalized shapes. A louder neighboring vowel can otherwise win the
    # raw dot product even when the exact timestamp reproduces the reference.
    windows=np.lib.stride_tricks.sliding_window_view(segment,size)
    unit_ref=ref.astype(np.float64)-np.mean(ref)
    norms=windows.std(axis=1).astype(np.float64)*np.sqrt(size)*np.linalg.norm(unit_ref)
    vals=correlate(segment.astype(np.float64),unit_ref,mode='valid')/norms
    best=int(np.argmax(vals))
    comp=segment[best:best+size]
    coeff=float(np.corrcoef(ref,comp)[0,1])
    checks.append(dict(time=t,aac_sample_offset=best-guard,correlation=round(coeff,5)))
assert all(abs(x['aac_sample_offset'])<=2 and x['correlation']>.975 for x in checks),checks
assert data['duration']==60 and data['video']['start']==data['audio']['start']==0
data.update({'verified_anchors':checks,'full_decode':'passed','frame_continuity':'passed','size':out.stat().st_size})
(root/'review.json').write_text(json.dumps(data,indent=2),encoding='utf8')
print(data['duration'],data['video'],data['audio'],'min correlation',min(x['correlation'] for x in checks))

