import React, { useMemo, useRef, useState } from 'react';
import { frameDataAt, trailsAt, PITCH_L, PITCH_W } from '../lib/metrics';
import type { Arrow, HandTag, Identity, TeamKey, TrackPoint } from '../lib/types';

export const TEAM_COLOR: Record<TeamKey, string> = { A: '#ff6b6b', B: '#45b7ff', U: '#f4d35e' };
export const TEAM_NAME: Record<TeamKey, string> = { A: '우리 팀 (A)', B: '상대 팀 (B)', U: '미분류' };

export interface PitchFilters {
  teams: TeamKey[];
  minConf: number;
  search: string;
}

interface Props {
  points: TrackPoint[];
  indexDuration: number;
  t: number;
  trails: Map<number, { x: number; y: number }[]>;
  identity: Record<string, Identity>;
  handTags: HandTag[];
  arrows: Arrow[];
  showHeat: boolean;
  heatGridValues?: number[] | null;
  filters: PitchFilters;
  tool: 'select' | 'tag' | 'arrow';
  tagTeam: TeamKey;
  arrowColor: string;
  onPitchClick?: (x: number, y: number) => void;
  onArrowDrawn?: (a: { x1: number; y1: number; x2: number; y2: number }) => void;
  compact?: boolean;
}

const heatColor = (v: number): string => {
  // 0 → transparent teal, 1 → red
  if (v <= 0.02) return 'rgba(29,107,138,0.10)';
  if (v < 0.25) return 'rgba(29,107,138,0.42)';
  if (v < 0.5) return 'rgba(66,197,138,0.52)';
  if (v < 0.75) return 'rgba(246,211,101,0.6)';
  return 'rgba(255,92,92,0.68)';
};

export default function Pitch({
  points,
  t,
  trails,
  identity,
  handTags,
  arrows,
  showHeat,
  heatGridValues,
  filters,
  tool,
  tagTeam,
  arrowColor,
  onPitchClick,
  onArrowDrawn,
  compact,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

  const visible = useMemo(
    () =>
      points.filter((p) => {
        if (!filters.teams.includes(p.team)) return false;
        if (p.conf && filters.minConf > 0 && p.conf < filters.minConf) return false;
        if (filters.search.trim()) {
          const ident = identity[String(p.id)];
          const q = filters.search.trim().toLowerCase();
          const hay = `${p.id} ${ident?.jersey ?? ''} ${ident?.name ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    [points, filters, identity],
  );

  const toNorm = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * PITCH_L;
    const y = ((e.clientY - rect.top) / rect.height) * PITCH_W;
    if (x < 0 || y < 0 || x > PITCH_L || y > PITCH_W) return null;
    return { x: x / PITCH_L, y: y / PITCH_W };
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const p = toNorm(e);
    if (!p) return;
    if (tool === 'tag') {
      onPitchClick?.(p.x, p.y);
    } else if (tool === 'arrow') {
      if (!pending) setPending(p);
      else {
        onArrowDrawn?.({ x1: pending.x, y1: pending.y, x2: p.x, y2: p.y });
        setPending(null);
      }
    } else {
      onPitchClick?.(p.x, p.y);
    }
  };

  const idLabel = (p: TrackPoint) => identity[String(p.id)]?.jersey ?? '';

  return (
    <div className="relative w-full">
      <svg
        ref={svgRef}
        viewBox={`-2 -2 ${PITCH_L + 4} ${PITCH_W + 4}`}
        className={`w-full rounded-card block ${tool === 'tag' ? 'cursor-crosshair' : tool === 'arrow' ? 'cursor-cell' : 'cursor-default'}`}
        style={{ touchAction: 'manipulation' }}
        onClick={handleClick}
        onMouseMove={(e) => tool === 'arrow' && pending && setHover(toNorm(e))}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="전술 보드 축구장"
      >
        <defs>
          <pattern id="stripe" width="10.5" height="68" patternUnits="userSpaceOnUse">
            <rect width="10.5" height="68" fill="#146044" />
            <rect width="5.25" height="68" fill="#12613f" />
          </pattern>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="4.6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 z" fill={arrowColor} />
          </marker>
        </defs>

        <rect x="0" y="0" width={PITCH_L} height={PITCH_W} fill="url(#stripe)" />

        {showHeat && heatGridValues && (
          <g opacity="0.9">
            {heatGridValues.map((v, i) => {
              const cols = 12;
              const rows = 8;
              const cw = PITCH_L / cols;
              const ch = PITCH_W / rows;
              const c = i % cols;
              const r = Math.floor(i / cols);
              if (v <= 0) return null;
              return (
                <rect
                  key={i}
                  x={c * cw}
                  y={r * ch}
                  width={cw}
                  height={ch}
                  fill={heatColor(v)}
                  style={{ mixBlendMode: 'screen' }}
                />
              );
            })}
          </g>
        )}

        {/* pitch lines */}
        <g stroke="#ffffff" strokeOpacity="0.78" strokeWidth="0.28" fill="none">
          <rect x="0" y="0" width={PITCH_L} height={PITCH_W} />
          <line x1={PITCH_L / 2} y1="0" x2={PITCH_L / 2} y2={PITCH_W} />
          <circle cx={PITCH_L / 2} cy={PITCH_W / 2} r="9.15" />
          <circle cx={PITCH_L / 2} cy={PITCH_W / 2} r="0.5" fill="#fff" stroke="none" />
          <rect x="0" y={PITCH_W / 2 - 20.16 / 2} width="16.5" height="20.16" />
          <rect x={PITCH_L - 16.5} y={PITCH_W / 2 - 20.16 / 2} width="16.5" height="20.16" />
          <rect x="0" y={PITCH_W / 2 - 9.16 / 2} width="5.5" height="9.16" />
          <rect x={PITCH_L - 5.5} y={PITCH_W / 2 - 9.16 / 2} width="5.5" height="9.16" />
          <circle cx="11" cy={PITCH_W / 2} r="0.4" fill="#fff" />
          <circle cx={PITCH_L - 11} cy={PITCH_W / 2} r="0.4" fill="#fff" />
          <path d={`M0,${PITCH_W / 2 - 7.32} A 7.32 7.32 0 0 1 0 ${PITCH_W / 2 + 7.32}`} />
          <path
            d={`M${PITCH_L},${PITCH_W / 2 - 7.32} A 7.32 7.32 0 0 0 ${PITCH_L} ${PITCH_W / 2 + 7.32}`}
          />
        </g>
        <text x={PITCH_L - 1.2} y="3.2" fill="#ffffff" fillOpacity="0.35" fontSize="2.2" textAnchor="end">
          {compact ? '' : '105 × 68 m · 좌표 근사'}
        </text>

        {/* trails */}
        {[...trails.entries()].map(([id, arr]) => {
          const ident = identity[String(id)];
          const team = visible.find((p) => p.id === id)?.team;
          if (!team) return null;
          const d = arr.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.x * PITCH_L).toFixed(2)},${(p.y * PITCH_W).toFixed(2)}`).join(' ');
          return (
            <path
              key={`tr_${id}`}
              d={d}
              fill="none"
              stroke={TEAM_COLOR[team]}
              strokeOpacity="0.34"
              strokeWidth="0.3"
              strokeLinecap="round"
            />
          );
        })}

        {/* players */}
        {visible.map((p, i) => {
          const cx = p.x * PITCH_L;
          const cy = p.y * PITCH_W;
          const label = idLabel(p);
          const color = TEAM_COLOR[p.team];
          return (
            <g key={`${p.id}_${i}`}>
              {p.team === 'A' ? (
                <circle cx={cx} cy={cy} r="1.75" fill={color} stroke="#0b1220" strokeWidth="0.35" />
              ) : p.team === 'B' ? (
                <rect x={cx - 1.6} y={cy - 1.6} width="3.2" height="3.2" fill={color} stroke="#0b1220" strokeWidth="0.35" />
              ) : (
                <path
                  d={`M${cx},${cy - 1.9} L${cx + 1.8},${cy + 1.4} L${cx - 1.8},${cy + 1.4} Z`}
                  fill={color}
                  stroke="#0b1220"
                  strokeWidth="0.3"
                />
              )}
              {label && !compact && (
                <text
                  x={cx}
                  y={cy + 0.75}
                  textAnchor="middle"
                  fontSize="1.9"
                  fontWeight="800"
                  fill="#08131f"
                  style={{ pointerEvents: 'none' }}
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}

        {/* hand tags */}
        {handTags.map((tag) => {
          const cx = tag.x * PITCH_L;
          const cy = tag.y * PITCH_W;
          return (
            <g key={tag.id}>
              {tag.team === 'B' ? (
                <rect x={cx - 1.9} y={cy - 1.9} width="3.8" height="3.8" fill="none" stroke={TEAM_COLOR.B} strokeWidth="0.45" />
              ) : (
                <circle cx={cx} cy={cy} r="2" fill="none" stroke={TEAM_COLOR[tag.team]} strokeWidth="0.45" />
              )}
              <text x={cx} y={cy + 0.7} textAnchor="middle" fontSize="1.8" fill="#ffffff" fontWeight="700">
                {tag.jersey}
              </text>
            </g>
          );
        })}

        {/* arrows */}
        {arrows.map((a) => {
          const x1 = a.x1 * PITCH_L;
          const y1 = a.y1 * PITCH_W;
          const x2 = a.x2 * PITCH_L;
          const y2 = a.y2 * PITCH_W;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - (a.curve ? 6 : 0);
          return (
            <g key={a.id}>
              <path
                d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`}
                stroke={a.color}
                strokeWidth="0.6"
                fill="none"
                markerEnd="url(#arrowhead)"
              />
              {a.label && (
                <text x={x2 + 1} y={y2 - 1} fontSize="2" fill="#ffffff">
                  {a.label}
                </text>
              )}
            </g>
          );
        })}

        {pending && hover && (
          <line
            x1={pending.x * PITCH_L}
            y1={pending.y * PITCH_W}
            x2={hover.x * PITCH_L}
            y2={hover.y * PITCH_W}
            stroke={arrowColor}
            strokeWidth="0.55"
            strokeDasharray="1.4 1"
          />
        )}
        {pending && (
          <circle cx={pending.x * PITCH_L} cy={pending.y * PITCH_W} r="1.2" fill={arrowColor} opacity="0.9" />
        )}
      </svg>
      {!visible.length && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="rounded-xl bg-bg/80 px-4 py-2 text-xs text-muted border border-linec">
            이 시간대 관측이 없습니다 — 시간 슬라이더를 옮기거나 손 태깅으로 시작하세요.
          </div>
        </div>
      )}
    </div>
  );
}
