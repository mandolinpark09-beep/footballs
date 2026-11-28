import { heatGrid, metricsFor, windowMetrics, type DataIndex, type WindowMetrics } from './metrics';
import type { Badge, Identity, Insight, PlayerCard, QualityReport, Scene } from './types';

export interface AnalysisResult {
  insights: Insight[];
  scenes: Scene[];
  summary: string[];
  playerCards: PlayerCard[];
}

interface Win {
  t0: number;
  t1: number;
  m: WindowMetrics;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clock = (t: number) => `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

function windows(index: DataIndex): Win[] {
  const start = index.frames[0]?.t ?? 0;
  const end = index.frames[index.frames.length - 1]?.t ?? 0;
  const out: Win[] = [];
  const step = 15;
  const span = 30;
  for (let t = start; t + 5 <= end; t += step) {
    out.push({ t0: t, t1: Math.min(end, t + span), m: windowMetrics(index, t, Math.min(end, t + span)) });
  }
  return out;
}

/** Longest consecutive run of windows satisfying a predicate. */
function longestRun(ws: Win[], pred: (w: Win) => boolean): Win[] {
  let best: Win[] = [];
  let cur: Win[] = [];
  for (const w of ws) {
    if (pred(w)) {
      cur.push(w);
      if (cur.length > best.length) best = [...cur];
    } else cur = [];
  }
  return best;
}

export function analyze(index: DataIndex, quality: QualityReport, identity: Record<string, Identity>): AnalysisResult {
  const insights: Insight[] = [];
  const scenes: Scene[] = [];
  const ws = windows(index);
  const our = 'A';
  const opp = 'B';
  const dataOk = quality.slotCoverage >= 0.6 && quality.frameCoverage >= 0.6;
  const approx: Badge = 'approx';

  const addScene = (t: number, label: string, kind: Scene['kind'] = 'problem') => {
    const scene: Scene = { id: `scene_${scenes.length + 1}`, t, label, kind };
    scenes.push(scene);
    return scene;
  };

  // ---------- Rule 5 first: data sufficiency gate ----------
  if (!dataOk) {
    const s = addScene(index.frames[Math.floor(index.frames.length / 2)]?.t ?? 0, '데이터 보강 필요 지점', 'note');
    insights.push({
      id: 'ins_quality',
      layer: 'observation',
      text: `프레임당 평균 ${quality.meanPerFrame.toFixed(1)}명(22명 대비 ${Math.round(quality.slotCoverage * 100)}%)만 검출되어 개인 전술 판단은 보류합니다. 팀 단위 지표만 근사값으로 읽어 주세요.`,
      metricRefs: ['slot_coverage', 'frame_coverage'],
      sceneRefs: [s.id],
      confidence: 'low',
    });
  }

  // ---------- Rule 1: build-up width too narrow ----------
  const narrowRun = longestRun(ws, (w) => !!w.m.A && w.m.A.cx < 45 && w.m.A.width < 25 && w.m.A.n >= 4);
  if (narrowRun.length >= 2) {
    const w = narrowRun.reduce((a, b) => ((b.m.A?.width ?? 99) < (a.m.A?.width ?? 99) ? b : a));
    const width = w.m.A?.width ?? 0;
    const midT = Math.round((w.t0 + w.t1) / 2);
    const s = addScene(midT, `빌드업 폭 ${r1(width)}m 구간`);
    insights.push({
      id: 'ins_width',
      layer: 'observation',
      text: `${clock(narrowRun[0].t0)}–${clock(narrowRun[narrowRun.length - 1].t1)} 구간 우리 팀 평균 가로 폭이 ${r1(width)}m로, 후방(평균 x ${r1(w.m.A?.cx ?? 0)}m)에서 좁게 서 있었습니다(관측 ${w.m.A?.n.toFixed(1)}명/프레임).`,
      metricRefs: ['team_width'],
      sceneRefs: [s.id],
      confidence: approx,
    });
    insights.push({
      id: 'ins_width_h',
      layer: 'hypothesis',
      text: `폭이 좁았던 원인 후보: 풀백의 전진 폭 제한 또는 중앙 미드필더의 볼 쪽 쏠림. 확인 방법 — 해당 구간 왼쪽·오른쪽 터치라인 10m 이내 관측 비율을 따로 보세요.`,
      metricRefs: ['team_width'],
      sceneRefs: [s.id],
      confidence: 'low',
    });
    insights.push({
      id: 'ins_width_i',
      layer: 'interpretation',
      text: `후방에서 폭을 못 벌리면 전진 패스 경로가 중앙에 갇힙니다. 훈련 제안: 3대2 폭 유지 빌드업(터치라인 존 표시, 15m 이상 간격 유지 시 득점 인정).`,
      metricRefs: ['team_width'],
      sceneRefs: [s.id],
      confidence: approx,
    });
  }

  // ---------- Rule 1b: team width swing through the match ----------
  const widthSeries = ws.map((w) => ({ t: (w.t0 + w.t1) / 2, v: w.m.A?.width ?? null })).filter((x) => x.v !== null) as { t: number; v: number }[];
  if (widthSeries.length >= 4) {
    const widest = widthSeries.reduce((a, b) => (b.v > a.v ? b : a));
    const tightest = widthSeries.reduce((a, b) => (b.v < a.v ? b : a));
    const swing = r1(widest.v - tightest.v);
    if (swing >= 18) {
      const s = addScene(Math.round(tightest.t), `폭이 좁아진 ${r1(tightest.v)}m 구간`);
      insights.push({
        id: 'ins_width_swing',
        layer: 'observation',
        text: `우리 팀 가로 폭이 가장 넓을 때 ${r1(widest.v)}m(${clock(widest.t)})에서 가장 좁을 때 ${r1(tightest.v)}m(${clock(tightest.t)})까지 ${swing}m 변동했습니다. 프레임당 관측이 ${(ws.find((w) => Math.abs((w.t0 + w.t1) / 2 - tightest.t) < 1)?.m.A?.n ?? 0).toFixed(1)}명이라 폭 값은 검출 누락에 흔들릴 수 있습니다.`,
        metricRefs: ['team_width'],
        sceneRefs: [s.id],
        confidence: approx,
      });
      insights.push({
        id: 'ins_width_swing_i',
        layer: 'interpretation',
        text: `폭이 좁아진 구간은 전진 경로가 중앙에 몰렸을 수 있습니다. 훈련 제안: 터치라인 5m 존을 표시하고 한 번의 전환마다 반대편 윙어에게 15m 이상 패스를 요구하는 폭 유지 게임.`,
        metricRefs: ['team_width'],
        sceneRefs: [s.id],
        confidence: approx,
      });
    }
  }

  // ---------- Rule 2: line break ----------
  const gapRun = longestRun(ws, (w) => (w.m.A?.lineGap ?? 0) > 12);
  if (gapRun.length >= 2) {
    const w = gapRun.reduce((a, b) => ((b.m.A?.lineGap ?? 0) > (a.m.A?.lineGap ?? 0) ? b : a));
    const gap = w.m.A?.lineGap ?? 0;
    const s = addScene(Math.round((w.t0 + w.t1) / 2), `라인 단절 ${r1(gap)}m`);
    insights.push({
      id: 'ins_linegap',
      layer: 'observation',
      text: `${clock(gapRun[0].t0)}–${clock(gapRun[gapRun.length - 1].t1)}에 우리 팀 라인 사이 최대 간격이 ${r1(gap)}m까지 벌어졌습니다(권장 12m 이하).`,
      metricRefs: ['line_gap'],
      sceneRefs: [s.id],
      confidence: approx,
    });
    insights.push({
      id: 'ins_linegap_h',
      layer: 'hypothesis',
      text: `간격이 벌어진 두 라인 사이 공간이 상대 볼 운반자의 진입로로 쓰였을 가능성이 있습니다(볼 소유 데이터 없음 → 추정).`,
      metricRefs: ['line_gap'],
      sceneRefs: [s.id],
      confidence: 'low',
    });
    insights.push({
      id: 'ins_linegap_i',
      layer: 'interpretation',
      text: `수비 라인과 미드필드 라인의 거리 유지가 먼저입니다. 훈련 제안: 두 줄 간격 10m 유지하며 횡이동하는 4-4-2 블록 드릴(코치 신호에 따라 전 라인 동시 이동).`,
      metricRefs: ['line_gap'],
      sceneRefs: [s.id],
      confidence: approx,
    });
  }

  // ---------- Rule 3: block dropped unusually deep within this match ----------
  const blockSeries = ws.map((w) => ({ t: (w.t0 + w.t1) / 2, v: w.m.A?.blockX ?? null })).filter((x) => x.v !== null) as { t: number; v: number }[];
  if (blockSeries.length >= 4) {
    const avgBlock = blockSeries.reduce((a, b) => a + b.v, 0) / blockSeries.length;
    const lowest = blockSeries.reduce((a, b) => (b.v < a.v ? b : a));
    const highest = blockSeries.reduce((a, b) => (b.v > a.v ? b : a));
    if (lowest.v < avgBlock - 8 && lowest.v < 45) {
      const s = addScene(Math.round(lowest.t), `블록 하강 ${r1(lowest.v)}m`);
      const drop = r1(avgBlock - lowest.v);
      insights.push({
        id: 'ins_block',
        layer: 'observation',
        text: `${clock(lowest.t - 15)}–${clock(lowest.t + 15)} 우리 수비 블록이 이 경기 평균(${r1(avgBlock)}m)보다 ${drop}m 내려간 ${r1(lowest.v)}m였습니다. 가장 높았던 구간은 ${clock(highest.t)}의 ${r1(highest.v)}m입니다.`,
        metricRefs: ['block_height'],
        sceneRefs: [s.id],
        confidence: approx,
      });
      insights.push({
        id: 'ins_block_h',
        layer: 'hypothesis',
        text: `블록이 내려간 구간은 상대에게 공을 내준 시간대일 가능성이 있습니다(볼 소유 데이터 없음 → 추정). 같은 시간대 상대 검출 비중은 ${Math.round((ws.find((w) => Math.abs((w.t0 + w.t1) / 2 - lowest.t) < 1)?.m.possB ?? 0.5) * 100)}%였습니다.`,
        metricRefs: ['block_height'],
        sceneRefs: [s.id],
        confidence: 'low',
      });
      insights.push({
        id: 'ins_block_i',
        layer: 'interpretation',
        text: `블록이 낮아지면 회복 후 역습 거리가 길어집니다. 훈련 제안: 우리 진영 30m 존에서 볼 회수 후 8초 안에 슈팅까지 가는 전환 드릴(수비 라인은 30m 이상 유지 규칙).`,
        metricRefs: ['block_height'],
        sceneRefs: [s.id],
        confidence: approx,
      });
    }
  }

  // ---------- Rule 4: space concentration ----------
  const grid = heatGrid(index.rows, our, 12, 8);
  const ranked = grid.values
    .map((v, i) => ({ v, i }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
  const lanes = ranked.map((c) => Math.floor(c.i / 12)); // 0 right,1 center,2 left
  const sameLane = lanes.every((l) => l === lanes[0]);
  if (sameLane && ranked[0].v > 0.06) {
    const laneName = lanes[0] === 0 ? '오른쪽 측면' : lanes[0] === 1 ? '중앙' : '왼쪽 측면';
    const share = ranked.reduce((a, c) => a + c.v, 0) * 100;
    const peak = index.frames[Math.floor(index.frames.length * 0.6)]?.t ?? 0;
    const s = addScene(peak, `점유 편중 · ${laneName}`);
    insights.push({
      id: 'ins_space',
      layer: 'observation',
      text: `우리 팀 위치 점유 상위 3칸이 모두 ${laneName}에 몰려 있고, 세 칸 합계가 전체 관측의 ${share.toFixed(1)}%입니다.`,
      metricRefs: ['space_occupancy'],
      sceneRefs: [s.id],
      confidence: approx,
    });
    insights.push({
      id: 'ins_space_i',
      layer: 'interpretation',
      text: `한쪽에 몰리면 반대편 전환이 늦어집니다. 훈련 제안: 한쪽 측면 3대2 이후 반대편 40m 전환 패스 2회를 강제하는 포지션 게임.`,
      metricRefs: ['space_occupancy'],
      sceneRefs: [s.id],
      confidence: approx,
    });
  }

  // ---------- Always-available observation: team shape spread ----------
  const firstWin = ws[0];
  if (firstWin?.m.A) {
    const s = addScene(Math.round((firstWin.t0 + firstWin.t1) / 2), '팀 대형 기준선', 'note');
    insights.push({
      id: 'ins_shape',
      layer: 'observation',
      text: `경기 초반(${clock(firstWin.t0)}–${clock(firstWin.t1)}) 우리 팀 가로 폭 ${r1(firstWin.m.A.width)}m · 세로 깊이 ${r1(firstWin.m.A.depth)}m · Compactness ${r1(firstWin.m.A.compact)}m로 시작했습니다.`,
      metricRefs: ['team_width', 'team_depth', 'compactness'],
      sceneRefs: [s.id],
      confidence: approx,
    });
  }

  // ---------- summary ----------
  const metricsSample = metricsFor(index, (index.frames[0]?.t ?? 0) + Math.min(60, index.duration), 30, dataOk);
  const summary: string[] = [];
  const pick = (id: string) => insights.find((i) => i.id === id && i.layer === 'observation');
  const shape = pick('ins_shape');
  if (shape) summary.push(shape.text);
  const problem =
    pick('ins_linegap') ?? pick('ins_width') ?? pick('ins_block') ?? pick('ins_space');
  if (problem && !summary.includes(problem.text)) summary.push(problem.text);
  summary.push(
    `이 데이터는 ${quality.rows.toLocaleString()}행 · ${quality.frames.toLocaleString()}프레임 · Track ID ${quality.trackIds.toLocaleString()}개이고 팀 검출 비중은 A ${Math.round((quality.teamCounts.A / quality.rows) * 100)}% : B ${Math.round((quality.teamCounts.B / quality.rows) * 100)}%입니다. 히트맵은 팀별 정규화로 읽고, 개인 판단은 수동 식별표가 필요합니다.`,
  );

  // ---------- player cards ----------
  const cards = playerCardsFrom(index, identity, scenes);

  return { insights, scenes, summary: summary.slice(0, 3), playerCards: cards };
}

function playerCardsFrom(
  index: DataIndex,
  identity: Record<string, Identity>,
  scenes: Scene[],
): PlayerCard[] {
  const byId = new Map<number, { id: number; n: number; sx: number; sy: number; dist: number; lastX: number; lastY: number; lastT: number }>();
  for (const r of index.rows) {
    let s = byId.get(r.id);
    if (!s) {
      s = { id: r.id, n: 0, sx: 0, sy: 0, dist: 0, lastX: r.x, lastY: r.y, lastT: r.t };
      byId.set(r.id, s);
    }
    s.n++;
    s.sx += r.x;
    s.sy += r.y;
    const dt = r.t - s.lastT;
    if (dt > 0 && dt < 1) {
      const step = Math.hypot((r.x - s.lastX) * 105, (r.y - s.lastY) * 68);
      // a Track ID can switch to another player between frames; count only plausible steps
      if (step < 4) s.dist += step;
    }
    s.lastX = r.x;
    s.lastY = r.y;
    s.lastT = r.t;
  }
  const list = [...byId.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  const sceneRef = scenes[0]?.id ? [scenes[0].id] : [];
  return list.map((s, rank) => {
    const ident = identity[String(s.id)];
    const label = ident?.jersey
      ? `#${ident.jersey}${ident.name ? ` ${ident.name}` : ''}`
      : `Track ${s.id}`;
    const meanX = s.sx / s.n;
    const meanY = s.sy / s.n;
    const zone = meanX < 1 / 3 ? '수비 1/3' : meanX < 2 / 3 ? '중원' : '공격 1/3';
    const lane = meanY < 1 / 3 ? '오른쪽' : meanY < 2 / 3 ? '중앙' : '왼쪽';
    return {
      player: label,
      jersey: ident?.jersey ?? '',
      praise: `관측 ${s.n}회(이 경기 ${rank + 1}위)로 꾸준히 잡힌 선수입니다. 화면 환산 이동 거리 ${Math.round(s.dist)}m · 평균 위치 ${zone} ${lane}.`,
      improve: `평균 위치(${zone})에서 ${zone === '공격 1/3' ? '수비 전환 시 복귀 거리가 길어질 수 있습니다' : '전진 관여를 늘릴 여지가 있습니다'}. Track ID 단편화로 일부 구간이 누락됐을 수 있으니 영상으로 확인하세요.`,
      sceneRefs: sceneRef,
    };
  });
}
