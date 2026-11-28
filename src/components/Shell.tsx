import { NavLink, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store';
import { useEffect, useState } from 'react';

const NAV = [
  { to: '/board', label: '전술 보드', icon: '◼' },
  { to: '/space', label: '공간 분석', icon: '▦' },
  { to: '/roster', label: '선수 식별', icon: '☰' },
  { to: '/report', label: '리포트', icon: '▤' },
];

function SaveBadge() {
  const { savedAt, match } = useStore();
  const [, force] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => force((v) => v + 1), 5000);
    return () => window.clearInterval(id);
  }, []);
  if (!match) return null;
  if (!savedAt) return <span className="text-[11px] text-muted">자동 저장 대기</span>;
  const sec = Math.max(0, Math.round((Date.now() - savedAt) / 1000));
  return (
    <span className="text-[11px] text-muted">
      <span className="text-emerald-400">●</span> 저장됨 · {sec < 5 ? '방금' : `${sec}초 전`}
    </span>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { match } = useStore();
  const loc = useLocation();
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="app-header sticky top-0 z-30 border-b border-linec bg-sidebar/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-3 py-2 md:px-5">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-pitch">
              <svg viewBox="0 0 32 32" className="h-5 w-5">
                <circle cx="16" cy="16" r="8" fill="none" stroke="#edf2f7" strokeWidth="2" />
                <circle cx="16" cy="16" r="2" fill="#f4d35e" />
              </svg>
            </span>
            <span className="text-[15px] font-extrabold tracking-tight">TactiQ</span>
            <span className="hidden text-[11px] text-muted sm:inline">1.0</span>
          </NavLink>
          <nav className="ml-2 hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={`${n.to}${loc.search}`}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-[13px] transition ${
                    isActive ? 'bg-card text-text border border-linec' : 'text-muted hover:text-text'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {match && <span className="hidden max-w-[260px] truncate text-[12px] text-muted sm:block">{match.meta.name}</span>}
            <SaveBadge />
            <NavLink to="/" className="rounded-lg border border-linec px-2.5 py-1.5 text-[12px] text-muted hover:text-text">
              홈
            </NavLink>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] px-3 pb-24 pt-3 md:px-5 md:pb-8">{children}</main>
      <nav className="app-nav fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-linec bg-sidebar/95 backdrop-blur md:hidden">
        <NavLink to="/" end className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center text-[11px] ${isActive ? 'text-text' : 'text-muted'}`}>
          <span aria-hidden>⌂</span>홈
        </NavLink>
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={`${n.to}${loc.search}`}
            className={({ isActive }) =>
              `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'text-text' : 'text-muted'}`
            }
          >
            <span aria-hidden>{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
