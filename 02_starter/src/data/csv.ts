// 最小 CSV 解析：字段内无逗号/引号（字段字典已约束），按行、逗号切分
export function parseCsv(text: string): string[][] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const out: string[][] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === '') continue;
    out.push(line.split(','));
  }
  return out;
}

export function toObjects(rows: string[][]): Record<string, string>[] {
  if (rows.length === 0) return [];
  const head = rows[0];
  const out: Record<string, string>[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const o: Record<string, string> = {};
    for (let j = 0; j < head.length; j++) o[head[j]] = r[j] ?? '';
    out.push(o);
  }
  return out;
}

export const TZ_OFFSET_MS = 8 * 3600 * 1000;

/**
 * 把时间字符串解析为「本地时区口径」的毫秒数（以 UTC 分量承载本地时间，避免宿主机时区影响）。
 * 带 Z 后缀的行按 UTC 存储，换算回本地（Asia/Shanghai，+8）后再按本地日期归日。
 */
export function parseLocalMs(s: string): number {
  if (!s) return NaN;
  if (/Z$/.test(s)) {
    const ms = Date.parse(s);
    return Number.isNaN(ms) ? NaN : ms + TZ_OFFSET_MS;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

export function dateStr(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function hourOf(ms: number): number {
  return new Date(ms).getUTCHours();
}

/** 周一=0 … 周日=6 */
export function weekdayOf(ms: number): number {
  return (new Date(ms).getUTCDay() + 6) % 7;
}
