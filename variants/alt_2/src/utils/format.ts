export function fmtInt(v: number): string {
  return Math.round(v).toLocaleString('zh-CN');
}

/** 率值（0-100）→ "xx.x%"；null → "—" */
export function fmtPct(v: number | null): string {
  if (v === null) return '—';
  return v.toFixed(1) + '%';
}

/** 均值（1-5）→ "x.x"（保留一位小数）；null → "—" */
export function fmtScore(v: number | null): string {
  if (v === null) return '—';
  return v.toFixed(1);
}

export function fmtMinutes(v: number | null): string {
  if (v === null) return '—';
  return v.toFixed(1);
}
