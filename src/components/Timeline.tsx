import { formatClock, type Bucket } from '../lib/metrics';
import type { Scene } from '../lib/types';

interface Props {
  timeline: Bucket[];
  duration: number;
  t: number;
  scenes: Scene[];
  onSeek: (t: number) => void;
  windows?: { t0: number; t1: number }[];
}

export default function Timeline({ timeline, duration, t, scenes, onSeek, windows = [] }: Props) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[11px] text-muted mb-1">
        <span>타임라인 · 주도권(팀 A 비중) · 문제 구간 · 장면 마커</span>
        <span className="tabular-nums">
          {formatClock(t)} / {formatClock(duration)}
        </span>
      </div>
      <div
        className="relative h-14 rounded-lg overflow-hidden border border-linec bg-bg cursor-pointer select-none"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          onSeek(ratio * duration);
        }}
        role="slider"
        aria-label="경기 타임라인"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(t)}
        tabIndex={0}
      >
        {windows.map((w, i) => (
          <div
            key={`w${i}`}
            className="absolute top-0 bottom-0 bg-teamU/12 border-x border-teamU/30"
            style={{ left: `${(w.t0 / duration) * 100}%`, width: `${((w.t1 - w.t0) / duration) * 100}%` }}
          />
        ))}
        <div className="absolute inset-0 flex">
          {timeline.map((b, i) => {
            const share = Math.round(b.ratio * 100);
            return (
              <div
                key={i}
                className="h-full relative flex-1 border-r border-bg/60 last:border-r-0"
                title={`${formatClock(b.t0)}–${formatClock(Math.min(b.t1, duration))} · A ${share}% / B ${100 - share}%`}
              >
                <div
                  className="absolute left-0 right-0 top-0 bg-teamA/45"
                  style={{ height: `${share}%` }}
                />
                <div
                  className="absolute left-0 right-0 bottom-0 bg-teamB/45"
                  style={{ height: `${100 - share}%` }}
                />
              </div>
            );
          })}
        </div>
        {scenes.map((s) => (
          <button
            key={s.id}
            className={`absolute top-0 bottom-0 w-[3px] ${s.kind === 'problem' ? 'bg-teamU' : 'bg-white/70'}`}
            style={{ left: `${Math.min(100, (s.t / duration) * 100)}%` }}
            title={`${s.label} · ${formatClock(s.t)}`}
            aria-label={`${s.label} 장면으로 이동`}
            onClick={(e) => {
              e.stopPropagation();
              onSeek(s.t);
            }}
          />
        ))}
        <div className="absolute top-0 bottom-0 w-[2px] bg-white" style={{ left: `${(t / duration) * 100}%` }} />
      </div>
    </div>
  );
}
