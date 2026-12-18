import os, json, hashlib, re, math, random
from pathlib import Path
os.environ['HF_HUB_OFFLINE']='1'
import numpy as np
import soundfile as sf
ROOT=Path(__file__).resolve().parent
CACHE=ROOT.parent.parent/'cache'/'voice'
MOODS=json.loads((ROOT/'voice-moods.json').read_text(encoding='utf-8-sig'))
TONES={k:v for k,v in json.loads((ROOT/'voice-tones.json').read_text(encoding='utf-8-sig')).items() if not k.startswith('_')}
TIRED={'직장인 현타','절망','야근 피로'}
ACTING=json.loads((ROOT/'voice-acting.json').read_text(encoding='utf-8-sig'))
def acting_group(e):
    return 'panic' if e in ('당황','놀람') else 'tired' if e in TIRED else 'boss' if e in ('부장님 등장','서류') else 'bright' if e in ('기대','행복','짜증','폭소','억지 미소') else '기본'
def group(e):
    return 'tired' if e in TIRED else 'panic' if e in ('당황','놀람') else e or '기본'
def tone(s,i):
    # V8.1: explicit tone first, then content rules for tired lines.
    l=s['lines'][i]
    if l.get('tone'):
        if l['tone'] not in TONES: raise ValueError('tone '+l['tone'])
        return l['tone']
    if l.get('emotion') not in TIRED: return None
    text=clean(l.get('spoken') or l['text']).replace('/',' ').strip()
    if '설마' in text and text.endswith('?'): return '불길'
    if text.endswith('?'): return '의문'
    if clean(l['text']).startswith(('…','...')):
        if len(re.findall('[가-힣]',text))<=6: return '멍'
    if i==len(s['lines'])-1 and l.get('inner'): return '체념웃음'
    return None
def run(s,i):
    # Position inside a run of consecutive lines in the same mood group (0 = first).
    k=0
    g=group(s['lines'][i].get('emotion'))
    while i-k-1>=0 and group(s['lines'][i-k-1].get('emotion'))==g: k+=1
    return k
CAST={'모찌':('F1',1.035,.91),'부장':('M2',.969,.865),'콩이':('F2',1.077,.895),'상무':('M5',.944,.74),'단비':('F4',1.0,.95),'박 과장':('M3',1.0,.93)}
def hashed(*args):
    return hashlib.sha256(repr(args).encode()).hexdigest()
def number(m):
    s=m.group()
    if s=='0': return '영'
    if len(s)>12 or s.startswith('0'): return ''.join('영일이삼사오육칠팔구'[int(c)] for c in s)
    words=[]
    for i,unit in enumerate(['','만','억']):
        v=int(s)//10000**i%10000
        if not v: continue
        word=''
        for j,d in enumerate(map(int,str(v)[::-1])):
            if d: word=('' if d==1 and j else '영일이삼사오육칠팔구'[d])+['','십','백','천'][j]+word
        words.insert(0,('' if word=='일' and i==1 else word)+unit)
    return ' '.join(words)
from tags8 import clean,variants,inline
def spoken(line):
    line={**line,'text':clean(line['text'])}
    if line.get('spoken'):line['spoken']=clean(line['spoken'])
    if line.get('spoken'): return line['spoken']
    text=line['text'].translate(str.maketrans('/',' ','{}[]<>《》『』【】')).replace('…','...')
    units={'km':'킬로미터','cm':'센티미터','m':'미터','kg':'킬로그램','℃':'도','%':'퍼센트'}
    text=re.sub(r'(?<=\d)\s*(km|cm|m|kg|℃|%)(?![a-z])',lambda m:' '+units[m[1].lower()],text,flags=re.I)
    text=re.sub(r'\d+',number,text)
    letters='에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 지'.split()
    text=re.sub('[A-Za-z]+',lambda m:{'BUS':'버스','AI':'에이아이','OK':'오케이','CEO':'씨이오'}.get(m[0].upper(),''.join(letters[ord(c)-65] for c in m[0].upper())),text)
    if len(text)>34:
        text=re.sub(r'(.{12,25}?(?:는데|지만|하고|니까|면서|해서|고)) +',r'\1, ',text)
    return ' '.join(text.split())
def dialogue_voice(line, script=None):
    if line['who'] != '모찌':
        return False
    mode = line.get('mochiVoice', (script or {}).get('mochiVoice', 'dialogue'))
    if mode not in ('dialogue', 'classic'):
        raise ValueError('mochiVoice: dialogue 또는 classic')
    return mode == 'dialogue'

def style(line,seed,s=None,i=None):
    name,ratio,speed=CAST[line['who']]
    m=dict(MOODS.get(line.get('emotion'),MOODS['기본']))
    rng=random.Random(seed)
    jitter=rng.uniform(.97,1.03)
    extra={}
    t=tone(s,i) if s is not None else None
    if t:
        tv=TONES[t]
        m['speed']*=tv.get('speed',1);m['pitch']+=tv.get('pitch',0);m['db']+=tv.get('db',0);m['rise']=tv.get('rise',m['rise'])
        extra={k:tv[k] for k in ('flat','swell','laugh') if k in tv}
        extra['tone']=t
    elif s is not None:
        k=run(s,i)
        if k:
            # Same mood group continues: drift instead of repeating identical values.
            if group(line.get('emotion'))=='tired':
                m['speed']*=1-.035*k;m['db']-=.7*k
                m['rise']=-.9 if k%2 else m['rise']
            else:
                m['speed']*=(1.045 if k%2 else .965);m['db']+=(.6 if k%2 else -.5);m['pitch']+=(.3 if k%2 else -.25)
            extra['drift']=k
    # V8.2: conversational tempo, wider melody, lengthened final syllable.
    a=dict(ACTING['groups'][acting_group(line.get('emotion'))])
    if t and t in ACTING['tones']:
        tv=ACTING['tones'][t]
        a['speed']*=tv.get('speed',1)  # tone tempo scales the group tempo
        a.update({k:v for k,v in tv.items() if k!='speed'})
    text=clean(line.get('spoken') or line['text']).strip()
    if text.endswith('?') and a.get('final',1)<ACTING['question_final']: a['final']=ACTING['question_final']
    c=ACTING.get('cast',{}).get(line['who'],{})
    a['speed']*=c.get('speed',1);a['final']=max(a['final'],c.get('final',1));a['expand']=a.get('expand',1)*c.get('expand',1)
    if dialogue_voice(line, s):
        # Keep the relative mood tempo, but limit its effect on short Korean lines.
        tempo = speed * m['speed'] * a['speed']
        neutral = speed * MOODS['기본']['speed'] * ACTING['groups']['기본']['speed']
        speed = max(1.08, min(1.12, 1.10 + (tempo - neutral) * .15))
        extra['mochiVoice'] = 'dialogue'
        extra['presenceDb'] = -2.0
        a['expand'] = 1 + (a['expand'] - 1) * .25
        if not t:
            m['pitch'] *= .5
            a['final'] = 1 + (a['final'] - 1) * .3
            if 'pitch' not in line and text.rstrip(' )】》」”’').endswith(('.', '…', '。')):
                m['rise'] = 0
                extra['softEnding'] = True
    else:
        speed = speed * m['speed'] * a['speed'] * jitter
    speed=float(line.get('speed',speed))
    speed=min(speed,1.9)
    extra['expand']=1.0 if 'pitch' in line else a['expand']
    extra['final']=a['final']
    pitch=float(line.get('pitch',12*math.log2(ratio)+m['pitch']*rng.uniform(.97,1.03)))
    if not (.5<=speed<=2 and -6<=pitch<=6): raise ValueError('speed 0.5..2, pitch -6..6')
    return dict(actor=name,speed=round(speed,5),pitch=round(pitch,4),db=round(m['db']+(MOODS['속마음']['db'] if line.get('inner') else 0),3),rise=0 if 'pitch' in line else m['rise'],**extra)
tts=None
def raw(actor,text,speed,steps,seed,chunk_length=None):
    global tts
    CACHE.mkdir(exist_ok=True,parents=True)
    key = ('supertonic-3-ko',actor,text,speed,steps,seed)
    if chunk_length and len(text) >= chunk_length:
        key += (chunk_length,)
    path=CACHE/(hashed(*key)[:24]+'.wav')
    if not path.exists():
        if tts is None:
            from supertonic import TTS
            tts=TTS(model='supertonic-3',auto_download=False,intra_op_num_threads=4)
        np.random.seed(seed)
        x,_=tts.synthesize(text=text,voice_style=tts.get_voice_style(voice_name=actor),lang='ko',
                           speed=speed,total_steps=steps,max_chunk_length=chunk_length)
        tmp=path.with_suffix('.'+str(os.getpid())+'.wav')
        sf.write(tmp,x.ravel(),tts.sample_rate,subtype='FLOAT')
        tmp.replace(path)
    return path
def candidates(s,i,l):
    text=spoken(l)
    seed=int(hashed(s.get('seed',71),i,text,l['who'])[:8],16)
    m=style(l,seed,s,i)
    if m.get('laugh'): l['_laugh']=True
    take=l.get('take') or 1
    if not isinstance(take,int) or not 1<=take<=5: raise ValueError('take 1..5')
    dialogue = m.get('mochiVoice') == 'dialogue'
    plans=variants(l,text,dialogue=dialogue)
    for j in range(max(len(plans),take)):
        marks=plans[j%len(plans)]
        if dialogue:
            speed = m['speed'] if 'speed' in l else [m['speed'], 1.08, 1.12, 1.10, 1.10][j]
            steps = 15
        else:
            speed = m['speed'] * (1 if 'speed' in l else [1,.963,1.037,.98,1.02][j])
            steps = 14 if marks else [14,18,12,16,20][j]
        speed=round(min(1.95,max(.72,speed)),5)
        noise=(seed+7919*j)%2**32
        request=inline(text,marks)
        path=raw(m['actor'],request,speed,steps,noise,chunk_length=80 if dialogue else None)
        yield dict(take=j+1,seed=noise,steps=steps,speed=speed,source=path.name,request=request,marks=marks),m,text
def extra(actor,text):
    return raw(actor,text,1.02,15,int(hashed(actor,text)[:8],16))
if __name__=='__main__':
    for name in ['ep03','ep02']:
        s=json.loads((ROOT.parent.parent/'episodes'/(name+'.json')).read_text(encoding='utf-8-sig'))
        for i,l in enumerate(s['lines']):
            print(name,i+1,[round(sf.info(CACHE/v['source']).duration,2) for v,m,t in candidates(s,i,l)],flush=True)
    for actor,_,_ in CAST.values():
        for t in ['흡.','하아…']: extra(actor,t)
