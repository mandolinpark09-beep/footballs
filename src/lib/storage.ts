import type { Identity, Insight, MatchMeta, PlayerCard, QualityReport, Scene, TrackPoint, Arrow, HandTag } from './types';

const DB_NAME = 'tactiq-db';
const STORE = 'matches';
const VERSION = 1;

export interface Editable {
  identity: Record<string, Identity>;
  handTags: HandTag[];
  arrows: Arrow[];
  scenes: Scene[];
  insights: Insight[];
  summary: string[];
  playerCards: PlayerCard[];
  formation: string;
}

export interface StoredMatch {
  meta: MatchMeta;
  rows: TrackPoint[];
  quality: QualityReport;
  editable: Editable;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'meta.id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut(match: StoredMatch): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(match);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function idbAll(): Promise<StoredMatch[]> {
  const db = await openDb();
  const out = await new Promise<StoredMatch[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as StoredMatch[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return out.sort((a, b) => b.meta.updatedAt - a.meta.updatedAt);
}

export async function idbGet(id: string): Promise<StoredMatch | undefined> {
  const db = await openDb();
  const out = await new Promise<StoredMatch | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result as StoredMatch | undefined);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return out;
}

export async function idbDelete(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function emptyEditable(): Editable {
  return {
    identity: {},
    handTags: [],
    arrows: [],
    scenes: [],
    insights: [],
    summary: [],
    playerCards: [],
    formation: '4-2-3-1',
  };
}

export function downloadText(fileName: string, text: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\uFEFF' + text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
