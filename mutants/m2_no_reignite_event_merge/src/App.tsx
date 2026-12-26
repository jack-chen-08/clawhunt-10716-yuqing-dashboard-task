import { useEffect, useMemo, useState } from 'react';
import { aggregate, allCategories, DEFAULT_FILTERS, recentFor, resolveWindow } from './agg/aggregate';
import type { Filters } from './agg/aggregate';
import { loadDataset } from './data/loader';
import type { Dataset } from './data/types';
import { FilterBar } from './view/FilterBar';
import { KpiCards } from './view/KpiCards';
import { OverdueTable } from './view/OverdueTable';
import { AnalystsPanel } from './view/AnalystsPanel';
import { AnalystScatter, CategoryBars, CH_COLORS, Heatmap, ShiftBars, TrendChart } from './chart/Charts';
import { buildCsv, downloadCsv } from './utils/exportCsv';
import { CHANNELS } from './data/clean';
import { readFiltersFromUrl, writeFiltersToUrl } from './utils/urlState';

export default function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(() => readFiltersFromUrl());
  const [selected, setSelected] = useState<string>('');

  useEffect(() => {
    let alive = true;
    loadDataset()
      .then((ds) => {
        if (alive) setDataset(ds);
      })
      .catch((e) => {
        if (alive) setError(String(e));
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    writeFiltersToUrl(filters);
  }, [filters]);

  const agg = useMemo(() => (dataset ? aggregate(dataset, filters) : null), [dataset, filters]);
  const recent = useMemo(
    () => (dataset && selected ? recentFor(dataset, filters, selected) : []),
    [dataset, filters, selected],
  );
  const categories = useMemo(() => (dataset ? allCategories(dataset) : []), [dataset]);

  useEffect(() => {
    if (!agg) return;
    // 供自动化用例读取的渲染标记（每轮聚合完成即刷新）
    document.documentElement.dataset.renderedAt = String(Date.now());
    if (document.documentElement.dataset.ready !== '1') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.documentElement.dataset.ready = '1';
        });
      });
    }
  }, [agg]);

  if (error) {
    return (
      <div className="app">
        <p data-testid="load-error">数据加载失败：{error}</p>
      </div>
    );
  }
  if (!dataset || !agg) {
    return (
      <div className="app">
        <p data-testid="loading">数据加载中…</p>
      </div>
    );
  }

  const win = resolveWindow(filters);
  const invalid = agg.window.invalid;
  const hasData = !invalid && agg.kpi.clues > 0;

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>舆情监测数据看板</h1>
          <p className="subtitle" data-testid="window-text">
            统计窗口：{invalid ? '—' : `${agg.window.from} 至 ${agg.window.to}`}｜渠道：{filters.channel === 'all' ? '全部' : filters.channel}｜一级话题：
            {filters.category === 'all' ? '全部' : filters.category}｜风险等级：{filters.priority === 'all' ? '全部' : filters.priority}
          </p>
        </div>
        <button
          className="export-btn"
          data-testid="export-csv"
          onClick={() => downloadCsv('dashboard-overdue-clues.csv', buildCsv(agg.overdueRows))}
        >
          导出超时明细 CSV
        </button>
      </header>

      <FilterBar filters={filters} onChange={setFilters} categories={categories} />

      {invalid && (
        <div className="range-error" data-testid="range-error" role="alert">
          时间区间不合法：{agg.window.message}（数据覆盖 2026-07-10 至 2026-09-27）。
        </div>
      )}

      {!invalid && !hasData && (
        <div className="empty-state" data-testid="empty-state">
          暂无数据：当前筛选条件下没有符合条件的线索。
        </div>
      )}

      {!invalid && (
        <>
          <KpiCards kpi={agg.kpi} delta={agg.delta} />

          <section className="grid-charts">
            <article className="panel">
              <h2>按日线索量趋势（按平台分色，虚线为合计）</h2>
              <TrendChart agg={agg} />
              <div className="legend">
                {CHANNELS.map((c) => (
                  <span key={c} className="legend-item">
                    <i style={{ background: CH_COLORS[c] }} data-ch={c} /> {c}
                  </span>
                ))}
              </div>
            </article>
            <article className="panel">
              <h2>一级话题分布（Top8，其余并为「其他」）</h2>
              <CategoryBars agg={agg} />
            </article>
          </section>

          <section className="grid-charts">
            <article className="panel">
              <h2>星期 × 小时发布热度（本地时间，周一为首行）</h2>
              <Heatmap agg={agg} />
            </article>
            <article className="panel">
              <h2>班组达标率（首次研判 / 处置）</h2>
              <ShiftBars agg={agg} />
            </article>
          </section>

          <section className="grid-lower">
            <article className="panel">
              <h2>监测员关闭条数与情绪分（点大小=线索量，点色=班组，可点选）</h2>
              <AnalystScatter agg={agg} selected={selected} onSelect={setSelected} />
            </article>
            <AnalystsPanel points={agg.analystPoints} selected={selected} onSelect={setSelected} recent={recent} />
          </section>

          <OverdueTable
            rows={agg.overdueRows}
            total={agg.overdueTotal}
            ratio={agg.overdueRatio}
            onExport={(rows) => downloadCsv('dashboard-overdue-clues.csv', buildCsv(rows))}
          />
        </>
      )}
    </div>
  );
}

export { DEFAULT_FILTERS };
