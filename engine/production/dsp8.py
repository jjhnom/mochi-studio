"""Speech processing independent of the TTS runtime."""
import numpy as np
import scipy.signal as sig
from scipy.ndimage import maximum_filter1d, uniform_filter1d
import parselmouth as pm
from parselmouth.praat import call
import pyloudnorm as pyln

def rms(x):
    return np.sqrt(np.mean(x*x)+1e-15)
def gain(db):
    return 10**(db/20)
def loud(x,sr):
    if len(x)<sr*.41:
        x=np.concatenate([x,np.zeros((int(sr*.41),*x.shape[1:]))])
    return float(pyln.Meter(sr).integrated_loudness(x))
def limit(x,sr,cap=-1):
    # A shared future peak envelope, with enough margin for both sides of the gain ramp.
    block=max(1,int(.004*sr))
    env=np.abs(x) if x.ndim==1 else np.max(np.abs(x),axis=1)
    safe=np.minimum(1.,gain(cap)/np.maximum(maximum_filter1d(env,block*4+1),1e-8))
    curve=uniform_filter1d(safe,block*2+1)
    return x*(curve if x.ndim==1 else curve[:,None])
def fade(x,sr,ms=7):
    n=min(int(sr*ms/1000),len(x)//2)
    if n:
        f=.5-.5*np.cos(np.linspace(0,np.pi,n))
        x[:n]*=f
        x[-n:]*=f[::-1]
    return x
def trim(x,sr):
    ix=np.flatnonzero(np.abs(x)>.009*np.max(np.abs(x)))
    if not len(ix): raise ValueError('Empty TTS output')
    return x[max(0,ix[0]-int(.017*sr)):ix[-1]+int(.032*sr)].copy()
def shift(x,sr,semitones,rise=0,flat=0,expand=1.0,final=1.0):
    # Praat TD-PSOLA changes the pitch tier, retaining the original time grid and spectral envelope.
    sound=pm.Sound(x,sampling_frequency=sr)
    m=call(sound,'To Manipulation',.01,72,550)
    tier=call(m,'Extract pitch tier')
    n=call(tier,'Get number of points')
    if not n: return x.copy()
    call(tier,'Multiply frequencies',0,sound.duration,2**(semitones/12))
    k=(1-flat)*expand
    if abs(k-1)>1e-6:
        # k<1 compresses the melody toward its median (dazed), k>1 widens it (animated read).
        pts=[(call(tier,'Get time from index',j),call(tier,'Get value at index',j)) for j in range(1,n+1)]
        med=float(np.median([v for _,v in pts]))
        call(tier,'Remove points between',0,sound.duration+1)
        for t,v in pts: call(tier,'Add point',t,float(np.clip(med*(v/med)**k,75,900)))
    if rise:
        end=call(tier,'Get time from index',n)
        span=min(.32,end*.42)
        for j in range(12):
            start=end-span+span*j/12
            call(tier,'Multiply frequencies',start,start+span/12+1e-8,2**(rise*((j+1)/12)**1.4/12))
    call([tier,m],'Replace pitch tier')
    if final!=1.0:
        # Final lengthening: stretch the last voiced syllable (~0.24 s) as people do in speech.
        end=call(tier,'Get time from index',n)
        d=call(m,'Extract duration tier')
        a=max(.02,end-.24)
        for t,v in [(0,1.0),(a-.01,1.0),(a+.06,final),(end,final),(end+.01,1.0)]:call(d,'Add point',t,v)
        call([d,m],'Replace duration tier')
        return call(m,'Get resynthesis (overlap-add)').values[0].copy()
    out=call(m,'Get resynthesis (overlap-add)').values[0].copy()
    assert abs(len(out)-len(x))<=1
    return np.pad(out,(0,max(0,len(x)-len(out))))[:len(x)]
def swell(x,sr,a,b):
    # Crescendo: quiet start, the gain rises mostly in the second half.
    t=np.linspace(0,1,len(x))
    return x*gain(a+(b-a)*t**2)
def process(x,sr,db,presence_db=.75):
    y=x*gain(-19-loud(x,sr))
    # 18 ms level detector, quadratic soft knee, 1.6:1 compression
    level=10*np.log10(np.maximum(1e-10,uniform_filter1d(y*y,int(sr*.018))))
    d=level+16
    knee=np.where(d<-4,0,np.where(d>4,d,(d+4)**2/16))
    reduction=uniform_filter1d(knee,int(sr*.027))*.375
    y*=gain(db-reduction)
    band = [3000,5000] if presence_db < 0 else [2100,4900]
    sos=sig.butter(2,band,btype='bandpass',fs=sr,output='sos')
    y+=(gain(presence_db)-1)*sig.sosfiltfilt(sos,y)
    return limit(fade(y,sr),sr)
def score(x,sr,text,target):
    y=trim(x,sr)
    length=len(y)/sr
    p=pm.Sound(y,sampling_frequency=sr).to_pitch(.01,72,550)
    f=p.selected_array['frequency']
    voiced=f[f>0]
    track=12*np.log2(voiced) if len(voiced) else np.array([0.])
    spread=np.percentile(track,85)-np.percentile(track,15)
    tail=track[-22:]
    change=np.median(tail[-5:])-np.median(tail[:7])
    frames=y[-int(.2*sr):]
    n=sr//100
    energy=np.sqrt(np.mean(frames[:len(frames)//n*n].reshape(-1,n)**2,axis=1)+1e-12)
    silent=np.mean(energy<rms(y)*.055)
    cut=rms(x[-int(.012*sr):])/rms(y)
    hiss=rms(sig.sosfilt(sig.butter(2,9000,'high',fs=sr,output='sos'),y))/rms(y)
    penalties=dict(duration=min(26,abs(np.log(length/target))*39),
      monotone=max(0,3.0-spread)*4+max(0,spread-13),
      ending=min(24,cut*25+max(0,silent-.42)*24+max(0,.27-rms(frames)/rms(y))*22),
      clipping=min(22,5000*np.mean(np.abs(x)>=.999)),
      noise=min(15,max(0,hiss-.11)*70+max(0,.2-len(voiced)/max(1,len(f)))*40),
      question=min(14,max(0,1.4-change)*2.8) if text.rstrip().endswith('?') else 0)
    values={k:round(float(v),3) for k,v in penalties.items()}
    return dict(score=round(100-sum(values.values()),3),penalties=values,
        duration=round(length,4),pitchSpread=round(float(spread),2),endRise=round(float(change),2),
        tailDb=round(float(20*np.log10(rms(frames))),2),tailSilence=round(float(silent),3))
def master(x,sr=48000):
    x=x.astype(float)
    for _ in range(3):
        x=limit(x*gain(-16-loud(x,sr)),sr,-2.0)
    return x
if __name__=='__main__':
    import sys
    data=np.frombuffer(sys.stdin.buffer.read(),dtype='<f4').reshape(-1,2)
    sys.stdout.buffer.write(master(data).astype('<f4').tobytes())
