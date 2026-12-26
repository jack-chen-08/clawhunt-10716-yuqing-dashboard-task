# _build · 四态构建与实跑

| 文件 | 作用 |
|---|---|
| `build_four_states.py` | 从 `03_reference` 生成 `02_starter`（注入 D1/D2）、`mutants/m1_m2`（单文件回退 starter）、`variants/alt_1_alt_2`（单文件等价实现） |
| `alt1_clean.ts` | 等价实现①：`clean.ts` 索引取列 + 事件表邻接表独立重写 |
| `alt2_urlstate.ts` | 等价实现②：`urlState.ts` 手写查询串编解码独立重写 |
| `run_all.sh` | 一键：build → 逐 target verify → evidence → playwright → rubric 校验 |
| `run.log` | `run_all.sh` 的流水（不手改） |

## 两处单点缺陷（起点稿 02_starter / 两类突变体各带其一）

- **D1** `src/agg/aggregate.ts` `resolveWindow`：删掉自定义区间校验（缺值、非法日期、起晚于止、越界、超 80 天一律当合法）→ 验收器 W1/W3 FAIL。
- **D2** `src/data/clean.ts`：二次发酵只看 `is_reignited` 字段、不并事件表 → S7（24 条事件补）与 K5（二次发酵率 4.487% vs 4.587%）FAIL。

## 当前矩阵（详见 ../RUN_LOG.md）

| target | verify exit |
|---|---|
| 02_starter | 1（S7/K5/W1/W3） |
| 03_reference | 0 |
| variants/alt_1 | 0 |
| variants/alt_2 | 0 |
| mutants/m1_no_invalid_guard | 1（W1/W3） |
| mutants/m2_no_reignite_event_merge | 1（S7/K5） |

## 幂等

`python3 _build/build_four_states.py` 每次先 `rmtree` 再 `copytree`（忽略 `node_modules/dist/test-results/tsbuildinfo`），可重复执行。
