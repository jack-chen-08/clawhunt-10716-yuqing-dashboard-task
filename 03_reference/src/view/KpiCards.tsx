import type { Kpi, KpiDelta } from '../agg/aggregate';
import { fmtInt, fmtPct, fmtScore } from '../utils/format';

function deltaText(d: number | null, unit: string, digits = 1): string {
  if (d === null || Number.isNaN(d)) return '—';
  const sign = d > 0 ? '▲' : d < 0 ? '▼' : '■';
  const abs = Math.abs(d);
  const v = digits === 0 ? String(Math.round(abs)) : abs.toFixed(digits);
  return `${sign} ${v}${unit}`;
}

function Card(props: { id: string; title: string; hint: string; text: string; value: string; delta: string; sub?: string }) {
  return (
    <div className="kpi-card" data-testid={props.id} data-value={props.value}>
      <div className="kpi-title" title={props.hint}>
        {props.title}
      </div>
      <div className="kpi-value">{props.text}</div>
      <div className="kpi-delta" data-testid={props.id + '-delta'}>
        较上一周期 {props.delta}
      </div>
      {props.sub && <div className="kpi-sub">{props.sub}</div>}
    </div>
  );
}

export function KpiCards(props: { kpi: Kpi; delta: KpiDelta | null }) {
  const k = props.kpi;
  const d = props.delta;
  return (
    <section className="grid-kpi" data-testid="kpi-cards">
      <Card
        id="kpi-clues"
        title="线索总量（条）"
        hint="当前筛选条件下的线索条数（已去重、已剔除时间线不可能的异常行）"
        text={fmtInt(k.clues)}
        value={String(k.clues)}
        delta={d ? deltaText(d.clues, ' 条', 0) : '—'}
        sub={`未研判 ${k.unReviewed} · 未处置 ${k.unDisposed}`}
      />
      <Card
        id="kpi-first-review-rate"
        title="首次研判达标率（%）"
        hint="首次研判用时严格小于预警时限的线索数 ÷ 已研判线索数"
        text={fmtPct(k.firstReviewRate)}
        value={k.firstReviewRate === null ? '' : k.firstReviewRate.toFixed(1)}
        delta={d ? deltaText(d.firstReviewRate, ' pt') : '—'}
        sub={`已研判 ${k.reviewed}`}
      />
      <Card
        id="kpi-dispose-rate"
        title="处置达标率（%）"
        hint="处置用时严格小于预警时限的线索数 ÷ 已处置线索数"
        text={fmtPct(k.disposeRate)}
        value={k.disposeRate === null ? '' : k.disposeRate.toFixed(1)}
        delta={d ? deltaText(d.disposeRate, ' pt') : '—'}
        sub={`已处置 ${k.disposed}`}
      />
      <Card
        id="kpi-sentiment-avg"
        title="情绪分（满分 5 分）"
        hint="情感分 1-5 的均值，空值与 0 记为未评不计入"
        text={fmtScore(k.sentimentAvg)}
        value={k.sentimentAvg === null ? '' : k.sentimentAvg.toFixed(1)}
        delta={d ? deltaText(d.sentimentAvg, ' 分', 1) : '—'}
        sub="保留一位小数"
      />
      <Card
        id="kpi-reignite-rate"
        title="二次发酵率（%）"
        hint="发生过二次发酵的已关闭线索数 ÷ 该时段已关闭线索数（同一条多次只算一次）"
        text={fmtPct(k.reigniteRate)}
        value={k.reigniteRate === null ? '' : k.reigniteRate.toFixed(1)}
        delta={d ? deltaText(d.reigniteRate, ' pt') : '—'}
        sub={`已关闭 ${k.closed} · 二次发酵 ${k.reignitedClosed}`}
      />
    </section>
  );
}
