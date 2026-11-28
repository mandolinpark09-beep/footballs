import type { QualityReport } from '../lib/types';

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export default function QualityPanel({ q, compact }: { q: QualityReport; compact?: boolean }) {
  const stats = [
    { label: '관측 행 수', value: q.rows.toLocaleString(), hint: '유효 좌표 행' },
    { label: '프레임', value: q.frames.toLocaleString(), hint: `프레임 커버리지 ${pct(q.frameCoverage)}` },
    { label: 'Track ID', value: q.trackIds.toLocaleString(), hint: `관측 중앙값 ${q.medianPerId} · 최대 ${q.maxPerId}` },
    { label: '프레임당 검출', value: `${q.meanPerFrame.toFixed(1)}명`, hint: `22명 대비 ${pct(q.slotCoverage)} · 최대 ${q.maxPerFrame}` },
    { label: '평균 신뢰도', value: q.meanConf.toFixed(3), hint: `최저 ${q.minConf.toFixed(2)}` },
    {
      label: '팀 편향',
      value: `${q.teamBias}:${100 - q.teamBias}`,
      hint: `A ${q.teamCounts.A.toLocaleString()} · B ${q.teamCounts.B.toLocaleString()} · 미분류 ${q.teamCounts.U.toLocaleString()}`,
    },
  ];

  return (
    <div className="space-y-3">
      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-3'}`}>
        {stats.map((s) => (
          <div key={s.label} className="rounded-card border border-linec bg-card p-3">
            <div className="text-[11px] text-muted">{s.label}</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{s.value}</div>
            <div className="text-[10px] text-muted/80">{s.hint}</div>
          </div>
        ))}
      </div>

      <div className="rounded-card border border-linec bg-card p-3">
        <div className="mb-2 text-[12px] font-semibold">데이터 품질 경고</div>
        {q.warnings.length ? (
          <ul className="space-y-1.5">
            {q.warnings.map((w, i) => (
              <li key={i} className="flex gap-2 text-[11px] leading-relaxed text-amber-200/90">
                <span aria-hidden>⚠</span>
                <span>{w}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted">경고 없음 — 이 데이터는 기본 검사를 통과했습니다.</p>
        )}
      </div>

      {!!q.labelDistribution.length && (
        <div className="rounded-card border border-linec bg-card p-3">
          <div className="mb-2 text-[12px] font-semibold">원본 팀 라벨 분포</div>
          <ul className="space-y-1">
            {q.labelDistribution.map((l) => {
              const max = q.labelDistribution[0].count || 1;
              return (
                <li key={l.label} className="text-[11px]">
                  <div className="flex justify-between text-muted">
                    <span className="truncate pr-2">{l.label}</span>
                    <span className="tabular-nums">{l.count.toLocaleString()}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 rounded bg-bg">
                    <div className="h-1.5 rounded bg-teamB/60" style={{ width: `${(l.count / max) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
