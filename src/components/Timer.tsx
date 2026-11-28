import { useEffect, useRef, useState } from 'react';

export default function CountdownTimer() {
  const [seconds, setSeconds] = useState(600);
  const [remaining, setRemaining] = useState(600);
  const [running, setRunning] = useState(false);
  const raf = useRef<number | null>(null);
  const endAt = useRef<number>(0);
  const beeped = useRef(false);

  useEffect(() => {
    if (!running) return;
    endAt.current = Date.now() + remaining * 1000;
    const tick = () => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setRunning(false);
        if (!beeped.current) {
          beeped.current = true;
          try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new Ctx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.frequency.value = 880;
            gain.gain.value = 0.12;
            osc.connect(gain).connect(ctx.destination);
            osc.start();
            setTimeout(() => {
              osc.stop();
              void ctx.close();
            }, 700);
          } catch {
            /* audio not available */
          }
        }
        return;
      }
      raf.current = window.setTimeout(tick, 250);
    };
    tick();
    return () => {
      if (raf.current) window.clearTimeout(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;

  return (
    <div className="rounded-card border border-linec bg-card p-3">
      <div className="flex items-center justify-between">
        <div className="text-[11px] text-muted">훈련용 카운트다운</div>
        <div className="text-[10px] text-muted">남은 시간</div>
      </div>
      <div className="my-1 text-center font-extrabold tabular-nums text-3xl text-text">
        {mm}:{ss.toString().padStart(2, '0')}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          className="flex-1 rounded-lg bg-green px-2 py-2 text-xs font-semibold text-white min-h-[40px]"
          onClick={() => {
            beeped.current = false;
            setRunning((r) => !r);
          }}
        >
          {running ? '일시정지' : remaining === 0 ? '다시 시작' : '시작'}
        </button>
        <button
          className="flex-1 rounded-lg border border-linec px-2 py-2 text-xs text-muted min-h-[40px]"
          onClick={() => {
            setRunning(false);
            setRemaining(seconds);
            beeped.current = false;
          }}
        >
          초기화
        </button>
      </div>
      <div className="mt-1.5 flex gap-1">
        {[5, 10, 15, 20].map((m) => (
          <button
            key={m}
            className={`flex-1 rounded-md border px-1 py-1 text-[10px] ${seconds === m * 60 ? 'border-green text-emerald-300' : 'border-linec text-muted'}`}
            onClick={() => {
              setRunning(false);
              setSeconds(m * 60);
              setRemaining(m * 60);
              beeped.current = false;
            }}
          >
            {m}분
          </button>
        ))}
      </div>
    </div>
  );
}
