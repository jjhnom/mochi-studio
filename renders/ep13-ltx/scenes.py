from pathlib import Path
import re, json, shutil
out=Path('../../output/ep13-ltx')
images=out/'input'
old=out.parent/'ep13-prompt-kit'
for d in ('preview','production','prompts','reference','sync'):(out/d).mkdir(exist_ok=True)
for i,name in [(1,'street'),(4,'kong'),(7,'cooler')]:shutil.copyfile(old/f'refs/R{i}.png',images/('ep13-'+name+'.png'))
shutil.copyfile(old/'refs/R2.png',out/'reference/EP11-face.png')
for n in ('09','11'):shutil.copyfile(old/f'sync/{n}.wav',out/f'sync/{n}.wav')
ep=json.loads(Path('../../episodes/ep13-payday.json').read_text(encoding='utf-8-sig'))
timeline=(out.parent/'ep13-payday-v3/EP13-편집표.md').read_text(encoding='utf-8-sig')
cuts={int(k):(t,name) for k,t,name in re.findall(r'(?m)^\|(\d\d)\|([0-9.~]+)\|([^|]+)\|',timeline)}
assert len(cuts)==33
mochi='Mochi is the same compact white rabbit with very fine fluffy cheek fur, large glossy amber brown eyes, tapered upper lashes, a tiny pink nose and a single carrot clip on screen left. Her mint shirt and navy ID lanyard stay in place.'
office='A locked frontal waist-up shot behind a pale oak desk. The blue skyline in the wooden window grid, leafy plant on the left, doorway on the right and gray chair stay still in soft daylight.'
phone='Both rounded paws hold one upright orange phone, its two camera dots facing us.'
kong='Kongi is a small golden hamster with rounded ears, cream cheeks, long lashes, a powder blue shirt and a hanging badge.'
pair='A locked two-shot at a blue water cooler in the sunlit office. Kongi, the golden hamster in blue, stands on the left with both paws clasped. Mochi, a taller white rabbit in mint with a carrot hairpin, stands on the right holding two white cups with visible ice, one in each paw.'
neg='low quality, motion smear, temporal flicker, identity change, changing eye shape, mismatched fur, camera shake, zoom, panning, scene change, warped furniture, extra limbs, fused paws, human fingers, duplicate props, mirrored accessories, captions, text, watermark, logo'
scenes=[]
def add(title,key,sec,cut,line,ko,action,end=None):
 i=len(scenes)+1
 desk=key in ('desk','tired','down')
 if desk:base=office+' '+mochi+' '+(phone if key!='down' else 'Her empty paws rest beside the single orange phone lying face down on the tabletop.')
 if key=='street':base='Front full shot, the camera tracks back at walking speed on the same softly lit shop-lined street. '+mochi+' A yellow backpack, navy trousers and brown shoes. '+phone
 if key=='kong':base='Fixed eye-level close shot in the same bright office with blue windows and peach frames. '+kong
 if key=='cooler':base=pair
 voice=i in (9,11)
 pos='One continuous cinematic 3D animated shot. '+base+' '+action+('' if voice else ' Lips stay closed throughout.')+' Subtle breathing continues through the final hold. Consistent scale, lighting and fine fur detail.'
 negative=neg+('' if voice else ', speech, open mouth, lip sync')+(', backpack, second character' if desk else '')
 lines=[ep['lines'][k-1] for k in line]
 scenes.append(dict(id=f'{i:02d}',title=title,src=key,end=end,frames=sec*24+1,cuts=cut,lines=line,ko=ko,desk=desk,pos=pos,neg=negative,
 text=' / '.join(l['text'].replace('/',' ') for l in lines),who=('무언' if not lines else lines[0]['who']+(' 속마음' if lines[0].get('inner') else ' 대사'))))
add('월급이 들어왔다','street',3,[1],[1],'첫 1초 안에 눈빛을 바꾼다. 노란 가방은 여기까지만. 급여 화면으로 전환.',
'Already walking, she feels a little buzz. Within a second her eyes brighten at the phone and her ear tips lift one after another. She plants her next foot, slows and draws the phone slightly closer with a restrained smile. The ear tips settle.')
add('적금부터 넣고','desk',2,[3],[2,3],'살짝 웃다가 한 번만 끄덕인다. 앞발이 멈출 때 적금 화면을 붙인다.',
'She studies the phone with a tiny pleased smile. She pulls the corners of her mouth in, gives one restrained determined nod and pauses her near paw a hair above the screen. Her ears settle a beat later.')
add('카드값을 다시 읽다','desk',3,[5,7],[4],'눈이 먼저 커진 순간에 카드값을 끼우고 고개를 기울이는 동작으로 돌아온다.',
'Her paw stops. Her eyes widen before her smile vanishes. After a brief pause she tips her head slightly left while rotating the handset a few degrees the other way. One eyelid narrows as she reads the very same line again. One ear tip folds a moment late.')
add('지난달에 샀지','tired',4,[8,10],[5,6],'기억났을 때 월세 화면을 넣는다. 눈을 뜬 뒤 마지못해 웃는 부분을 쓴다.',
'She glances up left with just her pupils, lifting a single brow in recognition. She slowly blinks once. Her gaze returns to the handset. After a beat she raises just one corner of her mouth and gives a reluctant tiny nod.')
add('아직 운동화는','tired',3,[12,13],[7,8],'모니터 쪽을 보다가 폰으로 돌아온다. 귀 한쪽이 올라올 때 운동화 화면으로 넘긴다.',
'Her weary eyes flick off screen to the left, then return to the phone. One ear slowly rises before the other. A small spark of hope comes back into her eyes and the faintest smile forms. She returns to the upright pose.','desk')
add('잔액 3,200원','desk',4,[15,17],[9,10],'통신비에 손이 멈춤 → 잔액 화면 → 어깨와 귀가 뒤늦게 처짐. 돈을 잃은 충격을 작게 연기한다.',
'A new charge stops her paw. Her smile disappears. She looks farther down, reads in disbelief and takes one long blink. Her shoulders sink first. The phone dips slightly with both paws, staying upright. Her ear tips bend one after another and her eyelids rest halfway down. Hold the drained stare.','tired')
add('월급을 배웅하다','tired',3,[19],[11],'두 앞발이 폰을 놓고 나서 오른쪽 빈 문을 보게 한다. 문으로 인물이 지나가면 제외.',
'She lowers the handset onto the tabletop, turns it face down with its orange back visible, and releases it. Her empty paws rest on either side. Her eyes drift to the empty doorway on screen right. She silently watches her salary leave without her, barely moving her head.','down')
add('누가 불렀다','down',2,[21],[],'콩이의 목소리는 화면 밖. 왼쪽 귀가 먼저 움직이고 뒤늦게 고개가 따라간다. 폰은 책상에 둔다.',
'She starts staring off to the right. At a sound off screen, the ear on screen left swivels first, then both pupils shift left. Her head follows just a little. She raises her brows politely at someone slightly below eye level. Paws and phone stay still.')
add('커피 사 주세요','kong',5,[23],[12,13,14],'화면 오른쪽 위 모찌에게 부탁한다. 0.64~1.42 / 1.98~3.17 / 3.74~4.62초만 발화. 본편은 마지막 부탁을 중심으로 편집한다.',
'Kongi looks up to screen right and brightens. At 0.64s she calls out briefly with one paw raised. She closes her mouth at 1.42s. From 1.98 to 3.17s she speaks a second short phrase, bringing her paws together. After another pause she leans forward hopefully and asks a last question from 3.74 to 4.62s. She waits with lips together.')
add('딱 200원 부족','tired',3,[26],[15,16],'메뉴 뒤에 폰을 다시 든 상태. 눈이 두 번 왕복한 뒤 눈썹이 떨리는 지점을 남긴다.',
'She compares two prices lower left and lower right with her eyes. She repeats the comparison faster. One eyebrow quivers. Her gaze starts to lift toward a colleague on screen left and stops halfway. The handset stays steady.')
add('콩아. … 얼음물은 어때?','tired',5,[28,29,30],[17,18],'0.53~1.03초 “콩아.” 이후 2.37초간 입을 다문다. 3.40~4.49초에 “얼음물은 어때?”를 말한다.',
'She lifts her eyes to the colleague on screen left, lowering the phone a little. A tiny two-syllable call at 0.53 to 1.03 seconds. Her mouth closes for a long awkward pause. Only her eyes glance up left toward the water cooler. One ear lifts as she finds an idea. She looks back left and asks a short question from 3.40 to 4.49 seconds, then closes her mouth into an overly polite smile.')
add('얼음물 두 잔','cooler',4,[32],[],'모찌가 콩이 쪽 컵만 살짝 내민다. 잔 두 개 모두 끝까지 모찌 손에 남긴다.',
'The smiling bunny extends only the nearer cup a few centimeters toward the hamster. Both cups remain upright in the bunny’s paws. The hamster lowers her eyes toward the offered cup. Her clasped paws never reach for it. They pause in silence.')
add('말을 잃은 콩이','cooler',3,[33],[],'12의 마지막 PNG로 연결 가능. 같은 투샷에서 콩이의 눈과 컵이 함께 보이도록 편집 때 확대한다. 끝 0.7초는 정적.',
'Both cups stay perfectly still in the rabbit’s paws. The hamster looks down at the offered cup, then raises just her eyes to the rabbit on screen right. She gives one slow blink and holds an unimpressed stare with her eyes open for the final 0.7 seconds. The bunny keeps smiling.')
assert len(scenes)==13 and sum([s['lines'] for s in scenes],[])==list(range(1,19))
