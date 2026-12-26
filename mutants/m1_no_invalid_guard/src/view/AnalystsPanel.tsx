import type { AnalystPoint } from '../agg/aggregate';
import type { Clue } from '../data/types';
import { fmtScore } from '../utils/format';

/** 监测员点名面板：选中某监测员后列出其当前筛选条件下的最近线索 */
export function AnalystsPanel(props: { points: AnalystPoint[]; selected: string; onSelect: (id: string) => void; recent: Clue[] }) {
  const { points, selected, onSelect, recent } = props;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>监测员点名（活跃监测员 {points.length} 人）</h2>
        <select
          data-testid="analyst-select"
          value={selected}
          onChange={(e) => onSelect(e.target.value)}
        >
          <option value="">请选择监测员</option>
          {points.map((p) => (
            <option key={p.analystId} value={p.analystId}>
              {p.analystId}（{p.shift}，{p.clueCount} 条，情感 {fmtScore(p.sentimentAvg)}）
            </option>
          ))}
        </select>
      </div>
      {selected === '' ? (
        <p className="chart-empty" data-testid="analyst-hint">
          在上方散点图或下拉框中选择一名监测员，查看其最近线索。
        </p>
      ) : (
        <div data-testid="analyst-recent" data-analyst={selected}>
          {recent.length === 0 ? (
            <p className="chart-empty">该监测员在当前筛选条件下无线索。</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>线索ID</th>
                  <th>渠道</th>
                  <th>话题分类</th>
                  <th>等级</th>
                  <th>创建时间</th>
                  <th>首次研判用时（分）</th>
                  <th>情感分</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((c) => (
                  <tr key={c.clueId} data-clue={c.clueId}>
                    <td>{c.clueId}</td>
                    <td>{c.channel}</td>
                    <td>{c.topicL1}</td>
                    <td>{c.priority}</td>
                    <td>{new Date(c.createdMs).toISOString().slice(0, 19).replace('T', ' ')}</td>
                    <td>{c.firstReviewMs === null ? '—' : ((c.firstReviewMs - c.createdMs) / 60000).toFixed(1)}</td>
                    <td>{c.sentiment === null ? '—' : c.sentiment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
