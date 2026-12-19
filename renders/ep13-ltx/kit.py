from workflow import *
import html,zipfile
model='https://huggingface.co/Lightricks/LTX-Video/blob/main/ltx-video-2b-v0.9.5.safetensors'
encoder='https://huggingface.co/Comfy-Org/mochi_preview_repackaged/blob/main/split_files/text_encoders/t5xxl_fp16.safetensors'
example='https://comfyanonymous.github.io/ComfyUI_examples/ltxv/'
readme=f"""동물주식회사  EP.13  〈월급이 들어왔다〉
ComfyUI  ·  LTX-Video 2B v0.9.5  ·  24 fps  ·  9:16

시작 순서
1. 압축을 전부 풀고 index.html을 연다. 다른 노트북의 사양은 확인 전이다. ComfyUI 기본 노드를 쓰며 모델과 프로그램은 따로 준비한다.
2. 아래 파일 두 개를 각 위치에 넣는다. 이미 있으면 다시 받을 필요가 없다.
   ComfyUI/models/checkpoints/ltx-video-2b-v0.9.5.safetensors
   {model}
   ComfyUI/models/text_encoders/t5xxl_fp16.safetensors
   {encoder}
3. 압축 안 input의 PNG 일곱 개를 사용 중인 ComfyUI의 input 바로 아래에 복사한다. input/input 중첩에 주의한다.
   예시  ComfyUI/input/ep13-desk.png
4. ComfyUI를 다시 열고 preview/EP13_02.json을 캔버스에 끌어 놓는다. 01 시작 이미지에 책상과 주황색 폰이 보이는지 확인하고 Run을 한 번 누른다.
   모찌가 눈을 내리고 살짝 끄덕이면 성공이다. 06은 귀가 접히는 변화, 07은 폰을 내려놓는 동작을 시험한다.
5. 확인한 장면은 production에서 같은 번호를 열어 생성한다. 예비본 288×512, 20스텝. 본생성 576×1024, 30스텝. 둘 다 24fps, 배치 1, Euler, CFG 3. 시드가 같아도 크기를 바꾸면 결과가 달라진다.
   결과  ComfyUI/output/EP13/preview 또는 production 안 MP4와 _end가 붙은 마지막 PNG. 모든 장면은 개별 실행한다.

장면 연결
• 01은 출근길이다. 02~08, 10~11은 같은 책상 카메라를 공유한다. 09는 콩이의 역방향 시선, 12~13은 정수기 앞이다.
• 05 → 06 → 07 → 08의 경계는 각각 desk → tired → down 이미지를 공유한다. 05~07에서는 끝 프레임 유도 노드도 켜져 있다. 마지막 자세와 처음 자세가 일치하는지는 결과를 보고 확인한다.
• 연속 동작을 더 맞추려면 직전 _end PNG를 다음 장면의 '01 시작 이미지' 노드에만 업로드한다. 12 → 13도 같은 방식이다. 장면 전환, 구도 변경, 얼굴이 변한 경우에는 새 JSON의 원래 이미지로 돌아온다. 같은 자세가 중복되면 편집에서 한 프레임을 덜어낸다.
• 책상 컷의 배경 고정은 원래 desk 그림을 외곽에 합성한다. desk-mask의 흰 부분은 원본, 검정은 생성 영상, 회색은 부드럽게 섞는 경계다. LoadImageMask 채널은 red로 둔다. 캐릭터가 크게 움직이면 귀가 잘리거나 잔상이 생길 수 있다. 동작 폭을 줄이거나 05 외곽 배경 고정 노드의 첫 입력인 VAE 복원 영상을 CreateVideo와 ImageFromBatch에 바로 연결한다.
• 12~13은 넓은 원본을 중앙에 맞추므로 양쪽 볼 가장자리가 조금 잘린다. 콩이의 눈과 두 컵이 남는지 확인한다. 13은 같은 투샷에서 콩이를 중심으로 편집할 때 확대한다.
• 글자와 금액은 편집에서 얹는다. 09와 11의 WAV는 편집 시점 대조용으로 생성에 입력하지 않는다. 11 대사 사이 2.37초를 살린다. 한국어 입 모양은 별도 확인한다.
• 기획상 33컷 중 19개 인물 컷을 이 13개로 공급한다. 나머지 14컷과 30fps 편집 시점은 cuts.tsv에 있다. 24fps 생성본은 실제 재생시간을 유지하며 30fps 타임라인에 놓는다. 49/73/97/121 프레임은 24fps에서 각각 약 2/3/4/5초이며 마지막 한 프레임을 포함한다.

문제 해결
• 빨간 노드가 있으면 ComfyUI 본체와 프런트엔드를 업데이트한다. CreateVideo, SaveVideo, LTXVAddGuide 등 기본 노드가 필요하다. 모델 목록이 비면 해당 노드에서 실제 파일명을 다시 선택한다. CLIPLoader는 ltxv다.
• 메모리가 부족하면 preview/EP13_02.json부터 실행한다. 긴 영상은 길이와 끝 PNG 번호를 함께 줄인다. 예를 들어 length 49, ImageFromBatch의 batch_index 48. T5가 들어가지 않으면 해상도만 줄여도 해결되지 않을 수 있다.
• 같은 조건을 다시 실행하면 캐시를 사용할 수 있다. 다른 시도가 필요할 때만 04 생성 노드의 noise_seed를 1 올린다.
• 09와 11은 121프레임이 부담되면 발화 구간을 따로 만들고 침묵은 편집한다. 길이가 바뀌면 WAV 시점도 다시 맞춘다.

출처와 검수 범위
EP.11의 출근길, 콩이와 얼굴 참고 이미지는 기존 자료 R1, R4, R2다. 정수기는 기존 EP.13의 R7이다. 책상 3장은 R2와 R1에서 외형을 참고해 이번에 AI로 만든 시안이다. 캐럿과 구형 모찌는 쓰지 않았다. 배경 고정은 외곽에만 적용되며 털, 눈, 소품과 창틀 전체의 동일성을 보장하지 않는다. 워크플로우는 공식 예제를 수정했다. ComfyUI의 모델 추론과 실제 GPU 메모리 사용량은 미확인이다.
{example}
https://huggingface.co/Lightricks/LTX-Video-0.9.5
"""
(out/'START.txt').write_text(readme,encoding='utf-8-sig')
alltxt=[];ids={c:s['id'] for s in scenes for c in s['cuts']}
assert len(ids)==19
table=['본편 컷\t시간(초)\t화면\t생성 장면 또는 편집']
for c,(time,title) in cuts.items(): table.append(f'{c:02d}\t{time}\t{title}\t'+('EP13_'+ids[c] if c in ids else '편집 · 소품'))
(out/'cuts.tsv').write_text('\n'.join(table),encoding='utf-8-sig')
for s in scenes:
 s['cue']='  ·  '.join(f'{c:02d}컷 {cuts[c][0]}초' for c in s['cuts'])
 alltxt.append(f"""{s['id']}  {s['title']}    {s['frames']} frames × 24 fps
{pic(s['src'])}"""+(' → '+pic(s['end']) if s['end'] else '')+f"""
{s['cue']}
{s['who']}  {s['text']}
{s['ko']}

[Positive]
{s['pos']}

[Negative]
{s['neg']}""")
(out/'EP13-prompts.txt').write_text(('\n\n'+'─'*42+'\n\n').join(alltxt),encoding='utf-8-sig')
page=Path('page.html').read_text(encoding='utf-8-sig').replace('##DATA##',json.dumps(scenes,ensure_ascii=False)).replace('##HELP##',html.escape(readme)).replace('##MODEL##',model).replace('##T5##',encoder)
(out/'index.html').write_text(page,encoding='utf-8')
