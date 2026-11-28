import { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { useStore } from '../lib/store';
import { frameDataAt, formatClock, metricsFor, PITCH_L } from '../lib/metrics';
import Pitch from '../components/Pitch';
import CountdownTimer from '../components/Timer';
import { downloadText } from '../lib/storage';
import NoMatch from '../components/NoMatch';

export default function Report() {
  const { match, setSummaryLine, setCard, setInsightText, regenerate } = useStore();
  const reportRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [hideNames, setHideNames] = useState(false);

  const metrics = useMemo(() => (match ? metricsFor(match.index, Math.min(match.index.duration, 90), 60).cards : []), [match]);
  const scenes = useMemo(() => (match ? match.editable.scenes.filter((s) => s.kind === 'problem').slice(0, 3) : []), [match]);
  const drills = useMemo(
    () => (match ? match.editable.insights.filter((i) => i.layer === 'interpretation') : []),
    [match],
  );

  if (!match) return <NoMatch need="리포트" />;

  const exportPng = async () => {
    if (!reportRef.current) return;
    setBusy(true);
    try {
      const url = await toPng(reportRef.current, {
        pixelRatio: 2,
        backgroundColor: '#f3f7fb',
        // keep screen-only helpers (countdown timer) out of the shared image
        filter: (node) => !(node instanceof HTMLElement && node.classList.contains('no-print')),
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `tactiq_report_${match.meta.id}.png`;
      a.click();
    } catch (e) {
      alert(`PNG 내보내기에 실패했습니다: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const head = 'metric,value,unit,badge\n';
    const body = metrics.map((m) => `${m.label},${m.value ?? ''},${m.unit},${m.badge}`).join('\n');
    downloadText(`tactiq_metrics_${match.meta.id}.csv`, head + body);
  };

  const maskName = (s: string) => (hideNames ? s.replace(/[가-힣]{2,}/g, 'OO') : s);

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2 rounded-card border border-linec bg-card p-3 text-[11px]">
        <span className="font-semibold">리포트</span>
        <span className="text-muted">문장을 직접 고치면 자동 생성 표시가 사라집니다.</span>
        <label className="ml-auto flex items-center gap-1 text-muted">
          <input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.target.checked)} /> 이름 숨김(등번호만)
        </label>
        <button onClick={regenerate} className="rounded-lg border border-linec px-2.5 py-1.5 text-muted hover:text-text">
          문장 다시 생성
        </button>
        <button onClick={exportCsv} className="rounded-lg border border-linec px-2.5 py-1.5 text-muted hover:text-text">
          지표 CSV
        </button>
        <button onClick={exportPng} disabled={busy} className="rounded-lg bg-green px-2.5 py-1.5 font-semibold text-white disabled:opacity-60">
          {busy ? 'PNG 만드는 중…' : 'PNG 내보내기'}
        </button>
        <button onClick={() => window.print()} className="rounded-lg bg-blue px-2.5 py-1.5 font-semibold text-white">
          인쇄 / PDF
        </button>
      </div>

      <div ref={reportRef} className="report-root rounded-[18px] bg-paper p-5 text-ink md:p-8">
        <header className="rounded-2xl bg-gradient-to-br from-navy to-[#1c5b89] px-5 py-4 text-white">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/70">TactiQ match report</div>
              <h1 className="mt-1 text-xl font-extrabold leading-tight md:text-2xl">{match.meta.name}</h1>
              <p className="mt-1 text-[12px] text-white/80">
                {match.meta.date} · {match.meta.competition || '경기'} · vs {match.meta.opponent || '상대'} ·{' '}
                {match.meta.ourScore ?? '-'} : {match.meta.oppScore ?? '-'} · 포메이션 {match.editable.formation}
              </p>
            </div>
            <div className="text-right text-[11px] text-white/80">
              <div>관측 {match.quality.rows.toLocaleString()}행 · ID {match.quality.trackIds.toLocaleString()}개</div>
              <div>구간 0:00–{formatClock(match.index.duration)} · 좌표 근사</div>
            </div>
          </div>
        </header>

        <section className="mt-4">
          <h2 className="text-[13px] font-bold text-navy">경기 요약 3줄</h2>
          <ol className="mt-1.5 space-y-1">
            {match.editable.summary.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue/10 text-[11px] font-bold text-blue">{i + 1}</span>
                <textarea
                  value={s}
                  onChange={(e) => setSummaryLine(i, e.target.value)}
                  className="w-full resize-y rounded-lg border border-paperline bg-white px-2 py-1.5 text-[12px] leading-relaxed"
                  rows={2}
                />
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-4">
          <h2 className="text-[13px] font-bold text-navy">핵심 지표 (0:00–{formatClock(Math.min(match.index.duration, 90))} 평균)</h2>
          <div className="mt-1.5 grid grid-cols-2 gap-2 md:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.key} className="rounded-xl border border-paperline bg-white p-2.5">
                <div className="text-[10px] text-inkmuted">{m.label}</div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-lg font-extrabold tabular-nums">{m.value ?? '—'}</span>
                  <span className="text-[10px] text-inkmuted">{m.value === null ? '' : m.unit}</span>
                  <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-bold ${m.badge === 'low' ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>
                    {m.badge === 'exact' ? '정확' : m.badge === 'approx' ? '근사' : '부족'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {!!scenes.length && (
          <section className="mt-4">
            <h2 className="text-[13px] font-bold text-navy">문제 장면 {scenes.length}개</h2>
            <div className="mt-1.5 grid gap-2 md:grid-cols-3">
              {scenes.map((s) => {
                const f = frameDataAt(match.index, s.t);
                return (
                  <div key={s.id} className="rounded-xl border border-paperline bg-white p-2">
                    <div className="mx-auto max-w-[320px] overflow-hidden rounded-lg">
                      <Pitch
                        points={f.points}
                        indexDuration={match.index.duration}
                        t={s.t}
                        trails={new Map()}
                        identity={match.editable.identity}
                        handTags={[]}
                        arrows={[]}
                        showHeat={false}
                        filters={{ teams: ['A', 'B', 'U'], minConf: 0, search: '' }}
                        tool="select"
                        tagTeam="A"
                        arrowColor="#f4d35e"
                        compact
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold">{s.label}</span>
                      <span className="text-inkmuted">{formatClock(s.t)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <h2 className="text-[13px] font-bold text-navy">선수별 피드백 (칭찬 1 · 개선 1)</h2>
            <div className="mt-1.5 space-y-2">
              {match.editable.playerCards.map((c, i) => (
                <div key={i} className="player-card rounded-xl border border-paperline bg-white p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold">{maskName(c.player)}</span>
                    <span className="text-[10px] text-inkmuted">관측 기반 · 자동 이름 아님</span>
                  </div>
                  <label className="mt-1 block text-[10px] font-semibold text-green">칭찬</label>
                  <textarea
                    value={c.praise}
                    rows={2}
                    onChange={(e) => setCard(i, { praise: e.target.value })}
                    className="w-full resize-y rounded-md border border-paperline px-2 py-1 text-[11px] leading-relaxed"
                  />
                  <label className="mt-1 block text-[10px] font-semibold text-rose-600">개선</label>
                  <textarea
                    value={c.improve}
                    rows={2}
                    onChange={(e) => setCard(i, { improve: e.target.value })}
                    className="w-full resize-y rounded-md border border-paperline px-2 py-1 text-[11px] leading-relaxed"
                  />
                </div>
              ))}
              {!match.editable.playerCards.length && <p className="text-[11px] text-inkmuted">선수 카드가 없습니다.</p>}
            </div>
          </div>

          <div>
            <h2 className="text-[13px] font-bold text-navy">문제 → 훈련 드릴 제안</h2>
            <div className="mt-1.5 space-y-2">
              {drills.map((d) => (
                <div key={d.id} className="rounded-xl border border-paperline bg-white p-2.5">
                  <textarea
                    value={d.text}
                    rows={3}
                    onChange={(e) => setInsightText(d.id, e.target.value)}
                    className="w-full resize-y rounded-md border border-paperline px-2 py-1 text-[11px] leading-relaxed"
                    aria-label="훈련 제안 문장"
                  />
                  <div className="mt-1 flex flex-wrap gap-1 text-[9px] text-inkmuted">
                    {d.metricRefs.map((r) => (
                      <span key={r} className="rounded bg-paper px-1.5 py-0.5">{r}</span>
                    ))}
                    <span className="rounded bg-paper px-1.5 py-0.5">해석</span>
                  </div>
                </div>
              ))}
              {!drills.length && <p className="text-[11px] text-inkmuted">해석 문장이 없습니다. 인사이트를 다시 생성해 보세요.</p>}
            </div>
            <div className="no-print mt-3">
              <CountdownTimer />
            </div>
          </div>
        </section>

        <footer className="mt-4 border-t border-paperline pt-2 text-[10px] leading-relaxed text-inkmuted">
          모든 수치는 화면 정규화 좌표를 105×68m로 환산한 근사값이며 실제 경기장 실측이 아닙니다. 볼 소유·이벤트 데이터가 없어 점유율·압박·전환 지표는 표기하지 않았습니다.
          선수 이름은 수동 연결표 기준이며 자동 인식 결과가 아닙니다. · TactiQ 1.0
        </footer>
      </div>
    </div>
  );
}
