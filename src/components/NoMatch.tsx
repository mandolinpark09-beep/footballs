import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';

/** Shown on a work screen when no match is loaded: open a saved one or start. */
export default function NoMatch({ need }: { need: string }) {
  const { matches, openMatch } = useStore();
  return (
    <div className="rounded-card border border-linec bg-card p-5">
      <h2 className="text-[15px] font-bold">불러온 경기가 없습니다</h2>
      <p className="mt-1 text-[12px] text-muted">{need} 화면은 경기 데이터가 있어야 동작합니다.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/" className="rounded-lg bg-green px-3 py-2 text-[12px] font-semibold text-white">
          홈에서 샘플 · CSV로 시작
        </Link>
      </div>
      {!!matches.length && (
        <div className="mt-4">
          <div className="text-[11px] font-semibold text-muted">저장된 경기 ({matches.length})</div>
          <ul className="mt-1.5 space-y-1">
            {matches.slice(0, 6).map((m) => (
              <li key={m.meta.id}>
                <button
                  onClick={() => void openMatch(m.meta.id)}
                  className="w-full rounded-lg border border-linec/70 px-2 py-1.5 text-left text-[11px] hover:border-muted"
                >
                  {m.meta.name}
                  <span className="ml-1 text-muted">
                    {m.quality.rows.toLocaleString()}행 · {new Date(m.meta.updatedAt).toLocaleString('ko-KR')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
