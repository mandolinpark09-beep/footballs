import { useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { playerStats } from '../lib/metrics';
import QualityPanel from '../components/QualityPanel';
import { downloadText } from '../lib/storage';
import type { Identity, TeamKey } from '../lib/types';
import { TEAM_COLOR, TEAM_NAME } from '../components/Pitch';

type SortKey = 'count' | 'id' | 'jersey' | 'conf' | 'duration';

export default function Roster() {
  const { match, update } = useStore();
  const [q, setQ] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | TeamKey>('all');
  const [sort, setSort] = useState<SortKey>('count');
  const [onlyNamed, setOnlyNamed] = useState(false);
  const [limit, setLimit] = useState(60);
  const importRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => (match ? playerStats(match.rows) : []), [match]);

  const merged = useMemo(() => {
    return stats.map((s) => {
      const ident = match?.editable.identity[String(s.id)];
      return { ...s, ident };
    });
  }, [stats, match]);

  const filtered = useMemo(() => {
    let list = merged;
    if (teamFilter !== 'all') list = list.filter((p) => p.team === teamFilter);
    if (onlyNamed) list = list.filter((p) => p.ident?.jersey);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter((p) =>
        `${p.id} ${p.ident?.jersey ?? ''} ${p.ident?.name ?? ''}`.toLowerCase().includes(needle),
      );
    }
    const sorted = [...list].sort((a, b) => {
      if (sort === 'id') return a.id - b.id;
      if (sort === 'jersey') return (Number(a.ident?.jersey) || 999) - (Number(b.ident?.jersey) || 999);
      if (sort === 'conf') return b.meanConf - a.meanConf;
      if (sort === 'duration') return b.end - b.start - (a.end - a.start);
      return b.count - a.count;
    });
    return sorted;
  }, [merged, teamFilter, onlyNamed, q, sort]);

  if (!match) {
    return <div className="rounded-card border border-linec bg-card p-6 text-sm">경기를 먼저 불러오세요.</div>;
  }

  const total = stats.length;
  const named = Object.values(match.editable.identity).filter((i) => i.jersey).length;
  const completion = total ? Math.round((named / Math.min(total, 22)) * 100) : 0;

  const setIdent = (trackId: number, patch: Partial<Identity>) => {
    const prev = match.editable.identity[String(trackId)] ?? {
      trackId,
      team: merged.find((m) => m.id === trackId)?.team ?? 'U',
      jersey: '',
      name: '',
      position: '',
    };
    update({ identity: { ...match.editable.identity, [String(trackId)]: { ...prev, ...patch } } });
  };

  const exportCsv = () => {
    const head = 'track_id,team,jersey,name,position,observations\n';
    const body = Object.values(match.editable.identity)
      .map((i) => `${i.trackId},${i.team},${i.jersey},${i.name},${i.position},${i.observations ?? ''}`)
      .join('\n');
    downloadText(`tactiq_identity_${match.meta.id}.csv`, head + body);
  };

  const importCsv = async (file: File) => {
    const text = await file.text();
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
    if (!lines.length) return;
    const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const idx = (k: string) => head.indexOf(k);
    if (idx('track_id') < 0) {
      alert('연결표 CSV에는 track_id 열이 필요합니다.');
      return;
    }
    const next: Record<string, Identity> = { ...match.editable.identity };
    for (const line of lines.slice(1)) {
      const cells = line.split(',');
      const id = Number(cells[idx('track_id')]);
      if (!Number.isFinite(id)) continue;
      next[String(id)] = {
        trackId: id,
        team: (cells[idx('team')] as TeamKey) || next[String(id)]?.team || 'U',
        jersey: cells[idx('jersey')] ?? '',
        name: cells[idx('name')] ?? '',
        position: (cells[idx('position')] as Identity['position']) ?? '',
      };
    }
    update({ identity: next });
    if (importRef.current) importRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div className="rounded-card border border-linec bg-card p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <h1 className="text-lg font-bold">선수 식별 · 데이터 품질</h1>
            <p className="text-[11px] text-muted">
              Track ID는 읽기 전용입니다. 등번호·이름은 직접 입력하는 수동 연결표이며 <span className="text-amber-200">자동 OCR이 아닙니다</span>.
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-linec px-2 py-1 text-[11px]">
              입력 완료율 <span className="font-bold text-text">{completion}%</span>
              <span className="text-muted"> (22명 기준 {named}명)</span>
            </div>
            <button onClick={exportCsv} className="rounded-lg border border-linec px-2.5 py-1.5 text-[11px] hover:text-text">
              연결표 CSV 내보내기
            </button>
            <label htmlFor="identity-import" className="cursor-pointer rounded-lg border border-linec px-2.5 py-1.5 text-[11px] hover:text-text">
              불러오기
            </label>
            <input id="identity-import" ref={importRef} type="file" accept=".csv" className="sr-only" onChange={(e) => e.target.files?.[0] && void importCsv(e.target.files[0])} />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="등번호 · 이름 · Track ID 검색"
            className="min-w-[180px] rounded-md border border-linec bg-bg px-2 py-1.5"
          />
          <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value as 'all' | TeamKey)} className="rounded-md border border-linec bg-bg px-2 py-1.5" aria-label="팀 필터">
            <option value="all">전체 팀</option>
            <option value="A">홈 (A)</option>
            <option value="B">원정 (B)</option>
            <option value="U">미분류</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="rounded-md border border-linec bg-bg px-2 py-1.5" aria-label="정렬">
            <option value="count">관측 많은 순</option>
            <option value="duration">지속 시간 순</option>
            <option value="conf">신뢰도 순</option>
            <option value="jersey">등번호 순</option>
            <option value="id">Track ID 순</option>
          </select>
          <label className="flex items-center gap-1 text-muted">
            <input type="checkbox" checked={onlyNamed} onChange={(e) => setOnlyNamed(e.target.checked)} /> 이름 붙인 선수만
          </label>
          <span className="ml-auto text-muted">
            {filtered.length.toLocaleString()} / {total.toLocaleString()} ID
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-card border border-linec bg-card">
        <table className="w-full min-w-[760px] text-[11px]">
          <thead className="sticky top-0 bg-sidebar text-muted">
            <tr className="border-b border-linec">
              <th className="px-2 py-2 text-left font-semibold">Track ID</th>
              <th className="px-2 py-2 text-left font-semibold">팀</th>
              <th className="px-2 py-2 text-left font-semibold">등번호</th>
              <th className="px-2 py-2 text-left font-semibold">이름</th>
              <th className="px-2 py-2 text-left font-semibold">포지션</th>
              <th className="px-2 py-2 text-right font-semibold">관측 수</th>
              <th className="px-2 py-2 text-right font-semibold">지속(초)</th>
              <th className="px-2 py-2 text-right font-semibold">평균 신뢰도</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map((p) => (
              <tr key={p.id} className="border-b border-linec/30 hover:bg-bg/40">
                <td className="px-2 py-1.5 font-mono text-muted">{p.id}</td>
                <td className="px-2 py-1.5">
                  <span className="inline-flex items-center gap-1">
                    <span className={`inline-block h-2 w-2 ${p.team === 'B' ? '' : 'rounded-full'}`} style={{ background: TEAM_COLOR[p.team] }} />
                    {p.team}
                  </span>
                </td>
                <td className="px-2 py-1">
                  <input
                    value={p.ident?.jersey ?? ''}
                    onChange={(e) => setIdent(p.id, { jersey: e.target.value })}
                    className="w-14 rounded border border-linec/60 bg-bg px-1.5 py-1"
                    aria-label={`Track ${p.id} 등번호`}
                    inputMode="numeric"
                  />
                </td>
                <td className="px-2 py-1">
                  <input
                    value={p.ident?.name ?? ''}
                    onChange={(e) => setIdent(p.id, { name: e.target.value })}
                    className="w-28 rounded border border-linec/60 bg-bg px-1.5 py-1"
                    aria-label={`Track ${p.id} 이름`}
                    placeholder="이름"
                  />
                </td>
                <td className="px-2 py-1">
                  <select
                    value={p.ident?.position ?? ''}
                    onChange={(e) => setIdent(p.id, { position: e.target.value as Identity['position'] })}
                    className="rounded border border-linec/60 bg-bg px-1 py-1"
                    aria-label={`Track ${p.id} 포지션`}
                  >
                    <option value="">—</option>
                    <option value="GK">GK</option>
                    <option value="DF">DF</option>
                    <option value="MF">MF</option>
                    <option value="FW">FW</option>
                  </select>
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">{p.count}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{(p.end - p.start).toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{p.meanConf.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > limit && (
          <div className="flex justify-center border-t border-linec p-2">
            <button onClick={() => setLimit((v) => v + 100)} className="rounded-lg border border-linec px-3 py-1.5 text-[11px] text-muted hover:text-text">
              {Math.min(100, filtered.length - limit)}개 더 보기 ({filtered.length.toLocaleString()}개 중 {limit.toLocaleString()}개 표시)
            </button>
          </div>
        )}
        {!filtered.length && <p className="p-4 text-center text-[11px] text-muted">조건에 맞는 Track ID가 없습니다.</p>}
      </div>

      <div>
        <h2 className="mb-1.5 text-[13px] font-bold">데이터 품질</h2>
        <QualityPanel q={match.quality} />
      </div>
    </div>
  );
}
