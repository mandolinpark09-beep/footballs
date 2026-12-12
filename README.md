# TactiQ 1.0

**Analyze. Understand. Improve.**

경기 영상·위치 데이터를 지도자가 바로 쓸 수 있는 **그림과 문장**으로 바꿔 주는 축구 전술 분석 웹앱입니다.
축구장 105×68 위에 선수 배치·움직임·공간을 다시 그리고, 모든 문장에 근거 수치와 장면(초) 링크를 붙입니다.

- 라이브: https://mandolinpark09-beep.github.io/footballs/ — `gh-pages` 브랜치의 빌드 산출물이 그대로 배포됩니다.
- 저장소: https://github.com/mandolinpark09-beep/footballs
- 2.0 첫 조각 — 영상 → CSV: [`colab/tactiq_video_to_csv.ipynb`](colab/tactiq_video_to_csv.ipynb) (무료 Colab GPU)
- 설계서: [`docs/tactiq-spec.md`](docs/tactiq-spec.md)

## 이번 버전이 실제로 하는 것

| 기능 | 상태 |
| --- | --- |
| 20열 검출 CSV 업로드 (59,758행 / 13.7MB) | ✅ 브라우저 Web Worker 파싱 |
| 내장 샘플 경기 (0–95초, 7,458행, 익명 처리) | ✅ 첫 화면에서 3클릭 |
| 전술 보드: 시간 슬라이더·재생·배속·궤적·히트맵·선수 등번호 | ✅ |
| 손 태깅 · 전술 화살표 · 장면 마커 · 되돌리기 20단계 | ✅ |
| 3층 인사이트(관찰/가설/해석) + 모든 문장에 근거·장면 링크 | ✅ 규칙 엔진 5종 |
| 핵심 지표: 폭·깊이·Compactness·라인 단절·수비 블록 높이 + 정확/근사/부족 배지 | ✅ |
| 공간 분석: 12×8 점유 격자, 빈 공간, 팀 A/B, 시간 구간 비교 | ✅ |
| 선수 식별표(수동) + 데이터 품질 패널(행·ID 단편화·팀 편향·신뢰도) | ✅ |
| 리포트: 요약 3줄·지표·문제 장면·선수 카드·훈련 드릴·카운트다운 타이머 | ✅ |
| 내보내기: PNG / 인쇄(PDF) / 지표 CSV / 식별표 CSV | ✅ |
| 로컬 자동 저장 (IndexedDB) | ✅ 기기 안에만 저장 |
| 영상 자동 인식(탐지·추적) | 🔜 2.0 — `colab/` 노트북으로 영상 → CSV |

## 무엇을 하지 않는가 (정직한 경계)

- 영상에서 선수를 자동 인식하지 않습니다. 입력은 **검출 CSV 또는 손 태깅**입니다.
- 선수 이름을 OCR로 추정하지 않습니다. 이름은 **수동 연결표**입니다.
- `x_norm`/`y_norm`은 **화면 투영 좌표**입니다. 105×68m로 환산한 **근사값**이며 실제 경기장 실측이 아닙니다. 모든 수치에 `근사` 배지를 붙입니다.
- 볼 소유·이벤트 데이터가 없어 점유율은 **검출 비중**으로만 표기하고, 압박·전환 지표는 만들지 않습니다.
- 데이터가 부족하면(프레임당 검출 < 60%) 개인 전술 판단을 **보류**하고 경고를 띄웁니다.

## 시작하기

```bash
npm install
npm run dev      # http://localhost:5173/footballs/
npm run build    # 타입체크 + 프로덕션 빌드 (dist/)
npm run preview
```

- Node 20+ / npm 10+
- 배포는 `main` 브랜치 push 시 GitHub Actions가 `dist/`를 Pages로 올립니다 (`.github/workflows/deploy.yml`).
  워크플로 원본은 [`docs/deploy-workflow.yml`](docs/deploy-workflow.yml)에 있으며, `.github/workflows/deploy.yml`로 옮겨 커밋하면 Actions 배포가 켜집니다(저장소에 워크플로 파일을 쓰려면 해당 권한이 있는 계정으로 커밋해야 합니다).
- 다른 호스트(루트 경로)에 올릴 때는 `VITE_BASE=/ npm run build`.

## 데이터 형식 (20열)

`frame, time_sec, track_id, x1, y1, x2, y2, center_x, center_y, x_norm, y_norm, jersey_r, jersey_g, jersey_b, confidence, team_cluster, team, time_bucket, x_smooth, y_smooth`

- 필수: `track_id`, `x_norm`, `y_norm` (없으면 업로드 거부 · 어느 열이 없는지 표시)
- `time_sec`이 없으면 `frame / 25`로 계산, 좌표는 0~1로 clip
- `team` 라벨은 `팀 A|team_a|home` → A, `팀 B|team_b|away` → B로 정규화하고, 없으면 `team_cluster`(0/1)를 임의 매핑하며 배지로 알립니다.

## 영상 → CSV (Colab, 2.0 첫 조각)

경기 영상을 넣으면 YOLO11 + ByteTrack으로 선수·공을 추적하고, 유니폼 색으로 두 팀을 나눠 이 앱이 읽는 20열 CSV를 만들어 주는 무료 Colab 노트북이 [`colab/`](colab/)에 있습니다.

- [노트북 열기(Colab)](https://colab.research.google.com/github/mandolinpark09-beep/footballs/blob/main/colab/tactiq_video_to_csv.ipynb) — T4 GPU 런타임 선택 후 위에서부터 실행
- 로컬 검증: `python colab/verify_pipeline.py` (GPU 없이 합성 영상으로 파이프라인·스키마 확인)
- 자세한 사용법과 한계: [`colab/README.md`](colab/README.md)

## 폴더

```
src/lib/csv.ts      CSV 파싱·검증·품질 리포트
src/lib/metrics.ts  프레임 집계·지표·히트 격자·선수 통계
src/lib/rules.ts    규칙 기반 인사이트(관찰/가설/해석)·장면·요약·선수 카드
src/lib/store.tsx   상태·되돌리기 20단계·IndexedDB 자동 저장
src/components/     Pitch(SVG 축구장) · Timeline · InsightList · MetricCard · QualityPanel · Timer
src/pages/          Home · Board · Space · Roster · Report
```

## 검증 스크립트

`test/core.test.ts`는 분석 코어(파싱·지표·규칙 엔진)를 헤드리스로 확인합니다.

```bash
npx esbuild test/core.test.ts --bundle --platform=node --outfile=test/core.test.mjs --format=esm
node test/core.test.mjs
```

- 내장 데모(`public/sample-detections.csv`) 스모크 검증은 항상 실행됩니다.
- 실측 20열 경기 CSV(59,758행)는 **이 저장소에 포함되어 있지 않습니다**(실제 경기 기록이라 히스토리에서 제외).
  실측 수치 검증까지 돌리려면 `TACTIQ_CSV=/경로/detections.csv node test/core.test.mjs`처럼 파일을 지정하세요.
  파일이 없으면 해당 부분만 `SKIP`하고 정상 종료합니다.

## 개인정보

모든 데이터는 브라우저 안(IndexedDB)에만 저장되고 서버로 전송되지 않습니다. 공유하려면 PNG·PDF·CSV로 내보내세요. 이름 숨김(등번호만) 옵션이 리포트에 있습니다.
