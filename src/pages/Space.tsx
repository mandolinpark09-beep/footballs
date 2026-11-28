import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { cellLabel, heatGrid, windowMetrics, formatClock, type Grid } from '../lib/metrics';
import type { TeamKey } from '../lib/types';
import { TEAM_COLOR, TEAM_NAME } from '../components/Pitch';

function GridView({ grid, color, title, showEmpty }: { grid: Grid; color: string; title: string; showEmpty?: boolean }) {
  const top3 = [...grid.values.map((v, i) => ({ v, i }))].sort((a, b) => b.v - a.v).slice(0, 3);
  const max = Math.max(...grid.values, 0.0001);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-semibold" style={{ color }}>{title}</span>
        <span className="text-[10px] text-muted">12 × 8 · 점유 정규화</span>
      </div>
      <div className="overflow-hidden rounded-lg border border-linec">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(12, minmax(0,1fr))' }}>
          {grid.values.map((v, i) => {
            const isTop = top3.some((t) => t.i === i);
            const empty = v === 0;
            return (
              <div
                key={i}
                title={`${cellLabel(i % 12, Math.floor(i / 12))} · ${(v * 100).toFixed(1)}%`}
                className={`aspect-square border border-bg/50 ${empty && showEmpty ? 'bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.06)_0_3px,transparent_3px_6px)]' : ''}`}
                style={{
                  background: empty ? undefined : `rgba(${color === TEAM_COLOR.A ? '255,107,107' : color === TEAM_COLOR.B ? '69,183,255' : '244,211,94'},${0.08 + (v / max) * 0.85})`,
                  outline: isTop ? `1.5px solid ${color}` : undefined,
                }}
              ></div>
            );
          })}
        </div>
      </div>
      <ul className="mt-1.5 space-y-0.5 text-[10px] text-muted">
        {top3.map((t, idx) => (
          <li key={t.i}>
            {idx + 1}. {cellLabel(t.i % 12, Math.floor(t.i / 12))} · {(t.v * 100).toFixed(1)}%
          </li>
        ))}
        {showEmpty && (
          <li className="text-amber-200/80">
            빗금 = 점유 0 칸 {grid.counts.filter((c) => c === 0).length}개 (빈 공간 후보, 상대 진입 가능 여부는 이벤트 데이터 필요)
          </li>
        )}
      </ul>
    </div>
  );
}

export default function Space() {
  const { match } = useStore();
  const [teamSel, setTeamSel] = useState<TeamKey>('A');
  const [split, setSplit] = useState(0.5);

  const duration = match?.index.duration ?? 0;

  const grids = useMemo(() => {
    if (!match) return null;
    const mid = duration * split;
    return {
      fullA: heatGrid(match.rows, 'A', 12, 8),
      fullB: heatGrid(match.rows, 'B', 12, 8),
      early: heatGrid(match.rows, teamSel, 12, 8, 0, mid),
      late: heatGrid(match.rows, teamSel, 12, 8, mid, duration),
      wEarly: windowMetrics(match.index, 0, mid),
      wLate: windowMetrics(match.index, mid, duration),
      mid,
    };
  }, [match, duration, split, teamSel]);

  if (!match || !grids) {
    return <div className="rounded-card border border-linec bg-card p-6 text-sm">경기를 먼저 불러오세요. <a className="text-teamB underline" href="#/">홈으로</a></div>;
  }

  const rows = [
    { k: '가로 폭 (m)', a: grids.wEarly.A?.width, b: grids.wLate.A?.width, c: grids.wEarly.B?.width, d: grids.wLate.B?.width },
    { k: '세로 깊이 (m)', a: grids.wEarly.A?.depth, b: grids.wLate.A?.depth, c: grids.wEarly.B?.depth, d: grids.wLate.B?.depth },
    { k: '중심 x (m)', a: grids.wEarly.A?.cx, b: grids.wLate.A?.cx, c: grids.wEarly.B?.cx, d: grids.wLate.B?.cx },
    { k: '중심 y (m)', a: grids.wEarly.A?.cy, b: grids.wLate.A?.cy, c: grids.wEarly.B?.cy, d: grids.wLate.B?.cy },
    { k: 'Compactness (m)', a: grids.wEarly.A?.compact, b: grids.wLate.A?.compact, c: grids.wEarly.B?.compact, d: grids.wLate.B?.compact },
    { k: '수비 블록 높이 (m)', a: grids.wEarly.A?.blockX, b: grids.wLate.A?.blockX, c: grids.wEarly.B?.blockX, d: grids.wLate.B?.blockX },
  ];
  const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : (Math.round(n * 10) / 10).toFixed(1));

  return (
    <div className="space-y-3">
      <div className="rounded-card border border-linec bg-card p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-lg font-bold">공간 분석</h1>
            <p className="text-[11px] text-muted">12×8 점유 격자 · 팀 정규화 · 시간 구간 비교 · 좌표 근사</p>
          </div>
          <div className="ml-auto flex items-center gap-2 text-[11px]">
            <span className="text-muted">비교 기준 팀</span>
            {(['A', 'B'] as TeamKey[]).map((k) => (
              <button
                key={k}
                onClick={() => setTeamSel(k)}
                className={`rounded-md border px-2 py-1 ${teamSel === k ? 'border-linec text-text' : 'border-linec/50 text-muted'}`}
              >
                {TEAM_NAME[k]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-card border border-linec bg-card p-3">
          <GridView grid={grids.fullA} color={TEAM_COLOR.A} title="홈 팀 점유 (경기 전체)" />
        </div>
        <div className="rounded-card border border-linec bg-card p-3">
          <GridView grid={grids.fullB} color={TEAM_COLOR.B} title="원정 팀 점유 (경기 전체)" showEmpty />
        </div>
      </div>

      <div className="rounded-card border border-linec bg-card p-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12px] font-semibold">시간 구간 A vs B 비교</span>
          <span className="text-[10px] text-muted">
            구간 1: 0:00–{formatClock(grids.mid)} · 구간 2: {formatClock(grids.mid)}–{formatClock(duration)}
          </span>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            className="ml-auto w-48 accent-emerald-400"
            aria-label="구간 분할 위치"
          />
        </div>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          <GridView grid={grids.early} color={teamSel === 'A' ? TEAM_COLOR.A : TEAM_COLOR.B} title={`구간 1 · ${TEAM_NAME[teamSel]}`} showEmpty />
          <GridView grid={grids.late} color={teamSel === 'A' ? TEAM_COLOR.A : TEAM_COLOR.B} title={`구간 2 · ${TEAM_NAME[teamSel]}`} showEmpty />
        </div>
      </div>

      <div className="overflow-x-auto rounded-card border border-linec bg-card p-3">
        <table className="w-full min-w-[560px] text-[11px]">
          <thead className="text-muted">
            <tr className="border-b border-linec">
              <th className="py-1.5 text-left font-semibold">지표</th>
              <th className="py-1.5 text-right font-semibold">A 구간1</th>
              <th className="py-1.5 text-right font-semibold">A 구간2</th>
              <th className="py-1.5 text-right font-semibold">B 구간1</th>
              <th className="py-1.5 text-right font-semibold">B 구간2</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r) => (
              <tr key={r.k} className="border-b border-linec/40">
                <td className="py-1.5 text-muted">{r.k}</td>
                <td className="py-1.5 text-right">{fmt(r.a)}</td>
                <td className="py-1.5 text-right">{fmt(r.b)}</td>
                <td className="py-1.5 text-right">{fmt(r.c)}</td>
                <td className="py-1.5 text-right">{fmt(r.d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[10px] text-muted">
          모든 값은 화면 정규화 좌표를 105×68m로 환산한 근사값입니다. 팀별 정규화로 검출 편향({match.quality.teamBias}:{100 - match.quality.teamBias})을 보정했지만, 검출이 적은 구간은 값이 흔들릴 수 있습니다.
        </p>
      </div>
    </div>
  );
}
