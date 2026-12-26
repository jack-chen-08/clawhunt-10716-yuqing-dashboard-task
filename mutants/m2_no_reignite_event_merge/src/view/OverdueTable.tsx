import { useState } from 'react';
import type { OverdueRow } from '../agg/aggregate';
import { fmtPct } from '../utils/format';

export const OVERDUE_COLS = [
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

export function OverdueTable(props: { rows: OverdueRow[]; total: number; ratio: number | null; onExport: (rows: OverdueRow[]) => void }) {
  const { rows, total, ratio } = props;
  const [part, setPart] = useState('all');
  const shown = part === 'all' ? rows : rows.filter((r) => r.overduePart === part);
  return (
    <section className="panel overdue-panel" data-testid="overdue-panel">
      <div className="panel-head">
        <h2>
          超时线索明细（当前筛选 <span data-testid="overdue-total">{total}</span> 条，表格显示{' '}
          <span data-testid="overdue-count">{shown.length}</span> 条，占当前筛选线索{' '}
          <span data-testid="overdue-ratio">{fmtPct(ratio)}</span>）
        </h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select data-testid="overdue-part-filter" value={part} onChange={(e) => setPart(e.target.value)}>
            <option value="all">全部超时环节</option>
            <option value="首次研判">首次研判</option>
            <option value="处置">处置</option>
            <option value="两者">两者</option>
          </select>
          <button className="export-btn" data-testid="export-overdue" onClick={() => props.onExport(shown)}>
            导出当前视图 CSV
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="chart-empty" data-testid="overdue-empty">
          当前筛选条件下无超时线索。
        </p>
      ) : (
        <div className="table-wrap">
          <table className="data-table" data-testid="overdue-table">
            <thead>
              <tr>
                {OVERDUE_COLS.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.clueId} data-clue={r.clueId}>
                  <td>{r.clueId}</td>
                  <td>{r.channel}</td>
                  <td>{r.topicL1}</td>
                  <td>{r.priority}</td>
                  <td>{r.createdAt}</td>
                  <td>{r.firstReviewMin === null ? '—' : r.firstReviewMin.toFixed(1)}</td>
                  <td>{r.disposeMin === null ? '—' : r.disposeMin.toFixed(1)}</td>
                  <td>{r.overduePart}</td>
                  <td>{r.overdueMin.toFixed(1)}</td>
                  <td>{r.status}</td>
                  <td>{r.analystId}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="table-note">
            排序：超出用时降序，并列按线索编号升序。导出 CSV 的行数与列头同当前表格显示一致（{shown.length} 行）。
          </p>
        </div>
      )}
    </section>
  );
}
