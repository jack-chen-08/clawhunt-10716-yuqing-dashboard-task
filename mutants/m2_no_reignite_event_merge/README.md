# mutants/m2_no_reignite_event_merge · 突变体

= `03_reference` 全量 + `src/data/clean.ts` 单文件回退到 `02_starter` 版本（只带一处缺陷）。

期望：`TARGET=mutants/m2_no_reignite_event_merge` 跑 `04_verifier/verify.ts` → **exit 1**（该缺陷对应的断言 FAIL，其余通过）。

# 03_reference · 参考成品工程（舆情监测数据看板）

Vite 6 + React 18 + TypeScript 5.9 的纯前端看板；**图表为手写 SVG（无第三方图表库）**；数据直接取 `../02_input/data` 五份 CSV（`vite.config.ts` 的 `publicDir` 指向该目录，构建后 CSV 落在站点根）。

## 运行

```bash
npm ci
npm run build      # tsc --noEmit -p tsconfig.json && vite build → dist/
npm run preview    # http://127.0.0.1:4381（strictPort）
```

> 预览端口固定 **4381**（`--strictPort`）：本机同时可能跑着别的题包 preview（4173 等），固定端口避免撞车。

## 目录

| 路径 | 职责 |
|---|---|
| `src/data/csv.ts` | 最小 CSV 解析、`parseLocalMs`（本地时间 ↔ 毫秒，`Z` 结尾按 UTC +8h）、`dateStr/hourOf/weekdayOf` |
| `src/data/clean.ts` | `buildDataset(texts)`：去重、剔除时间线不成立的 10 行、UTC +8h、情绪 0→空、细分话题错字→「其他」、事件表并「二次发酵」、活跃监测员 |
| `src/agg/aggregate.ts` | 纯函数 `aggregate(ds, filters)`：窗口解析（含非法区间）、5 个 KPI + 上一周期环比、日趋势、热力 7×24、话题 Top8+其他、班组达标率、监测员散点、超时队列；`recentFor()` 和 `allCategories()` |
| `src/view/` | `FilterBar`、`KpiCards`、`OverdueTable`、`AnalystsPanel` |
| `src/chart/Charts.tsx` | 手写 SVG：`TrendChart`（4 条平台线 + 合计虚线）、`CategoryBars`、`Heatmap`（含 hover 条数与占比）、`ShiftBars`、`AnalystScatter` |
| `src/utils/urlState.ts` | 筛选 ↔ 4 个 URL 参数（默认值不写进地址栏） |
| `src/utils/exportCsv.ts` | 导出当前表格显示的超时明细（列头与页面一致） |
| `scripts/compute_kpi.ts` | 从 CSV 复算默认视图 → `kpi_baseline.json`（`npm run kpi`） |
| `scripts/make_fixtures.ts` | 生成 9 个筛选场景期望值 → `tests/fixtures.json`（`npm run fixtures`） |
| `scripts/screenshots.mts` | 1280×800 / 768×1024 首屏截图 → `../evidence/` |
| `tests/dashboard.spec.ts` | 18 条 Playwright 验收用例（标题 = rubric `test` 字段） |
| `tools/check_rubric.ts` | rubric 结构校验（18 条 / 6-8-4 / 用例标题在 spec 中存在） |

## 关键口径（与 01_requirement 一致）

- 首次研判达标率 = 首研用时 < 时限的条数 ÷ 已研判条数；处置达标率 = 处置用时 < 时限的条数 ÷ 已处置条数（两个分母互不替代）。
- 超时 = 用时 **≥** 时限（等于算超时）；超时队列按「超出分钟」降序、并列按线索编号升序。
- 二次发酵 = `is_reignited=1` **或** 事件表有「二次发酵」事件；率的分母 = 已关闭条数。
- 情绪分 = 非空（1–5）评分均值，保留一位小数。

## 复跑

```bash
npm run kpi && npm run fixtures && npm run build
npx playwright test --reporter=line     # 18 passed
npx tsx tools/check_rubric.ts           # PASS rubric 18
TARGET=03_reference npx tsx ../04_verifier/verify.ts   # exit 0
```
