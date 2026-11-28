import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Pitch from '../components/Pitch';
import Timeline from '../components/Timeline';
import InsightList from '../components/InsightList';
import MetricCard from '../components/MetricCard';
import QualityPanel from '../components/QualityPanel';
import NoMatch from '../components/NoMatch';
import { useMetrics, useStore } from '../lib/store';
import { frameDataAt, formatClock, heatGrid, trailsAt, PITCH_L } from '../lib/metrics';
import type { TeamKey } from '../lib/types';
import { TEAM_COLOR, TEAM_NAME } from '../components/Pitch';

const SPEEDS = [0.5, 1, 2, 4];

export default function Board() {
  const { match, update, undo, redo, resetEdits, addHandTag, addArrow, addScene, setInsightText, regenerate, saveNow, canUndo, canRedo, setMeta } = useStore();
  const [params, setParams] = useSearchParams();
  const [t, setT] = useState(Number(params.get('t') ?? 0));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showTrails, setShowTrails] = useState(true);
  const [showHeat, setShowHeat] = useState(false);
  const [heatTeam, setHeatTeam] = useState<TeamKey>('B');
  const [tool, setTool] = useState<'select' | 'tag' | 'arrow'>('select');
  const [tagTeam, setTagTeam] = useState<TeamKey>('A');
  const [tagJersey, setTagJersey] = useState('10');
  const [arrowColor, setArrowColor] = useState('#f4d35e');
  const [teams, setTeams] = useState<TeamKey[]>(['A', 'B', 'U']);
  const [minConf, setMinConf] = useState(0);
  const [search, setSearch] = useState('');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'insight' | 'metrics' | 'quality'>('insight');
  const [videoUrl, setVideoUrl] = useState(match?.meta.videoUrl ?? '');
  const [videoName, setVideoName] = useState<string | null>(match?.meta.videoName ?? null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rafRef = useRef<number | null>(null);

  const duration = match?.index.duration ?? 0;

  // jump to a requested time (insight click, shared link) and start dense when new
  useEffect(() => {
    if (!match) return;
    const q = params.get('t');
    if (q !== null) {
      setT(Math.min(match.index.duration, Math.max(0, Number(q))));
      return;
    }
    const densest = match.index.frames.reduce(
      (best, f, i) => (f.end - f.start > best.size ? { size: f.end - f.start, t: f.t } : best),
      { size: 0, t: 0 },
    );
    setT(densest.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.meta.id, params]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((prev) => {
        const next = prev + dt * speed;
        if (next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, speed, duration]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') setT((v) => Math.min(duration, v + 2));
      else if (e.key === 'ArrowLeft') setT((v) => Math.max(0, v - 2));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [duration]);

  const frame = useMemo(() => (match ? frameDataAt(match.index, t) : { t: 0, points: [] }), [match, t]);
  const metrics = useMetrics(t, 30);

  const teamIdCounts = useMemo(() => {
    if (!match) return { A: 0, B: 0, U: 0 } as Record<TeamKey, number>;
    const sets: Record<TeamKey, Set<number>> = { A: new Set(), B: new Set(), U: new Set() };
    for (const r of match.rows) sets[r.team].add(r.id);
    return { A: sets.A.size, B: sets.B.size, U: sets.U.size } as Record<TeamKey, number>;
  }, [match]);

  const idSet = useMemo(() => new Set(frame.points.map((p) => p.id)), [frame]);
  const trails = useMemo(
    () => (match && showTrails ? trailsAt(match.index, t, idSet, 8) : new Map()),
    [match, t, showTrails, idSet],
  );

  const heatKey = Math.floor(t);
  const heatValues = useMemo(() => {
    if (!match || !showHeat) return null;
    const from = Math.max(0, heatKey - 45);
    const to = Math.min(match.index.duration, heatKey + 45);
    return heatGrid(match.rows, heatTeam, 12, 8, from, to).values;
  }, [match, showHeat, heatTeam, heatKey]);

  const timelineWindows = useMemo(() => {
    if (!match) return [];
    return match.editable.scenes.filter((s) => s.kind === 'problem').map((s) => ({ t0: Math.max(0, s.t - 5), t1: s.t + 5 }));
  }, [match]);

  if (!match) return <NoMatch need="전술 보드" />;

  const seek = (next: number) => setT(Math.min(duration, Math.max(0, next)));

  return (
    <div className="space-y-2.5">
      {/* top bar */}
      <div className="rounded-card border border-linec bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={match.meta.name}
            onChange={(e) => setMeta({ name: e.target.value })}
            className="min-w-[180px] flex-1 rounded-md bg-transparent px-1 py-1 text-[14px] font-bold outline-none focus:ring-1 focus:ring-blue/60"
            aria-label="경기명"
          />
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
            좌표 근사 · 화면 정규화 → m 환산
          </span>
          <span className="hidden rounded-full border border-linec px-2 py-0.5 text-[10px] text-muted sm:inline">
            {match.quality.rows.toLocaleString()}행 · {match.quality.trackIds.toLocaleString()} ID
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="rounded-md border border-linec px-2 py-1 text-[11px] disabled:opacity-40"
              title="되돌리기 (최대 20단계)"
            >
              ↶ 되돌리기
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="rounded-md border border-linec px-2 py-1 text-[11px] disabled:opacity-40"
              title="다시 실행"
            >
              ↷
            </button>
            <button
              onClick={() => {
                if (confirm('이 경기의 편집(태깅·문장·장면)을 초기화할까요? 데이터는 남습니다.')) resetEdits();
              }}
              className="rounded-md border border-linec px-2 py-1 text-[11px] text-muted hover:text-text"
            >
              초기화
            </button>
            <button onClick={() => void saveNow()} className="rounded-md border border-linec px-2 py-1 text-[11px] text-muted hover:text-text">
              저장
            </button>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            onClick={() => {
              if (!playing && t >= duration - 0.2) setT(0);
              setPlaying((p) => !p);
            }}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-green text-white"
            aria-label={playing ? '일시정지' : '재생'}
          >
            {playing ? '❚❚' : '▶'}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.1}
            value={t}
            onChange={(e) => setT(Number(e.target.value))}
            className="h-2 flex-1 accent-emerald-400"
            aria-label="시간 슬라이더 (초)"
          />
          <span className="w-[92px] shrink-0 text-right text-[12px] tabular-nums text-muted">
            {formatClock(t)} / {formatClock(duration)}
          </span>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-md border border-linec bg-bg px-1.5 py-1 text-[11px]"
            aria-label="재생 배속"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-2.5 lg:grid-cols-[250px_minmax(0,1fr)_320px]">
        {/* left */}
        <aside className="space-y-2.5">
          <button
            className="flex w-full items-center justify-between rounded-lg border border-linec bg-sidebar px-2 py-1.5 text-[11px] text-muted lg:hidden"
            onClick={() => setLeftOpen((v) => !v)}
          >
            <span>팀 · 선수 · 도구</span>
            <span>{leftOpen ? '▲' : '▼'}</span>
          </button>
          <div className={`${leftOpen ? '' : 'hidden'} space-y-2.5 lg:block`}>
            <div className="rounded-card border border-linec bg-sidebar p-2.5">
              <div className="mb-1.5 text-[11px] font-semibold text-muted">팀 · 선수 명단</div>
              <div className="space-y-1">
                {(['A', 'B', 'U'] as TeamKey[]).map((k) => {
                  const named = Object.values(match.editable.identity).filter((i) => i.team === k && i.jersey);
                  return (
                    <div key={k} className="rounded-lg border border-linec/60 bg-card/60 p-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2.5 w-2.5 ${k === 'B' ? '' : 'rounded-full'}`}
                          style={{ background: TEAM_COLOR[k] }}
                        />
                        <span className="text-[11px] font-semibold">{TEAM_NAME[k]}</span>
                        <span className="ml-auto text-[10px] text-muted">
                          {teamIdCounts[k]} ID · 식별 {named.length}
                        </span>
                      </div>
                      {named.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {named.slice(0, 12).map((i) => (
                            <span key={i.trackId} className="rounded bg-bg px-1 py-0.5 text-[10px]">
                              #{i.jersey}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <label className="mt-2 block text-[10px] text-muted">
                포메이션
                <select
                  value={match.editable.formation}
                  onChange={(e) => update({ formation: e.target.value })}
                  className="mt-0.5 w-full rounded-md border border-linec bg-bg px-1.5 py-1 text-[11px] text-text"
                >
                  {['4-2-3-1', '4-3-3', '4-4-2', '3-5-2', '3-4-3', '5-3-2'].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-card border border-linec bg-sidebar p-2.5">
              <div className="mb-1.5 text-[11px] font-semibold text-muted">필터</div>
              <div className="flex gap-1">
                {(['A', 'B', 'U'] as TeamKey[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTeams((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]))}
                    className={`flex-1 rounded-md border px-1 py-1 text-[10px] ${teams.includes(k) ? 'border-linec text-text' : 'border-linec/40 text-muted/50'}`}
                  >
                    {k === 'A' ? '홈' : k === 'B' ? '원정' : '미분류'}
                  </button>
                ))}
              </div>
              <label className="mt-2 block text-[10px] text-muted">
                최소 신뢰도 {minConf.toFixed(2)}
                <input type="range" min={0} max={0.9} step={0.05} value={minConf} onChange={(e) => setMinConf(Number(e.target.value))} className="w-full accent-emerald-400" />
              </label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="등번호 · 이름 · Track ID 검색"
                className="mt-1 w-full rounded-md border border-linec bg-bg px-1.5 py-1 text-[11px]"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                <button onClick={() => setShowTrails((v) => !v)} className={`rounded-md border px-1.5 py-1 text-[10px] ${showTrails ? 'border-emerald-500/60 text-emerald-300' : 'border-linec text-muted'}`}>
                  궤적
                </button>
                <button onClick={() => setShowHeat((v) => !v)} className={`rounded-md border px-1.5 py-1 text-[10px] ${showHeat ? 'border-emerald-500/60 text-emerald-300' : 'border-linec text-muted'}`}>
                  히트맵
                </button>
                {showHeat && (
                  <select value={heatTeam} onChange={(e) => setHeatTeam(e.target.value as TeamKey)} className="rounded-md border border-linec bg-bg px-1 py-1 text-[10px]" aria-label="히트맵 팀">
                    <option value="A">홈 히트</option>
                    <option value="B">원정 히트</option>
                    <option value="U">전체</option>
                  </select>
                )}
              </div>
            </div>

            <div className="rounded-card border border-linec bg-sidebar p-2.5">
              <div className="mb-1.5 text-[11px] font-semibold text-muted">손 태깅 · 전술 드로잉</div>
              <div className="grid grid-cols-3 gap-1">
                {(['select', 'tag', 'arrow'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTool(k)}
                    className={`rounded-md border px-1 py-1.5 text-[10px] ${tool === k ? 'border-teamU text-teamU bg-teamU/10' : 'border-linec text-muted'}`}
                  >
                    {k === 'select' ? '선택' : k === 'tag' ? '선수 찍기' : '화살표'}
                  </button>
                ))}
              </div>
              {tool === 'tag' && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex gap-1">
                    {(['A', 'B'] as TeamKey[]).map((k) => (
                      <button key={k} onClick={() => setTagTeam(k)} className={`flex-1 rounded-md border px-1 py-1 text-[10px] ${tagTeam === k ? 'border-linec text-text' : 'border-linec/50 text-muted'}`}>
                        {k === 'A' ? '홈' : '원정'}
                      </button>
                    ))}
                  </div>
                  <input value={tagJersey} onChange={(e) => setTagJersey(e.target.value)} className="w-full rounded-md border border-linec bg-bg px-1.5 py-1 text-[11px]" placeholder="등번호" aria-label="태깅 등번호" />
                  <p className="text-[10px] text-muted">축구장을 클릭해 선수를 찍습니다. 되돌리기로 20단계까지 취소.</p>
                </div>
              )}
              {tool === 'arrow' && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex gap-1">
                    {['#f4d35e', '#ff6b6b', '#45b7ff', '#42c58a'].map((c) => (
                      <button key={c} onClick={() => setArrowColor(c)} className={`h-6 flex-1 rounded border ${arrowColor === c ? 'border-white' : 'border-linec'}`} style={{ background: c }} aria-label={`화살표 색 ${c}`} />
                    ))}
                  </div>
                  <p className="text-[10px] text-muted">시작점 → 끝점 순서로 두 번 클릭.</p>
                </div>
              )}
              <div className="mt-1.5 flex gap-1">
                <button
                  onClick={() => addHandTag({ id: `tag_${Date.now()}`, x: 0.5, y: 0.5, team: tagTeam, jersey: tagJersey, t })}
                  className="hidden"
                  aria-hidden
                />
                <button
                  onClick={() => {
                    const label = prompt('장면 이름', `${formatClock(t)} 장면`) ?? `${formatClock(t)} 장면`;
                    addScene(t, label, 'manual');
                  }}
                  className="w-full rounded-md border border-linec px-1 py-1.5 text-[10px] text-muted hover:text-text"
                >
                  + 현재 시간 장면 마커
                </button>
              </div>
              <div className="mt-1 text-[10px] text-muted">
                태그 {match.editable.handTags.length} · 화살표 {match.editable.arrows.length} · 장면 {match.editable.scenes.length}
              </div>
            </div>

            <div className="rounded-card border border-linec bg-sidebar p-2.5">
              <div className="mb-1 text-[11px] font-semibold text-muted">영상</div>
              <label htmlFor="video-file" className="block cursor-pointer rounded-md border border-dashed border-linec px-2 py-1.5 text-center text-[10px] text-muted hover:border-muted">
                영상 파일 열기 (기기에 저장됨)
              </label>
              <input
                id="video-file"
                type="file"
                accept="video/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = URL.createObjectURL(f);
                  setVideoUrl(url);
                  setVideoName(f.name);
                  setMeta({ videoName: f.name });
                }}
              />
              {videoName && <p className="mt-1 truncate text-[10px] text-muted">{videoName}</p>}
              <input
                value={videoUrl.startsWith('blob:') ? '' : videoUrl}
                onChange={(e) => {
                  setVideoUrl(e.target.value);
                  setMeta({ videoUrl: e.target.value });
                }}
                placeholder="영상 링크 (…#t=초)"
                className="mt-1 w-full rounded-md border border-linec bg-bg px-1.5 py-1 text-[10px]"
              />
              {videoUrl && (
                <video ref={videoRef} src={videoUrl} controls className="mt-1 w-full rounded-md bg-black" style={{ maxHeight: 130 }}>
                  <track kind="captions" />
                </video>
              )}
              {videoUrl && !videoUrl.startsWith('blob:') && (
                <a
                  href={`${videoUrl.split('#')[0]}#t=${Math.floor(t)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block rounded-md border border-linec px-1.5 py-1 text-center text-[10px] text-muted hover:text-text"
                >
                  ▶ 외부 영상 {formatClock(t)}부터 열기
                </a>
              )}
            </div>
          </div>
        </aside>

        {/* center */}
        <section className="space-y-2">
          <div className="rounded-card border border-linec bg-card p-2">
            <Pitch
              points={frame.points}
              indexDuration={duration}
              t={t}
              trails={showTrails ? trails : new Map()}
              identity={match.editable.identity}
              handTags={match.editable.handTags.filter((h) => Math.abs(h.t - t) < 60)}
              arrows={match.editable.arrows}
              showHeat={showHeat}
              heatGridValues={heatValues}
              filters={{ teams, minConf, search }}
              tool={tool}
              tagTeam={tagTeam}
              arrowColor={arrowColor}
              onPitchClick={(x, y) => {
                if (tool === 'tag') {
                  addHandTag({ id: `tag_${Date.now()}`, x, y, team: tagTeam, jersey: tagJersey, t });
                } else seek((x / PITCH_L) * duration);
              }}
              onArrowDrawn={(a) =>
                addArrow({ id: `arr_${Date.now()}`, ...a, color: arrowColor, curve: true })
              }
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1.5 text-[10px] text-muted">
              <span>
                현재 프레임 관측 {frame.points.length}명 · t={frame.t.toFixed(1)}초
              </span>
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TEAM_COLOR.A }} /> 홈
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5" style={{ background: TEAM_COLOR.B }} /> 원정
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0 w-0 border-x-[5px] border-b-[8px] border-x-transparent" style={{ borderBottomColor: TEAM_COLOR.U }} /> 미분류
                </span>
                {showHeat && (
                  <span className="inline-flex items-center gap-1">
                    적음
                    <span className="inline-block h-2 w-16 rounded" style={{ background: 'linear-gradient(90deg,rgba(29,107,138,0.35),rgba(66,197,138,0.6),rgba(246,211,101,0.7),rgba(255,92,92,0.85))' }} />
                    많음 (±45초)
                  </span>
                )}
              </span>
            </div>
          </div>
          <Timeline timeline={match.index.timeline} duration={duration} t={t} scenes={match.editable.scenes} onSeek={seek} windows={timelineWindows} />
        </section>

        {/* right */}
        <aside className="space-y-2">
          <div className="flex rounded-lg border border-linec bg-sidebar p-1 text-[11px]">
            {(['insight', 'metrics', 'quality'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setRightTab(k)}
                className={`flex-1 rounded-md px-1 py-1.5 ${rightTab === k ? 'bg-card text-text' : 'text-muted'}`}
              >
                {k === 'insight' ? 'AI 인사이트' : k === 'metrics' ? '핵심 지표' : '데이터 품질'}
              </button>
            ))}
          </div>

          {rightTab === 'insight' && (
            <div className="rounded-card border border-linec bg-card p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="text-[11px] font-semibold">3층 인사이트 · 모든 문장에 근거</div>
                <button onClick={regenerate} className="rounded border border-linec px-1.5 py-0.5 text-[10px] text-muted hover:text-text" title="규칙 엔진을 다시 실행">
                  다시 생성
                </button>
              </div>
              <InsightList
                insights={match.editable.insights}
                scenes={match.editable.scenes}
                activeT={t}
                onSeek={seek}
                onEdit={setInsightText}
              />
            </div>
          )}

          {rightTab === 'metrics' && metrics && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {metrics.cards.map((m) => (
                  <MetricCard key={m.key} m={m} />
                ))}
              </div>
              <div className="rounded-card border border-linec bg-card p-2.5 text-[10px] text-muted">
                기준 시각 {formatClock(t)} · 최근 30초 평균 · 수비팀 = 검출 비중이 낮은 쪽(B). 좌표는 화면 정규화를 105×68m로 환산한 근사값입니다.
              </div>
            </div>
          )}

          {rightTab === 'quality' && <QualityPanel q={match.quality} compact />}
        </aside>
      </div>
    </div>
  );
}
