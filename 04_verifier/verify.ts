// 04_verifier/verify.ts — 舆情监测数据看板四态验收器（纯 node + tsx，无需浏览器）
// 用法：cd 03_reference && TARGET=<相对包根路径，如 03_reference> npx tsx ../04_verifier/verify.ts
// 退出码：0 = 全部断言通过；1 = 至少一条失败（逐条打印 FAIL）
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '..');
const TARGET = process.env.TARGET ?? '';
if (!TARGET) {
  console.log('FAIL TARGET-unset');
  process.exit(1);
}
const tp = (p: string) => pathToFileURL(resolve(ROOT, TARGET, p)).href;

const baseline = JSON.parse(readFileSync(resolve(ROOT, '03_reference/kpi_baseline.json'), 'utf8'));
const facts = JSON.parse(readFileSync(resolve(ROOT, '02_input/data/_generation_facts.json'), 'utf8'));

const cleanMod = await import(tp('src/data/clean.ts'));
const aggMod = await import(tp('src/agg/aggregate.ts'));
const urlMod = await import(tp('src/utils/urlState.ts'));
const { buildDataset } = cleanMod;
const { aggregate, DEFAULT_FILTERS, recentFor, resolveWindow } = aggMod;

const dataDir = resolve(ROOT, '02_input/data');
const read = (n: string) => readFileSync(resolve(dataDir, n), 'utf8');
const ds: any = buildDataset({
  clues: read('clues.csv'),
  analysts: read('analysts.csv'),
  events: read('clue_events.csv'),
  rules: read('alert_rules.csv'),
  sites: read('sites.csv'),
});

let pass = 0;
let fail = 0;
const ok = (id: string, cond: boolean, detail = '') => {
  if (cond) {
    pass += 1;
    console.log('ok   ' + id + (detail ? ' ' + detail : ''));
  } else {
    fail += 1;
    console.log('FAIL ' + id + ' ' + detail);
  }
};
const near = (a: number, b: number, tolPct = 0.5) =>
  b === 0 ? Math.abs(a) < 1e-6 : (Math.abs(a - b) / Math.abs(b)) * 100 <= tolPct;

// ---------- S：清洗口径（脏数据埋点数，对照生成端事实） ----------
const st = ds.stats;
ok('S1-clue-rows', st.clueRows === facts.rows['clues.csv'], `${st.clueRows} vs ${facts.rows['clues.csv']}`);
ok('S2-dup-dedup', st.duplicateRows === facts.duplicate_rows && ds.clues.length === facts.expected_valid_clues, `${st.duplicateRows} / ${ds.clues.length}`);
ok('S3-bad-disposed-dropped', st.badDisposedRows === facts.disposed_before_created_rows, `${st.badDisposedRows}`);
ok('S4-utc-converted', st.utcConvertedRows === facts.created_at_utc_rows, `${st.utcConvertedRows}`);
ok('S5-sentiment-zero-null', st.sentimentZeroRows === facts.sentiment_zero_rows, `${st.sentimentZeroRows}`);
ok('S6-unknown-l2-to-other', st.unknownTopicL2Rows === facts.topic_l2_typo_rows, `${st.unknownTopicL2Rows}`);
ok('S7-reignite-from-event', st.reigniteFromEvent === facts.reignite_event_only_rows, `${st.reigniteFromEvent}`);

// ---------- K：默认视图（最近 30 日）五张指标卡 ----------
const agg: any = aggregate(ds, DEFAULT_FILTERS);
const k = agg.kpi;
const bk = baseline.kpi;
ok('K1-clues', near(k.clues, bk.clues), `${k.clues} vs ${bk.clues}`);
ok('K2-first-review-rate', near(k.firstReviewRate, bk.firstReviewRate), `${k.firstReviewRate} vs ${bk.firstReviewRate}`);
ok('K3-dispose-rate', near(k.disposeRate, bk.disposeRate), `${k.disposeRate} vs ${bk.disposeRate}`);
ok('K4-sentiment-avg', near(k.sentimentAvg, bk.sentimentAvg), `${k.sentimentAvg} vs ${bk.sentimentAvg}`);
ok('K5-reignite-rate', near(k.reigniteRate, bk.reigniteRate), `${k.reigniteRate} vs ${bk.reigniteRate}`);
ok('K6-two-denominators', k.reviewed === bk.reviewed && k.disposed === bk.disposed && k.reviewed !== k.disposed, `reviewed=${k.reviewed} disposed=${k.disposed}`);
ok('K7-window-30d', agg.window.from === baseline.window.start && agg.window.to === baseline.window.end, `${agg.window.from}~${agg.window.to}`);

// ---------- D：派生口径（趋势合计 / 热力合计 / 分类合计） ----------
const trendSum = agg.trend.reduce((s: number, p: any) => s + p.total, 0);
const heatSum = agg.heat.flat().reduce((s: number, v: number) => s + v, 0);
const catSum = agg.categories.reduce((s: number, c: any) => s + c.count, 0);
ok('D1-trend-days-sum', agg.trend.length === 30 && trendSum === k.clues, `len=${agg.trend.length} sum=${trendSum}`);
ok('D2-heat-sum', heatSum === k.clues, `${heatSum}`);
ok('D3-heat-shape', agg.heat.length === 7 && agg.heat.every((r: number[]) => r.length === 24), '7x24');
const catTop = agg.categories.filter((c: any, i: number) => !(i === agg.categories.length - 1 && c.name === '其他'));
const catTopSorted = catTop.every((c: any, i: number) => i === 0 || catTop[i - 1].count >= c.count);
ok('D4-category-top8', agg.categories.length <= 9 && catTop.length <= 8 && catTopSorted && catSum === k.clues, `n=${agg.categories.length} top=${catTop.length} sum=${catSum}`);
ok('D5-shift-rows', agg.shiftRows.length === 4 && agg.shiftRows.every((r: any) => r.firstReviewRate === null || (r.firstReviewRate >= 0 && r.firstReviewRate <= 100)), `n=${agg.shiftRows.length}`);
ok('D6-analyst-active-only', agg.analystPoints.length > 0 && agg.analystPoints.every((p: any) => ds.analysts.find((a: any) => a.analystId === p.analystId)?.active === true), `n=${agg.analystPoints.length}`);

// ---------- O：超时队列（口径、排序、条数） ----------
ok('O1-overdue-total', agg.overdueTotal === baseline.overdue.total, `${agg.overdueTotal} vs ${baseline.overdue.total}`);
ok('O2-overdue-ratio', near(agg.overdueRatio, baseline.overdue.ratio), `${agg.overdueRatio} vs ${baseline.overdue.ratio}`);
const sortedOk = agg.overdueRows.every((r: any, i: number) => {
  if (i === 0) return true;
  const p = agg.overdueRows[i - 1];
  return p.overdueMin > r.overdueMin || (p.overdueMin === r.overdueMin && p.clueId < r.clueId);
});
ok('O3-overdue-sort', sortedOk, `n=${agg.overdueRows.length}`);
ok('O4-overdue-top1', agg.overdueRows[0]?.clueId === baseline.overdue.top5[0].clue_id, `${agg.overdueRows[0]?.clueId}`);
const rm = new Map<string, any>(ds.rules.map((r: any) => [`${r.monitorLine}|${r.priority}`, r]));
let boundaryOk = true;
for (const r of agg.overdueRows) {
  const c = ds.clues.find((x: any) => x.clueId === r.clueId);
  const rule = rm.get(`${c.monitorLine}|${c.priority}`);
  const frMin = r.firstReviewMin;
  const dpMin = r.disposeMin;
  const frOver = frMin !== null && frMin >= rule.firstReviewLimitMin;
  const dpOver = dpMin !== null && dpMin >= rule.disposeLimitHour * 60;
  if (!frOver && !dpOver) {
    boundaryOk = false;
    break;
  }
}
ok('O5-overdue-strict-limit', boundaryOk, '超时行均为用时≥时限');

// ---------- F：筛选联动 ----------
const byChannel: any = aggregate(ds, { ...DEFAULT_FILTERS, channel: '微博' });
const byPriority: any = aggregate(ds, { ...DEFAULT_FILTERS, priority: 'L1' });
const byCategory: any = aggregate(ds, { ...DEFAULT_FILTERS, category: '景区服务' });
const byShift: any = byChannel; // 占位，避免误用
ok('F1-channel-filter', byChannel.kpi.clues > 0 && byChannel.kpi.clues < k.clues, `${byChannel.kpi.clues} < ${k.clues}`);
ok('F2-priority-filter', byPriority.kpi.clues > 0 && byPriority.kpi.clues < k.clues, `${byPriority.kpi.clues}`);
ok('F3-category-filter', byCategory.kpi.clues > 0 && byCategory.kpi.clues < k.clues, `${byCategory.kpi.clues}`);
void byShift;

// ---------- W：非法区间与空态 ----------
const bad: any = aggregate(ds, { ...DEFAULT_FILTERS, range: 'custom', from: '2026-09-27', to: '2026-08-01' });
ok('W1-invalid-range-flag', bad.window.invalid === true && resolveWindow({ ...DEFAULT_FILTERS, range: 'custom', from: '2026-09-27', to: '2026-08-01' }).invalid === true, `invalid=${bad.window.invalid}`);
ok('W2-invalid-range-empty', bad.kpi.clues === 0 && bad.overdueTotal === 0, `clues=${bad.kpi.clues}`);
const oor: any = aggregate(ds, { ...DEFAULT_FILTERS, range: 'custom', from: '2026-01-01', to: '2026-01-05' });
ok('W3-out-of-range-flag', oor.window.invalid === true, `invalid=${oor.window.invalid}`);
const empty: any = aggregate(ds, { ...DEFAULT_FILTERS, range: '7d', channel: '地方论坛', category: '活动体验', priority: 'L1' });
ok('W4-empty-valid', empty.window.invalid === false && empty.kpi.clues === 0, `clues=${empty.kpi.clues}`);

// ---------- U：地址栏参数往返 ----------
const f0 = { range: 'custom', from: '2026-08-01', to: '2026-08-15', channel: '微博', category: '景区服务', priority: 'L2' };
const q = urlMod.filtersToQuery(f0);
const back = urlMod.readFiltersFromUrl(q);
ok('U1-url-roundtrip', JSON.stringify(back) === JSON.stringify(f0), `${q} -> ${JSON.stringify(back)}`);

// ---------- V：点名面板最近 10 条 ----------
const someAnalyst = agg.analystPoints[0].analystId;
const recent = recentFor(ds, DEFAULT_FILTERS, someAnalyst);
ok('V1-recent-10', recent.length > 0 && recent.length <= 10 && recent.every((c: any, i: number) => i === 0 || recent[i - 1].createdMs >= c.createdMs), `n=${recent.length}`);

// ---------- R：rubric 结构 ----------
const rubric = JSON.parse(readFileSync(resolve(ROOT, '04_rubric/rubric.json'), 'utf8'));
const items: any[] = Array.isArray(rubric) ? rubric : (rubric.items ?? rubric.rubric ?? []);
const dims: Record<string, number> = {};
for (const it of items) {
  const d = it.dimension ?? it.维度 ?? '?';
  dims[d] = (dims[d] ?? 0) + 1;
}
const ids = new Set(items.map((it: any) => it.id ?? it.编号));
ok('R1-rubric-18', items.length === 18, `n=${items.length}`);
ok('R2-rubric-ids-unique', ids.size === items.length, `uniq=${ids.size}`);
console.log(`SUMMARY target=${TARGET} passed=${pass} failed=${fail} dims=${JSON.stringify(dims)}`);
process.exit(fail === 0 ? 0 : 1);
