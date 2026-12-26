# 10716 · 舆情监测数据看板 复跑记录（RUN_LOG）

所有数字来自 `evidence/` 下日志与 `03_reference/kpi_baseline.json`；环境：WSL2 Ubuntu、node v22.22.3、npm 10.9.8、Python 3.12.13、tsx 4.23.16。

## 1. 数据生成（固定种子）

```bash
python3 02_input/scripts/gen_data.py --seed 20260710 --out 02_input/data
```

- 结果：0.9s 完成；`clues.csv` 17,280 行、`clue_events.csv` 86,400 行、`analysts.csv` 128 行、`alert_rules.csv` 24 行、`sites.csv` 36 行；`_generation_facts.json` 落盘事实：duplicate 39、disposed_before_created 10、created_at_utc 31、sentiment_zero 22、topic_l2_typo 10、reignite_event_only 24、cross_midnight 8,996、inactive_analysts 5。

## 2. 基准与 fixtures

```bash
cd 03_reference && npm run kpi && npm run fixtures
```

- 默认视图（近 30 天 2026-08-29 ~ 2026-09-27）：clues 6,304；首次研判达标率 86.7%（已研判 5,694）；处置达标率 84.7%（已处置 4,710）；情绪分 3.0；二次发酵率 4.6%（已关闭 5,014）；超时队列 1,382 条、占比 21.9%；top1 超时线索 T00014084。

## 3. 四态矩阵（verify.ts，36 条断言）

| target | exit | 摘要 |
|---|---|---|
| 02_starter | 1 | FAIL S7 / K5 / W1 / W3（4 FAIL，32 passed） |
| 03_reference | 0 | 36 passed |
| variants/alt_1 | 0 | 36 passed |
| variants/alt_2 | 0 | 36 passed |
| mutants/m1_no_invalid_guard | 1 | FAIL W1 / W3（2 FAIL） |
| mutants/m2_no_reignite_event_merge | 1 | FAIL S7 / K5（2 FAIL） |

## 4. 浏览器验收（Playwright，18 用例）

- `npx playwright test --reporter=line`：**18 passed**（串行 1 worker；预览端口 4381 strictPort，避免与同机其它题包 4173 撞车）。
- 本机可能同时跑多个实例的构建/测试（实测 load average 9+），故 `playwright.config.ts` 设 `retries: 2`，Q4 性能预算按「三次冷加载取最短 / 三次切换取最短」判定（仍是对 2500ms / 500ms 的硬预算）。
- 覆盖：V1–V6（视觉/布局/响应式）、F1–F8（筛选联动、URL、超时表、导出、散点）、Q1–Q4（基线与清洗一致性、性能预算）。
- `npx tsx tools/check_rubric.ts`：PASS rubric 18 条，dims `{"visual":6,"functional":8,"quantitative":4}`，auto=18。

## 5. 踩坑记录（本轮修过）

1. `weighted()` 未归一化 → 80 天数据全挤到第 1 天（created 全是 2026-07-10）；归一化后恢复 80 天分布与 9–11 时/19–21 时双峰。
2. 事件表补二次发酵的 24 条，起先 `is_reignited` 置 0 后事件生成逻辑（以字段判定）不再发「二次发酵」事件 → 改为埋 `_reignite_event_only` 标记并在 `gen_events` 里强制产事件（且要求这 24 条是已关闭，才能进率的分母）。
3. 本机 4173 端口被另一题包（交付_13583）的 preview 占着，`reuseExistingServer: true` 复用到别人家应用 → 改 4381 strictPort + `reuseExistingServer: false`。
4. 首屏加载 7.8MB CSV（含 86,400 行事件）在串行跑 18 个用例时偶尔超过 5s 默认等待 → `openDefault` 等待放宽到 30s；事件表改为按行扫「二次发酵」不再建 8.6 万个对象。
5. 分类 Top8：「其他」聚合行可能比第 8 名大，排序断言只对前 8 行判降序、末行固定为「其他」。
6. 导出 CSV 列头改为与页面中文列头一致（页面列序 = 导出列序）。
7. 交付目录落在 `/mnt/c`（Windows drvfs）时 Playwright 的下载会被取消（`download: canceled`）：`playwright.config.ts` 的 `outputDir` 改到系统临时目录 `/tmp/pw-10716-artifacts` 后稳定通过。
