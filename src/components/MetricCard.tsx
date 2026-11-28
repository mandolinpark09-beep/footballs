import type { Badge, MetricValue } from '../lib/types';

export const badgeStyle: Record<Badge, { label: string; className: string }> = {
  exact: { label: '정확', className: 'bg-green/20 text-emerald-300 border-emerald-500/40' },
  approx: { label: '근사', className: 'bg-blue/20 text-sky-300 border-sky-500/40' },
  low: { label: '부족', className: 'bg-teamU/20 text-amber-200 border-amber-500/40' },
};

export function BadgePill({ badge, title }: { badge: Badge; title?: string }) {
  const s = badgeStyle[badge];
  return (
    <span
      title={title ?? (badge === 'approx' ? '화면 정규화 좌표를 m로 환산한 근사값' : badge === 'low' ? '관측이 부족해 신뢰할 수 없음' : '실측 좌표 기준')}
      className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-semibold ${s.className}`}
    >
      {s.label}
    </span>
  );
}

export default function MetricCard({ m }: { m: MetricValue }) {
  return (
    <div className="rounded-card border border-linec bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] leading-tight text-muted">{m.label}</div>
        <BadgePill badge={m.badge} />
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="text-xl font-bold tabular-nums text-text">
          {m.value === null ? '—' : m.value.toLocaleString('ko-KR')}
        </span>
        <span className="text-[11px] text-muted">{m.value === null ? '데이터 없음' : m.unit}</span>
      </div>
      <div className="mt-1 text-[10px] leading-snug text-muted/80">{m.hint}</div>
    </div>
  );
}
