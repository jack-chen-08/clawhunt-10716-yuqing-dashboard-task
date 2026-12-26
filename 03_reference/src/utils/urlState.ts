import type { Filters, RangeKey } from '../agg/aggregate';
import { DEFAULT_FILTERS } from '../agg/aggregate';

/** URL 查询串 → 筛选状态（非法值回落到默认值，保证往返等价） */
export function readFiltersFromUrl(search: string = window.location.search): Filters {
  const p = new URLSearchParams(search);
  const rawRange = p.get('range') as RangeKey;
  const range: RangeKey = rawRange === '7d' || rawRange === '30d' || rawRange === 'custom' ? rawRange : DEFAULT_FILTERS.range;
  return {
    range,
    from: p.get('from') || '',
    to: p.get('to') || '',
    channel: p.get('channel') || DEFAULT_FILTERS.channel,
    category: p.get('category') || DEFAULT_FILTERS.category,
    priority: p.get('priority') || DEFAULT_FILTERS.priority,
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  // 只写非默认值：全默认时地址栏保持干净（重置后不残留参数）
  if (f.range !== DEFAULT_FILTERS.range) p.set('range', f.range);
  if (f.range === 'custom') {
    p.set('from', f.from);
    p.set('to', f.to);
  }
  if (f.channel !== DEFAULT_FILTERS.channel) p.set('channel', f.channel);
  if (f.category !== DEFAULT_FILTERS.category) p.set('category', f.category);
  if (f.priority !== DEFAULT_FILTERS.priority) p.set('priority', f.priority);
  return p.toString();
}

export function writeFiltersToUrl(f: Filters): void {
  const q = filtersToQuery(f);
  const url = q ? window.location.pathname + '?' + q : window.location.pathname;
  window.history.replaceState(null, '', url);
}
