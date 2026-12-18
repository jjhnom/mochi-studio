from voice8 import ROOT,raw,sf,np,json
from dsp8 import trim,score,fade
import time
T=ROOT.parent/'test_out'/'tag-tests'
T.mkdir(exist_ok=True,parents=True)
names=['breath','sigh','laugh','surprise','scream','throatclear','sad','angry','cough','yawn']
def test():
    data={}
    for actor in ['F1','M2','F2']:
        samples=[]
        for tag in ['base']+names:
            text=('' if tag=='base' else '<'+tag+'> ')+'잠깐만요.'
            p=raw(actor,text,1.,14,771)
            x,s=sf.read(p)
            y=trim(x,s)
            if tag=='base': base=len(y)
            data.setdefault(tag,{})[actor]=dict(wav=p.name,deltaMs=round((len(y)-base)*1000/s))
            samples.extend([fade(y,s),np.zeros(int(.28*s))])
            sf.write(T/(actor+'.wav'),np.concatenate(samples),s)
            (T/'probes.json').write_text(json.dumps(data,indent=2),encoding='utf8')
            print(actor,tag,round(len(y)/s,3),flush=True)
        long=[]
        for tag in names[:3]:
            path=raw(actor,'<'+tag+'> 잠시만요! 저도 탈게요!',.97,14,812)
            x,s=sf.read(path)
            long.extend([trim(x,s),np.zeros(int(.3*s))])
        sf.write(T/(actor+'-long.wav'),np.concatenate(long),s)
        bench=[]
        for steps in [14,20,24]:
            text='<breath> 잠시만요! 저도 탈게요!'
            t=time.perf_counter()
            path=raw(actor,text,.97,steps,812)
            elapsed=time.perf_counter()-t
            x,s=sf.read(path)
            bench.extend([trim(x,s),np.zeros(int(.35*s))])
            row=dict(actor=actor,steps=steps,seconds=round(elapsed,3),file=path.name,score=score(x,s,text,2.23)['score'])
            if elapsed>.05:
                with (T/'times.jsonl').open('a',encoding='utf8') as f:f.write(json.dumps(row)+'\n')
            sf.write(T/(actor+'-steps.wav'),np.concatenate(bench),s)
if __name__=='__main__':test()
