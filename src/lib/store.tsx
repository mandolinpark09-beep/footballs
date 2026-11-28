import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { parseDetectionText, CsvError } from './csv';
import { buildIndex, metricsFor, type DataIndex } from './metrics';
import { analyze } from './rules';
import { emptyEditable, idbAll, idbDelete, idbPut, type Editable, type StoredMatch } from './storage';
import type { Arrow, HandTag, Insight, MatchMeta, PlayerCard, QualityReport, Scene, TrackPoint } from './types';

export interface LoadedMatch {
  meta: MatchMeta;
  rows: TrackPoint[];
  quality: QualityReport;
  index: DataIndex;
  editable: Editable;
}

interface StoreValue {
  ready: boolean;
  matches: StoredMatch[];
  match: LoadedMatch | null;
  progress: { stage: string; ratio: number } | null;
  error: string | null;
  warnings: string[];
  savedAt: number | null;
  canUndo: boolean;
  canRedo: boolean;
  clearError: () => void;
  startSample: () => Promise<void>;
  loadFile: (file: File) => Promise<void>;
  startManual: (name?: string) => void;
  openMatch: (id: string) => Promise<void>;
  removeMatch: (id: string) => Promise<void>;
  setMeta: (patch: Partial<MatchMeta>) => void;
  update: (patch: Partial<Editable>, label?: string) => void;
  addHandTag: (tag: HandTag) => void;
  addArrow: (a: Arrow) => void;
  setInsightText: (id: string, text: string) => void;
  setSummaryLine: (i: number, text: string) => void;
  setCard: (i: number, patch: Partial<PlayerCard>) => void;
  addScene: (t: number, label: string, kind?: Scene['kind']) => Scene;
  undo: () => void;
  redo: () => void;
  resetEdits: () => void;
  regenerate: () => void;
  saveNow: () => Promise<void>;
}

const StoreCtx = createContext<StoreValue | null>(null);

const SAMPLE_NAME = '샘플 경기 · 우리 팀 vs 상대 (검출 데이터 0–95초)';

function newMeta(partial: Partial<MatchMeta>): MatchMeta {
  const now = Date.now();
  return {
    id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: '새 경기',
    date: new Date().toISOString().slice(0, 10),
    opponent: '',
    competition: '',
    ourScore: null,
    oppScore: null,
    ourTeam: '우리 팀',
    formation: '4-2-3-1',
    videoUrl: '',
    source: 'manual',
    notes: '',
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [matches, setMatches] = useState<StoredMatch[]>([]);
  const [match, setMatch] = useState<LoadedMatch | null>(null);
  const [progress, setProgress] = useState<{ stage: string; ratio: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const past = useRef<Editable[]>([]);
  const future = useRef<Editable[]>([]);
  const [histVer, setHistVer] = useState(0);
  const saveTimer = useRef<number | null>(null);
  const matchRef = useRef<LoadedMatch | null>(null);
  matchRef.current = match;

  useEffect(() => {
    idbAll()
      .then((all) => setMatches(all))
      .catch(() => setMatches([]))
      .finally(() => setReady(true));
  }, []);

  const persist = useCallback(async (m: LoadedMatch) => {
    const stored: StoredMatch = { meta: { ...m.meta, updatedAt: Date.now() }, rows: m.rows, quality: m.quality, editable: m.editable };
    await idbPut(stored);
    setSavedAt(Date.now());
    const all = await idbAll();
    setMatches(all);
  }, []);

  const scheduleSave = useCallback(
    (m: LoadedMatch) => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        if (matchRef.current) void persist(matchRef.current);
      }, 900);
    },
    [persist],
  );

  const buildLoaded = useCallback(
    (meta: MatchMeta, rows: TrackPoint[], quality: QualityReport, editable: Editable): LoadedMatch => {
      const index = buildIndex(rows);
      return { meta, rows, quality, index, editable };
    },
    [],
  );

  const startSample = useCallback(async () => {
    setError(null);
    // one built-in sample per device: reopen it instead of storing a duplicate
    const stored = await idbAll().catch(() => []);
    const existing = stored.find((m) => m.meta.source === 'sample' && m.meta.fileName === 'sample-detections.csv');
    if (existing) {
      past.current = [];
      future.current = [];
      setMatch(buildLoaded(existing.meta, existing.rows, existing.quality, existing.editable));
      setWarnings([]);
      setSavedAt(existing.meta.updatedAt);
      return;
    }
    setProgress({ stage: '샘플 경기 불러오는 중', ratio: 0.15 });
    try {
      const url = `${import.meta.env.BASE_URL}sample-detections.csv`;
      const res = await fetch(url);
      if (!res.ok) throw new CsvError(`샘플 파일을 찾지 못했습니다 (${res.status}).`);
      const text = await res.text();
      setProgress({ stage: '59,758행 중 샘플 파싱', ratio: 0.45 });
      const parsed = await parseDetectionText(text, (r) => setProgress({ stage: '행 파싱', ratio: 0.45 + r * 0.4 }));
      setProgress({ stage: '지표 계산', ratio: 0.9 });
      const meta = newMeta({
        name: SAMPLE_NAME,
        source: 'sample',
        fileName: 'sample-detections.csv',
        opponent: '상대 팀 B',
        competition: '학교 리그 (샘플)',
        ourScore: 1,
        oppScore: 1,
        notes: '0.5 검출 CSV에서 0–95초(7,458행)를 익명 처리한 내장 샘플입니다.',
      });
      const analysis = analyze(buildIndex(parsed.rows), parsed.quality, {});
      const editable: Editable = {
        ...emptyEditable(),
        scenes: analysis.scenes,
        insights: analysis.insights,
        summary: analysis.summary,
        playerCards: analysis.playerCards,
      };
      const loaded = buildLoaded(meta, parsed.rows, parsed.quality, editable);
      past.current = [];
      future.current = [];
      setMatch(loaded);
      setWarnings(parsed.warnings);
      await persist(loaded);
      setProgress(null);
    } catch (e) {
      setProgress(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [buildLoaded, persist]);

  const loadFile = useCallback(
    async (file: File) => {
      setError(null);
      setWarnings([]);
      setProgress({ stage: `${file.name} 읽는 중 (${(file.size / 1024 / 1024).toFixed(1)}MB)`, ratio: 0.05 });
      try {
        const text = await file.text();
        setProgress({ stage: 'CSV 파싱', ratio: 0.3 });
        const parsed = await parseDetectionText(text, (r) => setProgress({ stage: 'CSV 파싱', ratio: 0.3 + r * 0.5 }));
        setProgress({ stage: '지표 계산', ratio: 0.88 });
        const meta = newMeta({
          name: file.name.replace(/\.csv$/i, ''),
          source: 'csv',
          fileName: file.name,
        });
        const analysis = analyze(buildIndex(parsed.rows), parsed.quality, {});
        const editable: Editable = {
          ...emptyEditable(),
          scenes: analysis.scenes,
          insights: analysis.insights,
          summary: analysis.summary,
          playerCards: analysis.playerCards,
        };
        const loaded = buildLoaded(meta, parsed.rows, parsed.quality, editable);
        past.current = [];
        future.current = [];
        setMatch(loaded);
        setWarnings(parsed.warnings);
        await persist(loaded);
        setProgress(null);
      } catch (e) {
        setProgress(null);
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [buildLoaded, persist],
  );

  const startManual = useCallback(
    (name = '손 태깅 경기') => {
      const meta = newMeta({ name, source: 'manual' });
      const quality: QualityReport = {
        rows: 0, frames: 0, trackIds: 0, unclassifiedRows: 0, medianPerId: 0, maxPerId: 0,
        meanPerFrame: 0, maxPerFrame: 0, meanConf: 0, minConf: 0,
        teamCounts: { A: 0, B: 0, U: 0 }, teamBias: 0, frameCoverage: 0, slotCoverage: 0,
        duration: 0, labelDistribution: [],
        warnings: ['검출 CSV가 없습니다. 손 태깅으로 장면을 직접 만드세요.'],
      };
      const loaded = buildLoaded(meta, [], quality, emptyEditable());
      past.current = [];
      future.current = [];
      setMatch(loaded);
      setWarnings([]);
      setError(null);
    },
    [buildLoaded],
  );

  const openMatch = useCallback(
    async (id: string) => {
      const all = await idbAll();
      const found = all.find((m) => m.meta.id === id);
      if (!found) {
        setError('저장된 경기를 찾지 못했습니다.');
        return;
      }
      past.current = [];
      future.current = [];
      setMatch(buildLoaded(found.meta, found.rows, found.quality, found.editable));
      setError(null);
      setWarnings([]);
      setSavedAt(found.meta.updatedAt);
    },
    [buildLoaded],
  );

  const removeMatch = useCallback(
    async (id: string) => {
      await idbDelete(id);
      setMatches(await idbAll());
      if (match?.meta.id === id) setMatch(null);
    },
    [match],
  );

  const setMeta = useCallback(
    (patch: Partial<MatchMeta>) => {
      setMatch((m) => {
        if (!m) return m;
        const next = { ...m, meta: { ...m.meta, ...patch, updatedAt: Date.now() } };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  const update = useCallback(
    (patch: Partial<Editable>) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        future.current = [];
        const next = { ...m, editable: { ...m.editable, ...patch } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const addHandTag = useCallback(
    (tag: HandTag) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        future.current = [];
        const next = { ...m, editable: { ...m.editable, handTags: [...m.editable.handTags, tag] } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const addArrow = useCallback(
    (a: Arrow) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        future.current = [];
        const next = { ...m, editable: { ...m.editable, arrows: [...m.editable.arrows, a] } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const setInsightText = useCallback(
    (id: string, text: string) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        future.current = [];
        const insights = m.editable.insights.map((i) => (i.id === id ? { ...i, text, edited: true } : i));
        const next = { ...m, editable: { ...m.editable, insights } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const setSummaryLine = useCallback(
    (i: number, text: string) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        const summary = m.editable.summary.map((s, idx) => (idx === i ? text : s));
        const next = { ...m, editable: { ...m.editable, summary } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const setCard = useCallback(
    (i: number, patch: Partial<PlayerCard>) => {
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        const playerCards = m.editable.playerCards.map((c, idx) => (idx === i ? { ...c, ...patch } : c));
        const next = { ...m, editable: { ...m.editable, playerCards } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
    },
    [scheduleSave],
  );

  const addScene = useCallback(
    (t: number, label: string, kind: Scene['kind'] = 'manual') => {
      const scene: Scene = { id: `scene_${Date.now().toString(36)}`, t, label, kind };
      setMatch((m) => {
        if (!m) return m;
        past.current = [...past.current, m.editable].slice(-20);
        const next = { ...m, editable: { ...m.editable, scenes: [...m.editable.scenes, scene] } };
        scheduleSave(next);
        return next;
      });
      setHistVer((v) => v + 1);
      return scene;
    },
    [scheduleSave],
  );

  const undo = useCallback(() => {
    setMatch((m) => {
      if (!m || !past.current.length) return m;
      const prev = past.current[past.current.length - 1];
      past.current = past.current.slice(0, -1);
      future.current = [m.editable, ...future.current].slice(0, 20);
      const next = { ...m, editable: prev };
      scheduleSave(next);
      return next;
    });
    setHistVer((v) => v + 1);
  }, [scheduleSave]);

  const redo = useCallback(() => {
    setMatch((m) => {
      if (!m || !future.current.length) return m;
      const nxt = future.current[0];
      future.current = future.current.slice(1);
      past.current = [...past.current, m.editable].slice(-20);
      const next = { ...m, editable: nxt };
      scheduleSave(next);
      return next;
    });
    setHistVer((v) => v + 1);
  }, [scheduleSave]);

  const resetEdits = useCallback(() => {
    setMatch((m) => {
      if (!m) return m;
      past.current = [...past.current, m.editable].slice(-20);
      future.current = [];
      const next = { ...m, editable: { ...emptyEditable(), formation: m.editable.formation } };
      scheduleSave(next);
      return next;
    });
    setHistVer((v) => v + 1);
  }, [scheduleSave]);

  const regenerate = useCallback(() => {
    setMatch((m) => {
      if (!m) return m;
      const analysis = analyze(m.index, m.quality, m.editable.identity);
      past.current = [...past.current, m.editable].slice(-20);
      future.current = [];
      const next = {
        ...m,
        editable: {
          ...m.editable,
          scenes: analysis.scenes,
          insights: analysis.insights,
          summary: analysis.summary,
          playerCards: analysis.playerCards,
        },
      };
      scheduleSave(next);
      return next;
    });
    setHistVer((v) => v + 1);
  }, [scheduleSave]);

  const saveNow = useCallback(async () => {
    if (matchRef.current) await persist(matchRef.current);
  }, [persist]);

  const value: StoreValue = useMemo(
    () => ({
      ready,
      matches,
      match,
      progress,
      error,
      warnings,
      savedAt,
      canUndo: past.current.length > 0,
      canRedo: future.current.length > 0,
      clearError: () => setError(null),
      startSample,
      loadFile,
      startManual,
      openMatch,
      removeMatch,
      setMeta,
      update,
      addHandTag,
      addArrow,
      setInsightText,
      setSummaryLine,
      setCard,
      addScene,
      undo,
      redo,
      resetEdits,
      regenerate,
      saveNow,
    }),
    // histVer keeps undo/redo flags fresh
    [ready, matches, match, progress, error, warnings, savedAt, histVer, startSample, loadFile, startManual, openMatch, removeMatch, setMeta, update, addHandTag, addArrow, setInsightText, setSummaryLine, setCard, addScene, undo, redo, resetEdits, regenerate, saveNow],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export function useMetrics(t: number, windowSec = 30) {
  const { match } = useStore();
  return useMemo(() => {
    if (!match) return null;
    return metricsFor(match.index, t, windowSec, match.quality.slotCoverage >= 0.6 && match.quality.frameCoverage >= 0.6);
  }, [match, t, windowSec]);
}

export type { Insight };
