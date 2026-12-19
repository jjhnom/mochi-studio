# 동물주식회사 · 모찌 스튜디오 V11.4

[작품 목록](index.html) · [제작 가이드](docs/사용법.md) · [V11.2 시선 예시](docs/V11.2-예시대본.json) · [V11.2 다인 예시](docs/V11.2-다인-예시대본.json) · [V11.1 잔동작 예시](docs/V11.1-예시대본.json) · [V11.0 체형별 급정거 예시](docs/V11.0-예시대본.json) · [배경 비교](assets/locations/mochi.jpg) · [편집기](engine/MochiStudio.html)

## 새 에피소드 제작

[EP.11 v2 제작 기준](docs/에피소드-제작기준.md)과 [회차 작업표](docs/에피소드-작업표.md)에서 시작합니다. 대본과 더빙을 기준으로 배우의 외형을 고정하고, 장면별 영상 클립을 편집합니다. 정밀한 소품 동작은 Three.js로 보완하고 자막과 효과음은 편집할 때 맞춥니다.

[EP.13 ComfyUI 제작 패키지와 새 PC 인수인계](handoff/ep13/README.md)

## V14.5 캐릭터 작업

[제작 가이드](docs/V14.5-제작가이드.md) · [인수인계](docs/인수인계.md) · [캐릭터 소스](engine/v14) · [여섯 명 예시 대본](docs/V11.2-다인-예시대본.json)

아래 설치 절차에서 `npm --prefix engine ci`를 마치면 Node.js와 Chrome만으로 다음 검사를 실행할 수 있습니다.

```powershell
npm --prefix engine run test:v14
node engine/examples/v145/portrait.cjs
```

두 번째 명령은 `engine/test_out/v145-portraits/`에 여섯 캐릭터의 얼굴을 같은 조명으로 그립니다. 다시 실행할 때는 명령 끝에 새 출력 폴더를 지정하세요. V14.5 모델을 직접 렌더링할 때는 `--v14`를 사용합니다. 기존 편집기는 이전 모델을 표시합니다.

## 소스 저장소에서 시작하기

Windows에서 Node.js 22, Chrome, Python 3.13을 준비한 뒤 저장소 루트에서 실행합니다.

```powershell
npm --prefix engine ci
npm run build
```

빌드한 편집기는 `engine/MochiStudio.html`을 Chrome에서 열어 사용합니다. 더빙과 엔진 테스트에는 Python 환경과 로컬 Supertonic 3 모델도 필요합니다.

```powershell
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r engine/requirements.txt
npm --prefix engine test
```

저장소에는 제작 엔진, 대본, 소재와 회차별 편집·검수 스크립트가 들어 있습니다. 기존 작품을 재생하거나 루트의 `npm test`로 배포 파일까지 검사하려면 프로젝트 백업의 `shortsGPT` 아래에서 `output`, `docs/thumbs`와 `renders`의 미디어·장면·검수 자료를 같은 경로에 복원합니다. 최신 소스 파일은 유지하세요.

## 현재 구조

회차 영상에 맞춰 대사 전 여백이나 카메라를 비교하려면 [컷 편집기](docs/사용법.md#컷-편집기)를 사용합니다.

| 폴더 | 내용 |
|---|---|
| engine | Three.js 캐릭터와 무대, 편집기, MP4 렌더러, 테스트 |
| engine/production | 장면 연출, 자동 몸짓, 한국어 더빙, 음악, 검수 도구 |
| episodes | 편집할 대본 ep02.json~ep09.json과 1화의 완성 장면 ep01.json |
| assets | 배경, 캐릭터 참고 시트, 음원, 효과음, 브랜딩 |
| renders | 최종 장면 JSON, 대본 스냅샷, 더빙 음원, 테이크 및 검수 기록. 새 렌더도 이곳에 저장 |
| output | 선별한 완성 MP4와 업로드 문안. 보유한 회차별 표지·장면표·자막 포함 |
| cache | 음성 재사용 캐시와 저해상도 미리보기 |
| tools | 루트 실행 도구, 작품 목록 및 무결성 검사 |
| docs | 대본 예시, 사용법, 작품 목록용 미리보기 이미지 |

모든 경로는 이 프로젝트 루트 기준이다. 원본 폴더를 직접 사용한다. 기존에 완성한 회차의 MP4는 output에 보관하고 renders에서는 중복을 없앴다. 1화는 장면 JSON과 assets의 음원으로 재현할 수 있다. 1화 장면 구성은 일반 대본의 기본 연출에도 사용한다.

## 다음 편 만들기

[제작 기준](docs/에피소드-제작기준.md)에 따라 다음 회차 번호를 확인한 뒤 `episodes/`에 새 대본을 만든다. 캐릭터별 기준 화면, 음성, 실제 사용할 영상 클립과 보완할 장면을 정한다.

### 엔진 제작 명령 예시

아래는 엔진으로 장면을 제작할 때의 예시다. 10은 예시 번호이며 기존 `episodes/ep10.json`은 보존한다. 대본 최상위에 "studioVersion": 10을 넣으면 V10 통합 제작 엔진이 장소·조명·카메라·초점·연기·손 동작까지 자동으로 정한다(값과 결과물은 [사용법](docs/사용법.md)의 V10.0 참고). 넣지 않으면 기존과 같은 결과가 나온다. 일반 대본에서는 direction을 생략하고 장면별 set을 지정할 수 있다. 전용 연출이 필요할 때만 engine/production/direct.cjs에 새 모듈을 연결한다.

```powershell
node tools/studio.cjs plan 10
node tools/studio.cjs preview 10
node tools/studio.cjs render 10
node tools/studio.cjs collect 10
```

- plan은 음성·장면 파일까지 생성한다. preview는 cache/preview/ep10에 영상을 만든다.
- render는 renders/ep10에 작업 결과를 만든다. 같은 대본은 재사용하고, 다른 대본은 ep10-r2처럼 분리한다. 1화는 render만 지원한다.
- collect는 완성물만 output/ep10에 복사한다. 변형을 선택하려면 마지막에 r2를 붙인다. 이미 다른 내용의 파일이 있으면 중단한다. 문안과 별도 자막은 직접 작성해 넣을 수 있다.
- 새 회차를 tools/editions.json에 등록하고 node tools/gallery.cjs를 실행하면 작품 목록을 갱신한다. 목록은 기본 작업 폴더를 사용한다.

## V11.4 시연

```powershell
node tools/v114-demo.cjs v114-lunchreview
```

같은 점심 대사로 사무실과 탕비실의 소품·배경 움직임을 비교합니다. 대본 옵션과 검사 항목은 [사용법](docs/사용법.md#v114--상황이-보이는-배경)에 있습니다.

## V11.3 시연

```powershell
node tools/v113-demo.cjs v113-ep10review ep10
```

서류·치킨 봉투·닭다리 구도를 기존 더빙으로 비교합니다. [사용법](docs/사용법.md#v113--손과-소품이-읽히는-구도)에서 대본 옵션과 검수 항목을 확인합니다.

## V11.2 시연

```powershell
node tools/v112-demo.cjs v112-check2
```

보너스 봉투와 점심 메뉴 회의의 기존 더빙을 재사용해 V11.1과 V11.2를 비교합니다. [사용법](docs/사용법.md)의 V11.2 항목에서 결과와 제한 사항을 확인합니다.

## V11.1 시연

```powershell
node tools/v111-demo.cjs v111-check4
```

급정거, 고개 돌리기, 몸 돌리기를 기존과 새 방식으로 비교합니다. 실행마다 새 이름을 쓰고 [사용법의 V11.1](docs/사용법.md#v111--귀와-가방-사원증과-옷의-잔동작)을 확인하세요.

## V10 시연

```powershell
node tools/v10-demo.cjs
```

docs/V10-예시대본.json으로 engine/test_out/v101/new(V10)와 previous(이전 일반 제작)를 렌더하고 비교 영상 compare-new.mp4를 만든다. V10.0 결과는 engine/test_out/v10에 그대로 둔다.

V10.2(달리기·봉투 전달·한입)는 docs/V10.2-예시대본.json으로 시연한다.

```powershell
node engine/production/make.cjs docs/V10.2-예시대본.json --out engine/test_out/v102/new
```

V10.3(여섯 명 한 장면: 실측 윤곽 배치·말 상대 시선·카메라 각도·충돌 판정)은 docs/V10.3-예시대본.json으로 시연한다. 출력 경로는 실행마다 새로 정한다(docs/모찌-스킬-추천.md).

```powershell
node engine/production/make.cjs docs/V10.3-예시대본.json --out engine/test_out/skills-<시각>/render
```

## 검증 및 설치

```powershell
npm test
node tools/verify.cjs
node engine/production/locations.cjs
```

Node.js 22, Chrome, Python 3.13 환경을 사용한다. 새 PC에서는 npm --prefix engine ci, python -m venv .venv, .venv/Scripts/python.exe -m pip install -r engine/requirements.txt 순으로 설치하고 로컬 Supertonic 3 모델을 준비한다. 이 PC의 .venv는 그대로 사용한다.
