// 从 02_input/data 五份 CSV 复算默认视图的 KPI，生成 kpi_baseline.json（不是手写常量）。
// 用法：npm run kpi  （即 tsx scripts/compute_kpi.ts）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDataset } from '../src/data/clean';
import { aggregate, DEFAULT_FILTERS } from '../src/agg/aggregate';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(here, '../../02_input/data');
const read = (n: string) => readFileSync(resolve(dataDir, n), 'utf8');

const ds = buildDataset({
  clues: read('clues.csv'),
  analysts: read('analysts.csv'),
  events: read('clue_events.csv'),
  rules: read('alert_rules.csv'),
  sites: read('sites.csv'),
});

const agg = aggregate(ds, DEFAULT_FILTERS);

const baseline = {
  generated_by: 'scripts/compute_kpi.ts（从 02_input/data 五份 CSV 复算，非手写）',
  seed: 20260710,
  default_filters: DEFAULT_FILTERS,
  window: { start: agg.window.from, end: agg.window.to },
  tolerance_pct: 0.5,
  clean_stats: ds.stats,
  kpi: agg.kpi,
  overdue: {
    total: agg.overdueTotal,
    ratio: agg.overdueRatio,
    top5: agg.overdueRows.slice(0, 5).map((r) => ({ clue_id: r.clueId, overdue_min: r.overdueMin, overdue_part: r.overduePart })),
  },
  categories: agg.categories,
  top_categories_sum: agg.categories.reduce((s, c) => s + c.count, 0),
  shift_rows: agg.shiftRows,
  analyst_point_count: agg.analystPoints.length,
};

const outPath = resolve(here, '../kpi_baseline.json');
writeFileSync(outPath, JSON.stringify(baseline, null, 2) + '\n', 'utf8');
console.log('wrote', outPath);
console.log(JSON.stringify({ kpi: baseline.kpi, overdue: baseline.overdue.total, cats: baseline.categories.length }));
