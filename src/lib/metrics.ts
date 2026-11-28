import type { MetricValue, TeamKey, TrackPoint } from './types';

export const PITCH_L = 105;
export const PITCH_W = 68;
const MAX_PLAYERS = 22;

export interface TeamAgg {
  n: number;
  width: number;
  depth: number;
  cx: number;
  cy: number;
  compact: number;
  lineGap: number;
  blockX: number;
  blockLow: number;
  blockHigh: number;
}

export interface FrameAgg {
  t: number;
  A: TeamAgg | null;
  B: TeamAgg | null;
  U: TeamAgg | null;
}

export interface Bucket {
  t0: number;
  t1: number;
  a: number;
  b: number;
  ratio: number; // 0..1 share of team A detections
}

export interface FrameRef {
  t: number;
  start: number;
  end: number;
}

export interface DataIndex {
  rows: TrackPoint[];
  frames: FrameRef[];
  aggs: FrameAgg[];
  duration: number;
  timeline: Bucket[];
  bucketSec: number;
}

function aggTeam(points: TrackPoint[]): TeamAgg | null {
  if (!points.length) return null;
  let minX = 1,
    maxX = 0,
    minY = 1,
    maxY = 0,
    sx = 0,
    sy = 0;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    sx += p.x;
    sy += p.y;
  }
  const n = points.length;
  const xs = points.map((p) => p.x * PITCH_L).sort((a, b) => a - b);

  // compactness: mean pairwise distance, sampled to keep it cheap
  let compact = 0;
  if (n >= 2) {
    const sample = n > 10 ? points.filter((_, i) => i % Math.ceil(n / 10) === 0) : points;
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < sample.length; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        const dx = (sample[i].x - sample[j].x) * PITCH_L;
        const dy = (sample[i].y - sample[j].y) * PITCH_W;
        sum += Math.hypot(dx, dy);
        cnt++;
      }
    }
    compact = cnt ? sum / cnt : 0;
  }

  let lineGap = 0;
  if (xs.length >= 4) {
    for (let i = 1; i < xs.length; i++) lineGap = Math.max(lineGap, xs[i] - xs[i - 1]);
  }

  const deepest = xs.slice(0, Math.min(5, xs.length));
  const blockX = deepest.reduce((a, b) => a + b, 0) / (deepest.length || 1);

  return {
    n,
    width: (maxX - minX) * PITCH_L,
    depth: (maxY - minY) * PITCH_W,
    cx: (sx / n) * PITCH_L,
    cy: (sy / n) * PITCH_W,
    compact,
    lineGap,
    blockX,
    blockLow: deepest[0] ?? 0,
    blockHigh: deepest[deepest.length - 1] ?? 0,
  };
}

export function buildIndex(rows: TrackPoint[], bucketSec = 30): DataIndex {
  const frames: FrameRef[] = [];
  const aggs: FrameAgg[] = [];
  let i = 0;
  while (i < rows.length) {
    const key = rows[i].frame;
    const t = rows[i].t;
    const start = i;
    const grouped: TrackPoint[] = [];
    while (i < rows.length && rows[i].frame === key) {
      grouped.push(rows[i]);
      i++;
    }
    frames.push({ t, start, end: i });
    aggs.push({
      t,
      A: aggTeam(grouped.filter((p) => p.team === 'A')),
      B: aggTeam(grouped.filter((p) => p.team === 'B')),
      U: aggTeam(grouped.filter((p) => p.team === 'U')),
    });
  }

  const duration = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  const t0 = rows.length ? rows[0].t : 0;
  const nBuckets = Math.max(1, Math.ceil(duration / bucketSec));
  const timeline: Bucket[] = [];
  for (let b = 0; b < nBuckets; b++) {
    timeline.push({ t0: t0 + b * bucketSec, t1: t0 + (b + 1) * bucketSec, a: 0, b: 0, ratio: 0.5 });
  }
  for (const r of rows) {
    const b = Math.min(nBuckets - 1, Math.floor((r.t - t0) / bucketSec));
    if (b < 0) continue;
    if (r.team === 'A') timeline[b].a++;
    else if (r.team === 'B') timeline[b].b++;
  }
  for (const b of timeline) {
    const total = b.a + b.b;
    b.ratio = total ? b.a / total : 0.5;
  }

  return { rows, frames, aggs, duration, timeline, bucketSec };
}

/** Frame nearest to t (binary search). */
export function frameIndexAt(index: DataIndex, t: number): number {
  const f = index.frames;
  if (!f.length) return -1;
  let lo = 0;
  let hi = f.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (f[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(f[lo - 1].t - t) <= Math.abs(f[lo].t - t)) return lo - 1;
  return lo;
}

export function frameDataAt(index: DataIndex, t: number): { t: number; points: TrackPoint[] } {
  const fi = frameIndexAt(index, t);
  if (fi < 0) return { t, points: [] };
  const f = index.frames[fi];
  return { t: f.t, points: index.rows.slice(f.start, f.end) };
}

export function aggAt(index: DataIndex, t: number): FrameAgg | null {
  const fi = frameIndexAt(index, t);
  if (fi < 0) return null;
  return index.aggs[fi];
}

/** Points for trails: per track id, the last N observations before t. */
export function trailsAt(index: DataIndex, t: number, ids: Set<number>, windowSec = 6, maxPerId = 40) {
  const map = new Map<number, { x: number; y: number }[]>();
  const from = t - windowSec;
  // scan backwards from the frame nearest t
  let fi = frameIndexAt(index, t);
  while (fi >= 0 && index.frames[fi].t >= from) {
    const f = index.frames[fi];
    for (let k = f.start; k < f.end; k++) {
      const p = index.rows[k];
      if (!ids.has(p.id)) continue;
      const arr = map.get(p.id);
      if (!arr) map.set(p.id, [{ x: p.x, y: p.y }]);
      else if (arr.length < maxPerId) arr.push({ x: p.x, y: p.y });
    }
    fi--;
  }
  const out = new Map<number, { x: number; y: number }[]>();
  for (const [id, arr] of map) out.set(id, arr.reverse());
  return out;
}

export interface WindowMetrics {
  t0: number;
  t1: number;
  samples: number;
  A: TeamAgg | null;
  B: TeamAgg | null;
  possA: number;
  possB: number;
}

function meanAgg(list: TeamAgg[]): TeamAgg | null {
  if (!list.length) return null;
  const keys: (keyof TeamAgg)[] = ['n', 'width', 'depth', 'cx', 'cy', 'compact', 'lineGap', 'blockX', 'blockLow', 'blockHigh'];
  const out = {} as TeamAgg;
  for (const k of keys) out[k] = list.reduce((s, a) => s + (a[k] as number), 0) / list.length;
  return out;
}

export function windowMetrics(index: DataIndex, t0: number, t1: number): WindowMetrics {
  const A: TeamAgg[] = [];
  const B: TeamAgg[] = [];
  let a = 0;
  let b = 0;
  for (const agg of index.aggs) {
    if (agg.t < t0 || agg.t > t1) continue;
    if (agg.A) A.push(agg.A);
    if (agg.B) B.push(agg.B);
  }
  for (const p of index.rows) {
    if (p.t < t0 || p.t > t1) continue;
    if (p.team === 'A') a++;
    else if (p.team === 'B') b++;
  }
  const total = a + b;
  return {
    t0,
    t1,
    samples: A.length + B.length,
    A: meanAgg(A),
    B: meanAgg(B),
    possA: total ? a / total : 0,
    possB: total ? b / total : 0,
  };
}

export interface Grid {
  cols: number;
  rows: number;
  values: number[]; // per team, normalized 0..1 (share of that team's points)
  counts: number[];
  max: number;
}

export function heatGrid(
  points: TrackPoint[],
  team: TeamKey,
  cols = 12,
  gridRows = 8,
  t0 = -Infinity,
  t1 = Infinity,
): Grid {
  const counts = new Array(cols * gridRows).fill(0);
  let total = 0;
  for (const p of points) {
    if (team !== 'U' && p.team !== team) continue;
    if (p.t < t0 || p.t > t1) continue;
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.x * cols)));
    const r = Math.min(gridRows - 1, Math.max(0, Math.floor(p.y * gridRows)));
    counts[r * cols + c]++;
    total++;
  }
  const max = Math.max(1, ...counts);
  const values = counts.map((c) => (total ? c / total : 0));
  return { cols, rows: gridRows, values, counts, max };
}

export function cellLabel(col: number, row: number, cols = 12, rows = 8): string {
  const third = col < cols / 3 ? '수비 1/3' : col < (cols * 2) / 3 ? '중원' : '공격 1/3';
  const lane = row < rows / 3 ? '오른쪽 측면' : row < (rows * 2) / 3 ? '중앙' : '왼쪽 측면';
  return `${third} · ${lane}`;
}

/** Where a normalized coordinate sits on the pitch, in words. */
export function zoneName(x: number, y: number): string {
  const third = x < 1 / 3 ? '수비 1/3' : x < 2 / 3 ? '중원' : '공격 1/3';
  const lane = y < 1 / 3 ? '오른쪽' : y < 2 / 3 ? '중앙' : '왼쪽';
  return `${third} ${lane}`;
}

export interface PlayerStat {
  id: number;
  team: TeamKey;
  count: number;
  start: number;
  end: number;
  meanConf: number;
  meanX: number;
  meanY: number;
  distance: number;
  topSpeed: number;
}

export function playerStats(rows: TrackPoint[]): PlayerStat[] {
  const map = new Map<number, PlayerStat & { lastT: number; lastX: number; lastY: number; speeds: number[] }>();
  for (const r of rows) {
    let s = map.get(r.id);
    if (!s) {
      s = {
        id: r.id,
        team: r.team,
        count: 0,
        start: r.t,
        end: r.t,
        meanConf: 0,
        meanX: 0,
        meanY: 0,
        distance: 0,
        topSpeed: 0,
        lastT: r.t,
        lastX: r.x,
        lastY: r.y,
        speeds: [],
      };
      map.set(r.id, s);
    }
    s.count++;
    s.meanConf += r.conf;
    s.meanX += r.x;
    s.meanY += r.y;
    s.end = Math.max(s.end, r.t);
    const dt = r.t - s.lastT;
    if (dt > 0 && dt < 1) {
      const d = Math.hypot((r.x - s.lastX) * PITCH_L, (r.y - s.lastY) * PITCH_W);
      s.distance += d;
      s.speeds.push(d / dt);
    }
    s.lastT = r.t;
    s.lastX = r.x;
    s.lastY = r.y;
  }
  const out: PlayerStat[] = [];
  for (const s of map.values()) {
    s.speeds.sort((a, b) => a - b);
    const p95 = s.speeds.length ? s.speeds[Math.min(s.speeds.length - 1, Math.floor(s.speeds.length * 0.95))] : 0;
    out.push({
      id: s.id,
      team: s.team,
      count: s.count,
      start: s.start,
      end: s.end,
      meanConf: s.count ? s.meanConf / s.count : 0,
      meanX: s.count ? s.meanX / s.count : 0,
      meanY: s.count ? s.meanY / s.count : 0,
      distance: s.distance,
      topSpeed: p95,
    });
  }
  return out.sort((a, b) => b.count - a.count);
}

export interface MetricSet {
  cards: MetricValue[];
  window: WindowMetrics;
}

const f1 = (n: number) => Math.round(n * 10) / 10;

export function metricsFor(index: DataIndex, t: number, windowSec = 30, qualityOk = true): MetricSet {
  const t0 = Math.max(index.frames[0]?.t ?? 0, t - windowSec);
  const t1 = Math.min(index.frames[index.frames.length - 1]?.t ?? 0, t);
  const w = windowMetrics(index, t0, t1);
  const badge = (n: number | null): 'exact' | 'approx' | 'low' =>
    !qualityOk ? 'low' : n === null ? 'low' : 'approx';

  const cards: MetricValue[] = [
    {
      key: 'team_width',
      label: '팀 가로 폭 (수비팀)',
      value: w.B ? f1(w.B.width) : null,
      unit: 'm',
      badge: badge(w.B ? w.B.width : null),
      hint: `화면 x 범위 × 105m · ${t0.toFixed(0)}–${t1.toFixed(0)}초 평균`,
    },
    {
      key: 'team_depth',
      label: '팀 세로 깊이 (수비팀)',
      value: w.B ? f1(w.B.depth) : null,
      unit: 'm',
      badge: badge(w.B ? w.B.depth : null),
      hint: '화면 y 범위 × 68m (근사)',
    },
    {
      key: 'compactness',
      label: 'Compactness (수비팀)',
      value: w.B ? f1(w.B.compact) : null,
      unit: 'm',
      badge: badge(w.B ? w.B.compact : null),
      hint: '선수 간 평균 거리 · 낮을수록 응집',
    },
    {
      key: 'line_gap',
      label: '라인 단절 지수 (수비팀)',
      value: w.B ? f1(w.B.lineGap) : null,
      unit: 'm',
      badge: badge(w.B ? w.B.lineGap : null),
      hint: '가로 정렬에서 가장 큰 라인 간 간격',
    },
    {
      key: 'block_height',
      label: '수비 블록 높이 (수비팀)',
      value: w.B ? f1(w.B.blockX) : null,
      unit: 'm',
      badge: badge(w.B ? w.B.blockX : null),
      hint: '가장 깊은 5명의 평균 x · 낮을수록 내려앉음',
    },
    {
      key: 'our_block_height',
      label: '수비 블록 높이 (우리팀)',
      value: w.A ? f1(w.A.blockX) : null,
      unit: 'm',
      badge: badge(w.A ? w.A.blockX : null),
      hint: 'A팀 기준 · 같은 방식',
    },
  ];
  return { cards, window: w };
}

export function formatClock(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function bucketLabel(t: number): string {
  return `${Math.floor(t / 60)}분 ${Math.floor(t % 60).toString().padStart(2, '0')}초`;
}
