import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { CsvError } from '../lib/csv';

const SAMPLE_INFO = {
  rows: '7,458',
  seconds: '0–95초',
  ids: '207',
  bias: '65:35',
};

export default function Home() {
  const { startSample, loadFile, startManual, matches, openMatch, removeMatch, progress, error, clearError, warnings, ready } = useStore();
  const nav = useNavigate();
  const [drag, setDrag] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const go = () => nav('/board');

  const handleSample = async () => {
    await startSample();
    go();
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      alert('CSV 파일만 열 수 있습니다. 20열 검출 CSV(track_id, x_norm, y_norm 포함)를 선택해 주세요.');
      return;
    }
    await loadFile(file);
    if (fileRef.current) fileRef.current.value = '';
    go();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[20px] border border-linec bg-gradient-to-br from-sidebar via-card to-bg p-6 md:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-pitch shadow-lg">
                <svg viewBox="0 0 32 32" className="h-8 w-8">
                  <circle cx="16" cy="16" r="8" fill="none" stroke="#edf2f7" strokeWidth="2" />
                  <circle cx="16" cy="16" r="2" fill="#f4d35e" />
                </svg>
              </span>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">TactiQ 1.0</h1>
                <p className="text-[13px] text-muted">경기 영상·위치 데이터를 지도자가 바로 쓰는 그림과 문장으로</p>
              </div>
            </div>
            <p className="mt-5 text-xl font-bold text-teamU md:text-2xl">Analyze. Understand. Improve.</p>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
              축구장 105×68 위에 선수 배치·움직임·공간을 다시 그려 주고, 모든 문장에 근거 수치와 장면 링크를 붙입니다.
              확인된 사실(관찰)과 추정(가설)과 제안(해석)을 구분해 표시합니다.
            </p>
          </div>
          <div className="rounded-xl border border-linec bg-bg/60 p-3 text-[11px] text-muted">
            <div className="font-semibold text-text">이번 버전이 실제로 하는 것</div>
            <ul className="mt-1 space-y-0.5">
              <li>✔ 20열 검출 CSV · 6만 행 파싱</li>
              <li>✔ 12×8 공간 점유 · 팀 대형 지표</li>
              <li>✔ 데이터 품질 경고 (ID 단편화 · 팀 편향)</li>
              <li>✔ 손 태깅 · 전술 화살표 · 되돌리기 20단계</li>
              <li>✘ 영상 자동 인식(2.0) — 하지 않습니다</li>
            </ul>
          </div>
        </div>
      </section>

      {progress && (
        <div className="rounded-card border border-linec bg-card p-4">
          <div className="flex items-center justify-between text-[12px]">
            <span>{progress.stage}</span>
            <span className="tabular-nums text-muted">{Math.round(progress.ratio * 100)}%</span>
          </div>
          <div className="mt-2 h-2 rounded bg-bg">
            <div className="h-2 rounded bg-blue transition-all" style={{ width: `${progress.ratio * 100}%` }} />
          </div>
          <div className="mt-1.5 flex gap-3 text-[10px] text-muted">
            <span className={progress.ratio > 0.05 ? 'text-emerald-400' : ''}>① 파일 읽기</span>
            <span className={progress.ratio > 0.3 ? 'text-emerald-400' : ''}>② 파싱·검증</span>
            <span className={progress.ratio > 0.85 ? 'text-emerald-400' : ''}>③ 지표 계산</span>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-card border border-red-500/40 bg-red-500/10 p-4 text-[12px] text-red-200">
          <div className="font-semibold">불러오지 못했습니다</div>
          <p className="mt-1 leading-relaxed">{error}</p>
          <p className="mt-1 text-red-200/70">
            다음 시도: {error.includes('필수 열') ? 'CSV 1행에 track_id, x_norm, y_norm 열이 있는지 확인하세요.' : error.includes('CSV') ? '다른 CSV로 다시 시도하거나 샘플 경기로 먼저 확인하세요.' : '샘플 경기로 앱 상태를 먼저 확인하세요.'}
          </p>
          <button onClick={clearError} className="mt-2 rounded-lg border border-red-400/40 px-3 py-1.5 text-[11px]">
            닫기
          </button>
        </div>
      )}

      {!!warnings.length && (
        <div className="rounded-card border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] text-amber-100/90">
          {warnings.map((w, i) => (
            <div key={i}>· {w}</div>
          ))}
        </div>
      )}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <button
          onClick={handleSample}
          className="group rounded-card border border-linec bg-card p-4 text-left transition hover:border-teamA/60 hover:bg-card/80 min-h-[168px]"
        >
          <div className="text-[11px] font-semibold text-teamA">① 샘플 경기로 바로 시작</div>
          <div className="mt-1 text-[15px] font-bold">내장 실제 경기 데이터</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            0.5 검출 CSV에서 {SAMPLE_INFO.seconds} 구간 {SAMPLE_INFO.rows}행을 익명 처리해 넣었습니다. Track ID {SAMPLE_INFO.ids}개,
            팀 편향 {SAMPLE_INFO.bias} — 품질 경고까지 그대로 체험할 수 있습니다.
          </p>
          <span className="mt-3 inline-block text-[12px] text-text group-hover:underline">3클릭 안에 첫 그림 →</span>
        </button>

        <div
          className={`rounded-card border p-4 transition ${drag ? 'border-teamB bg-teamB/10' : 'border-linec bg-card'}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <div className="text-[11px] font-semibold text-teamB">② 새 경기 · CSV 업로드</div>
          <div className="mt-1 text-[15px] font-bold">20열 검출 CSV</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            track_id · x_norm · y_norm 필수. 13.7MB(59,758행)까지 브라우저에서 바로 파싱합니다. 파일은 서버로 가지 않습니다.
          </p>
          <label
            htmlFor="csv-upload"
            className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg bg-teamB/90 px-4 text-[13px] font-semibold text-bg hover:bg-teamB"
          >
            CSV 파일 선택
          </label>
          <input
            id="csv-upload"
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <p className="mt-1 text-[10px] text-muted">드래그 앤 드롭도 됩니다 · 업로드 후 행·커버리지·경고 즉시 표시</p>
        </div>

        <button
          onClick={() => {
            startManual();
            go();
          }}
          className="group rounded-card border border-linec bg-card p-4 text-left transition hover:border-teamU/60 min-h-[168px]"
        >
          <div className="text-[11px] font-semibold text-teamU">③ 손 태깅으로 시작</div>
          <div className="mt-1 text-[15px] font-bold">데이터 없이 장면부터</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            영상 정지 화면을 보며 22명 위치를 클릭해 배치합니다. 되돌리기 20단계 · 전술 화살표 · 장면 메모 포함.
          </p>
          <span className="mt-3 inline-block text-[12px] text-text group-hover:underline">빈 보드 열기 →</span>
        </button>

        <div className="rounded-card border border-linec bg-card p-4 min-h-[168px]">
          <div className="text-[11px] font-semibold text-muted">④ 저장된 경기</div>
          <div className="mt-1 text-[15px] font-bold">{ready ? `${matches.length}건` : '불러오는 중…'}</div>
          <div className="mt-2 max-h-[110px] space-y-1 overflow-auto pr-1">
            {!matches.length && <p className="text-[11px] text-muted">아직 없습니다. 샘플이나 CSV로 첫 경기를 만드세요.</p>}
            {matches.map((m) => (
              <div key={m.meta.id} className="flex items-start gap-1">
                <button
                  onClick={async () => {
                    setPendingId(m.meta.id);
                    await openMatch(m.meta.id);
                    setPendingId(null);
                    go();
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-linec/70 px-2 py-1.5 text-left hover:border-muted"
                >
                  <span className="block truncate text-[11px]">{pendingId === m.meta.id ? '여는 중…' : m.meta.name}</span>
                  <span className="block truncate text-[10px] text-muted">
                    {m.quality.rows.toLocaleString()}행 · {new Date(m.meta.updatedAt).toLocaleDateString('ko-KR')}
                  </span>
                </button>
                <button
                  onClick={() => void removeMatch(m.meta.id)}
                  className="mt-0.5 shrink-0 rounded-md border border-linec/70 px-1.5 py-1 text-[10px] text-muted hover:text-red-300"
                  aria-label={`${m.meta.name} 삭제`}
                  title="삭제 (이 기기에서만)"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {progress && (
        <div className="rounded-card border border-linec bg-card p-4">
          <div className="flex items-center justify-between text-[12px]">
            <span>{progress.stage}</span>
            <span className="tabular-nums text-muted">{Math.round(progress.ratio * 100)}%</span>
          </div>
          <div className="mt-2 h-2 rounded bg-bg">
            <div className="h-2 rounded bg-blue transition-all" style={{ width: `${progress.ratio * 100}%` }} />
          </div>
          <div className="mt-1.5 flex gap-3 text-[10px] text-muted">
            <span className={progress.ratio > 0.05 ? 'text-emerald-400' : ''}>① 파일 읽기</span>
            <span className={progress.ratio > 0.3 ? 'text-emerald-400' : ''}>② 파싱·검증</span>
            <span className={progress.ratio > 0.85 ? 'text-emerald-400' : ''}>③ 지표 계산</span>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-card border border-red-500/40 bg-red-500/10 p-4 text-[12px] text-red-200">
          <div className="font-semibold">불러오지 못했습니다</div>
          <p className="mt-1 leading-relaxed">{error}</p>
          <p className="mt-1 text-red-200/70">
            다음 시도: {error.includes('필수 열') ? 'CSV 1행에 track_id, x_norm, y_norm 열이 있는지 확인하세요.' : error.includes('CSV') ? '다른 CSV로 다시 시도하거나 샘플 경기로 먼저 확인하세요.' : '샘플 경기로 앱 상태를 먼저 확인하세요.'}
          </p>
          <button onClick={clearError} className="mt-2 rounded-lg border border-red-400/40 px-3 py-1.5 text-[11px]">
            닫기
          </button>
        </div>
      )}

      {!!warnings.length && (
        <div className="rounded-card border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] text-amber-100/90">
          {warnings.map((w, i) => (
            <div key={i}>· {w}</div>
          ))}
        </div>
      )}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <button
          onClick={handleSample}
          className="group rounded-card border border-linec bg-card p-4 text-left transition hover:border-teamA/60 hover:bg-card/80 min-h-[168px]"
        >
          <div className="text-[11px] font-semibold text-teamA">① 샘플 경기로 바로 시작</div>
          <div className="mt-1 text-[15px] font-bold">내장 실제 경기 데이터</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            0.5 검출 CSV에서 {SAMPLE_INFO.seconds} 구간 {SAMPLE_INFO.rows}행을 익명 처리해 넣었습니다. Track ID {SAMPLE_INFO.ids}개,
            팀 편향 {SAMPLE_INFO.bias} — 품질 경고까지 그대로 체험할 수 있습니다.
          </p>
          <span className="mt-3 inline-block text-[12px] text-text group-hover:underline">3클릭 안에 첫 그림 →</span>
        </button>

        <div
          className={`rounded-card border p-4 transition ${drag ? 'border-teamB bg-teamB/10' : 'border-linec bg-card'}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <div className="text-[11px] font-semibold text-teamB">② 새 경기 · CSV 업로드</div>
          <div className="mt-1 text-[15px] font-bold">20열 검출 CSV</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            track_id · x_norm · y_norm 필수. 13.7MB(59,758행)까지 브라우저에서 바로 파싱합니다. 파일은 서버로 가지 않습니다.
          </p>
          <label
            htmlFor="csv-upload"
            className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg bg-teamB/90 px-4 text-[13px] font-semibold text-bg hover:bg-teamB"
          >
            CSV 파일 선택
          </label>
          <input
            id="csv-upload"
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <p className="mt-1 text-[10px] text-muted">드래그 앤 드롭도 됩니다 · 업로드 후 행·커버리지·경고 즉시 표시</p>
        </div>

        <button
          onClick={() => {
            startManual();
            go();
          }}
          className="group rounded-card border border-linec bg-card p-4 text-left transition hover:border-teamU/60 min-h-[168px]"
        >
          <div className="text-[11px] font-semibold text-teamU">③ 손 태깅으로 시작</div>
          <div className="mt-1 text-[15px] font-bold">데이터 없이 장면부터</div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            영상 정지 화면을 보며 22명 위치를 클릭해 배치합니다. 되돌리기 20단계 · 전술 화살표 · 장면 메모 포함.
          </p>
          <span className="mt-3 inline-block text-[12px] text-text group-hover:underline">빈 보드 열기 →</span>
        </button>

        <div className="rounded-card border border-linec bg-card p-4 min-h-[168px]">
          <div className="text-[11px] font-semibold text-muted">④ 저장된 경기</div>
          <div className="mt-1 text-[15px] font-bold">{ready ? `${matches.length}건` : '불러오는 중…'}</div>
          <div className="mt-2 max-h-[110px] space-y-1 overflow-auto pr-1">
            {!matches.length && <p className="text-[11px] text-muted">아직 없습니다. 샘플이나 CSV로 첫 경기를 만드세요.</p>}
            {matches.map((m) => (
              <div key={m.meta.id} className="flex items-center gap-1">
                <button
                  onClick={async () => {
                    setPendingId(m.meta.id);
                    await openMatch(m.meta.id);
                    setPendingId(null);
                    go();
                  }}
                  className="flex-1 truncate rounded-lg border border-linec/70 px-2 py-1.5 text-left text-[11px] hover:border-muted"
                >
                  {pendingId === m.meta.id ? '여는 중…' : m.meta.name}
                  <span className="ml-1 text-muted">
                    {m.quality.rows.toLocaleString()}행 · {new Date(m.meta.updatedAt).toLocaleDateString('ko-KR')}
                  </span>
                </button>
                <button
                  onClick={() => void removeMatch(m.meta.id)}
                  className="rounded-md border border-linec/70 px-1.5 py-1 text-[10px] text-muted hover:text-red-300"
                  aria-label={`${m.meta.name} 삭제`}
                  title="삭제 (이 기기에서만)"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {[
          {
            t: '왜 웹인가',
            d: '0.3~0.9는 ZIP+배치+Streamlit 설치에서 매번 막혔습니다. 브라우저에서 열리면 끝 — 설치 없이 같은 기기에서 자동 저장됩니다.',
          },
          {
            t: '무엇을 근거로 말하는가',
            d: '모든 문장에 지표 참조와 장면 초를 붙입니다. 볼 소유·이벤트 데이터가 없으면 점유율은 "검출 비중"으로만 표기하고 단정하지 않습니다.',
          },
          {
            t: '무엇을 하지 않는가',
            d: '영상에서 선수를 자동 인식하지 않습니다(2.0). 선수 이름을 OCR로 추정하지 않습니다. 좌표는 화면 정규화 → m 환산 근사값입니다.',
          },
        ].map((c) => (
          <div key={c.t} className="rounded-card border border-linec bg-card/60 p-4">
            <div className="text-[13px] font-bold">{c.t}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{c.d}</p>
          </div>
        ))}
      </section>

      <footer className="pb-4 text-center text-[10px] text-muted">
        관찰 데이터를 전술 공간의 언어로 바꾸는 초기 분석 도구 · TactiQ 1.0 · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
