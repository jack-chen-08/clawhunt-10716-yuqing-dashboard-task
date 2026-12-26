import type { OverdueRow } from '../agg/aggregate';

export const EXPORT_HEADER = [
  '线索编号',
  '平台',
  '话题分类',
  '风险等级',
  '创建时间',
  '首次研判用时（分）',
  '处置用时（分）',
  '超时环节',
  '超出（分）',
  '当前状态',
  '责任监测员',
];

export function buildCsv(rows: OverdueRow[]): string {
  const lines = [EXPORT_HEADER.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.clueId,
        r.channel,
        r.topicL1,
        r.priority,
        r.createdAt,
        r.firstReviewMin === null ? '' : r.firstReviewMin.toFixed(1),
        r.disposeMin === null ? '' : r.disposeMin.toFixed(1),
        r.overduePart,
        r.overdueMin.toFixed(1),
        r.status,
        r.analystId,
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // 给慢盘/大批量下载留足时间，避免 Chromium 取消下载
}
