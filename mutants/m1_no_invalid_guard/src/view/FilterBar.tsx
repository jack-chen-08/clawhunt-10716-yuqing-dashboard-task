import { CHANNELS, PRIORITIES } from '../data/clean';
import type { Filters } from '../agg/aggregate';
import { DATA_END, DATA_START } from '../agg/aggregate';

export function FilterBar(props: { filters: Filters; onChange: (f: Filters) => void; categories: string[] }) {
  const { filters, onChange, categories } = props;
  return (
    <div className="filter-bar" data-testid="filter-bar">
      <label>
        时间窗
        <select
          data-testid="filter-range"
          value={filters.range}
          onChange={(e) => onChange({ ...filters, range: e.target.value as Filters['range'] })}
        >
          <option value="7d">近 7 天</option>
          <option value="30d">近 30 天</option>
          <option value="custom">自定义</option>
        </select>
      </label>
      {filters.range === 'custom' && (
        <>
          <label>
            起
            <input
              data-testid="filter-from"
              type="date"
              value={filters.from}
              min={DATA_START}
              max={DATA_END}
              onChange={(e) => onChange({ ...filters, from: e.target.value })}
            />
          </label>
          <label>
            止
            <input
              data-testid="filter-to"
              type="date"
              value={filters.to}
              min={DATA_START}
              max={DATA_END}
              onChange={(e) => onChange({ ...filters, to: e.target.value })}
            />
          </label>
        </>
      )}
      <label>
        渠道
        <select data-testid="filter-channel" value={filters.channel} onChange={(e) => onChange({ ...filters, channel: e.target.value })}>
          <option value="all">全部</option>
          {CHANNELS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label>
        一级话题
        <select data-testid="filter-category" value={filters.category} onChange={(e) => onChange({ ...filters, category: e.target.value })}>
          <option value="all">全部</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label>
        风险等级
        <select data-testid="filter-priority" value={filters.priority} onChange={(e) => onChange({ ...filters, priority: e.target.value })}>
          <option value="all">全部</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <button className="reset-btn" data-testid="filter-reset" onClick={() => onChange({ range: '30d', from: '', to: '', channel: 'all', category: 'all', priority: 'all' })}>
        重置
      </button>
    </div>
  );
}
