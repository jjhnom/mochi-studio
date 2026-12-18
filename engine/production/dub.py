from voice8 import *
from dsp8 import trim,shift,process,score,rms,fade,gain,loud,swell,limit
import sys
from tag_audio import locate,quality,complete
from tags8 import manual

def speech_ending(item, text):
    return not any(at == len(text) for at, tag in item['marks'])

def choose(s,i,line):
    options=[]
    for item,m,text in candidates(s,i,line):
        x,sr=sf.read(CACHE/item['source'])
        target=(.21+.157*len(re.findall('[가-힣]',text))+.105*len(re.findall('[,.?!]+',text)))/m['speed']
        item['tags']=locate(trim(x,sr),sr,text,item['marks'])
        extra_time=sum(e['end']-e['start'] for e in item['tags'])
        item.update(score(x,sr,text,target+extra_time))
        quality(item,line,text,optional_breath=m.get('mochiVoice') == 'dialogue')
        if m.get('softEnding') and speech_ending(item, text):
            # Prefer an already settled reading over a large pitch correction.
            penalty = min(8, max(0, item['endRise'] - .5) * 2)
            item['penalties']['upwardTail'] = round(penalty, 3)
            item['score'] = round(item['score'] - penalty, 3)
        options.append(item)
    selected=options[line['take']-1] if line.get('take') else max(options,key=lambda o:o['score'])
    if m.get('mochiVoice') == 'dialogue' and speech_ending(selected, text):
        rise = selected['endRise'] * m['expand']
        if m.get('softEnding') and rise > 0:
            m['rise'] = -round(min(1.5, rise + .35), 3)
        elif not line.get('tone') and text.endswith('?') and m['rise'] > 0:
            # Do not stack the automatic question lift on an already rising take.
            m['rise'] = round(min(m['rise'], max(0, 2.2 - rise)), 3)
    return selected,options,m,text,target
def breath_lines(s):
    lines=s['lines']
    def priority(i):
        l=lines[i]
        return -1.2*(i>0 and lines[i-1].get('emotion')==l.get('emotion'))+4*(i==0 or l.get('sceneFirst',False))+len(spoken(l))/10+2*(l.get('emotion') in ['기대','당황','놀람','폭소'])-3*l.get('inner',False)
    explicit={i for i,l in enumerate(lines) if (0,'<breath>') in manual(l,spoken(l))}
    eligible=[i for i,l in enumerate(lines) if not (l.get('pre') or manual(l,spoken(l)) or l.get('_sigh') or l.get('emotion') in ('폭소','억지 미소'))]
    return explicit|set(sorted(eligible,key=priority,reverse=True)[:max(0,round(len(lines)*.4)-len(explicit))])
def small_voice(m,word):
    y,sr=sf.read(extra(m['actor'],word))
    y=trim(y,sr)
    return process(shift(y,sr,m['pitch']),sr,m['db']-1.8,m.get('presenceDb',.75)),sr
def dub(base):
    s=json.loads((base/'script.json').read_text(encoding='utf-8-sig'))
    lines=s['lines']
    sighs=json.loads(sys.argv[2]) if len(sys.argv)>2 else []
    for i,line in enumerate(lines):line['_sigh']=i in sighs
    breaths=breath_lines(s)
    for i,line in enumerate(lines):
        line['_inhale']=i in breaths
        sel,options,m,text,target=choose(s,i,line)
        x,sr=sf.read(CACHE/sel['source'])
        y=trim(x,sr)
        y,events,missed=complete(y,sr,sel,m,text)
        source_size=len(y)
        z=shift(y,sr,m['pitch'],m['rise'],m.get('flat',0),m.get('expand',1),m.get('final',1))
        if s['episode']==3 and i==1 and not (ROOT.parent/'test_out'/'pitch-ab.wav').exists():
            # Isolate pitch only for the demonstration, with identical input and matched level.
            import scipy.signal as sig
            ratio=CAST[line['who']][1]
            old=sig.resample(y,round(len(y)/ratio))
            new=shift(y,sr,12*math.log2(ratio))
            test=ROOT.parent/'test_out'
            test.mkdir(exist_ok=True)
            def match(a): return fade(a*gain(-22-loud(a,sr)),sr)
            sf.write(test/'pitch-ab.wav',np.r_[match(old),np.zeros(round(.6*sr)),match(new)],sr)
        y=process(z,sr,m['db'],m.get('presenceDb',.75))
        if m.get('swell'): y=limit(swell(y,sr,*m['swell']),sr)
        rng=random.Random(sel['seed'])
        offset=int(sr*rng.uniform(.003,.019))
        y=np.pad(y,(offset,int(sr*rng.uniform(.008,.035))))
        # Keep requested vocal ad-libs in the mouth track, separate from on-screen captions.
        words=[text]
        for key in ['pre','post']:
            if not line.get(key):continue
            a,rate=small_voice(m,line[key])
            assert rate==sr
            pause=np.zeros(int(sr*.105))
            if key=='pre':
                y=np.r_[a,pause,y]
                words.insert(0,line[key])
                offset+=len(a)+len(pause)
            else:
                y=np.r_[y,pause,a]
                words.append(line[key])
        for e in events:
            for k in ['start','end']:e[k]=round(e[k]+offset/sr,5)
        line.pop('_sigh');line.pop('_inhale');line.pop('_laugh',None)
        line['text']=clean(line['text'])
        path=base/f'voice-{i+1:02}.wav'
        sf.write(path,y,sr,subtype='PCM_24')
        m['baseSpeed']=m['speed']
        m['speed']=sel['speed']
        line.update(file=path.name,duration=len(y)/sr,spoken=text,mouthText=' '.join(words),
            voiceMood=m,selected=sel['take'],score=sel['score'],target=round(target,3),candidates=options,
            reason='대본 지정' if line.get('take') else '감점 합계 최소 · '+', '.join(k for k,v in sel['penalties'].items() if v<.5),
            tags=events,unconfirmedTags=missed,taggedText=sel['request'],
            inhale=any(e['tag']=='<breath>' and not e['char'] for e in events),sourceSamples=source_size,pitchSamples=len(z))
        print(i+1,sel['take'],sel['score'],round(line['duration'],3),flush=True)
    (base/'takes.json').write_text(json.dumps(lines,ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__': dub(Path(sys.argv[1]))
