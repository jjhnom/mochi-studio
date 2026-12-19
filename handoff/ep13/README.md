# EP.13 〈월급이 들어왔다〉 · 새 PC에서 이어서 제작

새 PC에서 저장소를 처음 받는다면 아래 명령을 실행한다. 이미 복제했다면 해당 폴더에서 `git pull --ff-only`를 실행한다.

```powershell
git clone https://github.com/jjhnom/mochi-studio.git
Set-Location mochi-studio
```

- [기본 제작 ZIP](EP13-ComfyUI-LTX-095.zip)에 13개 장면의 테스트·본생성 JSON, 기준 PNG 7개, 영문 프롬프트, 편집표, 음원과 사용법이 있다.
- [02번 v2 ZIP](EP13-02-ComfyUI-v2.zip)에 02번 최신 본생성 JSON과 해당 JSON이 읽는 PNG 2개가 있다.
- [대본](../../episodes/ep13-payday.json)에 〈월급이 들어왔다〉의 속마음과 대사가 있다.
- ComfyUI와 LTX-Video 2B v0.9.5, T5 XXL 인코더는 별도 설치다. 생성에 사용하던 PC에서는 기존 설치를 사용한다. 모델 경로와 공식 다운로드 링크는 기본 ZIP의 `START.txt`에 있다.

## 먼저 02번 본생성

1. 02번 v2 ZIP을 풀고 `input`의 PNG 두 개를 ComfyUI의 `input` 바로 아래에 복사한다.
2. `EP13_02_production_v2.json`을 ComfyUI 캔버스에 끌어 놓고 Run을 누른다.
3. ComfyUI `output/EP13/production`에서 `EP13_02_v2`로 시작하는 MP4와 마지막 프레임 PNG를 확인한다. 576×1024, 24fps, 49프레임, 무음이다.

기존 02번 테스트는 귀가 움직이는 1.17~1.46초에 창틀과 주황색 폰이 조금 흔들렸다. v2는 EP.11 모찌처럼 윗눈꺼풀을 낮추고, 마스크로 귀 사이 창틀과 주황색 폰, 두 앞발을 고정한다. 작은 끄덕임과 귀 끝의 움직임을 확인한다. 기존 테스트 49프레임에 적용한 마스크와 JSON 연결은 검사했다. v2로 새 영상을 생성하는 검수는 남아 있다.

## 다음 장면

기본 ZIP의 PNG 7개를 ComfyUI `input`에 복사한다. `index.html`에서 장면별 시작 이미지와 프롬프트를 확인한다. 06번 〈잔액 3,200원〉과 07번 〈월급을 배웅하다〉를 테스트한 뒤 본생성한다. 02번과 같은 사무실 기준 구도를 이용한다. 휴대폰을 내려놓는 07번에서는 기본 패키지의 07번 워크플로우를 쓴다.

워크플로우를 편집할 때는 ZIP 안 JSON을 기준으로 삼는다. [02번 제작 코드](../../renders/ep13-ltx-02-v2)는 원본 이미지로부터 시작 이미지와 마스크를 조합할 때 사용했다. 기준 PNG와 JSON이 두 ZIP에 들어 있으므로 영상 생성에 별도의 Python 실행은 필요 없다.
