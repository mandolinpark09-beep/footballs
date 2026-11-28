import { formatClock } from '../lib/metrics';
import type { Insight, Scene } from '../lib/types';
import { BadgePill } from './MetricCard';

const LAYER_META = {
  observation: { label: '관찰', desc: '데이터에 있는 사실', className: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
  hypothesis: { label: '가설', desc: '원인 후보 (검증 필요)', className: 'text-amber-200 border-amber-500/40 bg-amber-500/10' },
  interpretation: { label: '해석', desc: '지도자 관점 제안', className: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' },
} as const;

interface Props {
  insights: Insight[];
  scenes: Scene[];
  activeT: number;
  onSeek: (t: number) => void;
  onEdit?: (id: string, text: string) => void;
  compact?: boolean;
}

export default function InsightList({ insights, scenes, activeT, onSeek, onEdit, compact }: Props) {
  const sceneById = new Map(scenes.map((s) => [s.id, s]));
  const layers: (keyof typeof LAYER_META)[] = ['observation', 'hypothesis', 'interpretation'];

  return (
    <div className="space-y-3">
      {layers.map((layer) => {
        const items = insights.filter((i) => i.layer === layer);
        if (!items.length) return null;
        const meta = LAYER_META[layer];
        return (
          <div key={layer}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.className}`}>{meta.label}</span>
              <span className="text-[10px] text-muted">{meta.desc}</span>
            </div>
            <ul className="space-y-1.5">
              {items.slice(0, compact ? 2 : 8).map((ins) => {
                const scene = ins.sceneRefs.map((id) => sceneById.get(id)).find(Boolean);
                return (
                  <li key={ins.id} className="rounded-lg border border-linec/70 bg-bg/50 p-2">
                    {onEdit ? (
                      <textarea
                        className="w-full resize-none bg-transparent text-[12px] leading-relaxed text-text outline-none focus:ring-1 focus:ring-blue/60 rounded p-1"
                        value={ins.text}
                        rows={Math.min(5, Math.max(2, Math.ceil(ins.text.length / 42)))}
                        onChange={(e) => onEdit(ins.id, e.target.value)}
                        aria-label="인사이트 문장 수정"
                      />
                    ) : (
                      <p className="text-[12px] leading-relaxed text-text">{ins.text}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <BadgePill badge={ins.confidence} />
                      {ins.metricRefs.map((r) => (
                        <span key={r} className="rounded bg-card px-1.5 py-0.5 text-[10px] text-muted border border-linec/60">
                          {r}
                        </span>
                      ))}
                      {scene && (
                        <button
                          onClick={() => onSeek(scene.t)}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                            Math.abs(activeT - scene.t) < 1
                              ? 'border-teamU text-teamU bg-teamU/10'
                              : 'border-linec text-muted hover:text-text hover:border-muted'
                          }`}
                        >
                          ▶ {formatClock(scene.t)} 장면
                        </button>
                      )}
                      {ins.edited && <span className="text-[10px] text-muted">수정됨 (AI 문장 아님)</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {!insights.length && (
        <p className="rounded-lg border border-linec bg-card p-3 text-xs text-muted">
          아직 인사이트가 없습니다. 데이터를 불러오면 규칙 엔진이 관찰·가설·해석을 만듭니다.
        </p>
      )}
    </div>
  );
}
