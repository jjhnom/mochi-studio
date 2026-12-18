from dub import choose,style,spoken,breath_lines,CACHE,ROOT
import numpy as np, soundfile as sf,json
from dsp8 import shift,process
s=json.loads((ROOT.parent.parent/'episodes'/'ep03.json').read_text(encoding='utf-8-sig'))
l=s['lines'][1]
a,options,m,text,_=choose(s,1,l)
paths=[CACHE/c['source'] for c in options]
times=[p.stat().st_mtime_ns for p in paths]
b=choose(s,1,l)[0]
assert a==b and times==[p.stat().st_mtime_ns for p in paths]
assert choose(s,1,dict(l,take=2))[0]['take']==2
assert len(options)==3 and len(set(c['seed'] for c in options))==3
x,sr=sf.read(CACHE/a['source'])
for steps in [.6,-.5,1.3]:
    y=shift(x,sr,steps)
    assert abs(len(y)/len(x)-1)<.01
    assert np.max(np.abs(process(y,sr,0)))<=10**(-1/20)+1e-6
normal=style(dict(l,emotion='기본'),7)
fast=style(l,7)
slow=style(dict(l,emotion='절망'),7)
for k in ['speed','pitch','db']:assert fast[k]>normal[k]>slow[k]
forced=style(dict(l,pitch=-.6,speed=.87),7)
assert forced['pitch']==-.6 and forced['speed']==.87
assert spoken(dict(text='273 BUS 120 m'))=='이백칠십삼 버스 백이십 미터'
assert spoken(dict(text='273',spoken='이칠삼'))=='이칠삼'
assert .3<=len(breath_lines(s))/len(s['lines'])<=.5
print('PASS V8 PSOLA, peak, cached seeded takes, override, mood, pronunciation and breaths')

from tags8 import manual,variants,inline
ex={'text':'저기… <breath> 저 말고요.'}
assert spoken(ex)=='저기... 저 말고요.'
assert inline(spoken(ex),manual(ex,spoken(ex)))=='저기... <breath> 저 말고요.'
long='제발, 다음 주 월요일에 연차 써도 될까요?'
assert [(3,'<breath>')] in variants({'text':long},long)
assert all(any(tag==wanted for _,tag in plan) for opts,wanted in [({'_sigh':True},'<sigh>'),({'emotion':'폭소'},'<laugh>'),({'emotion':'억지 미소'},'<laugh>')] for plan in variants(dict(opts,text=long),long))

import parselmouth as pm
def spread(y):
    f=pm.Sound(y,sampling_frequency=sr).to_pitch(.01,72,550).selected_array['frequency'];f=12*np.log2(f[f>0])
    return np.percentile(f,85)-np.percentile(f,15)
wide=shift(x,sr,0,expand=1.35)
assert abs(len(wide)-len(x))<=1 and spread(wide)>spread(x)*1.15
longer=shift(x,sr,0,final=1.3)
assert .02<len(longer)/sr-len(x)/sr<.12
acted=style(l,7)
assert acted['expand']>1 and acted['speed']>style(dict(l,emotion='절망'),7)['speed']
print('PASS V8.2 tempo, melody range and final lengthening')

boss=style({'who':'상무','text':'라떼는 말이야.','emotion':'기대'},7)
assert boss['actor']=='M5' and boss['final']>=1.4 and boss['speed']<style({'who':'모찌','text':'라떼는 말이야.','emotion':'기대'},7)['speed']
assert spoken({'who':'상무','text':'《라떼》는 말이야'})=='라떼는 말이야'
print('PASS 상무 voice, drawl and caption markup in speech')

dan=style({'who':'단비','text':'이거 제 업무인가요?','emotion':'기대'},7)
mo=style({'who':'모찌','text':'이거 제 업무인가요?','emotion':'기대'},7)
assert dan['actor']=='F4' and dan['expand']<mo['expand'] and dan['speed']>mo['speed']*.98
assert spoken({'who':'단비','text':'『넵』, 먼저 갑니다'})=='넵, 먼저 갑니다'
print('PASS 단비 voice is flat and quick, caption markup stripped from speech')

fox=style({'who':'박 과장','text':'제가 밤새 만들었죠.','emotion':'기대'},7)
assert fox['actor']=='M3' and fox['expand']>mo['expand']
assert spoken({'who':'박 과장','text':'【부장님~】 멋지세요'})=='부장님~ 멋지세요'
print('PASS 박 과장 voice has a wide, smarmy melody')

# F1 dialogue must not alter other actors, a manual reading or a directed question.
assert all(1.08 <= c['speed'] <= 1.12 and c['steps'] == 15 for c in options)
assert fast['presenceDb'] == -2 and normal['speed'] == 1.10
statement = {'who':'모찌','text':'저도 갈게요.','emotion':'기대'}
assert style(statement,7)['softEnding'] and style(statement,7)['rise'] == 0
assert style(dict(statement,text='저도 갈까요?'),7)['rise'] > 0
assert not style(dict(statement,pitch=0),7).get('softEnding')
classic = style(dict(statement,mochiVoice='classic'),7)
assert classic['expand'] == 1.3 and classic['rise'] == 1.1
bear = dict(statement,who='부장')
assert style(bear,7) == style(dict(bear,mochiVoice='classic'),7)
assert variants(ex,spoken(ex),dialogue=True) == [manual(ex,spoken(ex))]*3
assert variants({'text':long,'_inhale':True},long,dialogue=True) == [[],[(0,'<breath>')],[]]
assert not any(variants(dict(statement,emotion='억지 미소'),statement['text'],dialogue=True))
assert variants(dict(statement,_sigh=True),statement['text'],dialogue=True) == [[(0,'<sigh>')]]*3
print('PASS F1 dialogue speed, steps, mood, manual tags and classic voice')
