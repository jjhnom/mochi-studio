from pathlib import Path
import re
r=Path('output/ep13-acting-reel')
p=(r/'EP13-one-video.txt').read_text(encoding='utf-8-sig')
q=(r/'EP13-one-video-15s.txt').read_text(encoding='utf-8-sig')
rows=re.findall(r'(?m)^([0-9.]+)~([0-9.]+)초 \| (\d\d) (.*)$',p)
short=re.findall(r'(?m)^(\d+)~(\d+)초　(.*?)\.',q)
for group,num,total in [(rows,13,45),(short,5,15)]:
 assert len(group)==num
 end=0
 for a,b,*_ in group:
  assert float(a)==end and float(a)<float(b)
  end=float(b)
 assert end==total
print('verified',len(rows),len(short))
m=Path('output/ep13-payday-v3/EP13-편집표.md').read_text(encoding='utf-8-sig')
cuts={int(i):t for i,t in re.findall(r'(?m)^\|(\d+)\|([0-9.~]+)\|',m)}
targets=[[1],[3],[5,7],[8,10],[12,13],[15,17],[19],[21],[23],[26],[28,29,30],[32],[33]]
ch=['눈빛이 바뀌기 직전부터 귀가 선 뒤까지','입꼬리를 다잡고 엄지가 멈추는 순간','진동에 멈칫 → 카드값 화면 → 고개를 기울여 재확인','기억이 난 눈빛 → 월세 화면 → 어색한 끄덕임','시선을 폰으로 돌리고 귀 하나가 올라오는 동작','기대가 끊김 → 잔액 화면 → 귀와 손이 내려감','폰을 놓은 뒤 빈 문을 배웅하는 시선','왼쪽 귀가 돌아가고 눈동자가 따라가는 순간','“주세요”의 끝과 입을 다문 기대 표정. 기존 문자 컷을 유지할 경우 원본 30.23~30.87초 전후','두 번 계산한 뒤 눈썹이 떨리는 순간','34.33~38.53초 전후. “콩아” 뒤 2.37초 정적 보존','컵을 내밀기 직전부터 콩이가 받지 않는 순간까지','눈이 올라가고 깜빡인 후의 정적']
s='''# EP.13 〈월급이 들어왔다〉 한 편으로 받은 연기 영상 편집표

이 표는 내부 편집용이다. 생성 서비스에는 EP11-choice.mp4와 길이에 맞는 요청문 한 개만 첨부한다. 생성 후 실제 장면 전환과 표정이 멎는 위치를 다시 확인한다. 아래는 요청한 시간이며 실제 원본의 검수 결과는 아니다.

## 기본 45초 영상 한 편

56초 편집본의 인물 연기 19컷에 대응한다. 01 이외의 모찌는 가방을 벗은 상태다. 급여, 카드값, 거래 내역, 메신저, 커피 메뉴와 얼음 컵은 기존 소품 컷을 유지한다. 시작 프레임은 포함하고 끝 프레임은 다음 구간에 포함한다. 숫자는 30fps로 맞춘 뒤의 기준이다.

|새 연기|원본 예정(초)|원본 30fps 구간|기존 본편 컷과 시간(초)|고를 동작|
|---|---|---|---|---|
'''
for (a,b,i,t),ids,h in zip(rows,targets,ch):
 f=' · '.join(f'{j:02d}번 {cuts[j]}' for j in ids)
 s+=f'|{i} {t}|{a}~{b}|{int(float(a)*30)}~{int(float(b)*30)}|{f}|{h}|\n'
assert sum(len(x) for x in targets)==19
s+='''
09와 11의 한국어 입 모양은 기존 녹음 길이에 맞춰 요청했다. [콩이 대사](../ep13-prompt-kit/sync/09.wav)와 [모찌 대사](../ep13-prompt-kit/sync/11.wav)는 대조용이다. 기존 본편 믹스를 쓸 때는 다시 더하지 않는다.

## 15초 제한이 있는 경우

모찌 단독 상반신에서 얻는 다섯 가지 반응이다. 기존 01컷의 출근길을 유지하려면 첫 반응은 급여 알림 뒤에만 쓴다. 나머지 연기는 기존 본편을 유지한다.

|원본 예정(초)|반응|기존 본편 후보|
|---|---|---|
'''
for (a,b,t),c in zip(short,['01','03','05 및 07','17','26']):s+=f'|{a}~{b}|{t}|{c}|\n'
(r/'EP13-편집표.md').write_text(s,encoding='utf8')
