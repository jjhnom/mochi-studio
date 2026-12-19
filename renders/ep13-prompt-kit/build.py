from pathlib import Path
import re,json,html,zipfile,math
import numpy as np, soundfile as sf
from PIL import Image
out=Path('../../output/ep13-prompt-kit')
ep=json.loads(Path('../../episodes/ep13-payday.json').read_text(encoding='utf-8-sig'))
lines=ep['lines']
assert ep==json.loads(Path('../ep13-payday/script.json').read_text(encoding='utf-8-sig'))
timing=Path('../ep13-payday/score.py').read_text(encoding='utf-8-sig')
starts=json.loads(re.search('(?m)^starts=(.+)',timing)[1])
edit=Path('../../output/ep13-payday-v3/EP13-편집표.md').read_text(encoding='utf-8-sig')
cut={int(a):(b,c) for a,b,c in re.findall(r'(?m)^\|(\d\d)\|([.0-9~]+)\|([^|]+)\|',edit)}
assert len(cut)==33
refs={
'R1':'출근길 전신 · 주황색 폰과 가방','R2':'사무실 모찌 · 눈과 앞발','R3':'사무실 모찌 · 처진 귀와 반쯤 감긴 눈','R4':'콩이 · 얼굴과 하늘색 상의','R5':'EP.11 본편 · 휴대폰을 보는 눈매','R6':'둘의 키 차이 · 왼쪽 콩이, 오른쪽 모찌','R7':'정수기 · 두 컵과 두 사람의 위치'}
for x in ['EN','KO']:(out/'prompts'/x).mkdir(exist_ok=True)
(out/'sync').mkdir(exist_ok=True)
voices={}
for i,l in enumerate(lines,1):
 a,sr=sf.read(f'../ep13-payday/voice-{i:02d}.wav',always_2d=True)
 voices[i]=(a.mean(axis=1),sr)
for key,start,inds in [('09',971,[12,13,14]),('11',1315,[17,18])]:
 sr=voices[inds[0]][1]; track=np.zeros(sr*5)
 for n in inds:
  x,r=voices[n];assert r==sr
  k=round((starts[n-1]-start)/30*sr)
  assert k>=0 and k+len(x)<=len(track)
  if n in (12,13,14):
   gain=.20 if n==12 else .01
   x=x*np.interp(np.arange(len(x))/sr,[0,.283,.345],[gain,gain,1])
  track[k:k+len(x)]=x
  print(key,n,round(k/sr,3),round((k+len(x))/sr,3))
 sf.write(out/f'sync/{key}.wav',track,sr)
shots=[]
def add(title,cuts,nums,ref,tag,editNote,ko,en):
 shots.append(dict(id=f'{len(shots)+1:02d}',title=title,cuts=cuts,nums=nums,ref=ref.split(),tag=tag,note=editNote,ko=ko,en=en))
add('월급이 들어왔다',[1],[1],'R1 R5','출근길',
'0.00초부터 보이는 알림은 편집에서 추가. 눈빛이 밝아지는 1.67초를 골라 급여 화면으로 자른다.',
'가게 불빛이 흐려진 아침 출근길. 노란 가방을 멘 모찌가 주황색 휴대폰을 양 앞발로 받쳐 들고 걷는다. 눈높이 전신, 카메라는 걸음에 맞춰 천천히 뒤로 이동한다. 0~0.6초에는 무심하게 한 걸음. 0.6초에 폰이 한 번 미세하게 떨리면 눈동자가 먼저 아래로 움직이고, 다음 발을 딛는 순간 걸음이 잦아든다. 1.5초까지 눈이 둥글게 밝아지고 양쪽 귀가 약간의 시차를 두고 선다. 2~4초에는 입을 다문 채 작은 미소를 머금고 폰을 가슴 쪽으로 조금 당긴다. 마지막 1초 동안 가방끈과 귀 끝의 흔들림이 가라앉는다. 신발이 바닥을 딛는 순간은 또렷하게.',
'Eye-level full-body tracking shot on a morning street with soft shop lights. Wearing her yellow backpack, Mochi walks with one orange phone cradled in both paws. Track gently backward with her. At 0.6s the phone gives one tiny pulse. Her eyes drop first. On the next planted step she slows. By 1.5s her eyes brighten and her ears perk a fraction apart. From 2 to 4s a small closed smile grows as she draws the phone slightly closer. Let her straps and ear tips settle for the final second. Keep each foot planted during contact.')
add('이번 달은 아껴 써야지',[3],[2,3],'R2 R1','결심',
'급여 화면을 사이에 두고 사무실로 넘어간다. 1.67초의 결심 표정 뒤에 적금 입력 컷을 붙인다.',
'책상 맞은편에서 보는 정면 상반신. 휴대폰을 읽으며 수줍은 미소를 짓다가 0.8초부터 입꼬리를 다잡는다. 1.4초에 눈을 가늘게 뜨고 고개를 딱 한 번 작게 끄덕인다. 귀 끝만 뒤늦게 앞으로 숙여졌다 돌아온다. 2.5초부터 한쪽 엄지를 폰 위로 옮겨 누르기 직전 멈춘다. 마지막 1초는 이 결심을 유지한다.',
'Frontal medium shot across the desk. Mochi reads with a private smile. At 0.8s she presses her lips together. At 1.4s her eyes narrow with resolve and she gives one very small nod. Just the ear tips follow and rebound. At 2.5s a thumb shifts above the screen and pauses just short of tapping. Hold her resolve through the last second.')
add('카드값을 다시 읽다',[5,7],[4],'R2 R1','출금 확인',
'05컷에는 멈칫하는 1.07초, 07컷에는 다시 읽는 1.53초를 쓴다. 중간에 카드값 138만 원 소품 화면을 넣는다.',
'눈높이의 살짝 비스듬한 상반신. 두 앞발로 휴대폰을 세워 들고 한쪽 엄지를 띄운 채 시작한다. 0.6초에 진동이 한 번 오자 엄지가 딱 멈춘다. 미소가 반 박자 더 남아 있다가 사라진다. 1.5~2초에는 눈만 커진다. 2.2초부터 폰을 살짝 시계 방향으로 기울이고 고개는 반대로 기울인다. 한쪽 눈을 좁혀 같은 줄을 왼쪽에서 오른쪽으로 한 번 더 읽는다. 4초부터 두 앞발이 멈추고 한쪽 귀 끝만 뒤늦게 접힌다. 얼굴은 계속 보인다.',
'Medium close three-quarter view at eye level. Both paws hold the phone upright, one thumb hovering. At 0.6s a single vibration stops the thumb midair. Her smile lingers half a beat, then fades. From 1.5 to 2s only her eyes widen. At 2.2s she tilts the phone slightly clockwise and her head the other way. One eyelid narrows as her gaze retraces the same line left to right. By 4s both paws are still. One ear tip folds a beat later. Keep her face clear of the phone.')
add('지난달의 나를 떠올리다',[8,10],[5,6],'R2 R3','민망함',
'앞부분 1.43초는 지난달 결제 회상, 뒤 2.17초는 월세를 납득하는 반응. 가운데 월세 화면을 넣는다.',
'가슴 위 고정 구도. 폰을 보던 모찌의 눈동자만 0.6초에 왼쪽 위로 움직인다. 기억났다는 듯 한쪽 눈썹이 올라가고 1.4초에 눈을 천천히 감았다 뜬다. 2초에 시선이 폰으로 돌아온다. 2.5초부터 어색하게 입꼬리 한쪽만 올리고 고개를 겨우 한 번 끄덕인다. 4.3초부터 민망한 표정을 그대로 둔다.',
'Locked chest-up framing. At 0.6s only her eyes leave the phone and glance up-left. One brow lifts in recognition. She gives a slow blink at 1.4s. Her gaze comes back to the phone at 2s. From 2.5s one corner of her mouth pulls into an awkward smile and she manages one reluctant nod. Rest in that embarrassed expression from 4.3s.')
add('보험료 뒤에 남은 작은 희망',[12,13],[7,8],'R3 R2','희망',
'보험료 다음의 1.67초와 운동화 화면 직전의 1.03초가 이어진다. 힘이 돌아오는 순간을 중심으로 2.70초를 고른다.',
'책상 건너편의 살짝 높은 상반신 구도. 폰을 책상 가까이 내린 모찌가 축 처진 귀로 시작한다. 0.7초에 모니터 쪽으로 시선이 잠깐 떠났다가 1.7초에 폰으로 돌아온다. 2.2초에 무언가 살 수 있다는 생각이 든다. 한쪽 귀만 쫑긋 서고 눈동자에 빛이 돌아온다. 3.3초부터 폰을 조금 들어 올리며 미소를 참는다. 운동화는 화면 밖에 둔다.',
'Medium shot from just above desk height. Mochi holds the phone low, ears heavy. At 0.7s she glances toward an unseen monitor. At 1.7s her eyes return to the phone. A possibility dawns at 2.2s. One ear lifts first and a glint returns to her eyes. From 3.3s she raises the phone slightly and suppresses a hopeful smile. Keep the item she wants off camera.')
add('통신비가 빠지고 남은 3,200원',[15,17],[9,10],'R2 R3','맥 빠짐',
'앞 1.53초는 기대가 끊기는 순간, 뒤 1.40초는 귀와 손이 내려가는 순간을 쓴다. 두 반응 사이에 잔액을 크게 보여 준다.',
'정면 상반신 고정. 양 앞발로 든 폰을 보며 살짝 웃는다. 0.7초에 진동 한 번. 누르려던 엄지가 멈추고 눈동자가 아래쪽으로 짧게 이동한다. 1.5초부터 억지로 남아 있던 미소가 사라진다. 2.2초에 한 번 천천히 눈을 감았다 뜬다. 2.8~4초에는 어깨가 먼저 내려가고, 이어서 두 손과 폰이 내려가며 한쪽씩 귀 끝이 앞으로 접힌다. 마지막 1초는 반쯤 감긴 눈으로 멍하니 폰을 본다. 눈물 없이 절제한다.',
'Locked frontal medium shot. A faint hopeful smile as she holds the phone in both paws. One small vibration at 0.7s stops her hovering thumb. Her pupils dart down. At 1.5s the last trace of the smile disappears. One slow blink at 2.2s. From 2.8 to 4s her shoulders sink, then the paws lower the phone and the ear tips fold forward one after the other. Hold a half-lidded stare at the phone for the last second. Underplay it, with dry eyes.')
add('월급이 먼저 퇴근했다',[19],[11],'R3 R2','무표정',
'거래 내역 뒤에 2.60초를 쓴다. 월급이 나갔다는 듯 눈으로 빈 출구를 따라가는 동작이 핵심이다.',
'옆으로 빈 공간을 둔 허리 위 구도. 모찌가 휴대폰을 책상 위에 화면이 아래로 향하게 내려놓고 앞발을 뗀다. 1.2초에 눈동자가 오른쪽 출입문 쪽으로 먼저 움직인다. 고개가 조금 늦게 따라간다. 2~4초에는 보이지 않는 누군가 퇴근하는 것처럼 빈 문을 가만히 배웅한다. 한 번 느리게 깜빡이고 귀 끝만 축 처진다. 아무도 지나가지 않는다.',
'Waist-up with room to screen-right. Mochi sets the orange phone face down on the desk and releases it. At 1.2s her eyes shift toward the empty office exit on screen-right. Her head follows late. From 2 to 4s she silently sees off an imaginary departing coworker. One slow blink, then her ear tips wilt. The exit remains empty and the phone stays on the desk.')
add('콩이가 불렀다',[21],[12,13],'R3 R2','듣는 연기',
'메신저 화면 사이에 0.87초만 쓴다. 왼쪽 귀가 반응하는 순간부터 자른다. 콩이의 말은 화면 밖에서 들린다.',
'정면 상반신. 책상에 엎어 둔 주황색 휴대폰 옆에 두 앞발을 내려놓는다. 오른쪽을 멍하게 바라보다 0.9초에 화면 왼쪽에서 누가 부른 듯 왼쪽에 보이는 귀만 먼저 돌아간다. 1.1초에 눈동자, 1.35초에 고개가 차례로 왼쪽을 향한다. 1.7초에는 자신보다 조금 낮은 상대를 바라본다. 2초부터 예의상 눈썹을 들고 기다린다. 입은 끝까지 닫는다.',
'Frontal medium shot. Both paws rest by the orange phone lying face down. She stares absentmindedly to screen-right. At 0.9s the ear nearest screen-left turns toward an unheard call. Her eyes follow at 1.1s, then the head at 1.35s. By 1.7s she is looking screen-left just below her eye level. From 2s she raises her brows politely and waits. She only listens.')
add('콩이의 커피 부탁',[23],[12,13,14],'R4 R6','콩이 대사',
'메신저를 유지하면 생성 영상 4.23~4.87초의 기대 표정을 쓴다. 길게 쓰려면 32.70초부터 콩이의 세 대사에 맞추고 중간에 모찌의 21컷을 끼운다.',
'사무실 책상 옆에 선 콩이만 가슴 위로 담는다. 화면 오른쪽 위의 모찌를 바라본다. 0.33초에 숨을 들이쉬고 0.64~1.42초에 “모찌 언니!” 하며 앞발 하나를 살짝 든다. 1.98~3.17초에 “오늘 월급날이잖아요!” 하며 두 앞발을 가슴 앞에 모은다. 3.74~4.62초에 “커피 사 주세요!” 하고 살짝 앞으로 기댄다. 입을 닫고 대답을 기다린다. 쉬는 동안 입을 움직이지 않는다.',
'Chest-up on Kongi alone beside the desk, looking up toward Mochi off camera on screen-right. Take a tiny breath at 0.33s. At 0.64–1.42s lift one paw slightly for “모찌 언니!” At 1.98–3.17s clasp both paws at chest height for “오늘 월급날이잖아요!” At 3.74–4.62s lean forward a little for “커피 사 주세요!” Close the mouth and wait hopefully. Use small Korean speech shapes only in those intervals.')
add('딱 200원이 모자라다',[26],[15,16],'R3 R2','암산',
'메뉴와 합계를 본 직후 2.46초. 눈동자가 왕복하고 콩이에게 시선을 들기 직전에 멈추는 지점을 남긴다.',
'눈높이 정면 근접. 메뉴를 다시 보느라 휴대폰을 양손으로 들고 있다. 0.7초에 왼쪽 아래, 1.1초에 오른쪽 아래를 본다. 1.7초에 같은 두 곳을 조금 더 빠르게 한 번만 다시 본다. 2.5초에 한쪽 눈썹이 미세하게 떨린 뒤 표정이 굳는다. 3.3초부터 화면 왼쪽의 동료를 쳐다보려다 눈만 중간에 멎는다. 귀는 처진 채로 둔다.',
'Eye-level close-up. The phone is back in both paws below her chin. Her gaze moves down-left at 0.7s and down-right at 1.1s. At 1.7s check those same two spots once more, slightly faster. One brow twitches at 2.5s as the arithmetic lands. At 3.3s she starts to glance at her coworker on screen-left, then her eyes stop halfway. Her ears stay limp. Hold the uncomfortable silence.')
add('콩아. … 얼음물은 어때?',[28,29,30],[17,18],'R2 R3','모찌 대사',
'생성 영상 0.33~4.53초를 한 호흡으로 쓴다. 입을 다문 중간 2.37초를 보존한다. 필요하면 그 안에서 정수기로 시선이 가는 순간만 확대한다.',
'모찌 상반신 고정. 폰을 프레임 아래로 내리고 화면 왼쪽의 콩이를 본다. 0.53~1.03초에 조심스럽게 “콩아.”라고 작게 입을 움직인다. 입을 닫고 침묵한다. 1.8초에 두 눈만 콩이 너머 왼쪽 위 정수기로 향한다. 2.6초에 한쪽 귀가 올라오고 시선이 다시 콩이에게 돌아온다. 3.40~4.49초에 태연하게 “얼음물은 어때?”라고 입을 움직인다. 입을 다물고 붙임성 좋은 미소로 대답을 기다린다. 중간에는 절대 입을 움직이지 않는다.',
'Locked medium close-up on Mochi. Lower the phone out of view. Look toward Kongi just off screen-left. Make a small tentative Korean mouth movement for “콩아.” at 0.53–1.03s. Lips close completely. During the long pause, at 1.8s only her eyes glance up-left past Kongi toward the water cooler. At 2.6s one ear perks and her eyes return to Kongi. With an earnest face articulate “얼음물은 어때?” at 3.40–4.49s. Close the lips and wait with a polite smile. Keep the entire gap silent and still at the mouth.')
add('정수기 앞의 두 사람',[32],[],'R7 R6','반전 투샷',
'두 컵을 내려다보는 소품 컷 직후 약 3.03초. 직접 건네기 전까지만 보여 줘 양쪽 손과 컵이 겹치지 않게 한다.',
'정수기 앞 전신 투샷. 작은 콩이는 왼쪽, 모찌는 오른쪽. 모찌가 흰 종이컵 두 개를 한 손에 하나씩 가슴 높이로 든 상태로 시작한다. 컵 입구에 얼음이 살짝 보인다. 0.9초에 콩이 쪽 컵 하나만 콩이 앞으로 조금 내민다. 다른 컵은 몸 가까이에 고정한다. 2초에 콩이의 시선이 모찌 얼굴에서 컵으로 떨어진다. 콩이는 빈 두 앞발을 계속 모으고 있다. 3~5초에는 두 사람 모두 멈추고 모찌만 웃는다. 컵은 수직으로, 두 개 모두 끝까지 모찌 손에 남는다.',
'Full-body two-shot at the water cooler. Smaller Kongi stands left and Mochi right. Mochi holds two white paper cups at chest height, one in each paw, a hint of ice at each rim. At 0.9s extend only the cup nearest Kongi a few centimeters. Keep the other close to her chest. At 2s Kongi looks from Mochi to the offered cup. Kongi keeps both empty paws clasped. From 3 to 5s hold the awkward tableau. Only Mochi smiles. Both cups remain upright in Mochi’s paws for the whole shot.')
add('콩이가 말을 잃었다',[33],[],'R4 R7','마지막 정적',
'마지막 1.17초는 시선이 올라간 뒤 한 번 깜빡이는 구간. 웃음이나 추가 대사 없이 끝낸다.',
'정수기 앞 콩이 단독 근접. 화면 오른쪽 아래에 모찌가 내민 흰 종이컵 한 개의 테두리만 보인다. 콩이의 두 앞발은 모은 채다. 0.7초에 컵을 보는 눈에서 기대가 사라진다. 1.6초에 눈만 오른쪽 위 모찌 쪽으로 올라간다. 2.1초에 딱 한 번 천천히 깜빡인다. 2.6초부터 끝까지 눈을 뜬 채 할 말을 잃는다. 입을 닫고 컵을 받지 않는다.',
'Close-up on Kongi alone by the cooler. Only the rim of the offered white cup appears at lower screen-right. Both paws stay clasped. At 0.7s the hopeful look drains away while studying the cup. At 1.6s lift only the eyes toward Mochi above screen-right. Blink once slowly at 2.1s. From 2.6s to the end hold a speechless, open-eyed stare. The cup remains untouched.')
mo=('참고 이미지의 모찌와 동일한 흰 토끼 직장인. 둥근 볼과 가는 흰 털, 분홍 볼과 코, 따뜻한 갈색 홍채와 가느다란 윗눈매, 분홍 안쪽의 긴 귀 두 개. 모찌의 오른쪽 관자놀이에 작은 당근 핀 하나를 고정한다. 정면에서는 화면 왼쪽이다. 민트색 반소매, 남색 바지, 목줄 사원증, 짧고 둥근 흰 앞발을 유지한다.',
'Match Mochi in the reference. A white rabbit office worker with rounded cheeks, fine ivory-white fur, pink blush and nose, glossy brown eyes with tapered upper lashes and two long pink-lined ears. One carrot clip stays on her right temple, screen-left in front view. Mint short sleeves, navy trousers, lanyard ID, short rounded white paws.')
ko=('참고 이미지의 콩이와 같은 작은 황금빛 햄스터 직장인. 크림색 볼과 분홍 코, 둥근 귀, 갈색 눈, 하늘색 반소매와 짙은 바지, 목줄 사원증을 유지한다.',
'Match Kongi in the reference, a small golden hamster office worker with cream cheeks, pink nose, round ears, brown eyes, sky-blue short sleeves, dark trousers and a lanyard ID.')
for a in shots:
 id=int(a['id'])
 for lang in [0,1]:
  parts=[('세로 9:16, 5초 단일 숏. 극장 애니메이션풍의 부드러운 3D 연기.','Vertical 9:16, one continuous 5-second shot. Soft cinematic 3D character animation.')[lang]]
  if id not in (9,13):parts.append(mo[lang])
  if id in (9,12,13):parts.append(ko[lang])
  if id!=1:
   parts.append(('아침 햇살이 왼쪽에서 드는 사무실. 연한 나무색 가구와 흐린 파란 창문. 가방은 벗어 둔다.','Morning office, warm light from the left, pale wood and softly blurred blue windows. No backpack.')[lang])
  if id in [2,3,4,5,6,10]:
   parts.append(('책상에 앉아 주황색 폰 한 대를 두 앞발로 받친다. 뒷면만 카메라에 보인다.','Seated at her desk with one orange phone in both paws, back toward camera.')[lang])
  if id==11:parts.append(('처음에는 주황색 폰 한 대만 든다.','Start with one orange phone.')[lang])
  if id not in (9,11):
   parts.append(('입술을 다문 무언 연기. 말하거나 입 모양으로 대사를 따라 하지 않는다.','Silent acting with lips closed throughout, no speech or lip sync.')[lang])
  parts.append(a['ko' if not lang else 'en'])
  parts.append(('눈의 움직임에 몸이 살짝 늦게 반응한다. 털과 귀 끝은 관성에 따라 잦아든다. 외형과 손의 접촉을 유지한다. 위아래 편집 여백을 남기고 귀 끝까지 담는다. 자막, 글자, 숫자, 알림 그래픽, 로고, 음성, 음악, 전환은 넣지 않는다.','Eyes lead, body follows, fur and ear tips settle with inertia. Stable identity and paw contact. Keep ear tips in frame with room above and below for editing. Clean silent footage without text, numbers, overlays, logos or cuts.')[lang])
  key=['KO','EN'][lang]
  a[key]='\n\n'.join(parts)
  (out/'prompts'/key/(a['id']+'.txt')).write_text(a[key],encoding='utf8')
 a['time']=' · '.join(f'{x:02d}컷 {cut[x][0]}초' for x in a['cuts'])
 a['line']=' '.join(lines[i-1]['text'].replace('/',' ') for i in a['nums']) or '무대사'
 a['status']='실제 발화' if id in (9,11) else '듣는 연기' if id==8 else '속마음' if a['nums'] else '무대사'
 print(a['id'],len(a['EN']),a['time'])
poses=[
'이른 아침 상점가, 노란 가방을 멘 모찌 전신. 걸음을 내딛기 직전 두 앞발로 주황색 폰을 들고 살짝 아래를 보는 표정. 발끝부터 귀 위까지 여백.',
'모찌 정면 상반신. 주황색 폰을 두 앞발로 잡고 작게 웃는 표정.',
'모찌의 눈높이에서 살짝 옆으로 본 상반신. 주황색 폰 뒷면이 보이고, 한쪽 엄지가 폰 가장자리 위에 머물며 작은 미소가 남아 있다.',
'가슴 위 모찌. 주황색 폰을 두 손에 기울여 들고 한쪽 눈을 좁힌 채 읽는 표정.',
'모찌는 양쪽 귀가 처지고 두 손에 주황색 폰을 낮게 들고 있다. 뒤로 모니터 옆면이 살짝 보인다.',
'모찌 정면 상반신. 귀 하나가 들리고 반대쪽은 조금 접힌 채 주황색 폰을 보며 기대한다. 양손과 귀가 보인다.',
'모찌가 주황색 폰을 책상 바로 위에 들고 있다. 화면 오른쪽 뒤로 빈 출입문이 보인다.',
'엎어 둔 주황색 폰과 모찌의 빈 앞발이 책상 위에 있다. 모찌는 화면 오른쪽을 바라보고 귀는 내려가 있다.',
'콩이만 등장한다. 화면 오른쪽 위를 바라보며 눈을 빛내고 살짝 웃는 상반신. 입을 다물고 두 앞발을 가슴 가까이 든다.',
'모찌가 양쪽 귀를 축 늘어뜨린 채 주황색 폰을 턱 아래에 두 손으로 든 정면 근접 화면. 눈동자는 폰을 향한다.',
'모찌 단독 상반신. 주황색 폰을 가슴 아래 들고 왼쪽의 동료를 향해 멋쩍은 표정을 짓는다. 입은 닫혀 있다.',
'정수기 앞 전신. 왼쪽에 두 손을 모은 작은 콩이, 오른쪽에 모찌. 모찌가 양손에 흰 종이컵을 한 개씩 든다. 컵 두 개가 겹치지 않는다.',
'정수기 앞 콩이만 보이는 근접 화면. 오른쪽 아래에 종이컵 가장자리가 걸친다. 콩이가 그쪽을 보고 살짝 웃고 있다.']
for i,(a,pose) in enumerate(zip(shots,poses),1):
 intro=('' if i in (9,13) else mo[0])+' '+(ko[0] if i in (9,12,13) else '')
 scene='' if i==1 else '왼쪽에서 아침 햇살이 들어오는 밝은 사무실. 푸른 창문과 밝은 나무색 가구. 가방 없음. '
 a['still']='세로 9:16 한 장의 3D 애니메이션 첫 화면. '+intro.strip()+' '+scene+pose+' 입은 닫고 귀 끝까지 보이게 한다. 자막, 숫자, 말풍선, 로고 없이 깨끗한 화면.'
 a['short']=a['en']+(' Keep lips closed throughout.' if i not in (9,11) else '')+' One unbroken 5s shot, subtle breathing, stable anatomy and props, clean frame without graphics or sound.'
 a['priority']=i in [1,3,6]
 a['sync']='sync/'+a['id']+'.wav' if i in [9,11] else ''
 a['desc']=' · '.join(f'{r} {refs[r]}' for r in a['ref'])
extras={2:'급여 입금 +2,800,000원',4:'적금 1,000,000원 입력 중. 이체 완료 표시는 넣지 않는다.',6:'카드값 −1,380,000원 → 잔액 1,420,000원',9:'월세 −1,100,000원 → 320,000원',11:'보험료 −240,000원 → 80,000원',14:'운동화 60,000원 찜. 결제 전',16:'통신비 −76,800원 → 3,200원',18:'거래 내역과 잔액 3,200원',20:'콩이 메시지 알림',22:'커피 요청 메시지',24:'가장 싼 커피 1,700원',25:'두 잔 합계 3,400원',27:'200원 부족 강조',31:'흰 종이컵 두 개에 얼음 네 개'}
mapping={c:a['id'] for a in shots for c in a['cuts']}
assert sorted(list(mapping)+list(extras))==list(range(1,34))
assert sorted(set(n for a in shots for n in a['nums']))==list(range(1,19))
guide="""# 동물주식회사 EP.13 〈월급이 들어왔다〉 영상 생성 준비

[장면별 복사 화면](index.html) · [한글 프롬프트](prompts/KO/) · [영문 프롬프트](prompts/EN/) · [참고 화면](refs/)

모찌가 월급을 받은 기쁨은 1초 만에 보이게, 마지막 얼음물 제안 직전의 침묵은 길게 둔다. 56초 편집본 v3의 33컷 중 인물 19컷을 13개 영상으로 설계했다. 아래 5초는 생성 길이이며 편집 구간은 별도로 표시했다.

## 시작하는 법

1. **01 → 03 → 06** 순서로 하나씩 시험한다. 01은 R1을 첫 화면으로 쓸 수 있다. 03과 06은 R2를 모찌의 주 참고로 쓰고, 두 번째 이미지를 넣을 수 있을 때만 R1의 휴대폰 또는 R3의 귀를 참고한다. 외형이 흔들리면 같은 사무실에서 잘 나온 무자막 프레임을 다음 사무실 컷의 인물 기준으로 고정한다.
2. 인물 참조 기능이 있으면 해당 장면의 참고 이미지를 넣고 한글 또는 영문 본문 한 개만 복사한다. 두 언어를 합칠 필요는 없다. 화면 구성까지 고정하는 첫 프레임 입력만 가능하면 **첫 화면** 지시로 어울리는 정지 화면을 먼저 만들고, 그 이미지를 넣어 **동작만** 지시를 사용한다. 사무실에 출근길 배경과 가방이 나타나지 않게 한다. 가로세로 비율이 다른 참고 이미지는 늘이지 않는다.
3. 영상은 9:16, 한 번에 한 장면, 5초를 기준으로 설정한다. 기기에서 가능하면 1080×1920으로 받고 편집 타임라인은 30fps로 둔다. 프롬프트 안의 초 단위 지시는 희망 박자이므로 실제 생성 후 동작의 시작과 끝을 보고 잘라 쓴다.
4. 09와 11만 실제 발화다. 콩이의 첫 숨소리는 본편과 같은 크기 비율로 낮췄다. 입 모양의 시작점은 각 음원의 앞 숨을 감안한 제안이다. 동봉한 WAV는 각각 5초인 입 모양 맞춤용 음원이다. 음성 입력을 지원하는 경우에만 연결하고 최종 편집에서는 기존 더빙과 중복 재생하지 않는다. EP.13의 나머지 속마음과 듣는 표정에서는 입을 닫는다.
5. 합격 기준은 당근 핀의 좌우, 갈색 홍채와 가는 윗눈매, 볼 털, 발 접지, 귀의 잔동작, 폰과 앞발의 접촉이다. 앞뒤 전환에서 얼굴이나 폰 색이 바뀌거나, 손가락이 늘거나, 안 보이던 글자가 생긴 결과는 제외한다. 파일은 EP13_01_take01.mp4처럼 장면 번호와 시도 번호로 저장한다.

## 참고 화면 출처

R1~R4와 R6는 EP11-choice.mp4 편집에 사용된 개선 원본 1-mozzi-choice-ep11-improved.mp4에서 각각 1010, 487, 713, 454, 235번 프레임을 뽑았다. R5는 사용자가 지정한 EP11-choice.mp4의 1309번 프레임이다. 프레임 번호는 0부터 센다. 글자와 화면 바깥 여백은 필요한 범위만 잘랐다. R7은 기존 EP.13 정수기 그림으로 배치와 두 컵을 참고한다. 구형 모찌와 3D 시험본은 참고 자료에 포함하지 않았다.

"""
for r,n in refs.items():guide+=f'- [{r} · {n}](refs/{r}.png)\n'
guide+='\n## 본편 편집 순서\n\n|본편 컷|구간(초)|본편 내용|준비할 소스|\n|---|---|---|---|\n'
for n,(time,label) in cut.items():
 val=f"생성 {mapping[n]}번" if n in mapping else '기존 편집 · '+extras[n]
 guide+=f'|{n:02d}|{time}|{label}|{val}|\n'
guide+='\n## 5초 클립별 연출과 한글 프롬프트\n'
for a in shots:
 i=a['id']
 guide+=f"""\n### {i} · {a['title']}

{a['time']}{'  '}
{a['status']} · {a['line']}{'  '}
{a['desc']}{'  '}
{a['note']}

[한글](prompts/KO/{i}.txt) · [English](prompts/EN/{i}.txt)"""
 if a['sync']:guide+=' · [입 모양용 음원]('+a['sync']+')'
 guide+='\n\n'+a['KO']+'\n'
guide+='\n## 더빙 시작점과 실제 녹음 길이\n\n|번호|본편 시작(초)|녹음 길이(초)|화자|대사|\n|---|---|---|---|---|\n'
for i,l in enumerate(lines,1):
 x,s=voices[i]
 guide+=f"|{i:02d}|{starts[i-1]/30:.3f}|{len(x)/s:.3f}|{l['who']} {'속마음' if l.get('inner') else '발화'}|{l['text'].replace('/',' ')}|\n"
guide+='\n기준 자료는 episodes/ep13-payday.json, renders/ep13-payday의 개별 녹음과 더빙 배치, output/ep13-payday-v3의 편집표다. 이 묶음은 생성 준비 자료이며 새 영상이 포함되어 있지 않다.\n'
(out/'EP13-guide.md').write_text(guide,encoding='utf8')
(out/'index.html').write_text(Path('template.html').read_text(encoding='utf-8-sig').replace('__SHOTS__',json.dumps(shots,ensure_ascii=False)).replace('__REFS__',json.dumps(refs,ensure_ascii=False)),encoding='utf8')
with zipfile.ZipFile(out.parent/'EP13-prompt-kit.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
 for p in out.rglob('*'):
  if p.is_file():z.write(p,p.relative_to(out))
 print('files',len(z.namelist()))
