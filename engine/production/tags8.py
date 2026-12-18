import re,json
from pathlib import Path
ROOT=Path(__file__).resolve().parent
CATALOG=json.loads((ROOT/'voice-tags.json').read_text(encoding='utf-8-sig'))
TAG=re.compile('('+'|'.join(re.escape(t) for t in CATALOG['tags'])+')')
def clean(t):
    return ' '.join(TAG.sub('',t).split())
def manual(line,text):
    source=line.get('spoken','') if TAG.search(line.get('spoken','')) else line['text']
    if not TAG.search(source):return []
    def count(s):return len(re.findall(r'[가-힣a-zA-Z0-9]',TAG.sub('',s)))
    tokens=[m.end() for m in re.finditer(r'[가-힣a-zA-Z0-9]',text)]
    ans=[]
    for m in TAG.finditer(source):
        pos=round(count(source[:m.start()])*len(tokens)/max(1,count(source)))
        at=0 if pos==0 else len(text) if pos==len(tokens) else tokens[pos-1]
        while at<len(text) and text[at] in ' .,…!?':at+=1
        ans.append((at,m[0]))
    return ans
def inside(text):
    points=[m.end() for m in re.finditer(r'[,\.!?…]+',text) if text[m.end():].strip()]
    points=points or [m.end() for m in re.finditer(' ',text)]
    return min(points,key=lambda n:abs(n-len(text)/2),default=len(text)//2)
def variants(line,text,dialogue=False):
    direct=manual(line,text)
    if direct:return [direct]*3
    start=[(0,'<breath>')] if line.get('_inhale') else []
    emotion=line.get('emotion')
    effect='<sigh>' if line.get('_sigh') else '<laugh>' if emotion in ('폭소','억지 미소') else None
    if dialogue and line.get('_sigh'):
        return [[(0, '<sigh>')]] * 3
    if dialogue and emotion != '폭소' and not line.get('_laugh'):
        # Keep a clean reading available even when the scene suggests a breath.
        allow_breath = not line.get('inner') and not line.get('pre') and len(text) >= 15
        return [[], start if allow_breath else [], []]
    mid=inside(text)
    if effect is None and line.get('_laugh'):
        # V8.1 resigned-laugh candidates: plain take stays in the pool for the scorer.
        return [start,[(len(text),'<laugh>')],[(mid,'<laugh>')],[(0,'<laugh>')]]
    if effect:
        return [[(0,effect)],[(mid,effect)],[(0,effect)]+([(mid,'<breath>')] if len(text)>18 else []),[(len(text),effect)]]+([[(0,effect),(0,effect)]] if effect=='<sigh>' else [])
    if len(text)>18:
        return [start,[(mid,'<breath>')],start]
    return [start,start,start]
def inline(text,marks):
    for i,tag in reversed(marks):text=text[:i]+' '+tag+' '+text[i:]
    return ' '.join(text.split())
