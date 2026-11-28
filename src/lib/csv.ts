import Papa, { type ParseResult as PapaResult } from 'papaparse';
import type { QualityReport, TeamKey, TrackPoint } from './types';

export const REQUIRED_COLUMNS = ['track_id', 'x_norm', 'y_norm'];
export const SAMPLE_COLUMNS = [
  'frame', 'time_sec', 'track_id', 'x1', 'y1', 'x2', 'y2', 'center_x', 'center_y',
  'x_norm', 'y_norm', 'jersey_r', 'jersey_g', 'jersey_b', 'confidence', 'team_cluster',
  'team', 'time_bucket', 'x_smooth', 'y_smooth',
];

export interface ParseResult {
  rows: TrackPoint[];
  quality: QualityReport;
  warnings: string[];
  errors: string[];
  columns: string[];
}

export class CsvError extends Error {}

function cleanHeader(h: string): string {
  return h.replace(/^\uFEFF/, '').trim();
}

export function normalizeTeamLabel(raw: string | undefined): TeamKey {
  if (!raw) return 'U';
  const s = raw.trim().toLowerCase();
  if (!s) return 'U';
  if (/팀\s*a|team\s*a|\bhome\b|홈|우리|^a$|^1$/.test(s)) return 'A';
  if (/팀\s*b|team\s*b|\baway\b|원정|상대|^b$|^0$/.test(s)) return 'B';
  if (s.includes('미분류') || s.includes('unknown') || s.includes('none') || s === '-1') return 'U';
  return 'U';
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Parse the 20-column detection CSV (or any CSV with track_id/x_norm/y_norm). */
export function parseDetectionText(
  text: string,
  onProgress?: (ratio: number) => void,
): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const warnings: string[] = [];
    const errors: string[] = [];
    let columns: string[] = [];
    // Papa has no incremental progress without a chunk callback (which would
    // swallow the final result), so the bar creeps forward while parsing.
    let creep = 0.12;
    const creepTimer = window.setInterval(() => {
      creep = Math.min(0.82, creep + 0.04);
      onProgress?.(creep);
    }, 110);
    const stopCreep = () => window.clearInterval(creepTimer);

    Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      worker: true,
      // NOTE: a transformHeader function cannot be cloned into the worker,
      // so headers are cleaned in the main thread instead (see fieldMap below).
      complete: (results) => {
        stopCreep();
        onProgress?.(1);
        columns = (results.meta.fields ?? []).map(cleanHeader);
        // map raw header -> cleaned header (handles the UTF-8 BOM on the first column)
        const fieldMap: Record<string, string> = {};
        let needsMap = false;
        for (const f of results.meta.fields ?? []) {
          const c = cleanHeader(f);
          fieldMap[f] = c;
          if (c !== f) needsMap = true;
        }
        const normalizeRow = (r: Record<string, string>): Record<string, string> => {
          if (!needsMap) return r;
          const o: Record<string, string> = {};
          for (const k of Object.keys(r)) o[fieldMap[k] ?? k] = r[k];
          return o;
        };
        const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
        if (missing.length) {
          stopCreep();
          reject(
            new CsvError(
              `필수 열이 없습니다: ${missing.join(', ')} — track_id, x_norm, y_norm 열이 있는 검출 CSV만 열 수 있습니다.`,
            ),
          );
          return;
        }
        if (results.errors.length) {
          results.errors.slice(0, 3).forEach((e) => warnings.push(`행 ${(e.row ?? 0) + 2}: ${e.message}`));
        }

        const hasTeam = columns.includes('team');
        const hasCluster = columns.includes('team_cluster');
        const hasTime = columns.includes('time_sec');
        if (!hasTime) warnings.push('time_sec 열이 없어 frame ÷ 25 로 시간을 계산했습니다.');
        if (!hasTeam && hasCluster)
          warnings.push('team 열이 없어 team_cluster(0/1)을 임의로 A/B에 매핑했습니다. 실제 팀과 다를 수 있습니다.');

        const rows: TrackPoint[] = [];
        let skipped = 0;
        const labelCount = new Map<string, number>();

        for (const raw of results.data) {
          const r = normalizeRow(raw);
          const x = num(r['x_norm']);
          const y = num(r['y_norm']);
          const idRaw = num(r['track_id']);
          if (x === null || y === null) {
            skipped++;
            continue;
          }
          const frame = num(r['frame']) ?? 0;
          const t = num(r['time_sec']) ?? frame / 25;
          const id = idRaw === null ? -1 : Math.round(idRaw);
          const conf = num(r['confidence']) ?? 0;
          const rawLabel = (r['team'] ?? '').trim();
          if (rawLabel) labelCount.set(rawLabel, (labelCount.get(rawLabel) ?? 0) + 1);
          let team: TeamKey;
          if (hasTeam) team = normalizeTeamLabel(rawLabel);
          else if (hasCluster) {
            const c = (r['team_cluster'] ?? '').trim();
            team = c === '1' ? 'A' : c === '0' ? 'B' : 'U';
          } else team = 'U';
          rows.push({
            frame,
            t,
            id,
            x: Math.min(1, Math.max(0, x)),
            y: Math.min(1, Math.max(0, y)),
            conf,
            team,
            raw: rawLabel,
          });
        }

        if (!rows.length) {
          stopCreep();
          reject(new CsvError('좌표 열은 있지만 유효한 행이 없습니다. x_norm·y_norm 이 0~1 숫자인지 확인해 주세요.'));
          return;
        }
        rows.sort((a, b) => a.t - b.t || a.frame - b.frame);
        const quality = buildQuality(rows, labelCount, skipped);
        resolve({ rows, quality, warnings, errors, columns });
      },
      error: (err: Error) => {
        stopCreep();
        reject(new CsvError(`CSV를 읽지 못했습니다: ${err.message}`));
      },
    });
  });
}

export function buildQuality(
  rows: TrackPoint[],
  labelCount: Map<string, number>,
  skipped = 0,
): QualityReport {
  const idCount = new Map<number, number>();
  const frameSet = new Set<number>();
  const perFrame = new Map<number, number>();
  const teamCounts: Record<TeamKey, number> = { A: 0, B: 0, U: 0 };
  let confSum = 0;
  let minConf = 1;

  for (const r of rows) {
    idCount.set(r.id, (idCount.get(r.id) ?? 0) + 1);
    frameSet.add(r.frame);
    perFrame.set(r.frame, (perFrame.get(r.frame) ?? 0) + 1);
    teamCounts[r.team]++;
    confSum += r.conf;
    if (r.conf > 0 && r.conf < minConf) minConf = r.conf;
  }

  const frames = [...frameSet].sort((a, b) => a - b);
  let stepSum = 0;
  let stepN = 0;
  for (let i = 1; i < frames.length; i++) {
    const d = frames[i] - frames[i - 1];
    if (d > 0 && d < 400) {
      stepSum += d;
      stepN++;
    }
  }
  const step = stepN ? stepSum / stepN : 1;
  const expectedFrames = frames.length ? (frames[frames.length - 1] - frames[0]) / step + 1 : 0;
  const frameCoverage = expectedFrames ? Math.min(1, frames.length / expectedFrames) : 0;

  const frameSizes = [...perFrame.values()];
  const meanPerFrame = frameSizes.reduce((a, b) => a + b, 0) / (frameSizes.length || 1);
  const maxPerFrame = frameSizes.length ? Math.max(...frameSizes) : 0;
  const perIdCounts = [...idCount.values()].sort((a, b) => a - b);
  const medianPerId = perIdCounts.length ? perIdCounts[Math.floor(perIdCounts.length / 2)] : 0;
  const maxPerId = perIdCounts.length ? Math.max(...perIdCounts) : 0;

  const total = teamCounts.A + teamCounts.B + teamCounts.U;
  const bigger = Math.max(teamCounts.A, teamCounts.B);
  const teamBias = total ? Math.round((bigger / total) * 100) : 0;
  const meanConf = rows.length ? confSum / rows.length : 0;
  const slotCoverage = Math.min(1, meanPerFrame / 22);
  const duration = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;

  const warnings: string[] = [];
  if (frameCoverage < 0.9)
    warnings.push(
      `프레임 커버리지 ${(frameCoverage * 100).toFixed(1)}% — 검출이 끊긴 프레임이 있습니다.`,
    );
  if (slotCoverage < 0.75)
    warnings.push(
      `프레임당 평균 ${meanPerFrame.toFixed(1)}명 검출(22명 기준 ${Math.round(slotCoverage * 100)}%) — 화면에 보이는 선수를 다 잡지 못했습니다.`,
    );
  if (teamBias >= 60)
    warnings.push(
      `팀 편향 ${teamBias}:${100 - teamBias} — 히트맵·점유가 많은 쪽으로 치우쳐 보입니다. 팀별 정규화로 보정했습니다.`,
    );
  if (medianPerId < 30)
    warnings.push(
      `Track ID ${idCount.size.toLocaleString()}개(관측 중앙값 ${medianPerId}개) — ID 단편화가 심해 개인 분석은 수동 식별표가 필요합니다.`,
    );
  if (teamCounts.U > 0)
    warnings.push(`팀 미분류 ${teamCounts.U.toLocaleString()}행 — 팀 라벨이 비어 있거나 알 수 없는 값입니다.`);
  if (skipped > 0) warnings.push(`좌표가 비어 있어 건너뛴 행 ${skipped.toLocaleString()}개.`);

  const labelDistribution = [...labelCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({ label, count }));

  return {
    rows: rows.length,
    frames: frames.length,
    trackIds: idCount.size,
    unclassifiedRows: teamCounts.U,
    medianPerId,
    maxPerId,
    meanPerFrame,
    maxPerFrame,
    meanConf,
    minConf: minConf === 1 ? 0 : minConf,
    teamCounts,
    teamBias,
    frameCoverage,
    slotCoverage,
    duration,
    labelDistribution,
    warnings,
  };
}

export function rowsToCsv(rows: TrackPoint[]): string {
  const head = 'frame,time_sec,track_id,x_norm,y_norm,confidence,team';
  const body = rows
    .map((r) => `${r.frame},${r.t.toFixed(3)},${r.id},${r.x.toFixed(5)},${r.y.toFixed(5)},${r.conf.toFixed(3)},${r.team}`)
    .join('\n');
  return `${head}\n${body}\n`;
}
