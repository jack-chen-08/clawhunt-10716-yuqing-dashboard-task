import { dateStr, hourOf, weekdayOf } from '../data/csv';
import { CHANNELS } from '../data/clean';
import type { Clue, Dataset } from '../data/types';

export const DATA_START = '2026-07-10';
export const DATA_END = '2026-09-27';
export const MAX_WINDOW_DAYS = 80;
export const TOP_N = 8;
export const RECENT_N = 10;
export const SHIFTS = ['一班', '二班', '三班', '夜班'];

export type RangeKey = '7d' | '30d' | 'custom';

export interface Filters {
  range: RangeKey;
  from: string;
  to: string;
  channel: string; // all | 渠道名
  category: string; // all | topic_l1
  priority: string; // all | L1..L4
}

export const DEFAULT_FILTERS: Filters = {
  range: '30d',
  from: '',
  to: '',
  channel: 'all',
  category: 'all',
  priority: 'all',
};

export interface WindowResult {
  from: string;
  to: string;
  invalid: boolean;
  message: string;
}

const DAY_MS = 86400000;

function shiftDate(s: string, deltaDays: number): string {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 解析时间窗：7d/30d 锚定数据末日（2026-09-27）；自定义区间做合法性校验 */
export function resolveWindow(f: Filters): WindowResult {
  if (f.range === '7d') return { from: shiftDate(DATA_END, -6), to: DATA_END, invalid: false, message: '' };
  if (f.range === '30d') return { from: shiftDate(DATA_END, -29), to: DATA_END, invalid: false, message: '' };
  const { from, to } = f;
  if (!isIsoDate(from) || !isIsoDate(to)) {
    return { from, to, invalid: true, message: '自定义区间需要合法的起止日期（YYYY-MM-DD）' };
  }
  if (from > to) return { from, to, invalid: true, message: '起始日期不能晚于结束日期' };
  if (from < DATA_START || to > DATA_END) {
    return { from, to, invalid: true, message: `区间必须落在数据范围 ${DATA_START} ~ ${DATA_END} 之内` };
  }
  const span = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  if (span > MAX_WINDOW_DAYS) return { from, to, invalid: true, message: `区间跨度不得超过 ${MAX_WINDOW_DAYS} 天` };
  return { from, to, invalid: false, message: '' };
}

export function rulesMap(ds: Dataset): Map<string, { firstMin: number; disposeMin: number }> {
  const m = new Map<string, { firstMin: number; disposeMin: number }>();
  for (const r of ds.rules) {
    m.set(r.monitorLine + '|' + r.priority, { firstMin: r.firstReviewLimitMin, disposeMin: r.disposeLimitHour * 60 });
  }
  return m;
}

export function filterClues(ds: Dataset, f: Filters): { clues: Clue[]; window: WindowResult } {
  const window = resolveWindow(f);
  if (window.invalid) return { clues: [], window };
  const clues = ds.clues.filter((c) => {
    const d = dateStr(c.createdMs);
    if (d < window.from || d > window.to) return false;
    if (f.channel !== 'all' && c.channel !== f.channel) return false;
    if (f.category !== 'all' && c.topicL1 !== f.category) return false;
    if (f.priority !== 'all' && c.priority !== f.priority) return false;
    return true;
  });
  return { clues, window };
}

export interface Kpi {
  clues: number;
  reviewed: number;
  disposed: number;
  closed: number;
  reignitedClosed: number;
  unReviewed: number;
  unDisposed: number;
  firstReviewRate: number | null;
  disposeRate: number | null;
  sentimentAvg: number | null;
  reigniteRate: number | null;
}

export interface TrendPoint {
  date: string;
  total: number;
  byChannel: Record<string, number>;
}

export interface OverdueRow {
  clueId: string;
  channel: string;
  topicL1: string;
  priority: string;
  createdAt: string;
  firstReviewMin: number | null;
  disposeMin: number | null;
  overduePart: string;
  overdueMin: number;
  analystId: string;
  status: string;
}

export interface ShiftRow {
  shift: string;
  clues: number;
  firstReviewRate: number | null;
  disposeRate: number | null;
}

export interface AnalystPoint {
  analystId: string;
  shift: string;
  clueCount: number;
  closedCount: number;
  sentimentAvg: number | null;
  reigniteRate: number | null;
}

/** 与上一等长周期的差值（条数差 / 百分点差，均保留 1 位小数） */
export interface KpiDelta {
  clues: number;
  firstReviewRate: number | null;
  disposeRate: number | null;
  sentimentAvg: number | null;
  reigniteRate: number | null;
}

export interface Agg {
  window: WindowResult;
  kpi: Kpi;
  trend: TrendPoint[];
  heat: number[][];
  categories: { name: string; count: number }[];
  overdueRows: OverdueRow[];
  overdueTotal: number;
  overdueRatio: number | null;
  shiftRows: ShiftRow[];
  analystPoints: AnalystPoint[];
  prev: Kpi | null;
  delta: KpiDelta | null;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function rate(met: number, den: number): number | null {
  return den > 0 ? (met / den) * 100 : null;
}

/** 时长（分钟，含小数） */
export function diffMin(fromMs: number, toMs: number): number {
  return (toMs - fromMs) / 60000;
}

export function aggregateCore(ds: Dataset, f: Filters): Agg {
  const { clues, window } = filterClues(ds, f);

  const rm = rulesMap(ds);
  let reviewed = 0;
  let frMet = 0;
  let disposed = 0;
  let dpMet = 0;
  let closed = 0;
  let reignitedClosed = 0;
  let unReviewed = 0;
  let unDisposed = 0;
  let sentimentSum = 0;
  let sentimentN = 0;
  const overdueRows: OverdueRow[] = [];

  for (const c of clues) {
    const r = rm.get(c.monitorLine + '|' + c.priority);
    const fLimit = r ? r.firstMin : Infinity;
    const dLimit = r ? r.disposeMin : Infinity;

    let frMin: number | null = null;
    if (c.firstReviewMs !== null) {
      reviewed += 1;
      frMin = diffMin(c.createdMs, c.firstReviewMs);
      if (frMin < fLimit) frMet += 1;
    } else {
      unReviewed += 1;
    }

    let dpMin: number | null = null;
    if (c.disposedMs !== null) {
      disposed += 1;
      dpMin = diffMin(c.createdMs, c.disposedMs);
      if (dpMin < dLimit) dpMet += 1;
    } else {
      unDisposed += 1;
    }

    if (c.status === '已关闭') {
      closed += 1;
      if (c.reignited) reignitedClosed += 1;
    }

    if (c.sentiment !== null) {
      sentimentSum += c.sentiment;
      sentimentN += 1;
    }

    const frOver = frMin !== null && frMin >= fLimit;
    const dpOver = dpMin !== null && dpMin >= dLimit;
    if (frOver || dpOver) {
      const frExcess = frOver ? (frMin as number) - fLimit : -1;
      const dpExcess = dpOver ? (dpMin as number) - dLimit : -1;
      const overdueMin = Math.max(frExcess, dpExcess, 0);
      const overduePart = frOver && dpOver ? '两者' : frExcess >= dpExcess ? '首次研判' : '处置';
      overdueRows.push({
        clueId: c.clueId,
        channel: c.channel,
        topicL1: c.topicL1,
        priority: c.priority,
        createdAt: new Date(c.createdMs).toISOString().slice(0, 19).replace('T', ' '),
        firstReviewMin: frMin === null ? null : round1(frMin),
        disposeMin: dpMin === null ? null : round1(dpMin),
        overduePart,
        overdueMin: round1(overdueMin),
        analystId: c.analystId,
        status: c.status,
      });
    }
  }

  overdueRows.sort((a, b) => b.overdueMin - a.overdueMin || (a.clueId < b.clueId ? -1 : 1));

  const kpi: Kpi = {
    clues: clues.length,
    reviewed,
    disposed,
    closed,
    reignitedClosed,
    unReviewed,
    unDisposed,
    firstReviewRate: rate(frMet, reviewed),
    disposeRate: rate(dpMet, disposed),
    sentimentAvg: sentimentN > 0 ? round1(sentimentSum / sentimentN) : null,
    reigniteRate: rate(reignitedClosed, closed),
  };

  // 日趋势（含 0 值补齐）
  const trend: TrendPoint[] = [];
  if (!window.invalid) {
    const idx = new Map<string, TrendPoint>();
    for (let d = window.from; d <= window.to; d = shiftDate(d, 1)) {
      const p: TrendPoint = { date: d, total: 0, byChannel: {} };
      for (const ch of CHANNELS) p.byChannel[ch] = 0;
      trend.push(p);
      idx.set(d, p);
    }
    for (const c of clues) {
      const p = idx.get(dateStr(c.createdMs));
      if (!p) continue;
      p.total += 1;
      p.byChannel[c.channel] = (p.byChannel[c.channel] ?? 0) + 1;
    }
  }

  // 星期×小时热力
  const heat: number[][] = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const c of clues) heat[weekdayOf(c.createdMs)][hourOf(c.createdMs)] += 1;

  // 一级话题 Top8 + 其他
  const catMap = new Map<string, number>();
  for (const c of clues) catMap.set(c.topicL1, (catMap.get(c.topicL1) ?? 0) + 1);
  const catAll = Array.from(catMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
  const categories = catAll.slice(0, TOP_N);
  if (catAll.length > TOP_N) {
    const rest = catAll.slice(TOP_N).reduce((s, x) => s + x.count, 0);
    categories.push({ name: '其他', count: rest });
  }

  // 班组达标率
  const analystMap = new Map(ds.analysts.map((a) => [a.analystId, a]));
  const shiftRows: ShiftRow[] = [];
  for (const shift of SHIFTS) {
    let n = 0;
    let rv = 0;
    let rvm = 0;
    let dp = 0;
    let dpm = 0;
    for (const c of clues) {
      const a = analystMap.get(c.analystId);
      if (!a || a.shift !== shift) continue;
      n += 1;
      const r = rm.get(c.monitorLine + '|' + c.priority);
      if (!r) continue;
      if (c.firstReviewMs !== null) {
        rv += 1;
        if (diffMin(c.createdMs, c.firstReviewMs) < r.firstMin) rvm += 1;
      }
      if (c.disposedMs !== null) {
        dp += 1;
        if (diffMin(c.createdMs, c.disposedMs) < r.disposeMin) dpm += 1;
      }
    }
    if (n > 0) shiftRows.push({ shift, clues: n, firstReviewRate: rate(rvm, rv), disposeRate: rate(dpm, dp) });
  }

  // 活跃监测员散点（active=1 且窗口内有线索）
  const pts = new Map<string, { clueCount: number; closedCount: number; sum: number; n: number }>();
  for (const c of clues) {
    const a = analystMap.get(c.analystId);
    if (!a || !a.active) continue;
    let p = pts.get(c.analystId);
    if (!p) {
      p = { clueCount: 0, closedCount: 0, sum: 0, n: 0 };
      pts.set(c.analystId, p);
    }
    p.clueCount += 1;
    if (c.status === '已关闭') p.closedCount += 1;
    if (c.sentiment !== null) {
      p.sum += c.sentiment;
      p.n += 1;
    }
  }
  const ptsRein = new Map<string, { closed: number; rein: number }>();
  for (const c of clues) {
    if (c.status !== '已关闭') continue;
    const a = analystMap.get(c.analystId);
    if (!a || !a.active) continue;
    const r0 = ptsRein.get(c.analystId) ?? { closed: 0, rein: 0 };
    r0.closed += 1;
    if (c.reignited) r0.rein += 1;
    ptsRein.set(c.analystId, r0);
  }
  const analystPoints: AnalystPoint[] = Array.from(pts.entries())
    .map(([analystId, p]) => ({
      analystId,
      shift: analystMap.get(analystId)!.shift,
      clueCount: p.clueCount,
      closedCount: p.closedCount,
      sentimentAvg: p.n > 0 ? round1(p.sum / p.n) : null,
      reigniteRate: rate(ptsRein.get(analystId)?.rein ?? 0, ptsRein.get(analystId)?.closed ?? 0),
    }))
    .sort((a, b) => b.clueCount - a.clueCount || (a.analystId < b.analystId ? -1 : 1));

  return {
    window,
    kpi,
    trend,
    heat,
    categories,
    overdueRows,
    overdueTotal: overdueRows.length,
    overdueRatio: rate(overdueRows.length, clues.length),
    shiftRows,
    analystPoints,
    prev: null,
    delta: null,
  };
}

function diffKpi(cur: Kpi, prev: Kpi): KpiDelta {
  const d = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : round1(a - b));
  return {
    clues: cur.clues - prev.clues,
    firstReviewRate: d(cur.firstReviewRate, prev.firstReviewRate),
    disposeRate: d(cur.disposeRate, prev.disposeRate),
    sentimentAvg: d(cur.sentimentAvg, prev.sentimentAvg),
    reigniteRate: d(cur.reigniteRate, prev.reigniteRate),
  };
}

/** 对外入口：当前窗口聚合 + 上一等长周期对比（前一周期最早截到数据起始日 DATA_START） */
export function aggregate(ds: Dataset, f: Filters): Agg {
  const cur = aggregateCore(ds, f);
  if (cur.window.invalid) return cur;
  const span = Math.round((Date.parse(cur.window.to) - Date.parse(cur.window.from)) / DAY_MS) + 1;
  const prevTo = shiftDate(cur.window.from, -1);
  const prevFrom = shiftDate(cur.window.from, -span);
  if (prevTo < DATA_START || prevFrom > prevTo) return cur;
  const pf: Filters = { ...f, range: 'custom', from: prevFrom < DATA_START ? DATA_START : prevFrom, to: prevTo };
  const p = aggregateCore(ds, pf);
  return { ...cur, prev: p.kpi, delta: diffKpi(cur.kpi, p.kpi) };
}

/** 点名面板：某监测员在当前筛选条件下的最近 RECENT_N 条线索（按创建时间倒序） */
export function recentFor(ds: Dataset, f: Filters, analystId: string): Clue[] {
  const { clues } = filterClues(ds, f);
  return clues
    .filter((c) => c.analystId === analystId)
    .sort((a, b) => b.createdMs - a.createdMs || (a.clueId < b.clueId ? -1 : 1))
    .slice(0, RECENT_N);
}

/** 全量一级话题（供筛选下拉） */
export function allCategories(ds: Dataset): string[] {
  return Array.from(new Set(ds.clues.map((c) => c.topicL1))).sort();
}

export function fmtMin(v: number | null): string {
  if (v === null) return '—';
  return v >= 100 ? v.toFixed(0) : v.toFixed(1);
}
