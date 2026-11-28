// Headless check of the analysis core against the real 20-column CSV.
// Run: npx esbuild test/core.test.ts --bundle --platform=node --outfile=test/core.test.mjs --format=esm && node test/core.test.mjs
import fs from 'fs';
import { buildQuality, normalizeTeamLabel } from '../src/lib/csv';
import { buildIndex, heatGrid, metricsFor, playerStats, windowMetrics } from '../src/lib/metrics';
import { analyze } from '../src/lib/rules';
import type { TrackPoint } from '../src/lib/types';

const csv = fs.readFileSync('./public/../test/full.csv', 'utf8');
const lines = csv.split(/\r?\n/).filter(Boolean);
const header = lines[0].replace(/^\uFEFF/, '').split(',');
const idx = (name: string) => header.indexOf(name);
const rows: TrackPoint[] = [];
const labelCount = new Map<string, number>();
for (const line of lines.slice(1)) {
  const c = line.split(',');
  const x = Number(c[idx('x_norm')]);
  const y = Number(c[idx('y_norm')]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
  const label = c[idx('team')] ?? '';
  labelCount.set(label, (labelCount.get(label) ?? 0) + 1);
  rows.push({
    frame: Number(c[idx('frame')]),
    t: Number(c[idx('time_sec')]),
    id: Math.round(Number(c[idx('track_id')])),
    x,
    y,
    conf: Number(c[idx('confidence')]),
    team: normalizeTeamLabel(label),
    raw: label,
  });
}
rows.sort((a, b) => a.t - b.t || a.frame - b.frame);

const q = buildQuality(rows, labelCount);
const checks: [string, boolean, string][] = [
  ['rows 59,758', q.rows === 59758, String(q.rows)],
  ['frames 6,125', q.frames === 6125, String(q.frames)],
  ['ids 1,565', q.trackIds === 1565, String(q.trackIds)],
  ['bias 67', q.teamBias === 67, String(q.teamBias)],
  ['mean conf 0.59', Math.abs(q.meanConf - 0.594) < 0.01, q.meanConf.toFixed(3)],
  ['mean per frame 9.8', Math.abs(q.meanPerFrame - 9.8) < 0.1, q.meanPerFrame.toFixed(2)],
  ['median per id 23', q.medianPerId === 23, String(q.medianPerId)],
  ['duration 536.7', Math.abs(q.duration - 536.67) < 0.1, q.duration.toFixed(2)],
  ['team counts', q.teamCounts.A === 40211 && q.teamCounts.B === 19547, JSON.stringify(q.teamCounts)],
  ['warnings exist', q.warnings.length >= 2, String(q.warnings.length)],
];

const t0 = Date.now();
const index = buildIndex(rows);
const buildMs = Date.now() - t0;
const m = metricsFor(index, 300, 30);
const w = windowMetrics(index, 240, 300);
const grid = heatGrid(rows, 'B', 12, 8, 0, 536);
const stats = playerStats(rows);
const a = analyze(index, q, {});

checks.push(
  ['index frames', index.frames.length === 6125, String(index.frames.length)],
  ['timeline buckets', index.timeline.length === 18, String(index.timeline.length)],
  ['metric cards 6', m.cards.length === 6, String(m.cards.length)],
  ['cards numeric', m.cards.filter((c) => c.value !== null).length >= 4, m.cards.map((c) => c.value).join(',')],
  ['window metrics samples', w.samples > 0, String(w.samples)],
  ['grid 96 cells', grid.values.length === 96, String(grid.values.length)],
  ['grid normalized ~1', Math.abs(grid.values.reduce((x, y) => x + y, 0) - 1) < 1e-9, grid.values.reduce((x, y) => x + y, 0).toFixed(4)],
  ['player stats sorted', stats.length === 1565 && stats[0].count >= stats[1].count, String(stats.length)],
  ['insights have evidence', a.insights.every((i) => i.metricRefs.length + i.sceneRefs.length > 0), String(a.insights.length)],
  ['scenes exist', a.scenes.length >= 3, String(a.scenes.length)],
  ['summary 3 lines', a.summary.length === 3, String(a.summary.length)],
  ['player cards', a.playerCards.length === 6, String(a.playerCards.length)],
  ['build < 3s', buildMs < 3000, `${buildMs}ms`],
);

let bad = 0;
for (const [name, ok, detail] of checks) {
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${detail})`);
}
console.log('\n--- summary ---');
a.summary.forEach((s) => console.log('•', s));
console.log('\n--- insights ---');
for (const i of a.insights) console.log(`[${i.layer}] ${i.text.slice(0, 120)}… refs=${i.metricRefs}/${i.sceneRefs}`);
console.log('\n--- cards ---');
a.playerCards.slice(0, 3).forEach((c) => console.log(c.player, '|', c.praise.slice(0, 70)));
console.log(`\n${bad === 0 ? 'ALL CHECKS PASSED' : `${bad} CHECK(S) FAILED`}`);
