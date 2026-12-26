import { CHANNELS } from '../data/clean';
import type { Agg } from '../agg/aggregate';

export const CH_COLORS: Record<string, string> = {
  微博: '#e4572e',
  新闻客户端: '#2e86ab',
  微信公众号: '#2a9d8f',
  地方论坛: '#8d6e63',
};

const SHIFT_COLORS: Record<string, string> = {
  一班: '#2e86ab',
  二班: '#2a9d8f',
  三班: '#f59e0b',
  夜班: '#6d28d9',
};

const W = 760;
const H = 240;
const PAD = { l: 44, r: 12, t: 12, b: 28 };

/** 按日线索量趋势：四条渠道折线 + 总量虚线（纯 SVG，不依赖图表库） */
export function TrendChart(props: { agg: Agg }) {
  const { trend } = props.agg;
  const n = trend.length;
  if (n === 0) return <p className="chart-empty" data-testid="trend-empty">无趋势数据</p>;
  const maxV = Math.max(1, ...trend.map((p) => p.total));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v: number) => PAD.t + ih - (v / maxV) * ih;
  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [0, Math.round(maxV / 2), maxV];
  const step = Math.max(1, Math.ceil(n / 6));

  return (
    <svg className="chart" data-testid="trend-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="按日线索量趋势">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#e3e6ea" />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b7280">
            {t}
          </text>
        </g>
      ))}
      {trend.map((p, i) =>
        i % step === 0 ? (
          <text key={p.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#6b7280">
            {p.date.slice(5)}
          </text>
        ) : null,
      )}
      {CHANNELS.map((ch) => (
        <path key={ch} d={line(trend.map((p) => p.byChannel[ch] ?? 0))} fill="none" stroke={CH_COLORS[ch]} strokeWidth="1.6" data-channel={ch} />
      ))}
      <path d={line(trend.map((p) => p.total))} fill="none" stroke="#111827" strokeWidth="1.2" strokeDasharray="4 3" data-channel="总量" />
    </svg>
  );
}

/** 星期×小时热力图（周一=第 0 行），颜色深浅按格值 */
export function Heatmap(props: { agg: Agg }) {
  const { heat } = props.agg;
  const maxV = Math.max(1, ...heat.flat());
  const total = heat.flat().reduce((s, v) => s + v, 0);
  const cw = 24;
  const chh = 22;
  const left = 44;
  const top = 18;
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  return (
    <svg className="chart" data-testid="heatmap" viewBox={`0 0 ${left + 24 * cw + 8} ${top + 7 * chh + 22}`} role="img" aria-label="星期小时热力图">
      {Array.from({ length: 24 }, (_, h) => (
        <text key={h} x={left + h * cw + cw / 2} y={12} textAnchor="middle" fontSize="9" fill="#6b7280">
          {h % 3 === 0 ? h : ''}
        </text>
      ))}
      {heat.map((row, d) => (
        <g key={d}>
          <text x={left - 6} y={top + d * chh + 15} textAnchor="end" fontSize="10" fill="#6b7280">
            {days[d]}
          </text>
          {row.map((v, h) => {
            const a = Math.min(1, v / maxV);
            return (
              <rect
                key={h}
                x={left + h * cw}
                y={top + d * chh}
                width={cw - 2}
                height={chh - 2}
                fill={`rgba(229, 87, 46, ${(0.06 + a * 0.9).toFixed(2)})`}
                data-day={d}
                data-hour={h}
                data-value={v}
                data-pct={total > 0 ? ((v / total) * 100).toFixed(2) : '0'}
              >
                <title>{`${days[d]} ${h}:00-${h}:59　${v} 条　占全量 ${total > 0 ? ((v / total) * 100).toFixed(1) : '0.0'}%`}</title>
              </rect>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

/** 一级话题 Top8 横向条形 */
export function CategoryBars(props: { agg: Agg }) {
  const { categories } = props.agg;
  if (categories.length === 0) return <p className="chart-empty" data-testid="category-empty">无话题数据</p>;
  const maxV = Math.max(1, ...categories.map((c) => c.count));
  return (
    <div className="hbars" data-testid="category-bars">
      {categories.map((c) => (
        <div className="hbar-row" key={c.name} data-name={c.name} data-value={c.count}>
          <span className="hbar-label">{c.name}</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${(c.count / maxV) * 100}%` }} />
          </span>
          <span className="hbar-val">{c.count}</span>
        </div>
      ))}
    </div>
  );
}

/** 班组达标率成对条形 */
export function ShiftBars(props: { agg: Agg }) {
  const { shiftRows } = props.agg;
  return (
    <div className="hbars" data-testid="shift-bars">
      {shiftRows.map((r) => (
        <div className="shift-row" key={r.shift} data-shift={r.shift} data-clues={r.clues}>
          <span className="hbar-label">{r.shift}（{r.clues} 条）</span>
          <div className="shift-pair">
            <span className="pair-label">首研</span>
            <span className="hbar-track">
              <span className="hbar-fill blue" style={{ width: `${r.firstReviewRate === null ? 0 : r.firstReviewRate}%` }} />
            </span>
            <span className="hbar-val">{r.firstReviewRate === null ? '—' : r.firstReviewRate.toFixed(1) + '%'}</span>
          </div>
          <div className="shift-pair">
            <span className="pair-label">处置</span>
            <span className="hbar-track">
              <span className="hbar-fill green" style={{ width: `${r.disposeRate === null ? 0 : r.disposeRate}%` }} />
            </span>
            <span className="hbar-val">{r.disposeRate === null ? '—' : r.disposeRate.toFixed(1) + '%'}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 监测员散点：横轴线索量、纵轴平均情感分，点可点选（点名面板） */
export function AnalystScatter(props: { agg: Agg; selected: string; onSelect: (id: string) => void }) {
  const pts = props.agg.analystPoints.filter((p) => p.sentimentAvg !== null);
  if (pts.length === 0) return <p className="chart-empty" data-testid="scatter-empty">无监测员数据</p>;
  const sw = 520;
  const sh = 240;
  const pad = { l: 40, r: 12, t: 12, b: 28 };
  const maxX = Math.max(1, ...pts.map((p) => p.closedCount));
  const maxClues = Math.max(1, ...pts.map((p) => p.clueCount));
  const xs = (v: number) => pad.l + (v / maxX) * (sw - pad.l - pad.r);
  const ys = (v: number) => pad.t + ((5 - v) / 4) * (sh - pad.t - pad.b);
  return (
    <svg className="chart" data-testid="analyst-scatter" viewBox={`0 0 ${sw} ${sh}`} role="img" aria-label="监测员散点">
      {[1, 2, 3, 4, 5].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={sw - pad.r} y1={ys(v)} y2={ys(v)} stroke="#e3e6ea" />
          <text x={pad.l - 6} y={ys(v) + 4} textAnchor="end" fontSize="10" fill="#6b7280">
            {v}
          </text>
        </g>
      ))}
      {pts.map((p) => (
        <circle
          key={p.analystId}
          cx={xs(p.closedCount)}
          cy={ys(p.sentimentAvg as number)}
          r={(p.analystId === props.selected ? 9 : 3) + 4 * Math.sqrt(p.clueCount / maxClues)}
          fill={SHIFT_COLORS[p.shift] ?? '#6b7280'}
          stroke={p.analystId === props.selected ? '#111827' : 'none'}
          strokeWidth={p.analystId === props.selected ? 2 : 0}
          opacity={0.72}
          data-analyst={p.analystId}
          data-closed={p.closedCount}
          data-shift={p.shift}
          onClick={() => props.onSelect(p.analystId)}
        >
          <title>{`${p.analystId}（${p.shift}）关闭 ${p.closedCount} 条，情绪分 ${p.sentimentAvg?.toFixed(2) ?? '—'}，线索量 ${p.clueCount}，二次发酵率 ${p.reigniteRate === null ? '—' : p.reigniteRate.toFixed(1) + '%'}`}</title>
        </circle>
      ))}
      <text x={sw - pad.r} y={sh - 6} textAnchor="end" fontSize="10" fill="#6b7280">
        当日关闭条数 →
      </text>
      <g fontSize="10" fill="#6b7280">
        {Object.entries(SHIFT_COLORS).map(([name, color], i) => (
          <g key={name} transform={`translate(${pad.l + i * 56}, ${sh - 8})`}>
            <circle cx={0} cy={-3} r={4} fill={color} opacity={0.72} />
            <text x={7} y={0}>{name}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}
