export type TeamKey = 'A' | 'B' | 'U';

export type Badge = 'exact' | 'approx' | 'low';

export interface TrackPoint {
  frame: number;
  t: number;
  id: number;
  x: number;
  y: number;
  conf: number;
  team: TeamKey;
  raw: string;
}

export interface QualityReport {
  rows: number;
  frames: number;
  trackIds: number;
  unclassifiedRows: number;
  medianPerId: number;
  maxPerId: number;
  meanPerFrame: number;
  maxPerFrame: number;
  meanConf: number;
  minConf: number;
  teamCounts: Record<TeamKey, number>;
  teamBias: number; // percent of the larger team
  frameCoverage: number; // distinct detected frames / expected frames (0..1)
  slotCoverage: number; // mean detections per frame / 22 (0..1)
  duration: number;
  labelDistribution: { label: string; count: number }[];
  warnings: string[];
}

export interface DemoStats {
  rows: number;
  teamA: number;
  teamB: number;
  bias: string;
  ids: number;
  duration: string;
}

export interface MatchMeta {
  id: string;
  name: string;
  date: string;
  opponent: string;
  competition: string;
  ourScore: number | null;
  oppScore: number | null;
  ourTeam: string;
  formation: string;
  videoUrl: string;
  videoName?: string;
  source: 'sample' | 'csv' | 'manual';
  fileName?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface Scene {
  id: string;
  t: number;
  label: string;
  kind: 'problem' | 'note' | 'manual';
}

export interface MetricValue {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  badge: Badge;
  hint: string;
}

export interface Insight {
  id: string;
  layer: 'observation' | 'hypothesis' | 'interpretation';
  text: string;
  metricRefs: string[];
  sceneRefs: string[];
  confidence: Badge;
  edited?: boolean;
}

export interface Identity {
  trackId: number;
  team: TeamKey;
  jersey: string;
  name: string;
  position: '' | 'GK' | 'DF' | 'MF' | 'FW';
  observations?: number;
  duration?: number;
  meanConf?: number;
}

export interface HandTag {
  id: string;
  x: number; // normalized 0..1
  y: number;
  team: TeamKey;
  jersey: string;
  t: number;
}

export interface Arrow {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  curve: boolean;
  label?: string;
}

export interface PlayerCard {
  player: string; // "#10 김OO" or "Track 463"
  jersey: string;
  praise: string;
  improve: string;
  sceneRefs: string[];
}

export interface MatchData {
  meta: MatchMeta;
  rows: TrackPoint[];
  identity: Record<string, Identity>;
  handTags: HandTag[];
  arrows: Arrow[];
  scenes: Scene[];
  insights: Insight[];
  summary: string[];
  playerCards: PlayerCard[];
  notes: string;
}
