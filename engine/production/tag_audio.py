"""Local time ranges are measured on the trimmed, unshifted waveform (10 ms hops)."""
import numpy as np
from dsp8 import trim,rms,fade,gain
from voice8 import raw,sf
from tags8 import manual

def regions(x,sr,threshold=.002):
    n=round(sr*.01)
    y=x[:len(x)//n*n].reshape(-1,n)
    energy=np.sqrt((y*y).mean(1))
    live=np.where(energy>threshold)[0]
    return [(a[0]/100,(a[-1]+1)/100,float(energy[a].max())) for a in np.split(live,np.where(np.diff(live)>7)[0]+1) if len(a)>2]

def locate(x,sr,text,marks):
    scans=[detect(x,sr,text,marks,threshold) for threshold in [.002,.003]]
    return max(scans,key=len)
def detect(x,sr,text,marks,threshold):
    groups=regions(x,sr,threshold)
    duration=len(x)/sr
    if len(groups)<2:return []
    result=[]
    for pos,tag in dict.fromkeys(marks):
        expected=duration*pos/max(1,len(text))
        if pos==0: choices=groups[:1]
        elif pos==len(text):choices=groups[-1:]
        else:choices=groups[1:-1]
        if not choices:continue
        a,b,v=min(choices,key=lambda g:abs((g[0]+g[1])/2-expected))
        mid=(a+b)/2
        if abs(mid-expected)>max(.54,.2*duration):continue
        if tag=='<breath>' and (not .07<=b-a<=.46 or v>.066):continue
        if tag=='<sigh>' and (not .18<=b-a<=.84 or v>.09):continue
        if tag=='<laugh>' and not .12<=b-a<=.72:continue
        if result and result[-1]['end']>a:continue
        result.append(dict(tag=tag,char=pos,start=float(max(0,a-.035)),end=float(min(duration,b+.04)),method='inline'))
    return result

def quality(item,line,text,optional_breath=False):
    wanted=set(item['marks'])
    events=item['tags']
    lost=len(wanted)-len(events)
    # Reject weakly separated fragments and prefer a real phrase boundary to a clipped ending.
    penalty=lost*22+sum(9 for e in events if e['char']==len(text))
    if line.get('_inhale') and not optional_breath and (0,'<breath>') not in wanted:penalty+=26
    if not manual(line,text) and not line.get('_inhale') and any(t=='<breath>' for _,t in wanted):
        penalty+=7
    if any(e['tag']=='<sigh>' and e['char']==0 for e in events):penalty+=1
    if any(e['tag']=='<laugh>' and e['char']>0 for e in events):penalty+=8
    item['penalties']['tagTiming']=penalty
    item['score']=round(item['score']-penalty,3)

def excerpt(actor,tag,sr):
    if tag=='<sigh>':
        if actor!='F1':return None
        p=raw(actor,'<sigh> <sigh> 집에 가고 싶다.',.9,14,112)
    else:
        p=raw(actor,tag+' 잠시만요! 저도 탈게요!',.97,14,812)
    x,rate=sf.read(p)
    assert sr==rate
    y=trim(x,sr)
    cut={'<sigh>':.40,'<laugh>':.31,'<breath>':.32}[tag]
    return fade(y[:int(cut*sr)].copy(),sr,28)
def complete(y,sr,selected,m,text):
    events=[dict(e) for e in selected['tags']]
    missed=[]
    for at,tag in sorted(set(selected['marks']),reverse=True):
        if any(e['char']==at and e['tag']==tag for e in events): continue
        if tag not in ('<sigh>','<breath>','<laugh>'):
            missed.append(tag)
            continue
        clip=excerpt(m['actor'],tag,sr)
        if clip is None:
            missed.append(tag)
            continue
        # Insert a verified tagged pickup only where the inline take lacked a separable sound.
        center=int(len(y)*at/len(text))
        if 0<at<len(text):
            spans=regions(y,sr)
            gaps=[int(sr*(a[1]+b[0])/2) for a,b in zip(spans,spans[1:])]
            if gaps:center=min(gaps,key=lambda k:abs(k-center))
        clip=clip*gain(-32 if tag=='<breath>' else -26)/rms(clip)
        silence=np.zeros(int(.015*sr))
        segment=np.r_[silence,clip,silence]
        y=np.r_[y[:center],segment,y[center:]]
        for e in events:
            if e['start']>=center/sr:
                e['start']+=len(segment)/sr;e['end']+=len(segment)/sr
        events.append(dict(tag=tag,char=at,start=center/sr,end=(center+len(segment))/sr,method='tag-pickup'))
    return y,sorted(events,key=lambda e:e['start']),missed
