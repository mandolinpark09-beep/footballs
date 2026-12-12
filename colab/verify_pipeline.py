#!/usr/bin/env python3
"""TactiQ Colab 노트북(tactiq_video_to_csv.ipynb) 로컬 검증.

GPU도 ultralytics도 없이 돌리는 검증입니다.

1. 노트북 JSON 구조와 모든 코드 셀의 문법(compile)을 확인합니다.
2. 합성 영상(색 사각형 = 선수 5+4명, 심판 1명, 공 1개)을 만들고,
   YOLO 대신 색 검출기로 흉내 낸 가짜 모델을 끼워 파이프라인을 실제로 실행합니다.
3. 나온 CSV가 웹앱 `src/lib/csv.ts`의 20열 스키마와 정확히 같은지, 좌표·팀·검증 셀이
   기대대로 동작하는지 확인합니다.

실행:
    python colab/verify_pipeline.py            # 전체 검증
    python colab/verify_pipeline.py --keep-csv # 합성 CSV를 workspace/downloads 에 남김
"""
from __future__ import annotations

import io
import json
import os
import re
import sys
import tempfile
import types
from contextlib import redirect_stdout
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
NB_PATH = HERE / "tactiq_video_to_csv.ipynb"
CSV_TS = REPO / "src" / "lib" / "csv.ts"

FAILURES: list[tuple[str, str]] = []
CHECKS = 0


def check(name: str, cond: bool, detail: str = "") -> bool:
    global CHECKS
    CHECKS += 1
    if not cond:
        FAILURES.append((name, detail))
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))
    return bool(cond)


# --------------------------------------------------------------------------- 노트북 구조
def strip_magics(src: str) -> str:
    """%pip, !apt 같은 IPython 매직/셸 줄을 pass 로 바꿔 순수 파이썬으로 만듭니다."""
    out = []
    for line in src.splitlines():
        out.append("pass" if re.match(r"^\s*[%!]", line) else line)
    return "\n".join(out)


def cell_tag(src: str) -> str:
    m = re.match(r"#\s*tactiq-cell:\s*(\S+)", src)
    return m.group(1) if m else ""


def load_notebook():
    nb = json.loads(NB_PATH.read_text(encoding="utf-8"))
    check("노트북 JSON 로드", True, str(NB_PATH.relative_to(REPO)))
    check("nbformat 4", nb.get("nbformat") == 4, str(nb.get("nbformat")))
    cells = nb.get("cells", [])
    check("셀 20개 이상", len(cells) >= 20, f"{len(cells)}개")
    check("모든 셀에 source 리스트", all(isinstance(c.get("source"), list) for c in cells))
    check("코드 셀에 outputs 키", all("outputs" in c for c in cells if c["cell_type"] == "code"))
    check("마크다운 셀 비어 있지 않음",
          all("".join(c["source"]).strip() for c in cells if c["cell_type"] == "markdown"))

    tags = [cell_tag("".join(c["source"])) for c in cells if c["cell_type"] == "code"]
    tags = [t for t in tags if t]
    check("코드 셀 태그 중복 없음", len(tags) == len(set(tags)), f"{len(tags)}개 태그")
    for need in ["config", "video", "tracking", "teams", "coords", "csv", "deliver"]:
        check(f"셀 태그 존재: {need}", need in tags)

    bad = []
    for i, c in enumerate(cells):
        if c["cell_type"] != "code":
            continue
        src = strip_magics("".join(c["source"]))
        try:
            compile(src, f"<cell{i}>", "exec")
        except SyntaxError as exc:
            bad.append(f"cell{i}: {exc}")
    check("모든 코드 셀 문법 통과", not bad, "; ".join(bad))

    return nb, cells


# --------------------------------------------------------------------------- 가짜 환경
def install_google_colab_stub():
    google = types.ModuleType("google")
    google.__path__ = []  # type: ignore[attr-defined]
    colab = types.ModuleType("google.colab")
    files = types.ModuleType("google.colab.files")
    drive = types.ModuleType("google.colab.drive")

    def _fail(kind):
        def _f(*a, **k):
            raise RuntimeError(f"stub: {kind} is unavailable in local verification")
        return _f

    files.upload = _fail("upload")          # type: ignore[attr-defined]
    files.download = _fail("download")      # type: ignore[attr-defined]
    drive.mount = _fail("drive.mount")      # type: ignore[attr-defined]
    colab.files = files                     # type: ignore[attr-defined]
    colab.drive = drive                     # type: ignore[attr-defined]
    google.colab = colab                    # type: ignore[attr-defined]
    sys.modules.update({
        "google": google,
        "google.colab": colab,
        "google.colab.files": files,
        "google.colab.drive": drive,
    })


class _Tensor:
    """torch 텐서 흉내 (detach → cpu → numpy 체인)."""

    def __init__(self, arr):
        self.arr = np.asarray(arr)

    def detach(self):
        return self

    def cpu(self):
        return self

    def numpy(self):
        return self.arr


class _Boxes:
    def __init__(self, xyxy, conf, cls, ids):
        self.xyxy = _Tensor(xyxy)
        self.conf = _Tensor(conf)
        self.cls = _Tensor(cls)
        self.id = _Tensor(ids) if ids is not None else None

    def __len__(self):
        return len(self.xyxy.arr)


class _Result:
    def __init__(self, boxes):
        self.boxes = boxes


def _detect_by_color(frame):
    """합성 영상에서 색으로 선수·심판·공을 찾아 ultralytics boxes 모양으로 돌려줍니다."""
    import cv2

    b, g, r = cv2.split(frame)
    specs = [
        ("red", ((r > 150) & (g < 90) & (b < 90)), 0, 100),
        ("blue", ((b > 150) & (g < 90) & (r < 90)), 0, 200),
        ("ref", ((r < 70) & (g < 70) & (b < 70)), 0, 900),
        ("ball", ((r > 200) & (g > 200) & (b > 200)), 32, 50),
    ]
    xyxy, conf, cls, ids = [], [], [], []
    for _name, cond, klass, id_base in specs:
        mask = cond.astype(np.uint8) * 255
        n, _labels, stats, centroids = cv2.connectedComponentsWithStats(mask, 8)
        comps = [(stats[i], centroids[i]) for i in range(1, n) if stats[i][4] >= 60]
        comps.sort(key=lambda sc: float(sc[1][0]))          # x 순서로 안정적인 ID
        for k, (st, _c) in enumerate(comps):
            x, y, w, h = (int(v) for v in st[:4])
            xyxy.append([x, y, x + w, y + h])
            conf.append(0.9)
            cls.append(klass)
            ids.append(id_base + k)
    return _Boxes(
        np.array(xyxy, dtype=float).reshape(-1, 4),
        np.array(conf, dtype=float),
        np.array(cls, dtype=int),
        np.array(ids, dtype=int) if ids else None,
    )


class FakeYOLO:
    """ultralytics.YOLO 대역. track() 호출 수를 세어 캐시 동작을 확인합니다."""

    calls = 0

    def __init__(self, model_name="yolo11n.pt"):
        self.model_name = model_name

    def track(self, frame, **kwargs):
        FakeYOLO.calls += 1
        return [_Result(_detect_by_color(frame))]


def install_ultralytics_stub():
    ul = types.ModuleType("ultralytics")
    ul.YOLO = FakeYOLO          # type: ignore[attr-defined]
    ul.__version__ = "stub"     # type: ignore[attr-defined]
    sys.modules["ultralytics"] = ul


def make_video(path: Path, frames: int = 60, size=(640, 360), fps: float = 25.0):
    """합성 경기 영상: 빨강 5명 · 파랑 4명 · 검정 심판 1명 · 흰 공 1개."""
    import cv2

    w, h = size
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), fps, (w, h))
    if not writer.isOpened():
        raise RuntimeError("VideoWriter 를 열지 못했습니다 (MJPG 사용 불가)")
    for t in range(frames):
        frame = np.zeros((h, w, 3), np.uint8)
        frame[:] = (50, 140, 60)                       # 잔디(초록)
        for i in range(5):                             # 빨강 팀
            x = 40 + 100 * i + 2 * (t % 12)
            y = 80 + 30 * (i % 2)
            cv2.rectangle(frame, (x, y), (x + 26, y + 60), (32, 32, 208), -1)
        for i in range(4):                             # 파랑 팀
            x = 50 + 100 * i + 2 * (t % 12)
            y = 250 + 20 * (i % 2)
            cv2.rectangle(frame, (x, y), (x + 26, y + 60), (200, 40, 40), -1)
        cv2.rectangle(frame, (560, 20), (582, 74), (25, 25, 25), -1)   # 심판
        cv2.circle(frame, (100 + 4 * t, 170), 6, (255, 255, 255), -1)  # 공
        writer.write(frame)
    writer.release()
    return path


# --------------------------------------------------------------------------- 노트북 실행
def exec_notebook(cells, ns, skip=("install", "imports"), path_rewrite=None):
    """path_rewrite=(old, new) 이면 Colab 고정 경로(/content)를 임시 폴더로 바꿔 실행합니다."""
    executed = []
    for i, c in enumerate(cells):
        if c["cell_type"] != "code":
            continue
        src = "".join(c["source"])
        tag = cell_tag(src)
        if tag in skip:
            print(f"  · skip 셀 [{tag}] (Colab 전용 설치/임포트)")
            continue
        code = strip_magics(src)
        if path_rewrite:
            code = code.replace(path_rewrite[0], path_rewrite[1])
        if tag == "runall":
            # 자동 실행 줄은 떼고, 함수만 정의한 뒤 검증에서 직접 호출합니다.
            code = "\n".join(l for l in code.splitlines() if not l.startswith("df = run_all"))
        exec(compile(code, f"<cell{tag or i}>", "exec"), ns)
        executed.append(tag or f"cell{i}")
    return executed


def app_schema():
    ts = CSV_TS.read_text(encoding="utf-8")
    m = re.search(r"export const SAMPLE_COLUMNS = \[(.*?)\];", ts, re.S)
    if not m:
        raise SystemExit("src/lib/csv.ts 에서 SAMPLE_COLUMNS 를 찾지 못했습니다")
    return re.findall(r"'([^']+)'", m.group(1))


# --------------------------------------------------------------------------- 검증 본체
def main() -> int:
    keep_csv = "--keep-csv" in sys.argv
    print("### 1. 노트북 구조 검사")
    nb, cells = load_notebook()

    print("\n### 2. 앱 20열 스키마 추출")
    schema = app_schema()
    check("앱 스키마 20열", len(schema) == 20, ", ".join(schema))

    print("\n### 3. 가짜 환경 구성 (Colab · ultralytics 대역)")
    install_google_colab_stub()
    install_ultralytics_stub()
    work = Path(tempfile.mkdtemp(prefix="tactiq_verify_"))
    video = make_video(work / "synthetic_match.avi")
    check("합성 영상 생성", video.exists() and video.stat().st_size > 1000,
          f"{video.stat().st_size / 1024:.0f} KB")

    print("\n### 4. 노트북 셀 실행")
    ns: dict = {"__name__": "__verify__"}
    ns["__builtins__"] = __builtins__
    executed = exec_notebook(cells, ns, path_rewrite=("/content/", f"{work}/"))
    check("실행된 셀 수", len(executed) >= 8, ", ".join(executed))

    ns["OUT_DIR"] = str(work / "out")
    ns["CACHE_DIR"] = str(work / "cache")
    check("노트북 컬럼 == 앱 SAMPLE_COLUMNS", list(ns["CSV_COLUMNS"]) == schema)

    # ---- 4-1. 탐지·추적
    print("\n### 5. 탐지·추적 (합성 영상 60프레임)")
    ns["START_SEC"], ns["END_SEC"] = 0.0, None
    payload = ns["run_tracking"](str(video), use_cache=False)
    check("프레임 60장 처리", len(payload["frames_done"]) == 60, str(len(payload["frames_done"])))
    check("선수 검출 600개(10명 × 60프레임)", len(payload["players"]) == 600, str(len(payload["players"])))
    check("공 검출 60개", len(payload["balls"]) == 60, str(len(payload["balls"])))
    check("track_id 부여", all(p["track_id"] >= 0 for p in payload["players"]))
    jerseys = [p["jersey"] for p in payload["players"] if p["jersey"]]
    check("유니폼 색 샘플링", len(jerseys) >= 540, f"{len(jerseys)}개 샘플")

    # ---- 4-2. 팀 분류
    print("\n### 6. 팀 분류 (K-Means k=2)")
    model = ns["classify_teams"](payload)
    red_ids = {100, 101, 102, 103, 104}
    blue_ids = {200, 201, 202, 203}
    red_teams = {model["track_team"].get(i, "?") for i in red_ids}
    blue_teams = {model["track_team"].get(i, "?") for i in blue_ids}
    check("빨강 5트랙 = 한 팀", len(red_teams) == 1 and "?" not in red_teams, str(red_teams))
    check("파랑 4트랙 = 다른 팀", len(blue_teams) == 1 and "?" not in blue_teams, str(blue_teams))
    check("두 팀이 서로 다름", red_teams != blue_teams, f"{red_teams} vs {blue_teams}")
    check("검출 많은 빨강 = 팀 A", red_teams == {ns["TEAM_A"]}, str(red_teams))
    swapped = ns["classify_teams"](payload, swap=True)
    check("SWAP_TEAMS 뒤집힘", swapped["track_team"].get(100) == ns["TEAM_B"],
          str(swapped["track_team"].get(100)))

    ns["assign_teams"](payload, model)
    ref_rows = [p for p in payload["players"] if p["track_id"] == 900]
    check("심판(검정) = 미분류", ref_rows and all(p["team"] == ns["TEAM_U"] for p in ref_rows),
          f"{len(ref_rows)}행")

    # ---- 4-3. 좌표
    print("\n### 7. 좌표 변환")
    mapper = ns["PitchMapper"](payload["W"], payload["H"], use_homography=False)
    x, y = mapper(320, 180)
    check("비율 매핑 중심 (320,180) → (0.5, 0.5)", abs(x - 0.5) < 1e-6 and abs(y - 0.5) < 1e-6, f"{x},{y}")
    xo, yo = mapper(-50, 900)
    check("범위 밖 좌표 clip", xo == 0.0 and yo == 1.0, f"{xo},{yo}")

    # 필드 사각형(20,20)-(620,340) → 피치 전체로 펴는 호모그래피
    homography = ns["PitchMapper"](
        payload["W"], payload["H"], use_homography=True,
        image_quad=[(20, 20), (620, 20), (620, 340), (20, 340)],
        pitch_quad=[(0.0, 0.0), (105.0, 0.0), (105.0, 68.0), (0.0, 68.0)],
    )
    hx, hy = homography(320, 180)
    ex, ey = (320 - 20) / 600.0, (180 - 20) / 320.0
    check("호모그래피 = 선형 기대값", abs(hx - ex) < 0.01 and abs(hy - ey) < 0.01,
          f"({hx:.3f},{hy:.3f}) vs ({ex:.3f},{ey:.3f})")
    hx0, hy0 = homography(20, 20)
    check("호모그래피 모서리 (20,20) → (0,0)", abs(hx0) < 1e-4 and abs(hy0) < 1e-4, f"{hx0:.4f},{hy0:.4f}")

    # ---- 4-4. CSV
    print("\n### 8. 20열 CSV 생성·검증")
    df = ns["build_dataframe"](payload, mapper=mapper)
    check("행 수 600", len(df) == 600, str(len(df)))
    check("열 이름·순서 = 앱 스키마", list(df.columns) == schema, str(len(df.columns)))
    check("필수 열 결측 없음", bool(df[["track_id", "x_norm", "y_norm"]].notna().all().all()))
    check("x_norm 0~1", bool(df["x_norm"].between(0, 1).all()))
    check("y_norm 0~1", bool(df["y_norm"].between(0, 1).all()))
    check("frame 오름차순", bool(df["frame"].is_monotonic_increasing))
    check("팀 라벨 3종 이내", set(df["team"].unique()) <= {"팀 A", "팀 B", "미분류"}, str(sorted(df["team"].unique())))
    check("time_bucket = 30초 구간", set(df["time_bucket"].unique()) <= {"0초", "30초"}, str(sorted(df["time_bucket"].unique())))
    check("x_smooth 존재·범위", bool(df["x_smooth"].between(0, 1).all()))
    check("confidence 0~1", bool(df["confidence"].between(0, 1).all()))
    row = df.iloc[0]
    check("x_norm = center_x / 영상폭", abs(row["x_norm"] - round(row["center_x"] / 640.0, 5)) < 1e-4,
          f"{row['x_norm']} vs {row['center_x'] / 640:.5f}")

    buf = io.StringIO()
    with redirect_stdout(buf):
        ok = ns["validate_dataframe"](df)
    check("노트북 자체 검증 통과", ok is True, buf.getvalue().strip().splitlines()[0])

    broken = df.copy()
    broken.columns = [schema[1], schema[0]] + schema[2:]
    with redirect_stdout(io.StringIO()):
        broken_ok = ns["validate_dataframe"](broken)
    check("열 순서가 틀리면 검증 FAIL", broken_ok is False)

    csv_path = Path(ns["save_csv"](df, str(work / "out" / "tactiq_detections.csv")))
    check("CSV 파일 저장", csv_path.exists() and csv_path.stat().st_size > 10_000,
          f"{csv_path.stat().st_size / 1024:.0f} KB")

    import pandas as pd

    reread = pd.read_csv(csv_path)
    check("다시 읽은 열 순서 유지", list(reread.columns) == schema)
    check("다시 읽은 행 수 600", len(reread) == 600, str(len(reread)))

    ball_df = ns["build_ball_dataframe"](payload, mapper=mapper)
    check("공 CSV 60행", ball_df is not None and len(ball_df) == 60, str(0 if ball_df is None else len(ball_df)))
    check("공 CSV 팀 = 미분류", bool((ball_df["team"] == "미분류").all()))

    # ---- 4-5. 캐시
    print("\n### 9. 캐시 동작")
    FakeYOLO.calls = 0
    ns["run_tracking"](str(video), use_cache=True)
    first = FakeYOLO.calls
    payload_cached = ns["run_tracking"](str(video), use_cache=True)
    check("첫 실행만 추론", first == 60 and FakeYOLO.calls == 60, f"{first} → {FakeYOLO.calls}")
    check("캐시에서 같은 결과", len(payload_cached["players"]) == 600, str(len(payload_cached["players"])))

    # ---- 4-6. 프레임당 인원 제한
    print("\n### 10. MAX_PLAYERS_PER_FRAME")
    FakeYOLO.calls = 0
    ns["MAX_PLAYERS_PER_FRAME"] = 6
    limited = ns["run_tracking"](str(video), use_cache=False)
    check("프레임당 6명 → 360행", len(limited["players"]) == 360, str(len(limited["players"])))
    check("신뢰도 상위만 유지", all(p["conf"] == 0.9 for p in limited["players"]))
    ns["MAX_PLAYERS_PER_FRAME"] = None

    # ---- 4-7. 빈 입력
    print("\n### 11. 빈 입력 방어")
    raised = False
    try:
        with redirect_stdout(io.StringIO()):
            ns["build_dataframe"]({"W": 640, "H": 360, "players": [], "balls": []}, mapper=mapper)
    except ValueError:
        raised = True
    check("검출 0개면 ValueError", raised)

    # ---- 4-8. 미확정 ID(-1) 행이 있어도 검증이 통과해야 함
    print("\n### 12. 미확정 track_id(-1) 처리")
    untracked_df = df.copy()
    idx = untracked_df.index[:5]
    untracked_df.loc[idx, "track_id"] = -1
    with redirect_stdout(io.StringIO()) as untracked_buf:
        untracked_ok = ns["validate_dataframe"](untracked_df)
    check("track_id -1 중복이 FAIL이 아님", untracked_ok is True,
          untracked_buf.getvalue().strip().splitlines()[0])
    check("미확정 ID 행 수 보고", "미확정 ID 5행" in untracked_buf.getvalue(), "")

    # ---- 4-9. 원클릭 경로
    print("\n### 13. run_all() 원클릭 경로")
    ns["START_SEC"], ns["END_SEC"] = 0.0, None
    out_dir = Path(ns["OUT_DIR"])
    with redirect_stdout(io.StringIO()) as run_buf:
        df_all = ns["run_all"](str(video), do_deliver=False)
    check("run_all 이 DataFrame 반환", len(df_all) == 600, str(len(df_all)))
    check("run_all 이 CSV 저장", (out_dir / "tactiq_detections.csv").exists())
    check("run_all 이 공 CSV 저장", (out_dir / "tactiq_detections_balls.csv").exists())
    check("run_all 출력에 검증 결과", "스키마 검증" in run_buf.getvalue())

    # ---- 4-9. 개인정보
    print("\n### 14. 개인정보 문자열 검사")
    text = NB_PATH.read_text(encoding="utf-8")
    # 저장소에 남기면 안 되는 값은 여기에 적지 않습니다.
    # 프로젝트별 금지어는 실행할 때 환경변수로 넘깁니다: TACTIQ_PRIVATE_TERMS="가|나"
    patterns = [
        (r"[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com)[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "이메일 주소"),
        (r"\b01\d[- ]?\d{3,4}[- ]?\d{4}\b", "휴대폰 번호"),
        (r"/Users/[^/\s\"']+", "개인 PC 경로"),
        (r"C:\\\\Users\\\\[^\\\s\"']+", "개인 PC 경로"),
    ]
    hits = [label for pattern, label in patterns if re.search(pattern, text)]
    extra = [t for t in os.environ.get("TACTIQ_PRIVATE_TERMS", "").split("|") if t]
    hits += [f"금지어:{t}" for t in extra if t in text]
    check("노트북에 개인정보 없음", not hits, ", ".join(hits))
    check("금지어 검사 실행됨", bool(extra), f"{len(extra)}개" if extra else "TACTIQ_PRIVATE_TERMS 미설정(건너뜀)")

    if keep_csv:
        out = Path("/workspace/downloads/tactiq_colab_synthetic_fixture.csv")
        out.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(out, index=False, encoding="utf-8")
        print(f"\n합성 CSV 보관: {out} ({len(df):,}행)")

    print("\n" + "=" * 60)
    if FAILURES:
        print(f"실패 {len(FAILURES)}건 / 검사 {CHECKS}건")
        for name, detail in FAILURES:
            print(f"  - {name} :: {detail}")
        return 1
    print(f"모든 검사 통과 ({CHECKS}건)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
