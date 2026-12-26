// 等价实现 alt_2：urlState.ts 独立重写（手写查询串编解码，不用 URLSearchParams）
import type { Filters, RangeKey } from '../agg/aggregate';
import { DEFAULT_FILTERS } from '../agg/aggregate';

const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, '+');
const dec = (s: string) => decodeURIComponent(s.replace(/\+/g, ' '));

function pairs(search: string): Record<string, string> {
  const out: Record<string, string> = {};
  const q = search.startsWith('?') ? search.slice(1) : search;
  if (!q) return out;
  for (const kv of q.split('&')) {
    if (!kv) continue;
    const i = kv.indexOf('=');
    const k = i < 0 ? kv : kv.slice(0, i);
    const v = i < 0 ? '' : kv.slice(i + 1);
    out[dec(k)] = dec(v);
  }
  return out;
}

export function readFiltersFromUrl(search: string = window.location.search): Filters {
  const m = pairs(search);
  const r = (m.range ?? '') as RangeKey;
  return {
    range: r === '7d' || r === '30d' || r === 'custom' ? r : DEFAULT_FILTERS.range,
    from: m.from || '',
    to: m.to || '',
    channel: m.channel || DEFAULT_FILTERS.channel,
    category: m.category || DEFAULT_FILTERS.category,
    priority: m.priority || DEFAULT_FILTERS.priority,
  };
}

export function filtersToQuery(f: Filters): string {
  const parts: string[] = [];
  if (f.range !== DEFAULT_FILTERS.range) parts.push(`range=${enc(f.range)}`);
  if (f.range === 'custom') parts.push(`from=${enc(f.from)}`, `to=${enc(f.to)}`);
  if (f.channel !== DEFAULT_FILTERS.channel) parts.push(`channel=${enc(f.channel)}`);
  if (f.category !== DEFAULT_FILTERS.category) parts.push(`category=${enc(f.category)}`);
  if (f.priority !== DEFAULT_FILTERS.priority) parts.push(`priority=${enc(f.priority)}`);
  return parts.join('&');
}

export function writeFiltersToUrl(f: Filters): void {
  const q = filtersToQuery(f);
  window.history.replaceState(null, '', q ? window.location.pathname + '?' + q : window.location.pathname);
}
