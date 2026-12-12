# Colab: 경기 영상 → TactiQ 20열 CSV

경기 영상 하나를 넣으면 선수·공 탐지 → 추적 → 유니폼 색 팀 분류 → 좌표 변환 → **TactiQ 20열 CSV**를 만들어 주는 무료 Colab 노트북입니다.
나온 CSV는 [TactiQ 웹앱](https://mandolinpark09-beep.github.io/footballs/) 홈 화면에 그대로 올려 전술 보드 · 공간 분석 · 리포트까지 쓸 수 있습니다.

- 노트북: [`tactiq_video_to_csv.ipynb`](tactiq_video_to_csv.ipynb)
- 바로 열기: https://colab.research.google.com/github/mandolinpark09-beep/footballs/blob/main/colab/tactiq_video_to_csv.ipynb
- 저장소: https://github.com/mandolinpark09-beep/footballs

## 쓰는 순서

1. Colab에서 위 링크를 엽니다. (저장소가 public이라 별도 권한이 필요 없습니다)
2. `런타임 → 런타임 유형 변경 → 하드웨어 가속기: T4 GPU` 선택 (무료)
3. 셀을 위에서부터 실행합니다. `2) 설정` 셀에서 영상 경로와 분석 구간만 바꾸면 됩니다.
   - 처음에는 `END_SEC = 60`처럼 **짧게 잘라** CSV가 잘 나오는지 먼저 확인하세요.
   - 영상을 올리려면 `VIDEO_PATH = ""` 그대로 두고 실행하면 업로드 창이 뜹니다.
4. 맨 아래 `9) 한 번에 실행` 셀 하나로 전체를 돌려도 됩니다.

만들어지는 파일

| 파일 | 설명 |
| --- | --- |
| `tactiq_detections.csv` | TactiQ에 올리는 20열 검출 파일 |
| `tactiq_detections_balls.csv` | 공 위치(참고용, 앱에는 올리지 않음) |
| `tactiq_cache/*.pkl` | 추론 결과 캐시 — 설정이 같으면 재추론하지 않음 |

## 파이프라인이 하는 일

| 단계 | 방법 |
| --- | --- |
| 탐지·추적 | Ultralytics YOLO11(COCO person·sports ball) + ByteTrack / BoT-SORT |
| 팀 분류 | 트랙별 유니폼 상의 색(중앙값) → K-Means(k=2), 검출 비중이 `MIN_TEAM_SHARE`보다 작은 군집은 `미분류` |
| 공 분리 | COCO class 32를 따로 모아 별도 CSV로 저장 |
| 좌표 | 기본은 화면 비율(`x/W`, `y/H`), 선택 시 4점 호모그래피로 105×68m 기준 변환 |
| 평활화 | 트랙별 이동평균 → `x_smooth`, `y_smooth` |
| 검증 | 열 이름·순서, 결측, 0~1 범위, 팀 라벨, 프레임 내 중복, 품질 요약(앱 품질 패널과 같은 계산) |

## 20열 스키마

앱의 `src/lib/csv.ts`(`SAMPLE_COLUMNS`)와 같은 순서입니다.

```
frame, time_sec, track_id, x1, y1, x2, y2, center_x, center_y,
x_norm, y_norm, jersey_r, jersey_g, jersey_b, confidence,
team_cluster, team, time_bucket, x_smooth, y_smooth
```

앱이 없으면 거부하는 필수 열은 `track_id`, `x_norm`, `y_norm` 셋뿐이지만, 20열을 모두 채워야 품질 패널·팀 비중·히트맵이 정확히 동작합니다.

## 검증 (로컬, GPU 없이)

`verify_pipeline.py`는 GPU도 ultralytics도 없이 파이프라인을 실제로 돌려 봅니다.

```bash
pip install numpy pandas scikit-learn opencv-python-headless matplotlib
python colab/verify_pipeline.py
```

하는 일:

1. 노트북 JSON 구조와 모든 코드 셀 문법 검사
2. 합성 영상(빨강 5명 · 파랑 4명 · 심판 1명 · 공 1개)을 만들고, YOLO 대신 색 검출기를 끼워 실제 파이프라인 실행
3. 결과 CSV가 앱 20열 스키마와 같은지, 좌표·팀 분류·검증 셀·캐시·프레임당 인원 제한이 기대대로인지 확인

마지막 실행 결과: **65개 검사 전부 통과**. 생성된 합성 CSV(7,500행 · 750프레임 · 팀 A 3,750 / 팀 B 3,000 / 미분류 750)를 라이브 앱에 업로드해 확인한 값도 일치했습니다.

| 항목 | 파이프라인 출력 | 앱 품질 패널 |
| --- | --- | --- |
| 관측 행 수 | 7,500 | 7,500 |
| 프레임 | 750 (커버리지 100%) | 750 |
| Track ID | 10 | 10 |
| 프레임당 검출 | 10.0명 (45.5%) | 10.0명 (45%) |
| 평균 신뢰도 | 0.900 | 0.900 |
| 팀 편향 | A 3,750 · B 3,000 · 미분류 750 | 50:50 (같은 값) |

## 한계

- 유니폼 색이 비슷한 두 팀은 자동 분류가 어긋납니다(`SWAP_TEAMS`로 뒤집거나 앱 선수 식별표로 보정).
- 골키퍼·심판은 `미분류`가 되거나 한쪽 팀에 섞입니다.
- 카메라가 줌·이동하는 중계 영상은 4점 호모그래피 하나로 커버되지 않습니다.
- 등번호 OCR, 오래 가려진 선수의 ID 재연결, 볼 소유·이벤트는 다루지 않습니다(2.0 이후 과제).
- 무료 Colab 세션은 끊길 수 있습니다. 긴 영상은 10~15분 단위로 잘라 여러 번 돌리는 편이 안전합니다.

## 개인정보

영상은 Colab 런타임(Google 서버)으로 업로드됩니다. 결과 CSV에는 선수 이름·얼굴이 들어가지 않고 좌표·유니폼 색·신뢰도만 담깁니다.
