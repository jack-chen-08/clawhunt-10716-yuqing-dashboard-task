// 为 Playwright 用例准备期望值：从 02_input/data 复算多组筛选场景（非手写常量）。
// 用法：npm run fixtures  （即 tsx scripts/make_fixtures.ts）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDataset } from '../src/data/clean';
import { aggregate, DEFAULT_FILTERS } from '../src/agg/aggregate';
import type { Filters } from '../src/agg/aggregate';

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

const scenarios: Record<string, Filters> = {
  default: DEFAULT_FILTERS,
  channelWeibo: { ...DEFAULT_FILTERS, channel: '微博' },
  range7d: { ...DEFAULT_FILTERS, range: '7d' },
  priorityL1: { ...DEFAULT_FILTERS, priority: 'L1' },
  category: { ...DEFAULT_FILTERS, category: '景区服务' },
  custom10d: { ...DEFAULT_FILTERS, range: 'custom', from: '2026-07-10', to: '2026-07-19' },
  combined: { ...DEFAULT_FILTERS, range: '7d', channel: '微博', priority: 'L2' },
  invalidBackwards: { ...DEFAULT_FILTERS, range: 'custom', from: '2026-09-27', to: '2026-08-01' },
  invalidOutOfRange: { ...DEFAULT_FILTERS, range: 'custom', from: '2026-01-01', to: '2026-01-05' },
  empty: { ...DEFAULT_FILTERS, range: '7d', channel: '地方论坛', category: '活动体验', priority: 'L1' },
};

const out: Record<string, any> = {};
for (const [name, f] of Object.entries(scenarios)) {
  const a = aggregate(ds, f);
  out[name] = {
    filters: f,
    invalidRange: a.window.invalid,
    windowStart: a.window.from,
    windowEnd: a.window.to,
    kpi: a.kpi,
    overdueTotal: a.overdueTotal,
    overdueRatio: a.overdueRatio,
    partCounts: a.overdueRows.reduce((m: Record<string, number>, r: any) => {
      m[r.overduePart] = (m[r.overduePart] ?? 0) + 1;
      return m;
    }, {}),
    top5: a.overdueRows.slice(0, 5).map((r: any) => ({ clueId: r.clueId, overdueMin: Math.round(r.overdueMin * 1000) / 1000, part: r.overduePart })),
    categories: a.categories,
    shiftRows: a.shiftRows,
    analystPointCount: a.analystPoints.length,
    trendLen: a.trend.length,
    heatSum: a.heat.flat().reduce((s, v) => s + v, 0),
  };
}

const outPath = resolve(here, '../tests/fixtures.json');
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('wrote', outPath);
for (const [k, v] of Object.entries(out)) {
  console.log(k, 'clues', v.kpi.clues, 'invalid', v.invalidRange, 'overdue', v.overdueTotal, 'trend', v.trendLen);
}
