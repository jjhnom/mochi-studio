import sys,json
from pathlib import Path
import numpy as np
import soundfile as sf
from voice8 import ROOT,extra
from dsp8 import sig,fade,trim,rms,gain
R=48000
rooms=json.loads((ROOT/'rooms.json').read_text(encoding='utf-8-sig'))
rooms.update({k:v['room'] for k,v in json.loads((ROOT.parent/'workplace.json').read_text(encoding='utf-8-sig')).items()})
def read(path):
    x,sr=sf.read(path)
    if sr!=R:x=sig.resample_poly(x,R,sr)
    return x
def level(x,db):
    return x*gain(db)/rms(x)
def band(x,a,b):
    return sig.sosfilt(sig.butter(3,[a,b],fs=R,btype='bandpass',output='sos'),x)
def overlay(buf,x,t):
    k=max(0,round(t*R))
    y=buf[k:k+len(x)]
    y+=x[:len(y)]
def air(kind,n,speech,rng):
    t=np.arange(n)/R
    z=rng.standard_normal(n)
    bed=band(z,90,390)
    if kind=='snowstop': return level(bed*(1+.37*np.sin(3*t)),-46)
    if kind=='bus':
        phase=2*np.pi*65*t+12*np.sin(t*2)
        return level(np.sin(phase)+.52*np.sin(2*phase)+.36*np.sin(3*phase)+band(z,40,210)*8,-40)
    if kind in ('metro','platform'):
        rolling=level(bed,-43)+level(band(z,510,2300),-51)
        rail=np.sin(2*np.pi*690*t+5*np.sin(t*7))*np.maximum(0,np.sin(2*t))**8
        # Distant, band-limited PA behind the train, from cached Korean speech.
        pa=band(np.resize(speech,n),480,2450)
        pa+=.43*np.roll(pa,int(.157*R))
        return (rolling+level(rail,-57)+level(pa,-54))*(1 if kind=='metro' else .65)
    if kind=='cafe':
        crowd=sum(np.roll(np.resize(speech,n),int(R*d)) for d in [.34,1.09,1.52,2.33,2.62])
        return level(band(crowd,270,1490),-46)
    return level(bed,-61)
def reflection(x,kind,rt,volume,rng):
    n=int(rt*R)
    ir=np.zeros(n)
    # Early wall reflections, followed by a diffuse decaying tail.
    for ms,a in [(11,.64),(19,.42),(31,-.31),(44,.23)]:
        ir[int(ms*R*.001*rng.uniform(.91,1.1))]=a
    tail=band(rng.standard_normal(n),230 if kind=='metro' else 130,6100 if kind=='metro' else 3850)
    tail*=np.exp(-7*np.arange(n)/n)
    tail[:int(.026*R)]=0
    ir+=tail*.55/np.linalg.norm(tail)
    wet=sig.fftconvolve(x,ir)
    return wet*volume*rms(x)/rms(wet)
def make(base,name):
    def load(f):return json.loads((base/f).read_text(encoding='utf8'))
    def save(f,obj): (base/f).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
    ep=load(name+'.json')
    lines=load('takes.json')
    rng=np.random.default_rng(ep['seed'] if 'seed' in ep else 71)
    last=ep['shots'][-1]
    wet=np.zeros((round(R*(last['start']+last['dur'])),2))
    bed=np.zeros_like(wet)
    dialogue=[read(base/l['file']) for l in lines]
    distant=np.concatenate(dialogue)
    if any(s['set']=='metro' for s in ep['shots']):
        distant=read(extra('F2','이번 역은 을지로입구입니다.'))
    for i,(s,v,l,x) in enumerate(zip(ep['shots'],ep['voices'],lines,dialogue)):
        kind,rt,volume=rooms[s['set']]
        inner=l.get('inner',False)
        l['room']=kind
        l['wet']=.006 if inner else volume
        n=round(R*s['dur'])
        for c in range(2):
            overlay(wet[:,c],reflection(x,kind,.11 if inner else rt,l['wet'],rng),v['start'])
        noise=fade(air(kind,n,distant,rng),R,90)
        overlay(bed,np.column_stack([noise,np.roll(noise,13)]),s['start'])
        actor=l['voiceMood']['actor']
        for tag in l.get('tags',[]):
            key={'<breath>':'breath','<sigh>':'sigh','<laugh>':'laugh'}.get(tag['tag'])
            if key:l[key]={'start':v['start']+tag['start'],'duration':tag['end']-tag['start'],'source':tag['method']}
        if l['inhale'] and not l.get('breath'):
            # Isolate the soft aspirated onset of the TTS sample. No noise generator.
            inhale=trim(read(extra(actor,'흡.')),R)
            dur=min(.32,max(.16,rng.uniform(.17,.29)))
            a=inhale[:int(dur*R)]
            a=band(a,1150,7300)
            a=fade(level(a,-39),R,53)
            start=max(0,v['start']-len(a)/R-.03)
            overlay(wet,a[:,None],start)
            l['breath']={'start':start,'duration':len(a)/R,'source':'흡'}
        for e in s['performance']['events']:
            if e['name']!='한숨' or l.get('sigh'):continue
            sigh=trim(read(extra(actor,'하아…')),R)
            a=fade(level(sigh[:int(.55*R)],-35),R,84)
            start=max(s['start'],s['start']+e['start']+min(.31,e['length']/2)-len(a)/R)
            overlay(wet,a[:,None],start)
            l['sigh']={'start':start,'duration':len(a)/R,'source':'하아 fallback'}
    sf.write(base/'room.wav',wet,R,subtype='PCM_24')
    sf.write(base/'ambience.wav',bed,R,subtype='PCM_24')
    ep['ambience']={'file':'ambience.wav','gain':1}
    ep['sfx'].append(dict(file='room.wav',gain=1,t=0))
    save('takes.json',lines)
    save(name+'.json',ep)
    (ROOT.parent/'test_out').mkdir(exist_ok=True)
    if name=='ep03':save(ROOT.parent/'test_out'/'takes-ep03-tags.json',lines)
if __name__=='__main__':make(Path(sys.argv[1]),sys.argv[2])
